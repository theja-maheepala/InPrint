import "server-only";
import { rows, transaction, type Tx } from "@/lib/stock/db";
import { event } from "@/lib/stock/ledger";
import { workAccess } from "./access";
import { qualityPassed } from "./orders";
import { permit, finite, array, type ProductionActor } from "./domain";
export async function stopClock(tx: Tx, workId: number) {
  const logs = await rows(
    `UPDATE "ProductionTimeLog" SET "endedAt"=now(),seconds=greatest(0,extract(epoch FROM now()-"startedAt")::int) WHERE "workOrderId"=$1 AND "endedAt" IS NULL RETURNING seconds`,
    [workId],
    tx,
  );
  const seconds = logs.reduce((s, l) => s + Number(l.seconds), 0);
  await rows(
    `UPDATE "ProductionWorkOrder" SET "productiveSeconds"="productiveSeconds"+$1,"runningSince"=null WHERE id=$2`,
    [seconds, workId],
    tx,
  );
}
export async function workAction(
  workId: number,
  action: string,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.execute");
  return transaction(async (tx) => {
    const { wo, mo } = await workAccess(actor, workId, tx);
    if (mo.status !== "In Progress")
      throw new Error(
        "Start the manufacturing order before operating its work orders.",
      );
    if (action === "start" || action === "resume") {
      if (wo.status !== (action === "start" ? "Pending" : "Paused"))
        throw new Error(
          "This work order cannot be started in its current state.",
        );
      const dependencies = array<number>(wo.dependencies);
      const finished = await rows(
        `SELECT sequence FROM "ProductionWorkOrder" WHERE "moId"=$1 AND status='Done'`,
        [mo.id],
        tx,
      );
      if (dependencies.some((d) => !finished.some((f) => f.sequence === d)))
        throw new Error("Complete preceding operations first.");
      const [center] = await rows(
        `SELECT * FROM "WorkCenter" WHERE id=$1 FOR UPDATE`,
        [wo.workCenterId],
        tx,
      );
      if (center.status !== "Active")
        throw new Error("This work center is unavailable.");
      const [running] = await rows(
        `SELECT count(*) n FROM "ProductionWorkOrder" WHERE "workCenterId"=$1 AND status='In Progress'`,
        [wo.workCenterId],
        tx,
      );
      if (Number(running.n) >= Number(center.capacity))
        throw new Error("Work center capacity is occupied.");
      await rows(
        `UPDATE "ProductionWorkOrder" SET status='In Progress',"actualStart"=coalesce("actualStart",now()),"runningSince"=now() WHERE id=$1`,
        [wo.id],
        tx,
      );
      await rows(
        `INSERT INTO "ProductionTimeLog" ("workOrderId","employeeId","startedAt") VALUES ($1,$2,now())`,
        [wo.id, actor.id],
        tx,
      );
    } else if (action === "pause") {
      if (wo.status !== "In Progress")
        throw new Error("Only a running work order can be paused.");
      await stopClock(tx, wo.id);
      await rows(
        `UPDATE "ProductionWorkOrder" SET status='Paused' WHERE id=$1`,
        [wo.id],
        tx,
      );
    } else if (action === "complete") {
      if (!["In Progress", "Paused"].includes(wo.status))
        throw new Error("Start this work order before completing it.");
      if (!(await qualityPassed(tx, mo.id, wo.id)))
        throw new Error(
          "Pass the mandatory operation inspections before completing.",
        );
      const processed = finite(input.processedQuantity, "Processed quantity"),
        rejected = finite(
          input.rejectedQuantity || 0,
          "Rejected quantity",
          true,
        );
      if (
        rejected > processed ||
        processed >
          Number(mo.plannedQuantity) *
            (1 + Number(mo.overproductionPercent) / 100)
      )
        throw new Error(
          "Processed and rejected quantities do not reconcile with this order.",
        );
      await stopClock(tx, wo.id);
      await rows(
        `UPDATE "ProductionWorkOrder" SET status='Done',"actualEnd"=now(),"processedQuantity"=$1,"rejectedQuantity"=$2 WHERE id=$3`,
        [processed, rejected, wo.id],
        tx,
      );
      await rows(
        `UPDATE "MoOperationLine" SET status='Completed',"actualDuration"=(SELECT "productiveSeconds"/3600.0 FROM "ProductionWorkOrder" WHERE id=$1) WHERE "moId"=$2 AND "operationId" IN (SELECT id FROM "RoutingOperation" WHERE "routingId"=$3 AND sequence=$4)`,
        [wo.id, mo.id, mo.routingId, wo.sequence],
        tx,
      );
    } else throw new Error("Unknown work-order action.");
    await event(
      tx,
      actor,
      "ProductionWorkOrder",
      wo.id,
      action,
      wo.status,
      input,
    );
    return wo;
  });
}
