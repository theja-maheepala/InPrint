import "server-only";
import { randomUUID } from "node:crypto";
import { rows, transaction, type Tx } from "./db";
import { id, quantity, round, type StockActor, type MoveInput } from "./domain";
import { createMove, postMove, event, syncProduct } from "./ledger";
export type ManufacturingInput = {
  id?: number;
  finishedProductId?: number;
  plannedQuantity: number;
  status: string;
  bomReference: string;
  routingReference: string;
  destinationId?: number;
  lotIds?: number[];
  materials: { productId: number; requiredQty: number; reservedQty: number }[];
  operations: {
    sequence: number;
    operationName: string;
    workCenter: string;
    plannedDuration: number;
    status?: string;
  }[];
};
async function releaseMo(tx: Tx, moId: number) {
  const reservations = await rows(
    `SELECT r.*,q."productId" FROM "InventoryReservation" r JOIN "InventoryQuant" q ON q.id=r."quantId" WHERE r.reference=$1 AND r.status='Active' FOR UPDATE OF r`,
    [`MO:${moId}`],
    tx,
  );
  for (const r of reservations) {
    await rows(
      `UPDATE "InventoryQuant" SET reserved=reserved-$1 WHERE id=$2`,
      [r.quantity, r.quantId],
      tx,
    );
    await rows(
      `UPDATE "InventoryReservation" SET status='Released' WHERE id=$1`,
      [r.id],
      tx,
    );
    await syncProduct(tx, r.productId);
  }
}
async function allocate(
  tx: Tx,
  productId: number,
  needed: number,
  reserveReference?: string,
) {
  const [strategy] = await rows(
    `SELECT value FROM "InventorySetting" WHERE key='removalStrategy'`,
    [],
    tx,
  );
  const quants = await rows(
    `SELECT q.*,l."warehouseId",lot."expirationDate" FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" LEFT JOIN "InventoryLot" lot ON lot.id=q."lotId" WHERE q."productId"=$1 AND q.owner='Company' AND l."locationType"='Internal' AND l.active AND q.quantity>q.reserved AND (lot."expirationDate" IS NULL OR lot."expirationDate">now()) ORDER BY ${strategy?.value === "FEFO" ? 'lot."expirationDate" NULLS LAST,' : ""} q.id FOR UPDATE OF q`,
    [productId],
    tx,
  );
  const allocations: { quant: (typeof quants)[number]; amount: number }[] = [];
  for (const q of quants) {
    const amount = Math.min(
      needed,
      round(Number(q.quantity) - Number(q.reserved)),
    );
    if (amount <= 0) continue;
    allocations.push({ quant: q, amount });
    needed = round(needed - amount);
    if (reserveReference) {
      await rows(
        `UPDATE "InventoryQuant" SET reserved=reserved+$1 WHERE id=$2`,
        [amount, q.id],
        tx,
      );
      await rows(
        `INSERT INTO "InventoryReservation" ("quantId",reference,quantity,status,"createdAt") VALUES ($1,$2,$3,'Active',now())`,
        [q.id, reserveReference, amount],
        tx,
      );
    }
    if (needed === 0) break;
  }
  if (needed > 0)
    throw new Error(
      `Insufficient available stock for product ${productId}; shortage ${needed}.`,
    );
  await syncProduct(tx, productId);
  return allocations;
}
export async function saveManufacturing(
  input: ManufacturingInput,
  actor: StockActor,
) {
  quantity(input.plannedQuantity, "Production quantity");
  if (
    !["Draft", "Planned", "Reserved", "In Progress", "Completed"].includes(
      input.status,
    )
  )
    throw new Error("Select a valid manufacturing status.");
  if (!input.materials.length || !input.operations.length)
    throw new Error("Add BOM components and routing operations.");
  for (const m of input.materials) {
    id(m.productId, "component");
    quantity(m.requiredQty, "Required quantity");
    quantity(m.reservedQty, "Reserved quantity", true);
    if (m.reservedQty > m.requiredQty)
      throw new Error("Reserved quantity cannot exceed required quantity.");
  }
  for (const op of input.operations) {
    if (!op.operationName.trim() || !op.workCenter.trim())
      throw new Error("Every operation needs a name and work center.");
    quantity(op.plannedDuration, "Duration", true);
  }
  if (
    new Set(input.materials.map((m) => m.productId)).size !==
    input.materials.length
  )
    throw new Error("Combine duplicate BOM component products into one line.");
  return transaction(async (tx) => {
    const [before] = input.id
      ? await rows(
          `SELECT * FROM "ManufacturingOrder" WHERE id=$1 FOR UPDATE`,
          [id(input.id)],
          tx,
        )
      : [];
    if (input.id && !before) throw new Error("Manufacturing order not found.");
    if (before?.managedFlow)
      throw new Error("Use the manufacturing workspace for controlled orders.");
    if (before?.status === "Completed")
      throw new Error(
        "Completed manufacturing orders cannot be edited or reset.",
      );
    const finishedId =
      before?.finishedProductId ||
      id(input.finishedProductId, "finished product");
    const [finished] = await rows(
      `SELECT * FROM "Product" WHERE id=$1 AND active AND "productType"='Finished Good'`,
      [finishedId],
      tx,
    );
    if (!finished) throw new Error("Select an active finished-goods product.");
    const components = await rows(
      `SELECT * FROM "Product" WHERE id=ANY($1::int[]) AND active AND "productType" IN ('Raw Material','Component')`,
      [input.materials.map((m) => m.productId)],
      tx,
    );
    if (components.length !== input.materials.length)
      throw new Error(
        "BOM components must be active raw materials or components.",
      );
    let mo = before;
    if (!mo) {
      const [bom] = await rows(
        `INSERT INTO "BomHeader" ("finishedProductId","bomReference","productionQuantity",version,status) VALUES ($1,$2,$3,'1','Active') RETURNING id`,
        [
          finishedId,
          input.bomReference || `BOM-${finished.productSku}`,
          input.plannedQuantity,
        ],
        tx,
      );
      const [routing] = await rows(
        `INSERT INTO "RoutingHeader" ("finishedProductId","routingReference",version,status) VALUES ($1,$2,'1','Active') RETURNING id`,
        [finishedId, input.routingReference || `RT-${finished.productSku}`],
        tx,
      );
      [mo] = await rows(
        `INSERT INTO "ManufacturingOrder" ("moNumber","finishedProductId","bomId","routingId","plannedQuantity",status,"createdAt") VALUES ($1,$2,$3,$4,$5,$6,now()) RETURNING *`,
        [
          `MO-${randomUUID().slice(0, 12).toUpperCase()}`,
          finishedId,
          bom.id,
          routing.id,
          input.plannedQuantity,
          input.status,
        ],
        tx,
      );
    } else {
      await releaseMo(tx, mo.id);
      await rows(
        `UPDATE "ManufacturingOrder" SET "plannedQuantity"=$1,status=$2 WHERE id=$3`,
        [input.plannedQuantity, input.status, mo.id],
        tx,
      );
      await rows(
        `UPDATE "BomHeader" SET "bomReference"=$1,"productionQuantity"=$2 WHERE id=$3`,
        [input.bomReference, input.plannedQuantity, mo.bomId],
        tx,
      );
      await rows(
        `UPDATE "RoutingHeader" SET "routingReference"=$1 WHERE id=$2`,
        [input.routingReference, mo.routingId],
        tx,
      );
      await rows(`DELETE FROM "MoMaterialLine" WHERE "moId"=$1`, [mo.id], tx);
      await rows(`DELETE FROM "BomLine" WHERE "bomId"=$1`, [mo.bomId], tx);
      await rows(`DELETE FROM "MoOperationLine" WHERE "moId"=$1`, [mo.id], tx);
      await rows(
        `DELETE FROM "RoutingOperation" WHERE "routingId"=$1`,
        [mo.routingId],
        tx,
      );
    }
    const consumeLines: MoveInput["lines"] = [];
    for (const m of input.materials) {
      const product = components.find((p) => p.id === m.productId)!;
      const [bomLine] = await rows(
        `INSERT INTO "BomLine" ("bomId","componentProductId",quantity,"uomId") VALUES ($1,$2,$3,$4) RETURNING id`,
        [mo.bomId, m.productId, m.requiredQty, product.uomId],
        tx,
      );
      await rows(
        `INSERT INTO "MoMaterialLine" ("moId","bomLineId","productId","requiredQuantity","reservedQuantity","consumedQuantity") VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          mo.id,
          bomLine.id,
          m.productId,
          m.requiredQty,
          input.status === "Completed" ? 0 : m.reservedQty,
          input.status === "Completed" ? m.requiredQty : 0,
        ],
        tx,
      );
      if (input.status === "Completed") {
        const allocated = await allocate(tx, m.productId, m.requiredQty);
        for (const { quant: q, amount } of allocated) {
          const [production] = await rows(
            `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Production' AND active ORDER BY id LIMIT 1`,
            [q.warehouseId],
            tx,
          );
          if (!production)
            throw new Error(
              "Configure a production location for the component warehouse.",
            );
          consumeLines.push({
            productId: m.productId,
            sourceId: q.locationId,
            destinationId: production.id,
            quantity: amount,
            lotId: q.lotId,
            packageId: q.packageId,
            owner: q.owner,
            unitCost: Number(product.cost),
          });
        }
      } else if (m.reservedQty > 0)
        await allocate(tx, m.productId, m.reservedQty, `MO:${mo.id}`);
    }
    for (const [index, op] of input.operations.entries()) {
      let [wc] = await rows(
        `SELECT id FROM "WorkCenter" WHERE "workCenterName"=$1 ORDER BY id LIMIT 1`,
        [op.workCenter],
        tx,
      );
      if (!wc)
        [wc] = await rows(
          `INSERT INTO "WorkCenter" ("workCenterName","costPerHour") VALUES ($1,0) RETURNING id`,
          [op.workCenter],
          tx,
        );
      const [routing] = await rows(
        `INSERT INTO "RoutingOperation" ("routingId","workCenterId","operationName",sequence,"expectedDuration") VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [
          mo.routingId,
          wc.id,
          op.operationName,
          op.sequence || (index + 1) * 10,
          op.plannedDuration,
        ],
        tx,
      );
      await rows(
        `INSERT INTO "MoOperationLine" ("moId","operationId","workCenterId","plannedDuration","actualDuration",status) VALUES ($1,$2,$3,$4,0,$5)`,
        [
          mo.id,
          routing.id,
          wc.id,
          op.plannedDuration,
          input.status === "Completed" ? "Completed" : op.status || "Pending",
        ],
        tx,
      );
    }
    if (input.status === "Completed") {
      const consumption = await createMove(
        tx,
        { type: "Consumption", origin: mo.moNumber, lines: consumeLines },
        actor,
      );
      await rows(
        `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
        [consumption.id],
        tx,
      );
      await postMove(tx, consumption.id, actor);
      let destination;
      if (input.destinationId)
        [destination] = await rows(
          `SELECT * FROM "StockLocation" WHERE id=$1 AND active AND "locationType"='Internal'`,
          [input.destinationId],
          tx,
        );
      else
        [destination] = await rows(
          `SELECT l.* FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE w."warehouseName"=$1 AND l."locationType"='Internal' AND l.active ORDER BY l.id LIMIT 1`,
          [finished.warehouseName],
          tx,
        );
      if (!destination)
        throw new Error(
          "Select a finished-goods destination location before completing production.",
        );
      const [production] = await rows(
        `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Production' AND active ORDER BY id LIMIT 1`,
        [destination.warehouseId],
        tx,
      );
      if (!production)
        throw new Error(
          "Configure a production location for the finished-goods warehouse.",
        );
      const lotIds = input.lotIds?.length ? input.lotIds : [undefined];
      if (
        finished.tracking === "Serial" &&
        lotIds.length !== input.plannedQuantity
      )
        throw new Error("Select one unique serial per produced unit.");
      const receipt = await createMove(
        tx,
        {
          type: "Production",
          origin: mo.moNumber,
          lines: lotIds.map((lotId) => ({
            productId: finishedId,
            sourceId: production.id,
            destinationId: destination.id,
            quantity:
              finished.tracking === "Serial"
                ? 1
                : input.plannedQuantity / lotIds.length,
            lotId,
            unitCost: Number(finished.cost),
          })),
        },
        actor,
      );
      await rows(
        `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
        [receipt.id],
        tx,
      );
      await postMove(tx, receipt.id, actor);
      await rows(
        `INSERT INTO "MoProduction" ("moId","quantityProduced","quantityRejected") VALUES ($1,$2,0)`,
        [mo.id, input.plannedQuantity],
        tx,
      );
    }
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      input.status === "Completed"
        ? "Completed"
        : before
          ? "Updated"
          : "Created",
      before,
      input,
    );
    return mo;
  });
}
export async function deleteManufacturing(moId: number, actor: StockActor) {
  return transaction(async (tx) => {
    const [mo] = await rows(
      `SELECT * FROM "ManufacturingOrder" WHERE id=$1 FOR UPDATE`,
      [id(moId)],
      tx,
    );
    if (!mo) throw new Error("Manufacturing order not found.");
    if (mo.managedFlow)
      throw new Error("Use the manufacturing workspace for controlled orders.");
    if (mo.status === "Completed")
      throw new Error("Completed orders must be preserved for traceability.");
    await releaseMo(tx, mo.id);
    await rows(`DELETE FROM "MoProduction" WHERE "moId"=$1`, [mo.id], tx);
    await rows(`DELETE FROM "MoMaterialLine" WHERE "moId"=$1`, [mo.id], tx);
    await rows(`DELETE FROM "MoOperationLine" WHERE "moId"=$1`, [mo.id], tx);
    await rows(`DELETE FROM "ManufacturingOrder" WHERE id=$1`, [mo.id], tx);
    await rows(`DELETE FROM "BomLine" WHERE "bomId"=$1`, [mo.bomId], tx);
    await rows(`DELETE FROM "BomHeader" WHERE id=$1`, [mo.bomId], tx);
    await rows(
      `DELETE FROM "RoutingOperation" WHERE "routingId"=$1`,
      [mo.routingId],
      tx,
    );
    await rows(`DELETE FROM "RoutingHeader" WHERE id=$1`, [mo.routingId], tx);
    await event(tx, actor, "ManufacturingOrder", mo.id, "Deleted", mo, null);
  });
}
