import "server-only";
import { randomUUID } from "node:crypto";
import { rows, transaction, type Tx } from "@/lib/stock/db";
import { id, round } from "@/lib/stock/domain";
import { event, syncProduct } from "@/lib/stock/ledger";
import { companyAccess, orderAccess } from "./access";
import { unitQuantity, notify } from "./masters";
import { permit, finite, validDate, type ProductionActor } from "./domain";
export async function releaseReservations(tx: Tx, moId: number) {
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
  await rows(
    `UPDATE "MoMaterialLine" SET "reservedQuantity"=0 WHERE "moId"=$1`,
    [moId],
    tx,
  );
}
export async function availableQuants(
  tx: Tx,
  mo: Record<string, unknown>,
  productId: number,
) {
  return rows(
    `SELECT q.* FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" LEFT JOIN "InventoryLot" lot ON lot.id=q."lotId" WHERE q."productId"=$1 AND q."locationId"=$2 AND w."companyId"=$3 AND l.active AND w.status='Active' AND q.owner='Company' AND q.quantity>q.reserved AND (lot.id IS NULL OR lot.active AND (lot."expirationDate" IS NULL OR lot."expirationDate">now())) ORDER BY lot."expirationDate" NULLS LAST,q.id FOR UPDATE OF q`,
    [productId, mo.sourceLocationId, mo.companyId],
    tx,
  );
}
export async function reserveOrder(
  tx: Tx,
  moId: number,
  actor: ProductionActor,
) {
  const mo = await orderAccess(actor, moId, tx);
  if (!["Confirmed", "Planned", "In Progress"].includes(mo.status))
    throw new Error("Confirm an open manufacturing order before reserving.");
  await releaseReservations(tx, moId);
  const lines = await rows(
    `SELECT * FROM "MoMaterialLine" WHERE "moId"=$1 ORDER BY "productId"`,
    [moId],
    tx,
  );
  let totalShort = 0;
  for (const line of lines) {
    let needed = round(
      Number(line.requiredQuantity) - Number(line.consumedQuantity),
    );
    let held = 0;
    for (const q of await availableQuants(tx, mo, line.productId)) {
      const amount = Math.min(
        needed,
        round(Number(q.quantity) - Number(q.reserved)),
      );
      if (amount > 0) {
        await rows(
          `UPDATE "InventoryQuant" SET reserved=reserved+$1 WHERE id=$2`,
          [amount, q.id],
          tx,
        );
        await rows(
          `INSERT INTO "InventoryReservation" ("quantId",reference,quantity,status,"createdAt") VALUES ($1,$2,$3,'Active',now())`,
          [q.id, `MO:${moId}`, amount],
          tx,
        );
        needed = round(needed - amount);
        held = round(held + amount);
      }
      if (!needed) break;
    }
    totalShort += needed;
    await rows(
      `UPDATE "MoMaterialLine" SET "reservedQuantity"=$1 WHERE id=$2`,
      [held, line.id],
      tx,
    );
    await syncProduct(tx, line.productId);
  }
  if (totalShort > 0)
    await notify(
      tx,
      mo.companyId,
      `SHORT:${moId}:${randomUUID()}`,
      "Material shortage",
      `Order ${mo.moNumber} has unreserved component requirements.`,
      "ManufacturingOrder",
      moId,
      mo.responsibleId,
    );
  await event(
    tx,
    actor,
    "ManufacturingOrder",
    moId,
    "Materials reserved",
    null,
    { shortage: totalShort },
  );
  return totalShort;
}
async function snapshotBom(
  tx: Tx,
  bomId: number,
  amount: number,
  companyId: number,
  ancestry = new Set<number>(),
): Promise<{
  materials: { productId: number; quantity: number; uomId: number }[];
  tree: unknown;
}> {
  if (ancestry.has(bomId)) throw new Error("Circular BOM dependency detected.");
  const path = new Set(ancestry).add(bomId);
  const [bom] = await rows(
    `SELECT b.*,p."uomId" AS "productUomId" FROM "BomHeader" b JOIN "Product" p ON p.id=b."finishedProductId" WHERE b.id=$1 AND b.active AND b.status IN ('Approved','Active') AND b."companyId"=$2 AND (b."effectiveFrom" IS NULL OR b."effectiveFrom"<=now()) AND (b."effectiveTo" IS NULL OR b."effectiveTo">=now())`,
    [bomId, companyId],
    tx,
  );
  if (!bom)
    throw new Error("Select an effective, approved BOM for the company.");
  const output = await unitQuantity(
    tx,
    bom.finishedProductId,
    Number(bom.productionQuantity),
    bom.uomId || bom.productUomId,
  );
  const factor = amount / output;
  const lines = await rows(
    `SELECT l.*,p."canBeComponent",p."productName" FROM "BomLine" l JOIN "Product" p ON p.id=l."componentProductId" WHERE l."bomId"=$1 ORDER BY l.id`,
    [bom.id],
    tx,
  );
  if (!lines.length) throw new Error("The approved BOM has no components.");
  const materials: { productId: number; quantity: number; uomId: number }[] =
    [];
  const children: unknown[] = [];
  for (const line of lines) {
    if (!line.canBeComponent)
      throw new Error(`${line.productName} is not eligible as a component.`);
    const qty = await unitQuantity(
      tx,
      line.componentProductId,
      round(
        Number(line.quantity) * factor * (1 + Number(line.scrapPercent) / 100),
      ),
      line.uomId,
    );
    if (line.childBomId) {
      const child = await snapshotBom(
        tx,
        line.childBomId,
        qty,
        companyId,
        path,
      );
      materials.push(...child.materials);
      children.push(child.tree);
    } else {
      const [product] = await rows(
        `SELECT "uomId" FROM "Product" WHERE id=$1`,
        [line.componentProductId],
        tx,
      );
      materials.push({
        productId: line.componentProductId,
        quantity: qty,
        uomId: product.uomId,
      });
    }
  }
  const merged = new Map<
    number,
    { productId: number; quantity: number; uomId: number }
  >();
  for (const m of materials) {
    const old = merged.get(m.productId);
    merged.set(m.productId, {
      ...m,
      quantity: round((old?.quantity || 0) + m.quantity),
    });
  }
  return { materials: [...merged.values()], tree: { bom, lines, children } };
}
export async function createOrder(
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.manage");
  if (input.parentOrderId)
    throw new Error(
      "Create linked backorders through the controlled close workflow.",
    );
  return transaction(async (tx) => {
    if (
      !actor.grants.includes("manufacturing.cost") &&
      (Number(input.overheadBudget || 0) !== 0 ||
        Number(input.subcontractCost || 0) !== 0)
    )
      throw new Error("Cost permission is required to set budgets.");
    const company = await companyAccess(actor, input.companyId, tx);
    const bomId = id(input.bomId, "approved BOM"),
      routingId = id(input.routingId, "approved routing"),
      qty = finite(input.quantity, "Production quantity");
    const [bom] = await rows(
      `SELECT * FROM "BomHeader" WHERE id=$1 AND "companyId"=$2 AND active AND status IN ('Approved','Active')`,
      [bomId, company.id],
      tx,
    );
    const [routing] = await rows(
      `SELECT * FROM "RoutingHeader" WHERE id=$1 AND "companyId"=$2 AND active AND status IN ('Approved','Active')`,
      [routingId, company.id],
      tx,
    );
    if (!bom || !routing || bom.finishedProductId !== routing.finishedProductId)
      throw new Error("Select matching approved BOM and routing revisions.");
    const [product] = await rows(
      `SELECT * FROM "Product" WHERE id=$1 AND active AND ("canManufacture" OR "productType" IN ('Finished Good','Semi-Finished Product'))`,
      [bom.finishedProductId],
      tx,
    );
    if (!product)
      throw new Error("The product is not eligible for manufacturing.");
    const locationKeys = [
      "sourceLocationId",
      "productionLocationId",
      "destinationLocationId",
      "scrapLocationId",
    ] as const;
    const locations: Record<string, number> = {};
    for (const key of locationKeys) {
      const locId = id(input[key], key);
      const [loc] = await rows(
        `SELECT l.*,w."companyId",w.status AS "warehouseStatus" FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE l.id=$1`,
        [locId],
        tx,
      );
      if (
        !loc?.active ||
        loc.warehouseStatus !== "Active" ||
        loc.companyId !== company.id
      )
        throw new Error(
          "All production locations must be active and belong to the selected company.",
        );
      const allowed =
        key === "sourceLocationId"
          ? ["Internal", "Transit"]
          : key === "productionLocationId"
            ? ["Production"]
            : key === "destinationLocationId"
              ? ["Internal"]
              : ["Inventory Loss"];
      if (!allowed.includes(loc.locationType))
        throw new Error(`Invalid ${key}.`);
      locations[key] = locId;
    }
    const [destination] = await rows(
      `SELECT l.*,w."warehouseCode" FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE l.id=$1`,
      [locations.destinationLocationId],
      tx,
    );
    const code = `${destination.warehouseCode}/PRODUCTION-HOLD`;
    await rows(
      `INSERT INTO "StockLocation" ("warehouseId","locationName",code,"locationType") VALUES ($1,$2,$3,'Production') ON CONFLICT (code) DO NOTHING`,
      [
        destination.warehouseId,
        `${destination.warehouseCode} / Production quality hold`,
        code,
      ],
      tx,
    );
    const [hold] = await rows(
      `SELECT id FROM "StockLocation" WHERE code=$1`,
      [code],
      tx,
    );
    const scheduled = validDate(input.scheduledStart, "Scheduled start"),
      deadline = input.deadline ? validDate(input.deadline, "Deadline") : null;
    if (deadline && deadline < scheduled)
      throw new Error("Deadline cannot precede scheduled start.");
    const priority = String(input.priority || "Normal");
    if (!["Low", "Normal", "High", "Urgent"].includes(priority))
      throw new Error("Invalid priority.");
    const responsible = input.responsibleId
      ? id(input.responsibleId)
      : actor.id;
    const [user] = await rows(
      `SELECT id FROM "User" WHERE id=$1`,
      [responsible],
      tx,
    );
    if (!user) throw new Error("Responsible user not found.");
    const explosion = await snapshotBom(tx, bomId, qty, company.id);
    const operations = await rows(
      `SELECT o.*,w.status AS "centerStatus",w."companyId" AS "centerCompany",w."calendarId",w.efficiency,w."costPerHour",w."labourPerHour",w."machinePerHour" FROM "RoutingOperation" o JOIN "WorkCenter" w ON w.id=o."workCenterId" WHERE o."routingId"=$1 ORDER BY o.sequence`,
      [routing.id],
      tx,
    );
    if (
      !operations.length ||
      operations.some(
        (o) =>
          o.centerStatus !== "Active" ||
          o.centerCompany !== company.id ||
          !o.calendarId,
      )
    )
      throw new Error(
        "Configure active work centers and calendars for every routing operation.",
      );
    const baseOutput = await unitQuantity(
      tx,
      product.id,
      Number(bom.productionQuantity),
      bom.uomId || product.uomId,
    );
    const factor = qty / baseOutput;
    const byproducts = await rows(
      `SELECT b.*,p."uomId" AS "productUomId" FROM "BomByproduct" b JOIN "Product" p ON p.id=b."productId" WHERE b."bomId"=$1`,
      [bomId],
      tx,
    );
    const expectedByproducts = [];
    for (const b of byproducts)
      expectedByproducts.push({
        ...b,
        quantity: await unitQuantity(
          tx,
          b.productId,
          round(Number(b.quantity) * factor),
          b.uomId,
        ),
      });
    const reference = `MO-${randomUUID().slice(0, 12).toUpperCase()}`;
    const [snapshot] = await rows(
      `INSERT INTO "BomHeader" ("finishedProductId","bomReference","productionQuantity",version,status,"companyId","uomId","consumptionPolicy") VALUES ($1,$2,$3,$4,'Snapshot',$5,$6,$7) RETURNING id`,
      [
        product.id,
        `SNAP-${reference}`,
        qty,
        bom.version,
        company.id,
        product.uomId,
        bom.consumptionPolicy,
      ],
      tx,
    );
    const [routeSnapshot] = await rows(
      `INSERT INTO "RoutingHeader" ("finishedProductId","routingReference",version,status,"companyId") VALUES ($1,$2,$3,'Snapshot',$4) RETURNING id`,
      [product.id, `SNAP-${reference}`, routing.version, company.id],
      tx,
    );
    const [mo] = await rows(
      `INSERT INTO "ManufacturingOrder" ("moNumber","finishedProductId","bomId","routingId","plannedQuantity",status,"managedFlow","companyId","masterBomId","masterRoutingId","parentOrderId","responsibleId","scheduledStart",deadline,priority,origin,"sourceLocationId","productionLocationId","destinationLocationId","holdLocationId","scrapLocationId","approvedSnapshot","consumptionPolicy","overproductionPercent","overheadBudget","subcontractCost","createdAt") VALUES ($1,$2,$3,$4,$5,'Draft',true,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,now()) RETURNING *`,
      [
        reference,
        product.id,
        snapshot.id,
        routeSnapshot.id,
        qty,
        company.id,
        bomId,
        routingId,
        input.parentOrderId || null,
        responsible,
        scheduled,
        deadline,
        priority,
        String(input.origin || ""),
        locations.sourceLocationId,
        locations.productionLocationId,
        locations.destinationLocationId,
        hold.id,
        locations.scrapLocationId,
        JSON.stringify({
          bom: explosion.tree,
          routing,
          operations,
          byproducts: expectedByproducts,
        }),
        bom.consumptionPolicy,
        finite(
          input.overproductionPercent ?? 0,
          "Overproduction tolerance",
          true,
        ),
        finite(input.overheadBudget ?? 0, "Overhead budget", true),
        finite(input.subcontractCost ?? 0, "Subcontract cost", true),
      ],
      tx,
    );
    for (const m of explosion.materials) {
      const [line] = await rows(
        `INSERT INTO "BomLine" ("bomId","componentProductId",quantity,"uomId") VALUES ($1,$2,$3,$4) RETURNING id`,
        [snapshot.id, m.productId, m.quantity, m.uomId],
        tx,
      );
      await rows(
        `INSERT INTO "MoMaterialLine" ("moId","bomLineId","productId","requiredQuantity","reservedQuantity","consumedQuantity") VALUES ($1,$2,$3,$4,0,0)`,
        [mo.id, line.id, m.productId, m.quantity],
        tx,
      );
    }
    for (const op of operations) {
      const minutes = round(
        (Number(op.expectedDuration) * factor * 100) / Number(op.efficiency) +
          Number(op.setupMinutes) +
          Number(op.cleanupMinutes),
      );
      const [snapshotOp] = await rows(
        `INSERT INTO "RoutingOperation" ("routingId","workCenterId","operationName",sequence,"expectedDuration",dependencies,instructions,"worksheetId","qualityRequired") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [
          routeSnapshot.id,
          op.workCenterId,
          op.operationName,
          op.sequence,
          minutes,
          op.dependencies,
          op.instructions,
          op.worksheetId,
          op.qualityRequired,
        ],
        tx,
      );
      await rows(
        `INSERT INTO "MoOperationLine" ("moId","operationId","workCenterId","plannedDuration","actualDuration",status) VALUES ($1,$2,$3,$4,0,'Pending')`,
        [mo.id, snapshotOp.id, op.workCenterId, minutes / 60],
        tx,
      );
    }
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      "Created from approved revisions",
      null,
      {
        reference,
        masterBomId: bomId,
        masterRoutingId: routingId,
        quantity: qty,
        snapshot: explosion.tree,
      },
    );
    return mo;
  });
}
export async function generateChecks(
  tx: Tx,
  moId: number,
  workOrderId?: number,
) {
  const [mo] = await rows(
    `SELECT m.*,p."categoryId" FROM "ManufacturingOrder" m JOIN "Product" p ON p.id=m."finishedProductId" WHERE m.id=$1`,
    [moId],
    tx,
  );
  const [wo] = workOrderId
    ? await rows(
        `SELECT * FROM "ProductionWorkOrder" WHERE id=$1`,
        [workOrderId],
        tx,
      )
    : [];
  const points = await rows(
    `SELECT * FROM "ProductionQualityPoint" WHERE "companyId"=$1 AND active AND ("productId" IS NULL OR "productId"=$2) AND ("categoryId" IS NULL OR "categoryId"=$3) AND ($4::int IS NULL AND frequency IN ('On Manufacturing Order Completion','During Manufacturing') OR $4::int IS NOT NULL AND frequency='On Operation Completion' AND ("workCenterId" IS NULL OR "workCenterId"=$5) AND ("operationSequence" IS NULL OR "operationSequence"=$6))`,
    [
      mo.companyId,
      mo.finishedProductId,
      mo.categoryId,
      workOrderId || null,
      wo?.workCenterId || null,
      wo?.sequence || null,
    ],
    tx,
  );
  if (wo?.qualityRequired && !points.length)
    points.push({
      id: null,
      name: `${wo.name} inspection`,
      type: "Pass/Fail",
      required: true,
      checklist: "[]",
    });
  for (const point of points) {
    const [already] = await rows(
      `SELECT id FROM "ProductionQualityCheck" WHERE "moId"=$1 AND "workOrderId" IS NOT DISTINCT FROM $2 AND "pointId" IS NOT DISTINCT FROM $3`,
      [moId, workOrderId || null, point.id],
      tx,
    );
    if (already) continue;
    await rows(
      `INSERT INTO "ProductionQualityCheck" (reference,"pointId","moId","workOrderId",type,name,minimum,maximum,instructions,checklist,required,result,"createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Pending',now())`,
      [
        `QC-${randomUUID().slice(0, 12)}`,
        point.id,
        moId,
        workOrderId || null,
        point.type,
        point.name,
        point.minimum ?? null,
        point.maximum ?? null,
        point.instructions || null,
        point.checklist || "[]",
        point.required,
      ],
      tx,
    );
  }
}
export async function qualityPassed(
  tx: Tx,
  moId: number,
  workOrderId?: number,
) {
  const [blocking] = await rows(
    `SELECT id FROM "ProductionQualityCheck" q WHERE q."moId"=$1 AND ($2::int IS NULL OR q."workOrderId"=$2) AND q.required AND q.result<>'Pass' AND NOT EXISTS (SELECT 1 FROM "ProductionQualityCheck" newer WHERE newer."previousCheckId"=q.id) LIMIT 1`,
    [moId, workOrderId || null],
    tx,
  );
  return !blocking;
}
export async function orderAction(
  orderId: number,
  action: string,
  actor: ProductionActor,
) {
  permit(
    actor,
    action === "confirm"
      ? "manufacturing.confirm"
      : action === "cancel"
        ? "manufacturing.cancel"
        : action === "start"
          ? "manufacturing.execute"
          : "manufacturing.manage",
  );
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, orderId, tx);
    if (["Done", "Cancelled"].includes(mo.status))
      throw new Error("Closed orders are immutable.");
    if (action === "confirm") {
      if (mo.status !== "Draft")
        throw new Error("Only draft orders can be confirmed.");
      const operations = await rows(
        `SELECT o.*,w."costPerHour",w."labourPerHour",w."machinePerHour" FROM "RoutingOperation" o JOIN "WorkCenter" w ON w.id=o."workCenterId" WHERE o."routingId"=$1 ORDER BY o.sequence`,
        [mo.routingId],
        tx,
      );
      for (const op of operations) {
        const frozen = JSON.parse(mo.approvedSnapshot).operations.find(
          (source: { sequence: number }) => source.sequence === op.sequence,
        );
        if (frozen) {
          op.costPerHour = frozen.costPerHour;
          op.labourPerHour = frozen.labourPerHour;
          op.machinePerHour = frozen.machinePerHour;
        }
        const [wo] = await rows(
          `INSERT INTO "ProductionWorkOrder" (reference,"moId","workCenterId","assignedId",sequence,name,dependencies,instructions,"worksheetId","qualityRequired","plannedMinutes","centerRate","labourRate","machineRate",status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'Pending') RETURNING id`,
          [
            `WO-${randomUUID().slice(0, 12)}`,
            mo.id,
            op.workCenterId,
            mo.responsibleId,
            op.sequence,
            op.operationName,
            op.dependencies,
            op.instructions,
            op.worksheetId,
            op.qualityRequired,
            op.expectedDuration,
            op.costPerHour,
            op.labourPerHour,
            op.machinePerHour,
          ],
          tx,
        );
        await generateChecks(tx, mo.id, wo.id);
        await notify(
          tx,
          mo.companyId,
          `ASSIGN:${wo.id}`,
          "Work order assigned",
          `${mo.moNumber}: ${op.operationName}`,
          "ProductionWorkOrder",
          wo.id,
          mo.responsibleId,
        );
      }
      await rows(
        `UPDATE "ManufacturingOrder" SET status='Confirmed' WHERE id=$1`,
        [mo.id],
        tx,
      );
      await generateChecks(tx, mo.id);
      await reserveOrder(tx, mo.id, actor);
      await notify(
        tx,
        mo.companyId,
        `CONFIRM:${mo.id}`,
        "Manufacturing order confirmed",
        mo.moNumber,
        "ManufacturingOrder",
        mo.id,
        mo.responsibleId,
      );
    } else if (action === "reserve") await reserveOrder(tx, mo.id, actor);
    else if (action === "unreserve") {
      if (mo.status === "In Progress")
        throw new Error(
          "Cannot release an order's materials during execution.",
        );
      await releaseReservations(tx, mo.id);
    } else if (action === "start") {
      if (
        !actor.grants.includes("manufacturing.assigned_all") &&
        mo.responsibleId !== actor.id
      )
        throw new Error("Only the responsible operator can start this order.");
      if (!["Confirmed", "Planned"].includes(mo.status))
        throw new Error("Confirm or plan the order before starting.");
      const shortage = await reserveOrder(tx, mo.id, actor);
      if (shortage > 0)
        throw new Error(
          "Material shortages must be resolved before starting production.",
        );
      await rows(
        `UPDATE "ManufacturingOrder" SET status='In Progress' WHERE id=$1`,
        [mo.id],
        tx,
      );
    } else if (action === "cancel") {
      const [production] = await rows(
        `SELECT id FROM "ProductionRecord" WHERE "moId"=$1 LIMIT 1`,
        [mo.id],
        tx,
      );
      if (production)
        throw new Error(
          "Production was recorded. Close the partial order and create a backorder instead of cancelling its history.",
        );
      const { stopClock } = await import("./work");
      for (const wo of await rows(
        `SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1`,
        [mo.id],
        tx,
      ))
        await stopClock(tx, wo.id);
      await releaseReservations(tx, mo.id);
      await rows(
        `UPDATE "ProductionWorkOrder" SET status='Cancelled',"runningSince"=null WHERE "moId"=$1`,
        [mo.id],
        tx,
      );
      await rows(
        `DELETE FROM "ProductionScheduleSlot" WHERE "workOrderId" IN (SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1)`,
        [mo.id],
        tx,
      );
      await rows(
        `UPDATE "ManufacturingOrder" SET status='Cancelled' WHERE id=$1`,
        [mo.id],
        tx,
      );
    } else throw new Error("Unsupported order transition.");
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      action,
      mo.status,
      null,
    );
    return mo;
  });
}
// Backorders retain the approved source snapshot even after a master is superseded.
export async function backorderFromSnapshot(
  tx: Tx,
  parent: Record<string, unknown>,
  amount: number,
  actor: ProductionActor,
) {
  const ratio = amount / Number(parent.plannedQuantity),
    reference = `MO-${randomUUID().slice(0, 12).toUpperCase()}`;
  const [bom] = await rows(
    `INSERT INTO "BomHeader" ("finishedProductId","bomReference","productionQuantity",version,status,"companyId","uomId","consumptionPolicy") SELECT "finishedProductId",$1,$2,version,'Snapshot',"companyId","uomId","consumptionPolicy" FROM "BomHeader" WHERE id=$3 RETURNING id`,
    [`SNAP-${reference}`, amount, parent.bomId],
    tx,
  );
  const [routing] = await rows(
    `INSERT INTO "RoutingHeader" ("finishedProductId","routingReference",version,status,"companyId") SELECT "finishedProductId",$1,version,'Snapshot',"companyId" FROM "RoutingHeader" WHERE id=$2 RETURNING id`,
    [`SNAP-${reference}`, parent.routingId],
    tx,
  );
  const snapshot = JSON.parse(String(parent.approvedSnapshot));
  snapshot.byproducts = (snapshot.byproducts || []).map(
    (b: Record<string, unknown>) => ({
      ...b,
      quantity: round(Number(b.quantity) * ratio),
    }),
  );
  const [order] = await rows(
    `INSERT INTO "ManufacturingOrder" ("moNumber","finishedProductId","bomId","routingId","plannedQuantity",status,"managedFlow","companyId","masterBomId","masterRoutingId","parentOrderId","responsibleId","scheduledStart",priority,origin,"sourceLocationId","productionLocationId","destinationLocationId","holdLocationId","scrapLocationId","approvedSnapshot","consumptionPolicy","overproductionPercent","overheadBudget","subcontractCost","createdAt") VALUES ($1,$2,$3,$4,$5,'Draft',true,$6,$7,$8,$9,$10,now(),$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,0,0,now()) RETURNING *`,
    [
      reference,
      parent.finishedProductId,
      bom.id,
      routing.id,
      amount,
      parent.companyId,
      parent.masterBomId,
      parent.masterRoutingId,
      parent.id,
      parent.responsibleId,
      parent.priority,
      `Backorder of ${parent.moNumber}`,
      parent.sourceLocationId,
      parent.productionLocationId,
      parent.destinationLocationId,
      parent.holdLocationId,
      parent.scrapLocationId,
      JSON.stringify(snapshot),
      parent.consumptionPolicy,
      parent.overproductionPercent,
    ],
    tx,
  );
  for (const line of await rows(
    `SELECT l.*,b."uomId" FROM "MoMaterialLine" l JOIN "BomLine" b ON b.id=l."bomLineId" WHERE l."moId"=$1`,
    [parent.id],
    tx,
  )) {
    const required = round(Number(line.requiredQuantity) * ratio);
    const [component] = await rows(
      `INSERT INTO "BomLine" ("bomId","componentProductId",quantity,"uomId") VALUES ($1,$2,$3,$4) RETURNING id`,
      [bom.id, line.productId, required, line.uomId],
      tx,
    );
    await rows(
      `INSERT INTO "MoMaterialLine" ("moId","bomLineId","productId","requiredQuantity","reservedQuantity","consumedQuantity") VALUES ($1,$2,$3,$4,0,0)`,
      [order.id, component.id, line.productId, required],
      tx,
    );
  }
  for (const op of await rows(
    `SELECT * FROM "RoutingOperation" WHERE "routingId"=$1 ORDER BY sequence`,
    [parent.routingId],
    tx,
  )) {
    const minutes = round(Number(op.expectedDuration) * ratio);
    const [operation] = await rows(
      `INSERT INTO "RoutingOperation" ("routingId","workCenterId","operationName",sequence,"expectedDuration",dependencies,instructions,"worksheetId","qualityRequired") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        routing.id,
        op.workCenterId,
        op.operationName,
        op.sequence,
        minutes,
        op.dependencies,
        op.instructions,
        op.worksheetId,
        op.qualityRequired,
      ],
      tx,
    );
    await rows(
      `INSERT INTO "MoOperationLine" ("moId","operationId","workCenterId","plannedDuration","actualDuration",status) VALUES ($1,$2,$3,$4,0,'Pending')`,
      [order.id, operation.id, op.workCenterId, minutes / 60],
      tx,
    );
  }
  await event(
    tx,
    actor,
    "ManufacturingOrder",
    order.id,
    "Backorder from preserved snapshot",
    null,
    { parentOrderId: parent.id, quantity: amount },
  );
  return order;
}
export async function editDraftOrder(
  orderId: number,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.manage");
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, orderId, tx);
    if (mo.status !== "Draft")
      throw new Error("Only draft order details can be edited.");
    const amount = finite(input.quantity, "Production quantity"),
      ratio = amount / Number(mo.plannedQuantity),
      start = validDate(input.scheduledStart, "Scheduled start"),
      deadline = input.deadline ? validDate(input.deadline, "Deadline") : null;
    if (deadline && deadline < start)
      throw new Error("Deadline must follow the scheduled start.");
    const responsible = id(input.responsibleId, "Responsible operator");
    if (
      !(await rows(`SELECT id FROM "User" WHERE id=$1`, [responsible], tx))
        .length
    )
      throw new Error("Responsible operator not found.");
    const priority = String(input.priority || mo.priority);
    if (!["Low", "Normal", "High", "Urgent"].includes(priority))
      throw new Error("Invalid priority.");
    const tolerance = finite(
      input.overproductionPercent ?? mo.overproductionPercent,
      "Overproduction tolerance",
      true,
    );
    const overhead = finite(
        input.overheadBudget ?? mo.overheadBudget,
        "Overhead budget",
        true,
      ),
      subcontract = finite(
        input.subcontractCost ?? mo.subcontractCost,
        "Subcontract cost",
        true,
      );
    if (
      !actor.grants.includes("manufacturing.cost") &&
      (overhead !== Number(mo.overheadBudget) ||
        subcontract !== Number(mo.subcontractCost))
    )
      throw new Error("Cost permission is required to change budgets.");
    const snapshot = JSON.parse(mo.approvedSnapshot);
    snapshot.byproducts = (snapshot.byproducts || []).map(
      (b: Record<string, unknown>) => ({
        ...b,
        quantity: round(Number(b.quantity) * ratio),
      }),
    );
    await rows(
      `UPDATE "BomHeader" SET "productionQuantity"=$1 WHERE id=$2`,
      [amount, mo.bomId],
      tx,
    );
    await rows(
      `UPDATE "BomLine" SET quantity=quantity*$1 WHERE "bomId"=$2`,
      [ratio, mo.bomId],
      tx,
    );
    await rows(
      `UPDATE "MoMaterialLine" SET "requiredQuantity"="requiredQuantity"*$1 WHERE "moId"=$2`,
      [ratio, mo.id],
      tx,
    );
    for (const op of await rows(
      `SELECT * FROM "RoutingOperation" WHERE "routingId"=$1`,
      [mo.routingId],
      tx,
    )) {
      const source = snapshot.operations.find(
        (o: { sequence: number }) => o.sequence === op.sequence,
      );
      const fixed =
        Number(source?.setupMinutes || 0) + Number(source?.cleanupMinutes || 0);
      const minutes = round(
        (Number(op.expectedDuration) - fixed) * ratio + fixed,
      );
      await rows(
        `UPDATE "RoutingOperation" SET "expectedDuration"=$1 WHERE id=$2`,
        [minutes, op.id],
        tx,
      );
      await rows(
        `UPDATE "MoOperationLine" SET "plannedDuration"=$1 WHERE "moId"=$2 AND "operationId"=$3`,
        [minutes / 60, mo.id, op.id],
        tx,
      );
    }
    await rows(
      `UPDATE "ManufacturingOrder" SET "plannedQuantity"=$1,"responsibleId"=$2,"scheduledStart"=$3,deadline=$4,priority=$5,"overproductionPercent"=$6,"overheadBudget"=$7,"subcontractCost"=$8,"approvedSnapshot"=$9 WHERE id=$10`,
      [
        amount,
        responsible,
        start,
        deadline,
        priority,
        tolerance,
        overhead,
        subcontract,
        JSON.stringify(snapshot),
        mo.id,
      ],
      tx,
    );
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      "Draft details updated",
      mo,
      { quantity: amount, start, deadline, responsibleId: responsible },
    );
    return mo;
  });
}
