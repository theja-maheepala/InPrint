import "server-only";
import { hasProductionAuthority } from "./production-authority";
import { randomUUID } from "node:crypto";
import { rows, transaction, type Tx } from "./db";
import {
  quantity,
  id,
  round,
  OPERATION_TYPES,
  type MoveInput,
  type StockActor,
  type OperationType,
} from "./domain";

export async function event(
  tx: Tx,
  actor: StockActor,
  entity: string,
  entityId: number,
  action: string,
  before: unknown,
  after: unknown,
) {
  await rows(
    `INSERT INTO "InventoryEvent" (entity,"entityId",action,"actorId","actorName","before","after","createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,now())`,
    [
      entity,
      entityId,
      action,
      actor.id,
      actor.name || actor.email,
      before == null ? null : JSON.stringify(before),
      after == null ? null : JSON.stringify(after),
    ],
    tx,
  );
}
export async function defaults(tx: Tx, warehouseId: number) {
  const [wh] = await rows(
    `SELECT * FROM "Warehouse" WHERE id=$1`,
    [warehouseId],
    tx,
  );
  if (!wh) throw new Error("Warehouse not found.");
  for (const [suffix, name, type] of [
    ["STOCK", "Stock", "Internal"],
    ["INPUT", "Input", "Internal"],
    ["QC", "Quality control", "Internal"],
    ["OUTPUT", "Output", "Internal"],
    ["VENDOR", "Vendors", "Vendor"],
    ["CUSTOMER", "Customers", "Customer"],
    ["PRODUCTION", "Production", "Production"],
    ["LOSS", "Inventory loss / scrap", "Inventory Loss"],
    ["TRANSIT", "Transit", "Transit"],
  ]) {
    await rows(
      `INSERT INTO "StockLocation" ("warehouseId","locationName",code,"locationType") VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
      [
        warehouseId,
        `${wh.warehouseName} / ${name}`,
        `${wh.warehouseCode}/${suffix}`,
        type,
      ],
      tx,
    );
  }
}
function inputPackagingInvalid(
  line: MoveInput["lines"][number],
  type: OperationType,
) {
  return (
    type !== "Packaging" ||
    (line.destinationPackageId ?? line.packageId ?? 0) === (line.packageId || 0)
  );
}
export async function getQuant(
  tx: Tx,
  line: {
    productId: number;
    lotId?: number | null;
    packageId?: number | null;
    owner?: string;
  },
  locationId: number,
) {
  const values = [
    line.productId,
    locationId,
    line.lotId || 0,
    line.packageId || 0,
    line.owner || "Company",
  ];
  await rows(
    `INSERT INTO "InventoryQuant" ("productId","locationId","lotId","packageId",owner,quantity,reserved) VALUES ($1,$2,$3,$4,$5,0,0) ON CONFLICT ("productId","locationId","lotId","packageId",owner) DO NOTHING`,
    values,
    tx,
  );
  return (
    await rows(
      `SELECT * FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2 AND "lotId"=$3 AND "packageId"=$4 AND owner=$5 FOR UPDATE`,
      values,
      tx,
    )
  )[0];
}
export async function syncProduct(tx: Tx, productId: number) {
  await rows(
    `UPDATE "Product" SET "onHand"=s.qty,reserved=s.res FROM (SELECT coalesce(sum(q.quantity),0) qty,coalesce(sum(q.reserved),0) res FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q."productId"=$1 AND l."locationType" IN ('Internal','Transit')) s WHERE id=$1`,
    [productId],
    tx,
  );
}
async function checkLine(
  tx: Tx,
  line: MoveInput["lines"][number],
  type: OperationType,
  posting = false,
) {
  id(line.productId, "product");
  id(line.sourceId, "source location");
  id(line.destinationId, "destination location");
  quantity(line.quantity, "Quantity");
  if (line.plannedQuantity !== undefined)
    quantity(line.plannedQuantity, "Planned quantity");
  quantity(line.unitCost ?? 0, "Unit cost", true);
  if (line.sourceId === line.destinationId && inputPackagingInvalid(line, type))
    throw new Error("Source and destination cannot be identical.");
  const [product] = await rows(
    `SELECT p.*,c."costingMethod",c."valuationMethod" FROM "Product" p LEFT JOIN "ProductCategory" c ON c.id=p."categoryId" WHERE p.id=$1`,
    [line.productId],
    tx,
  );
  if (!product?.active || product.goodsType === "Service")
    throw new Error("Select an active goods product.");
  const locations = await rows(
    `SELECT l.*,w.status FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE l.id=ANY($1::int[])`,
    [[line.sourceId, line.destinationId]],
    tx,
  );
  const source = locations.find((l) => l.id === line.sourceId),
    destination = locations.find((l) => l.id === line.destinationId);
  if (
    !source ||
    !destination ||
    locations.some(
      (l) => !l.active || l.status !== "Active" || l.locationType === "View",
    )
  )
    throw new Error("Select active stock locations in active warehouses.");
  if (
    (["Production Hold", "Production Scrap"].includes(type) ||
      [source, destination].some((l) =>
        String(l.code).endsWith("/PRODUCTION-HOLD"),
      )) &&
    !hasProductionAuthority()
  )
    throw new Error(
      "Quality-held stock can only be moved by the controlled manufacturing workflow.",
    );
  const internal = (t: string) => ["Internal", "Transit"].includes(t);
  const s = source.locationType,
    d = destination.locationType;
  const valid =
    type === "Production Hold"
      ? s === "Production" && d === "Production"
      : type === "Production Scrap"
        ? s === "Production" && d === "Inventory Loss"
        : type === "Receipt"
          ? s === "Vendor" && internal(d)
          : type === "Delivery"
            ? internal(s) && d === "Customer"
            : type === "Transfer"
              ? internal(s) && internal(d)
              : type === "Scrap"
                ? internal(s) && d === "Inventory Loss"
                : type === "Adjustment"
                  ? (s === "Inventory Loss" && internal(d)) ||
                    (internal(s) && d === "Inventory Loss")
                  : type === "Consumption"
                    ? internal(s) && d === "Production"
                    : type === "Production"
                      ? s === "Production" && internal(d)
                      : type === "Dropship"
                        ? s === "Vendor" && d === "Customer"
                        : type === "Packaging"
                          ? internal(s) && internal(d)
                          : true;
  if (!valid)
    throw new Error(
      `Source and destination types are invalid for ${type.toLowerCase()}.`,
    );
  if (product.tracking !== "None" && !line.lotId)
    throw new Error(
      `${product.productSku} requires ${product.tracking.toLowerCase()} information.`,
    );
  if (line.lotId) {
    const [lot] = await rows(
      `SELECT * FROM "InventoryLot" WHERE id=$1 AND "productId"=$2 AND active`,
      [line.lotId, line.productId],
      tx,
    );
    if (!lot)
      throw new Error(
        "Lot / serial does not belong to this product or is archived.",
      );
    if (
      (product.tracking === "Serial" || lot.kind === "Serial") &&
      line.quantity !== 1
    )
      throw new Error("Serial-tracked lines must have exactly one unit.");
    if (product.tracking !== "None" && lot.kind !== product.tracking)
      throw new Error("Tracking type does not match the product.");
    if (
      posting &&
      lot.expirationDate &&
      new Date(lot.expirationDate) <= new Date() &&
      !["Scrap", "Adjustment"].includes(type)
    ) {
      const [policy] = await rows(
        `SELECT value FROM "InventorySetting" WHERE key='expirationPolicy'`,
        [],
        tx,
      );
      if (policy?.value !== "Allow")
        throw new Error(
          "Expired inventory is restricted. Scrap or adjust it with authorization.",
        );
    }
    if (posting && lot.kind === "Serial" && !internal(s) && internal(d)) {
      const [existing] = await rows(
        `SELECT q.id FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q."lotId"=$1 AND q.quantity>0 AND l."locationType" IN ('Internal','Transit')`,
        [line.lotId],
        tx,
      );
      if (existing)
        throw new Error(
          "Duplicate serial number: this unit is already in stock.",
        );
    }
  }
  if (line.packageId) {
    const [pack] = await rows(
      `SELECT * FROM "InventoryPackage" WHERE id=$1 AND active`,
      [line.packageId],
      tx,
    );
    if (!pack || (internal(s) && pack.locationId !== line.sourceId))
      throw new Error("Package is not available at the source location.");
  }
  if (line.destinationPackageId) {
    const [pack] = await rows(
      `SELECT id FROM "InventoryPackage" WHERE id=$1 AND active AND "locationId"=$2`,
      [line.destinationPackageId, line.destinationId],
      tx,
    );
    if (!pack)
      throw new Error(
        "Destination package must be active and at the receiving location.",
      );
  }
  return {
    product,
    source,
    destination,
    sourceInternal: internal(s),
    destinationInternal: internal(d),
  };
}
export async function createMove(tx: Tx, input: MoveInput, actor: StockActor) {
  if (
    ![...OPERATION_TYPES, "Production Hold", "Production Scrap"].includes(
      input.type,
    )
  )
    throw new Error("Invalid operation type.");
  if (
    !Array.isArray(input.lines) ||
    !input.lines.length ||
    input.lines.length > 500
  )
    throw new Error("Add between 1 and 500 product lines.");
  if (
    ["Receipt", "Delivery", "Dropship"].includes(input.type) &&
    !input.partner?.trim()
  )
    throw new Error("Supplier / customer is required.");
  if (["Adjustment", "Scrap"].includes(input.type) && !input.remarks?.trim())
    throw new Error("A correction / scrap reason is required.");
  const date = input.scheduledDate ? new Date(input.scheduledDate) : new Date();
  if (!Number.isFinite(date.getTime()))
    throw new Error("Scheduled date is invalid.");
  if (input.batchId) {
    const [batch] = await rows(
      `SELECT * FROM "InventoryBatch" WHERE id=$1 AND status<>'Done'`,
      [id(input.batchId)],
      tx,
    );
    if (!batch) throw new Error("Select an open picking batch.");
  }
  if (input.responsibleId) {
    const [responsible] = await rows(
      `SELECT id FROM "User" WHERE id=$1`,
      [id(input.responsibleId)],
      tx,
    );
    if (!responsible) throw new Error("Responsible user was not found.");
  }
  const ref = `${input.type.slice(0, 3).toUpperCase()}-${randomUUID().slice(0, 12).toUpperCase()}`;
  const [existing] = input.id
    ? await rows(
        `SELECT * FROM "StockMove" WHERE id=$1 FOR UPDATE`,
        [id(input.id)],
        tx,
      )
    : [];
  if (
    input.id &&
    (!existing ||
      existing.status !== "Draft" ||
      existing.movementType !== input.type)
  )
    throw new Error("Only draft operations of the same type can be edited.");
  const returnOfId = input.returnOfId || existing?.returnOfId;
  if (input.type === "Return" && !returnOfId)
    throw new Error("Returns must reference a completed original operation.");
  if (returnOfId) {
    const [original] = await rows(
      `SELECT * FROM "StockMove" WHERE id=$1 AND status='Done'`,
      [id(returnOfId)],
      tx,
    );
    if (!original)
      throw new Error("Return origin must be a completed operation.");
    const [prior] = await rows(
      `SELECT id FROM "StockMove" WHERE "returnOfId"=$1 AND status<>'Cancelled' AND id<>$2`,
      [returnOfId, input.id || 0],
      tx,
    );
    if (prior) throw new Error("A return already exists for this operation.");
    const originalLines = await rows(
      `SELECT * FROM "StockMoveLine" WHERE "stockMoveId"=$1`,
      [returnOfId],
      tx,
    );
    const used = new Map<number, number>();
    for (const line of input.lines) {
      const originalLine = originalLines.find(
        (l) =>
          l.productId === line.productId &&
          l.destinationLocationId === line.sourceId &&
          l.sourceLocationId === line.destinationId &&
          (l.lotId || 0) === (line.lotId || 0) &&
          l.owner === (line.owner || "Company") &&
          (l.destinationPackageId ?? l.packageId ?? 0) ===
            (line.packageId || 0),
      );
      if (!originalLine)
        throw new Error(
          "Return lines must reverse a matching original product, location, tracking and ownership.",
        );
      const total = (used.get(originalLine.id) || 0) + line.quantity;
      used.set(originalLine.id, total);
      if (total > Number(originalLine.quantity))
        throw new Error(
          "Return quantity cannot exceed the completed original quantity.",
        );
    }
  }
  const [move] = existing
    ? await rows(
        `UPDATE "StockMove" SET partner=$1,origin=$2,"scheduledDate"=$3,remarks=$4,"batchId"=$5,"responsibleId"=$6 WHERE id=$7 RETURNING *`,
        [
          input.partner || null,
          input.origin || null,
          date,
          input.remarks || null,
          input.batchId || null,
          input.responsibleId || existing.responsibleId,
          input.id,
        ],
        tx,
      )
    : await rows(
        `INSERT INTO "StockMove" ("referenceNo","movementType",status,partner,origin,"scheduledDate","responsibleId",remarks,"returnOfId","batchId") VALUES ($1,$2,'Draft',$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
          ref,
          input.type,
          input.partner || null,
          input.origin || null,
          date,
          input.responsibleId || actor.id,
          input.remarks || null,
          input.returnOfId || null,
          input.batchId || null,
        ],
        tx,
      );
  if (existing && existing.movementType === "Adjustment") {
    const [count] = await rows(
      `SELECT id FROM "StockMoveLine" WHERE "stockMoveId"=$1 AND "systemQuantity" IS NOT NULL`,
      [existing.id],
      tx,
    );
    if (count)
      throw new Error(
        "Cancel a counted adjustment and record a new count instead of editing its snapshot.",
      );
  }
  const previousLines = existing
    ? await rows(
        `SELECT * FROM "StockMoveLine" WHERE "stockMoveId"=$1`,
        [existing.id],
        tx,
      )
    : [];
  if (existing)
    await rows(
      `DELETE FROM "StockMoveLine" WHERE "stockMoveId"=$1`,
      [existing.id],
      tx,
    );
  for (const line of input.lines) {
    const { product } = await checkLine(tx, line, input.type);
    const matches = previousLines.filter(
      (l) =>
        l.productId === line.productId && (l.lotId || 0) === (line.lotId || 0),
    );
    if (
      line.unitCost === undefined &&
      new Set(matches.map((l) => String(l.unitCost))).size > 1
    )
      throw new Error(
        "Valuation permission is required to edit mixed-cost lines.",
      );
    const unitCost =
      line.unitCost ??
      (matches[0] ? Number(matches[0].unitCost) : Number(product.cost));
    let qty = line.quantity;
    let planned = line.plannedQuantity ?? qty;
    if (line.uomId && line.uomId !== product.uomId) {
      const units = await rows(
        `SELECT * FROM "UnitOfMeasure" WHERE id=ANY($1::int[]) AND active`,
        [[line.uomId, product.uomId]],
        tx,
      );
      const from = units.find((u) => u.id === line.uomId),
        to = units.find((u) => u.id === product.uomId);
      if (!from || !to || from.category !== to.category)
        throw new Error("Incompatible unit conversion.");
      const factor =
        Number(from.conversionFactor) / Number(to.conversionFactor);
      qty = round(qty * factor);
      planned = round(planned * factor);
      quantity(qty);
    }
    const [inventoryUnit] = await rows(
      `SELECT rounding FROM "UnitOfMeasure" WHERE id=$1`,
      [product.uomId],
      tx,
    );
    const steps = qty / Number(inventoryUnit.rounding);
    if (Math.abs(steps - Math.round(steps)) > 0.000001)
      throw new Error(
        "Quantity does not match the inventory unit's configured rounding precision.",
      );
    await rows(
      `INSERT INTO "StockMoveLine" ("stockMoveId","productId","sourceLocationId","destinationLocationId",quantity,"plannedQuantity","lotId","packageId","unitCost",owner,"destinationPackageId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        move.id,
        line.productId,
        line.sourceId,
        line.destinationId,
        qty,
        planned,
        line.lotId || null,
        line.packageId || null,
        unitCost,
        line.owner || "Company",
        line.destinationPackageId ?? null,
      ],
      tx,
    );
    await getQuant(tx, line, line.sourceId);
    await getQuant(
      tx,
      { ...line, packageId: line.destinationPackageId ?? line.packageId },
      line.destinationId,
    );
  }
  await event(
    tx,
    actor,
    "StockMove",
    move.id,
    existing ? "Updated" : "Created",
    existing || null,
    { ...move, lines: input.lines },
  );
  return move;
}
export async function releaseMove(tx: Tx, moveId: number) {
  const reservations = await rows(
    `SELECT * FROM "InventoryReservation" WHERE "moveId"=$1 AND status='Active' FOR UPDATE`,
    [moveId],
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
  }
}
export async function reserveMove(tx: Tx, moveId: number, actor: StockActor) {
  const [move] = await rows(
    `SELECT * FROM "StockMove" WHERE id=$1 FOR UPDATE`,
    [moveId],
    tx,
  );
  if (
    !move ||
    !["Confirmed", "Waiting", "Ready"].includes(move.status) ||
    move.movementType === "Adjustment"
  )
    throw new Error("Confirm an eligible operation before reserving stock.");
  await releaseMove(tx, moveId);
  const lines = await rows(
    `SELECT * FROM "StockMoveLine" WHERE "stockMoveId"=$1 ORDER BY id`,
    [moveId],
    tx,
  );
  for (const l of lines) {
    await checkLine(
      tx,
      {
        productId: l.productId,
        sourceId: l.sourceLocationId,
        destinationId: l.destinationLocationId,
        quantity: Number(l.quantity),
        lotId: l.lotId,
        packageId: l.packageId,
        owner: l.owner,
      },
      move.movementType,
      true,
    );
    const [loc] = await rows(
      `SELECT * FROM "StockLocation" WHERE id=$1`,
      [l.sourceLocationId],
      tx,
    );
    if (!["Internal", "Transit"].includes(loc.locationType)) continue;
    const q = await getQuant(
      tx,
      {
        productId: l.productId,
        lotId: l.lotId,
        packageId: l.packageId,
        owner: l.owner,
      },
      l.sourceLocationId,
    );
    if (round(Number(q.quantity) - Number(q.reserved)) < Number(l.quantity))
      throw new Error("Insufficient free stock. No reservations were changed.");
    await rows(
      `UPDATE "InventoryQuant" SET reserved=reserved+$1 WHERE id=$2`,
      [l.quantity, q.id],
      tx,
    );
    await rows(
      `INSERT INTO "InventoryReservation" ("quantId","moveId",reference,quantity,status,"createdAt") VALUES ($1,$2,$3,$4,'Active',now())`,
      [q.id, moveId, move.referenceNo, l.quantity],
      tx,
    );
    await syncProduct(tx, l.productId);
  }
  await rows(`UPDATE "StockMove" SET status='Ready' WHERE id=$1`, [moveId], tx);
  await event(tx, actor, "StockMove", moveId, "Reserved", move.status, "Ready");
}
async function valueLine(
  tx: Tx,
  l: Record<string, unknown>,
  incoming: boolean,
  outgoing: boolean,
  method: string,
) {
  if (incoming === outgoing || l.owner !== "Company") return;
  const productId = Number(l.productId),
    qty = Number(l.quantity),
    cost = Number(l.unitCost);
  let value = round(qty * cost);
  if (incoming) {
    const [old] = await rows(
      `SELECT coalesce(sum(remaining),0) qty,coalesce(sum(remaining*"unitCost"),0) value FROM "InventoryCostLayer" WHERE "productId"=$1`,
      [productId],
      tx,
    );
    let unitCost = cost;
    if (method === "Standard Cost") {
      const [p] = await rows(
        `SELECT cost FROM "Product" WHERE id=$1`,
        [productId],
        tx,
      );
      unitCost = Number(p.cost);
      value = round(qty * unitCost);
    }
    await rows(
      `INSERT INTO "InventoryCostLayer" ("productId","moveLineId",quantity,remaining,"unitCost","createdAt") VALUES ($1,$2,$3,$3,$4,now())`,
      [productId, l.id, qty, unitCost],
      tx,
    );
    if (method === "AVCO") {
      const avg = round((Number(old.value) + value) / (Number(old.qty) + qty));
      await rows(
        `UPDATE "InventoryCostLayer" SET "unitCost"=$1 WHERE "productId"=$2 AND remaining>0`,
        [avg, productId],
        tx,
      );
      await rows(
        `UPDATE "Product" SET cost=$1 WHERE id=$2`,
        [avg, productId],
        tx,
      );
    }
  } else {
    const layers = await rows(
      `SELECT * FROM "InventoryCostLayer" WHERE "productId"=$1 AND remaining>0 ORDER BY "createdAt",id FOR UPDATE`,
      [productId],
      tx,
    );
    let need = qty;
    value = 0;
    for (const layer of layers) {
      const used = Math.min(need, Number(layer.remaining));
      value = round(value + used * Number(layer.unitCost));
      need = round(need - used);
      await rows(
        `UPDATE "InventoryCostLayer" SET remaining=remaining-$1 WHERE id=$2`,
        [used, layer.id],
        tx,
      );
      if (need === 0) break;
    }
    if (need > 0)
      throw new Error(
        "Valuation layers do not reconcile with stock. Run inventory initialization before posting.",
      );
    l.unitCost = round(value / qty);
    await rows(
      `UPDATE "StockMoveLine" SET "unitCost"=$1 WHERE id=$2`,
      [l.unitCost, l.id],
      tx,
    );
    value = -value;
  }
  await rows(
    `INSERT INTO "InventoryValuationEntry" ("productId","moveLineId",quantity,value,method,"createdAt") VALUES ($1,$2,$3,$4,$5,now())`,
    [productId, l.id, incoming ? qty : -qty, value, method],
    tx,
  );
}
export async function postMove(tx: Tx, moveId: number, actor: StockActor) {
  const [move] = await rows(
    `SELECT * FROM "StockMove" WHERE id=$1 FOR UPDATE`,
    [moveId],
    tx,
  );
  if (!move) throw new Error("Operation not found.");
  if (move.status === "Done")
    throw new Error("This operation is already completed.");
  if (
    move.movementType === "Adjustment"
      ? move.status !== "Approved"
      : !["Confirmed", "Waiting", "Ready"].includes(move.status)
  )
    throw new Error(
      "Confirm the operation and approve any adjustment before validation.",
    );
  const lines = await rows(
    `SELECT * FROM "StockMoveLine" WHERE "stockMoveId"=$1 ORDER BY id`,
    [moveId],
    tx,
  );
  if (!lines.length) throw new Error("Operation has no product lines.");
  const trackedSerials = new Set<number>();
  for (const l of lines) {
    const input = {
      productId: l.productId,
      sourceId: l.sourceLocationId,
      destinationId: l.destinationLocationId,
      quantity: Number(l.quantity),
      unitCost: Number(l.unitCost),
      lotId: l.lotId,
      packageId: l.packageId,
      destinationPackageId: l.destinationPackageId,
      owner: l.owner,
    };
    const check = await checkLine(tx, input, move.movementType, true);
    if (check.product.tracking === "Serial") {
      if (trackedSerials.has(l.lotId))
        throw new Error("Duplicate serial number in operation.");
      trackedSerials.add(l.lotId);
    }
    const [setting] = await rows(
      `SELECT value FROM "InventorySetting" WHERE key=$1`,
      [
        check.sourceInternal
          ? "deliveryTolerancePercent"
          : "receiptTolerancePercent",
      ],
      tx,
    );
    const tolerance = setting ? quantity(setting.value, "Tolerance", true) : 0;
    if (Number(l.quantity) > Number(l.plannedQuantity) * (1 + tolerance / 100))
      throw new Error(
        "Quantity exceeds the configured receiving / delivery tolerance.",
      );
    const source = await getQuant(
      tx,
      {
        productId: l.productId,
        lotId: l.lotId,
        packageId: l.packageId,
        owner: l.owner,
      },
      l.sourceLocationId,
    );
    const ownReservations = await rows(
      `SELECT * FROM "InventoryReservation" WHERE "moveId"=$1 AND "quantId"=$2 AND status='Active' FOR UPDATE`,
      [moveId, source.id],
      tx,
    );
    const held = ownReservations.reduce((a, r) => a + Number(r.quantity), 0);
    if (l.systemQuantity !== null && l.systemQuantity !== undefined) {
      const countedLocation = check.sourceInternal
        ? source
        : await getQuant(
            tx,
            {
              productId: l.productId,
              lotId: l.lotId,
              packageId: l.packageId,
              owner: l.owner,
            },
            l.destinationLocationId,
          );
      if (Number(countedLocation.quantity) !== Number(l.systemQuantity))
        throw new Error(
          "Stock changed after this count. Cancel it and record a fresh inventory count.",
        );
    }
    const free = round(
      Number(source.quantity) - Number(source.reserved) + held,
    );
    if (check.sourceInternal && free < Number(l.quantity))
      throw new Error(
        `Insufficient available stock for ${check.product.productSku}. Available: ${free}.`,
      );
    if (
      check.destinationInternal &&
      l.sourceLocationId !== l.destinationLocationId &&
      Number(check.destination.capacity) > 0
    ) {
      const [total] = await rows(
        `SELECT coalesce(sum(quantity),0) qty FROM "InventoryQuant" WHERE "locationId"=$1`,
        [l.destinationLocationId],
        tx,
      );
      if (
        check.destination.capacityUomId &&
        check.destination.capacityUomId !== check.product.uomId
      )
        throw new Error(
          "Capacity UoM must match the inventory UoM for capacity-controlled locations.",
        );
      if (
        Number(total.qty) + Number(l.quantity) >
        Number(check.destination.capacity)
      )
        throw new Error("Destination storage capacity would be exceeded.");
    }
    const destination = await getQuant(
      tx,
      {
        productId: l.productId,
        lotId: l.lotId,
        packageId: l.destinationPackageId ?? l.packageId,
        owner: l.owner,
      },
      l.destinationLocationId,
    );
    await rows(
      `UPDATE "InventoryQuant" SET quantity=quantity-$1 WHERE id=$2`,
      [l.quantity, source.id],
      tx,
    );
    await rows(
      `UPDATE "InventoryQuant" SET quantity=quantity+$1 WHERE id=$2`,
      [l.quantity, destination.id],
      tx,
    );
    for (const r of ownReservations) {
      await rows(
        `UPDATE "InventoryQuant" SET reserved=reserved-$1 WHERE id=$2`,
        [r.quantity, source.id],
        tx,
      );
      await rows(
        `UPDATE "InventoryReservation" SET status='Consumed' WHERE id=$1`,
        [r.id],
        tx,
      );
    }
    await valueLine(
      tx,
      l,
      check.destinationInternal,
      check.sourceInternal,
      check.product.costingMethod || "Standard Cost",
    );
    await syncProduct(tx, l.productId);
  }
  for (const packageId of new Set(
    lines
      .filter(() => move.movementType !== "Packaging")
      .map((l) => l.packageId)
      .filter(Boolean),
  )) {
    const packageLines = lines.filter((l) => l.packageId === packageId);
    const destinations = new Set(
      packageLines.map((l) => l.destinationLocationId),
    );
    if (destinations.size !== 1)
      throw new Error(
        "A package must have one destination. Unpack goods before splitting them.",
      );
    const destination = packageLines[0].destinationLocationId;
    const [remaining] = await rows(
      `SELECT coalesce(sum(quantity),0) qty FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q."packageId"=$1 AND q."locationId"<>$2 AND l."locationType" IN ('Internal','Transit')`,
      [packageId, destination],
      tx,
    );
    if (Number(remaining.qty) > 0)
      throw new Error(
        "Move all package contents together, or unpack goods first.",
      );
    await rows(
      `UPDATE "InventoryPackage" SET "locationId"=$1 WHERE id=$2`,
      [destination, packageId],
      tx,
    );
  }
  await rows(
    `UPDATE "StockMove" SET status='Done',"completedAt"=now() WHERE id=$1`,
    [moveId],
    tx,
  );
  // A partial operation gets a separate draft backorder. Done quantities remain immutable.
  const backorderLines = lines
    .filter((l) => Number(l.plannedQuantity) > Number(l.quantity))
    .map((l) => ({
      productId: l.productId,
      sourceId: l.sourceLocationId,
      destinationId: l.destinationLocationId,
      quantity: round(Number(l.plannedQuantity) - Number(l.quantity)),
      unitCost: Number(l.unitCost),
      lotId: l.lotId,
      packageId: l.packageId,
      owner: l.owner,
    }));
  if (backorderLines.length && move.movementType !== "Return")
    await createMove(
      tx,
      {
        type: move.movementType,
        partner: move.partner,
        origin: `Backorder of ${move.referenceNo}`,
        remarks: move.remarks,
        lines: backorderLines,
      },
      actor,
    );
  const targets =
    move.movementType === "Receipt"
      ? ["Purchasing", "Quality"]
      : move.movementType === "Delivery"
        ? ["Sales"]
        : move.movementType === "Dropship"
          ? ["Purchasing", "Sales"]
          : ["Consumption", "Production"].includes(move.movementType)
            ? ["Manufacturing"]
            : [];
  const automated = await rows(
    `SELECT v.* FROM "InventoryValuationEntry" v JOIN "StockMoveLine" l ON l.id=v."moveLineId" JOIN "Product" p ON p.id=l."productId" JOIN "ProductCategory" c ON c.id=p."categoryId" WHERE l."stockMoveId"=$1 AND c."valuationMethod"='Automated'`,
    [moveId],
    tx,
  );
  if (automated.length) targets.push("Accounting");
  for (const target of targets)
    await rows(
      `INSERT INTO "InventoryIntegrationEvent" (reference,target,payload,status,"createdAt") VALUES ($1,$2,$3,'Pending',now()) ON CONFLICT (reference) DO NOTHING`,
      [
        `${move.referenceNo}:${target}`,
        target,
        JSON.stringify({
          reference: move.referenceNo,
          origin: move.origin,
          partner: move.partner,
          operation: move.movementType,
          ...(target === "Accounting" ? { valuationEntries: automated } : {}),
          lines: lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            sourceId: l.sourceLocationId,
            destinationId: l.destinationLocationId,
            lotId: l.lotId,
            ...(target === "Accounting" ? { unitCost: l.unitCost } : {}),
          })),
        }),
      ],
      tx,
    );
  if (["Receipt", "Transfer", "Production"].includes(move.movementType))
    for (const line of lines) {
      const pushes = await rows(
        `SELECT rr.*,r.name FROM "InventoryRouteRule" rr JOIN "InventoryRoute" r ON r.id=rr."routeId" JOIN "Product" p ON p.id=$1 JOIN "StockLocation" l ON l.id=$2 WHERE r.active AND rr.action IN ('Push To','Pull and Push') AND rr."sourceId"=$2 AND (r."productId" IS NULL OR r."productId"=$1) AND (r."categoryId" IS NULL OR r."categoryId"=p."categoryId") AND (r."warehouseId" IS NULL OR r."warehouseId"=l."warehouseId") ORDER BY rr.sequence,rr.id`,
        [line.productId, line.destinationLocationId],
        tx,
      );
      if (pushes.length > 1)
        throw new Error(
          "Multiple push rules match this destination. Configure one unambiguous route before validation.",
        );
      for (const rule of pushes) {
        const next = await createMove(
          tx,
          {
            type: rule.operationType,
            partner: move.partner || "Route operation",
            origin: `${move.referenceNo} / ${rule.name}`,
            remarks: `Generated by route rule ${rule.id}`,
            lines: [
              {
                productId: line.productId,
                sourceId: rule.sourceId,
                destinationId: rule.destinationId,
                quantity: Number(line.quantity),
                unitCost: Number(line.unitCost),
                lotId: line.lotId,
                packageId: line.packageId,
                owner: line.owner,
              },
            ],
          },
          actor,
        );
        await rows(
          `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
          [next.id],
          tx,
        );
      }
    }
  await event(tx, actor, "StockMove", moveId, "Validated", move, {
    status: "Done",
    lines,
  });
}
export async function transitionMove(
  moveId: number,
  action: string,
  actor: StockActor,
) {
  return transaction(async (tx) => {
    const [move] = await rows(
      `SELECT * FROM "StockMove" WHERE id=$1 FOR UPDATE`,
      [id(moveId)],
      tx,
    );
    if (!move) throw new Error("Operation not found.");
    if (action === "validate") return postMove(tx, moveId, actor);
    if (action === "reserve") return reserveMove(tx, moveId, actor);
    if (action === "duplicate" || action === "return") {
      if (action === "return" && move.status !== "Done")
        throw new Error("Only completed operations can be returned.");
      const lines = await rows(
        `SELECT * FROM "StockMoveLine" WHERE "stockMoveId"=$1`,
        [moveId],
        tx,
      );
      if (action === "return") {
        const prior = await rows(
          `SELECT id FROM "StockMove" WHERE "returnOfId"=$1 AND status<>'Cancelled'`,
          [moveId],
          tx,
        );
        if (prior.length)
          throw new Error(
            "A return already exists for this operation. Open its reference to continue.",
          );
      }
      return createMove(
        tx,
        {
          type:
            action === "return"
              ? move.movementType === "Packaging"
                ? "Packaging"
                : "Return"
              : move.movementType,
          partner: move.partner,
          origin: move.referenceNo,
          returnOfId: action === "return" ? moveId : undefined,
          remarks: move.remarks,
          lines: lines.map((l) => ({
            productId: l.productId,
            sourceId:
              action === "return"
                ? l.destinationLocationId
                : l.sourceLocationId,
            destinationId:
              action === "return"
                ? l.sourceLocationId
                : l.destinationLocationId,
            quantity: Number(l.quantity),
            unitCost: Number(l.unitCost),
            lotId: l.lotId,
            packageId:
              action === "return"
                ? (l.destinationPackageId ?? l.packageId)
                : l.packageId,
            destinationPackageId:
              action === "return" && l.destinationPackageId !== null
                ? l.packageId || 0
                : l.destinationPackageId,
            owner: l.owner,
          })),
        },
        actor,
      );
    }
    if (move.status === "Done")
      throw new Error(
        "Completed operations are immutable. Create a return instead.",
      );
    let next = move.status;
    if (action === "confirm" && move.status === "Draft")
      next =
        move.movementType === "Adjustment" ? "Pending Approval" : "Confirmed";
    else if (action === "approve" && move.status === "Pending Approval")
      next = "Approved";
    else if (action === "cancel" && move.status !== "Cancelled") {
      await releaseMove(tx, moveId);
      next = "Cancelled";
    } else if (action === "reset" && move.status === "Cancelled")
      next = "Draft";
    else throw new Error("This action is not available in the current status.");
    await rows(
      `UPDATE "StockMove" SET status=$1 WHERE id=$2`,
      [next, moveId],
      tx,
    );
    const products = await rows(
      `SELECT DISTINCT "productId" FROM "StockMoveLine" WHERE "stockMoveId"=$1`,
      [moveId],
      tx,
    );
    for (const p of products) await syncProduct(tx, p.productId);
    await event(tx, actor, "StockMove", moveId, action, move.status, next);
  });
}
export async function revalueStandardCost(
  tx: Tx,
  productId: number,
  newCost: number,
) {
  const [product] = await rows(
    `SELECT c."costingMethod",c."valuationMethod" FROM "Product" p LEFT JOIN "ProductCategory" c ON c.id=p."categoryId" WHERE p.id=$1`,
    [productId],
    tx,
  );
  if (product?.costingMethod !== "Standard Cost") return;
  const layers = await rows(
    `SELECT * FROM "InventoryCostLayer" WHERE "productId"=$1 AND remaining>0 FOR UPDATE`,
    [productId],
    tx,
  );
  let adjustment = 0;
  for (const layer of layers) {
    const delta = round(
      Number(layer.remaining) * (newCost - Number(layer.unitCost)),
    );
    adjustment = round(adjustment + delta);
    await rows(
      `UPDATE "InventoryCostLayer" SET "unitCost"=$1 WHERE id=$2`,
      [newCost, layer.id],
      tx,
    );
    if (delta)
      await rows(
        `INSERT INTO "InventoryValuationEntry" ("productId","moveLineId",quantity,value,method,"createdAt") VALUES ($1,$2,0,$3,'Standard cost change',now())`,
        [productId, layer.moveLineId, delta],
        tx,
      );
  }
  if (adjustment && product.valuationMethod === "Automated")
    await rows(
      `INSERT INTO "InventoryIntegrationEvent" (reference,target,payload,status,"createdAt") VALUES ($1,'Accounting',$2,'Pending',now())`,
      [
        `REVALUE:${productId}:${randomUUID()}`,
        JSON.stringify({ productId, adjustment, newCost }),
      ],
      tx,
    );
}
