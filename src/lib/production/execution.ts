import "server-only";
import { generateReceiptChecks } from "./quality";
import { rows, transaction, type Tx } from "@/lib/stock/db";
import { withProductionAuthority } from "@/lib/stock/production-authority";
import { round, type MoveInput } from "@/lib/stock/domain";
import { createMove, postMove, event, getQuant } from "@/lib/stock/ledger";
import { orderAccess } from "./access";
import {
  availableQuants,
  releaseReservations,
  reserveOrder,
  qualityPassed,
  backorderFromSnapshot,
} from "./orders";
import {
  permit,
  finite,
  type ProductionActor,
  type ProductionInput,
} from "./domain";
import { notify } from "./masters";
async function movement(
  tx: Tx,
  type: MoveInput["type"],
  lines: MoveInput["lines"],
  origin: string,
  actor: ProductionActor,
) {
  return withProductionAuthority(async () => {
    const move = await createMove(tx, { type, origin, lines }, actor);
    await rows(
      `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
      [move.id],
      tx,
    );
    await postMove(tx, move.id, actor);
    return move.id as number;
  });
}
export async function recordProduction(
  input: ProductionInput,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.execute");
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, input.moId, tx);
    if (
      !actor.grants.includes("manufacturing.assigned_all") &&
      mo.responsibleId !== actor.id
    )
      throw new Error(
        "Only the responsible operator can record this order's output.",
      );
    if (!input.key?.trim() || input.key.length > 100)
      throw new Error("A unique production reference is required.");
    const [existing] = await rows(
      `SELECT * FROM "ProductionRecord" WHERE reference=$1`,
      [input.key],
      tx,
    );
    if (existing) {
      if (existing.moId !== mo.id)
        throw new Error("Production reference already used.");
      return existing;
    }
    if (mo.status !== "In Progress")
      throw new Error(
        "Production can only be recorded for an order in progress.",
      );
    const work = await rows(
      `SELECT * FROM "ProductionWorkOrder" WHERE "moId"=$1`,
      [mo.id],
      tx,
    );
    if (!work.length || work.some((w) => w.status !== "Done"))
      throw new Error(
        "Complete the routing operations before recording finished output.",
      );
    const processed = Math.min(...work.map((w) => Number(w.processedQuantity)));
    const qty = finite(input.quantity, "Produced quantity"),
      accepted = finite(input.accepted, "Accepted quantity", true),
      rejected = finite(input.rejected, "Rejected quantity", true);
    if (round(accepted + rejected) !== qty)
      throw new Error("Accepted plus rejected must equal produced quantity.");
    const [prior] = await rows(
      `SELECT coalesce(sum(quantity),0) quantity,coalesce(sum("labourCost"),0) labour,coalesce(sum("centerCost"),0) center,coalesce(sum("machineCost"),0) machine FROM "ProductionRecord" WHERE "moId"=$1`,
      [mo.id],
      tx,
    );
    if (round(Number(prior.quantity) + qty) > processed)
      throw new Error(
        "Output exceeds the quantity processed by the routing operations.",
      );
    if (
      round(Number(prior.quantity) + qty) >
      Number(mo.plannedQuantity) * (1 + Number(mo.overproductionPercent) / 100)
    )
      throw new Error("Output exceeds the order's overproduction tolerance.");
    const materials = await rows(
      `SELECT * FROM "MoMaterialLine" WHERE "moId"=$1 ORDER BY "productId"`,
      [mo.id],
      tx,
    );
    if (
      !Array.isArray(input.consumptions) ||
      new Set(input.consumptions.map((c) => c.productId)).size !==
        input.consumptions.length ||
      input.consumptions.some(
        (c) => !materials.some((m) => m.productId === c.productId),
      )
    )
      throw new Error("Actual consumption must contain unique BOM components.");
    await releaseReservations(tx, mo.id);
    const consumed: {
      productId: number;
      moveId: number;
      quantity: number;
      value: number;
    }[] = [];
    let materialCost = 0;
    for (const line of materials) {
      const expected = round(
        (Number(line.requiredQuantity) * qty) / Number(mo.plannedQuantity),
      );
      const actual = finite(
        input.consumptions.find((c) => c.productId === line.productId)
          ?.quantity ?? 0,
        "Actual consumption",
        true,
      );
      if (mo.consumptionPolicy === "Strict" && actual !== expected)
        throw new Error(
          "Strict consumption must equal the BOM quantity for this batch.",
        );
      if (mo.consumptionPolicy === "Allowed" && actual > expected)
        throw new Error("Consumption exceeds the allowed BOM quantity.");
      if (actual === 0) continue;
      let needed = actual;
      const lines: MoveInput["lines"] = [];
      for (const q of await availableQuants(tx, mo, line.productId)) {
        const amount = Math.min(
          needed,
          round(Number(q.quantity) - Number(q.reserved)),
        );
        if (amount <= 0) continue;
        lines.push({
          productId: line.productId,
          sourceId: mo.sourceLocationId,
          destinationId: mo.productionLocationId,
          quantity: amount,
          lotId: q.lotId || undefined,
          packageId: q.packageId || undefined,
          owner: q.owner,
        });
        needed = round(needed - amount);
        if (!needed) break;
      }
      if (needed > 0)
        throw new Error(
          `Insufficient available component stock for product ${line.productId}.`,
        );
      const moveId = await movement(
        tx,
        "Consumption",
        lines,
        mo.moNumber,
        actor,
      );
      const [value] = await rows(
        `SELECT coalesce(-sum(v.value),0) value FROM "InventoryValuationEntry" v JOIN "StockMoveLine" l ON l.id=v."moveLineId" WHERE l."stockMoveId"=$1`,
        [moveId],
        tx,
      );
      consumed.push({
        productId: line.productId,
        moveId,
        quantity: actual,
        value: Number(value.value),
      });
      materialCost = round(materialCost + Number(value.value));
      await rows(
        `UPDATE "MoMaterialLine" SET "consumedQuantity"="consumedQuantity"+$1 WHERE id=$2`,
        [actual, line.id],
        tx,
      );
    }
    const [scrap] = await rows(
      `SELECT coalesce(-sum(v.value),0) value FROM "InventoryValuationEntry" v JOIN "StockMoveLine" l ON l.id=v."moveLineId" JOIN "StockMove" s ON s.id=l."stockMoveId" WHERE s.origin=$1 AND s.status='Done' AND s."movementType"='Scrap'`,
      [mo.moNumber],
      tx,
    );
    materialCost = round(
      materialCost + (Number(scrap.value) * qty) / processed,
    );
    const [time] = await rows(
      `SELECT coalesce(sum("productiveSeconds"*"labourRate"/3600),0) labour,coalesce(sum("productiveSeconds"*"centerRate"/3600),0) center,coalesce(sum("productiveSeconds"*"machineRate"/3600),0) machine FROM "ProductionWorkOrder" WHERE "moId"=$1`,
      [mo.id],
      tx,
    );
    const labour = (Number(time.labour) * qty) / processed,
      center = (Number(time.center) * qty) / processed,
      machine = (Number(time.machine) * qty) / processed;
    const overhead = (Number(mo.overheadBudget) * qty) / processed,
      subcontract = (Number(mo.subcontractCost) * qty) / processed,
      total = round(
        materialCost + labour + center + machine + overhead + subcontract,
      );
    const [record] = await rows(
      `INSERT INTO "ProductionRecord" (reference,"moId","employeeId",quantity,accepted,rejected,"materialCost","labourCost","centerCost","machineCost","overheadCost","subcontractCost","totalCost",notes,status,"createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'Pending Quality',now()) RETURNING *`,
      [
        input.key,
        mo.id,
        actor.id,
        qty,
        accepted,
        rejected,
        materialCost,
        labour,
        center,
        machine,
        overhead,
        subcontract,
        total,
        input.notes || null,
      ],
      tx,
    );
    for (const c of consumed)
      await rows(
        `INSERT INTO "ProductionConsumption" ("recordId","productId","moveId",quantity,value) VALUES ($1,$2,$3,$4,$5)`,
        [record.id, c.productId, c.moveId, c.quantity, c.value],
        tx,
      );
    const snapshot = JSON.parse(mo.approvedSnapshot);
    const byproducts = snapshot.byproducts as {
      productId: number;
      quantity: number;
      costPercent: number;
    }[];
    const outputs = input.outputs;
    if (!Array.isArray(outputs) || !outputs.length)
      throw new Error(
        "Record finished-good output and its tracking information.",
      );
    const main = outputs.filter((o) => o.productId === mo.finishedProductId);
    if (
      round(main.reduce((s, o) => s + Number(o.quantity), 0)) !== qty ||
      round(main.reduce((s, o) => s + Number(o.accepted), 0)) !== accepted ||
      round(main.reduce((s, o) => s + Number(o.rejected), 0)) !== rejected
    )
      throw new Error(
        "Finished-good output must reconcile with the batch totals.",
      );
    for (const b of byproducts) {
      if (
        round(
          outputs
            .filter((o) => o.productId === b.productId)
            .reduce((s, o) => s + Number(o.quantity), 0),
        ) !== round((Number(b.quantity) * qty) / Number(mo.plannedQuantity))
      )
        throw new Error(
          "By-product quantities must reconcile with the approved BOM snapshot.",
        );
    }
    for (const o of outputs) {
      finite(o.quantity, "Output quantity");
      if (
        round(
          finite(o.accepted, "Accepted output", true) +
            finite(o.rejected, "Rejected output", true),
        ) !== Number(o.quantity)
      )
        throw new Error(
          "Output accepted and rejected quantities do not reconcile.",
        );
      const byproduct = byproducts.find((b) => b.productId === o.productId);
      if (o.productId !== mo.finishedProductId && !byproduct)
        throw new Error("Output product is not in the approved BOM.");
      if (o.destinationId !== mo.destinationLocationId)
        throw new Error(
          "Release output to the order's configured finished-goods location.",
        );
      const share =
        o.productId === mo.finishedProductId
          ? 100 - byproducts.reduce((s, b) => s + Number(b.costPercent), 0)
          : Number(byproduct!.costPercent);
      const productTotal =
        o.productId === mo.finishedProductId
          ? qty
          : (Number(byproduct!.quantity) * qty) / Number(mo.plannedQuantity);
      const unitCost = round((total * share) / 100 / productTotal);
      // Prevent a serial being manufactured twice, including unreleased quality holds.
      if (o.lotId) {
        const [serial] = await rows(
          `SELECT id FROM "InventoryLot" WHERE id=$1 AND kind='Serial'`,
          [o.lotId],
          tx,
        );
        if (serial) {
          const [used] = await rows(
            `SELECT q.id FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q."lotId"=$1 AND q.quantity>0 `,
            [o.lotId],
            tx,
          );
          if (used)
            throw new Error(
              "This serial already exists in production or stock.",
            );
        }
      }
      const holdMoveId = await movement(
        tx,
        "Production Hold",
        [
          {
            productId: o.productId,
            sourceId: mo.productionLocationId,
            destinationId: mo.holdLocationId,
            quantity: o.quantity,
            lotId: o.lotId,
            unitCost,
          },
        ],
        mo.moNumber,
        actor,
      );
      await rows(
        `INSERT INTO "ProductionOutput" ("recordId","productId","lotId",quantity,accepted,rejected,"destinationId","holdMoveId","unitCost",kind) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          record.id,
          o.productId,
          o.lotId || null,
          o.quantity,
          o.accepted,
          o.rejected,
          o.destinationId,
          holdMoveId,
          unitCost,
          byproduct ? "By-product" : "Finished good",
        ],
        tx,
      );
    }
    await generateReceiptChecks(tx, mo.id, record.id, actor);
    await reserveOrder(tx, mo.id, actor);
    await event(
      tx,
      actor,
      "ProductionRecord",
      record.id,
      "Output recorded on quality hold",
      null,
      { quantity: qty, accepted, rejected, totalCost: total },
    );
    await notify(
      tx,
      mo.companyId,
      `OUTPUT:${record.id}`,
      "Production awaiting release",
      `${mo.moNumber}: ${qty} units`,
      "ProductionRecord",
      record.id,
      mo.responsibleId,
    );
    return record;
  });
}
export async function releaseProduction(
  recordId: number,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.validate");
  return transaction(async (tx) => {
    const [record] = await rows(
      `SELECT * FROM "ProductionRecord" WHERE id=$1 FOR UPDATE`,
      [recordId],
      tx,
    );
    if (!record) throw new Error("Production record not found.");
    const mo = await orderAccess(actor, record.moId, tx);
    if (record.status !== "Pending Quality" || mo.status !== "In Progress")
      throw new Error("This production record cannot be released.");
    if (!(await qualityPassed(tx, mo.id)))
      throw new Error(
        "Mandatory quality inspections must pass before output release.",
      );
    const [unfinished] = await rows(
      `SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1 AND status<>'Done' LIMIT 1`,
      [mo.id],
      tx,
    );
    if (unfinished)
      throw new Error(
        "Complete the routing operations before releasing finished goods.",
      );
    for (const output of await rows(
      `SELECT * FROM "ProductionOutput" WHERE "recordId"=$1 ORDER BY id`,
      [record.id],
      tx,
    )) {
      const quant = await getQuant(
        tx,
        { productId: output.productId, lotId: output.lotId },
        mo.holdLocationId,
      );
      if (Number(quant.quantity) < Number(output.quantity))
        throw new Error(
          "Quality-hold stock does not reconcile with this production record.",
        );
      let releaseId = null,
        scrapId = null;
      if (Number(output.accepted) > 0)
        releaseId = await movement(
          tx,
          "Production",
          [
            {
              productId: output.productId,
              sourceId: mo.holdLocationId,
              destinationId: output.destinationId,
              quantity: Number(output.accepted),
              unitCost: Number(output.unitCost),
              lotId: output.lotId || undefined,
            },
          ],
          mo.moNumber,
          actor,
        );
      if (Number(output.rejected) > 0)
        scrapId = await movement(
          tx,
          "Production Scrap",
          [
            {
              productId: output.productId,
              sourceId: mo.holdLocationId,
              destinationId: mo.scrapLocationId,
              quantity: Number(output.rejected),
              unitCost: Number(output.unitCost),
              lotId: output.lotId || undefined,
            },
          ],
          mo.moNumber,
          actor,
        );
      await rows(
        `UPDATE "ProductionOutput" SET "releaseMoveId"=$1,"scrapMoveId"=$2 WHERE id=$3`,
        [releaseId, scrapId, output.id],
        tx,
      );
    }
    await rows(
      `UPDATE "ProductionRecord" SET status='Released',"releasedAt"=now() WHERE id=$1`,
      [record.id],
      tx,
    );
    await rows(
      `INSERT INTO "MoProduction" ("moId","quantityProduced","quantityRejected") VALUES ($1,$2,$3)`,
      [mo.id, record.accepted, record.rejected],
      tx,
    );
    const [totals] = await rows(
      `SELECT coalesce(sum(quantity),0) quantity FROM "ProductionRecord" WHERE "moId"=$1 AND status='Released'`,
      [mo.id],
      tx,
    );
    if (Number(totals.quantity) >= Number(mo.plannedQuantity))
      await rows(
        `UPDATE "ManufacturingOrder" SET status='To Close' WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM "ProductionRecord" WHERE "moId"=$1 AND status<>'Released')`,
        [mo.id],
        tx,
      );
    await rows(
      `UPDATE "ProductionSubcontract" SET status='Received' WHERE "moId"=$1 AND status='Sent'`,
      [mo.id],
      tx,
    );
    await event(
      tx,
      actor,
      "ProductionRecord",
      record.id,
      "Released through inventory ledger",
      record.status,
      "Released",
    );
    return record;
  });
}
export async function closeOrder(
  orderId: number,
  backorder: boolean,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.validate");
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, orderId, tx);
    if (!["In Progress", "To Close"].includes(mo.status))
      throw new Error("Only executed orders can be closed.");
    const [blocked] = await rows(
      `SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1 AND status<>'Done' UNION ALL SELECT id FROM "ProductionRecord" WHERE "moId"=$1 AND status<>'Released' LIMIT 1`,
      [mo.id],
      tx,
    );
    if (blocked || !(await qualityPassed(tx, mo.id)))
      throw new Error(
        "Complete work orders, pass inspections, and release all production first.",
      );
    const [sum] = await rows(
      `SELECT coalesce(sum(accepted),0) accepted,count(*) n FROM "ProductionRecord" WHERE "moId"=$1`,
      [mo.id],
      tx,
    );
    if (!Number(sum.n)) throw new Error("Record production before closing.");
    const remaining = round(Number(mo.plannedQuantity) - Number(sum.accepted));
    let child = null;
    if (remaining > 0 && !backorder)
      throw new Error("Create a backorder to close an incomplete order.");
    if (remaining > 0)
      child = await backorderFromSnapshot(tx, mo, remaining, actor);
    await releaseReservations(tx, mo.id);
    await rows(
      `UPDATE "ManufacturingOrder" SET status='Done',"completedAt"=now() WHERE id=$1`,
      [mo.id],
      tx,
    );
    await event(tx, actor, "ManufacturingOrder", mo.id, "Closed", mo.status, {
      status: "Done",
      backorderId: child?.id,
    });
    await notify(
      tx,
      mo.companyId,
      `DONE:${mo.id}`,
      "Manufacturing order completed",
      mo.moNumber,
      "ManufacturingOrder",
      mo.id,
      mo.responsibleId,
    );
    return child || mo;
  });
}
