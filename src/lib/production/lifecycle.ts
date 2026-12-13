import "server-only";
import { rows, transaction } from "@/lib/stock/db";
import { event, createMove, postMove } from "@/lib/stock/ledger";
import { companyAccess, orderAccess } from "./access";
import { permit, type ProductionActor } from "./domain";
import { stopClock } from "./work";
import { releaseReservations, reserveOrder, availableQuants } from "./orders";
import { round, type MoveInput } from "@/lib/stock/domain";
export async function maintenanceAction(
  recordId: number,
  action: string,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.maintenance");
  return transaction(async (tx) => {
    const [record] = await rows(
      `SELECT m.*,e."companyId",e."workCenterId" AS "equipmentCenter" FROM "ProductionMaintenance" m JOIN "ProductionEquipment" e ON e.id=m."equipmentId" WHERE m.id=$1 FOR UPDATE OF m`,
      [recordId],
      tx,
    );
    if (!record) throw new Error("Maintenance request not found.");
    await companyAccess(actor, record.companyId, tx);
    if (
      !actor.grants.includes("manufacturing.assigned_all") &&
      record.technicianId !== actor.id
    )
      throw new Error(
        "Only the assigned technician can change maintenance status.",
      );
    const centerId = record.workCenterId || record.equipmentCenter;
    if (action === "start") {
      if (record.status !== "New")
        throw new Error("Only new maintenance requests can start.");
      await rows(
        `UPDATE "ProductionMaintenance" SET status='In Progress',"actualStart"=now(),"workCenterId"=$1 WHERE id=$2`,
        [centerId, record.id],
        tx,
      );
      await rows(
        `UPDATE "ProductionEquipment" SET status='Maintenance' WHERE id=$1`,
        [record.equipmentId],
        tx,
      );
      if (centerId) {
        await rows(
          `UPDATE "WorkCenter" SET status='Maintenance' WHERE id=$1`,
          [centerId],
          tx,
        );
        for (const wo of await rows(
          `SELECT id FROM "ProductionWorkOrder" WHERE "workCenterId"=$1 AND status='In Progress'`,
          [centerId],
          tx,
        )) {
          await stopClock(tx, wo.id);
          await rows(
            `UPDATE "ProductionWorkOrder" SET status='Paused' WHERE id=$1`,
            [wo.id],
            tx,
          );
        }
      }
    } else if (["repair", "scrap"].includes(action)) {
      if (record.status !== "In Progress")
        throw new Error("Start maintenance before completing it.");
      const resolution = String(input.resolution || "").trim();
      if (!resolution) throw new Error("Describe the repair or disposal.");
      await rows(
        `UPDATE "ProductionMaintenance" SET status=$1,"completedAt"=now(),"downtimeSeconds"=greatest(0,extract(epoch FROM now()-"actualStart")::int),resolution=$2 WHERE id=$3`,
        [action === "repair" ? "Repaired" : "Scrapped", resolution, record.id],
        tx,
      );
      const [other] = await rows(
        `SELECT id FROM "ProductionMaintenance" WHERE id<>$1 AND ("workCenterId"=$2 OR "equipmentId"=$3) AND status='In Progress' LIMIT 1`,
        [record.id, centerId, record.equipmentId],
        tx,
      );
      if (!other) {
        await rows(
          `UPDATE "ProductionEquipment" SET status=$1 WHERE id=$2`,
          [action === "repair" ? "Active" : "Scrapped", record.equipmentId],
          tx,
        );
        if (centerId)
          await rows(
            `UPDATE "WorkCenter" SET status=$1 WHERE id=$2`,
            [action === "repair" ? "Active" : "Inactive", centerId],
            tx,
          );
      }
    } else throw new Error("Unsupported maintenance transition.");
    await event(
      tx,
      actor,
      "ProductionMaintenance",
      record.id,
      action,
      record.status,
      input,
    );
    return record;
  });
}
export async function ecoAction(
  recordId: number,
  action: string,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.plm");
  return transaction(async (tx) => {
    const [eco] = await rows(
      `SELECT * FROM "ProductionChangeOrder" WHERE id=$1 FOR UPDATE`,
      [recordId],
      tx,
    );
    if (!eco) throw new Error("Engineering change not found.");
    await companyAccess(actor, eco.companyId, tx);
    const transitions: Record<string, [string, string]> = {
      submit: ["Draft", "Submitted"],
      review: ["Submitted", "Under Review"],
      approve: ["Under Review", "Approved"],
      reject: ["Under Review", "Rejected"],
      implement: ["Approved", "Implemented"],
    };
    const transition = transitions[action];
    if (!transition || eco.status !== transition[0])
      throw new Error("Invalid engineering-change transition.");
    if (["approve", "reject", "implement"].includes(action))
      permit(actor, "manufacturing.approve");
    if (action === "implement") {
      if (new Date(eco.effectiveDate) > new Date())
        throw new Error("The engineering change is not effective yet.");
      for (const [table, oldId, newId] of [
        ["BomHeader", eco.existingBomId, eco.proposedBomId],
        ["RoutingHeader", eco.existingRoutingId, eco.proposedRoutingId],
      ] as const) {
        if (!newId) continue;
        const [revision] = await rows(
          `SELECT * FROM "${table}" WHERE id=$1 AND "companyId"=$2 AND "finishedProductId"=$3 AND status='Approved' AND active`,
          [newId, eco.companyId, eco.productId],
          tx,
        );
        if (!revision)
          throw new Error(
            "Approve the proposed revisions for this product and company first.",
          );
        if (oldId)
          await rows(
            `UPDATE "${table}" SET active=false,status='Superseded' WHERE id=$1`,
            [oldId],
            tx,
          );
      }
    }
    await rows(
      `UPDATE "ProductionChangeOrder" SET status=$1,"approvedId"=CASE WHEN $2='approve' THEN $3 ELSE "approvedId" END WHERE id=$4`,
      [transition[1], action, actor.id, eco.id],
      tx,
    );
    await event(
      tx,
      actor,
      "ProductionChangeOrder",
      eco.id,
      action,
      eco.status,
      transition[1],
    );
    return eco;
  });
}
export async function sendSubcontract(
  recordId: number,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.subcontract");
  return transaction(async (tx) => {
    const [sub] = await rows(
      `SELECT * FROM "ProductionSubcontract" WHERE id=$1 FOR UPDATE`,
      [recordId],
      tx,
    );
    if (!sub || sub.status !== "Draft")
      throw new Error("Select a draft subcontract.");
    await companyAccess(actor, sub.companyId, tx);
    const mo = await orderAccess(actor, sub.moId, tx);
    if (!["Confirmed", "Planned"].includes(mo.status))
      throw new Error(
        "Confirm the manufacturing order before sending components.",
      );
    const [product] = await rows(
      `SELECT "canSubcontract" FROM "Product" WHERE id=$1`,
      [mo.finishedProductId],
      tx,
    );
    if (!product.canSubcontract)
      throw new Error(
        "Enable subcontracting on the manufactured product first.",
      );
    const [location] = await rows(
      `SELECT l.*,w."companyId" FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE l.id=$1`,
      [sub.supplierLocationId],
      tx,
    );
    if (
      !location?.active ||
      location.locationType !== "Transit" ||
      location.companyId !== mo.companyId ||
      location.id === mo.sourceLocationId
    )
      throw new Error(
        "Select a dedicated subcontractor transit location in this company.",
      );
    if (sub.receiptLocationId !== mo.destinationLocationId)
      throw new Error(
        "Subcontract receipt location must match the manufacturing destination.",
      );
    await releaseReservations(tx, mo.id);
    const lines: MoveInput["lines"] = [];
    for (const material of await rows(
      `SELECT * FROM "MoMaterialLine" WHERE "moId"=$1`,
      [mo.id],
      tx,
    )) {
      let needed =
        Number(material.requiredQuantity) - Number(material.consumedQuantity);
      for (const q of await availableQuants(tx, mo, material.productId)) {
        const amount = Math.min(
          needed,
          Number(q.quantity) - Number(q.reserved),
        );
        if (amount <= 0) continue;
        lines.push({
          productId: material.productId,
          sourceId: mo.sourceLocationId,
          destinationId: sub.supplierLocationId,
          quantity: amount,
          lotId: q.lotId || undefined,
          packageId: q.packageId || undefined,
          owner: q.owner,
        });
        needed = round(needed - amount);
        if (!needed) break;
      }
      if (needed > 0)
        throw new Error("Resolve material shortages before subcontracting.");
    }
    const move = await createMove(
      tx,
      { type: "Transfer", origin: mo.moNumber, partner: sub.supplier, lines },
      actor,
    );
    await rows(
      `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
      [move.id],
      tx,
    );
    await postMove(tx, move.id, actor);
    await rows(
      `UPDATE "ManufacturingOrder" SET "sourceLocationId"=$1,"subcontractCost"=$2 WHERE id=$3`,
      [sub.supplierLocationId, sub.cost, mo.id],
      tx,
    );
    await reserveOrder(tx, mo.id, actor);
    await rows(
      `UPDATE "ProductionSubcontract" SET status='Sent',"transferMoveId"=$1 WHERE id=$2`,
      [move.id, sub.id],
      tx,
    );
    await event(
      tx,
      actor,
      "ProductionSubcontract",
      sub.id,
      "Components sent",
      null,
      { moveId: move.id },
    );
    return sub;
  });
}
