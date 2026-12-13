import "server-only";
import { randomUUID } from "node:crypto";
import { rows, transaction } from "@/lib/stock/db";
import { event } from "@/lib/stock/ledger";
import { orderAccess } from "./access";
import { notify } from "./masters";
import { permit, array, type ProductionActor } from "./domain";
export async function inspect(
  checkId: number,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.quality");
  return transaction(async (tx) => {
    let [check] = await rows(
      `SELECT * FROM "ProductionQualityCheck" WHERE id=$1 FOR UPDATE`,
      [checkId],
      tx,
    );
    if (!check) throw new Error("Inspection not found.");
    const mo = await orderAccess(actor, check.moId, tx);
    if (["Done", "Cancelled"].includes(mo.status))
      throw new Error("Closed-order inspections are immutable.");
    if (input.reinspect) {
      if (check.result === "Pending")
        throw new Error("Record the original inspection first.");
      const [existing] = await rows(
        `SELECT id FROM "ProductionQualityCheck" WHERE "previousCheckId"=$1`,
        [check.id],
        tx,
      );
      if (existing)
        throw new Error(
          "A reinspection already exists. Open the latest inspection.",
        );
      [check] = await rows(
        `INSERT INTO "ProductionQualityCheck" (reference,"pointId","moId","workOrderId","recordId","previousCheckId",type,name,minimum,maximum,instructions,checklist,required,result,"createdAt") SELECT $1,"pointId","moId","workOrderId","recordId",id,type,name,minimum,maximum,instructions,checklist,required,'Pending',now() FROM "ProductionQualityCheck" WHERE id=$2 RETURNING *`,
        [`QC-${randomUUID().slice(0, 12)}`, check.id],
        tx,
      );
    }
    if (check.result !== "Pending")
      throw new Error(
        "Recorded inspections are immutable. Request a reinspection.",
      );
    if (input.attachmentId) {
      const [document] = await rows(
        `SELECT id FROM "ProductionAttachment" WHERE id=$1 AND "companyId"=$2`,
        [input.attachmentId, mo.companyId],
        tx,
      );
      if (!document)
        throw new Error("Inspection evidence must belong to this company.");
    }
    let result = String(input.result || "");
    let measurement: number | null = null;
    if (check.type === "Measurement") {
      if (
        input.measurement === "" ||
        input.measurement == null ||
        !Number.isFinite(Number(input.measurement))
      )
        throw new Error("Enter a numeric measurement.");
      measurement = Number(input.measurement);
      result =
        (check.minimum == null || measurement >= Number(check.minimum)) &&
        (check.maximum == null || measurement <= Number(check.maximum))
          ? "Pass"
          : "Fail";
    } else if (check.type === "Checklist") {
      const expected = array<string>(check.checklist),
        actual = array<string>(input.checked);
      result =
        expected.length > 0 && expected.every((item) => actual.includes(item))
          ? "Pass"
          : "Fail";
    } else if (check.type === "Photograph") {
      const [attachment] = await rows(
        `SELECT id FROM "ProductionAttachment" WHERE id=$1 AND "companyId"=$2 AND "mimeType" LIKE 'image/%'`,
        [input.attachmentId, mo.companyId],
        tx,
      );
      if (!attachment)
        throw new Error("Attach a photograph from this company.");
    }
    if (!["Pass", "Fail"].includes(result))
      throw new Error("Choose Pass or Fail.");
    await rows(
      `UPDATE "ProductionQualityCheck" SET result=$1,measurement=$2,"actualResult"=$3,"attachmentId"=$4,"inspectorId"=$5,"inspectedAt"=now() WHERE id=$6`,
      [
        result,
        measurement,
        JSON.stringify(input),
        input.attachmentId || null,
        actor.id,
        check.id,
      ],
      tx,
    );
    if (result === "Fail") {
      const [alert] = await rows(
        `INSERT INTO "ProductionQualityAlert" (reference,"checkId","moId",description,"assignedId",status,"createdAt") VALUES ($1,$2,$3,$4,$5,'Open',now()) RETURNING id`,
        [
          `QA-${randomUUID().slice(0, 12)}`,
          check.id,
          mo.id,
          `${check.name} failed`,
          mo.responsibleId,
        ],
        tx,
      );
      await notify(
        tx,
        mo.companyId,
        `QUALITY:${alert.id}`,
        "Quality inspection failed",
        `${mo.moNumber}: ${check.name}`,
        "ProductionQualityAlert",
        alert.id,
        mo.responsibleId,
      );
    }
    await event(
      tx,
      actor,
      "ProductionQualityCheck",
      check.id,
      "Inspection recorded",
      null,
      { result, measurement },
    );
    return check;
  });
}
export async function resolveAlert(
  alertId: number,
  resolution: string,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.quality");
  if (!resolution.trim()) throw new Error("Describe the corrective action.");
  return transaction(async (tx) => {
    const [alert] = await rows(
      `SELECT * FROM "ProductionQualityAlert" WHERE id=$1 FOR UPDATE`,
      [alertId],
      tx,
    );
    if (!alert) throw new Error("Alert not found.");
    await orderAccess(actor, alert.moId, tx);
    await rows(
      `UPDATE "ProductionQualityAlert" SET status='Resolved',resolution=$1 WHERE id=$2`,
      [resolution, alert.id],
      tx,
    );
    await event(
      tx,
      actor,
      "ProductionQualityAlert",
      alert.id,
      "Resolved",
      alert,
      { resolution },
    );
    return alert;
  });
}
export async function generateReceiptChecks(
  tx: import("@/lib/stock/db").Tx,
  moId: number,
  recordId: number,
  actor: ProductionActor,
) {
  const { randomInt } = await import("node:crypto");
  const [mo] = await rows(
    `SELECT m.*,p."categoryId" FROM "ManufacturingOrder" m JOIN "Product" p ON p.id=m."finishedProductId" WHERE m.id=$1`,
    [moId],
    tx,
  );
  const points = await rows(
    `SELECT * FROM "ProductionQualityPoint" WHERE active AND "companyId"=$1 AND ("productId" IS NULL OR "productId"=$2) AND ("categoryId" IS NULL OR "categoryId"=$3) AND frequency IN ('On Receipt','Random Sampling')`,
    [mo.companyId, mo.finishedProductId, mo.categoryId],
    tx,
  );
  for (const point of points) {
    const sampled =
      point.frequency === "On Receipt" ||
      randomInt(10000) < Number(point.samplingPercent) * 100;
    if (point.frequency === "Random Sampling")
      await event(
        tx,
        actor,
        "ProductionRecord",
        recordId,
        "Quality sampling decision",
        null,
        {
          pointId: point.id,
          percentage: Number(point.samplingPercent),
          selected: sampled,
        },
      );
    if (!sampled) continue;
    await rows(
      `INSERT INTO "ProductionQualityCheck" (reference,"pointId","moId","recordId",type,name,minimum,maximum,instructions,checklist,required,result,"createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Pending',now())`,
      [
        `QC-${randomUUID().slice(0, 12)}`,
        point.id,
        mo.id,
        recordId,
        point.type,
        point.name,
        point.minimum,
        point.maximum,
        point.instructions,
        point.checklist,
        point.required,
      ],
      tx,
    );
  }
}
