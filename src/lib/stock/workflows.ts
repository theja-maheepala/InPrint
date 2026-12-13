import "server-only";
import { randomUUID } from "node:crypto";
import { saveManufacturing } from "./manufacturing";
import { rows, transaction, type Tx } from "./db";
import {
  id,
  quantity,
  round,
  replenishment,
  allocateCost,
  parseGs1,
  type StockActor,
  type MoveInput,
} from "./domain";
import { createMove, postMove, event, syncProduct, getQuant } from "./ledger";

export async function createOperation(input: MoveInput, actor: StockActor) {
  return transaction((tx) => createMove(tx, input, actor));
}
export async function reserveStock(
  quantId: number,
  amount: number,
  reference: string,
  actor: StockActor,
) {
  quantity(amount);
  if (!reference.trim()) throw new Error("Reservation reference is required.");
  return transaction(async (tx) => {
    const [q] = await rows(
      `SELECT q.*,l."locationType",p.active,lot."expirationDate" FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" JOIN "Product" p ON p.id=q."productId" LEFT JOIN "InventoryLot" lot ON lot.id=q."lotId" WHERE q.id=$1 AND l.active AND w.status='Active' FOR UPDATE OF q`,
      [id(quantId)],
      tx,
    );
    if (
      !q ||
      !q.active ||
      !["Internal", "Transit"].includes(q.locationType) ||
      round(Number(q.quantity) - Number(q.reserved)) < amount
    )
      throw new Error("Insufficient free stock for this reservation.");
    if (q.expirationDate && new Date(q.expirationDate) <= new Date()) {
      const [policy] = await rows(
        `SELECT value FROM "InventorySetting" WHERE key='expirationPolicy'`,
        [],
        tx,
      );
      if (policy?.value !== "Allow")
        throw new Error("Expired inventory cannot be reserved.");
    }
    await rows(
      `UPDATE "InventoryQuant" SET reserved=reserved+$1 WHERE id=$2`,
      [amount, quantId],
      tx,
    );
    const [r] = await rows(
      `INSERT INTO "InventoryReservation" ("quantId",reference,quantity,status,"createdAt") VALUES ($1,$2,$3,'Active',now()) RETURNING *`,
      [quantId, reference, amount],
      tx,
    );
    await syncProduct(tx, q.productId);
    await event(tx, actor, "InventoryReservation", r.id, "Reserved", null, r);
    return r;
  });
}
export async function releaseReservation(recordId: number, actor: StockActor) {
  return transaction(async (tx) => {
    const [r] = await rows(
      `SELECT * FROM "InventoryReservation" WHERE id=$1 AND status='Active' FOR UPDATE`,
      [id(recordId)],
      tx,
    );
    if (!r) throw new Error("Active reservation was not found.");
    if (r.moveId)
      throw new Error(
        "Cancel the related operation to release its reservation.",
      );
    const [q] = await rows(
      `UPDATE "InventoryQuant" SET reserved=reserved-$1 WHERE id=$2 RETURNING *`,
      [r.quantity, r.quantId],
      tx,
    );
    await rows(
      `UPDATE "InventoryReservation" SET status='Released' WHERE id=$1`,
      [recordId],
      tx,
    );
    await syncProduct(tx, q.productId);
    await event(tx, actor, "InventoryReservation", recordId, "Released", r, {
      status: "Released",
    });
  });
}
export async function countStock(
  input: { quantId: number; counted: number; reason: string },
  actor: StockActor,
) {
  quantity(input.counted, "Counted quantity", true);
  return transaction(async (tx) => {
    const [q] = await rows(
      `SELECT q.*,l."warehouseId" FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q.id=$1 AND l."locationType"='Internal' FOR UPDATE OF q`,
      [id(input.quantId)],
      tx,
    );
    if (!q) throw new Error("Select an internal stock balance.");
    const diff = round(input.counted - Number(q.quantity));
    if (!diff)
      throw new Error(
        "Count matches the system quantity; no adjustment is necessary.",
      );
    const [loss] = await rows(
      `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Inventory Loss' AND active ORDER BY id LIMIT 1`,
      [q.warehouseId],
      tx,
    );
    if (!loss) throw new Error("Configure an inventory loss location.");
    const move = await createMove(
      tx,
      {
        type: "Adjustment",
        origin: `Count: system ${q.quantity}, counted ${input.counted}`,
        remarks: input.reason,
        lines: [
          {
            productId: q.productId,
            sourceId: diff > 0 ? loss.id : q.locationId,
            destinationId: diff > 0 ? q.locationId : loss.id,
            quantity: Math.abs(diff),
            lotId: q.lotId,
            packageId: q.packageId,
            owner: q.owner,
          },
        ],
      },
      actor,
    );
    await rows(
      `UPDATE "StockMoveLine" SET "systemQuantity"=$1,"countedQuantity"=$2 WHERE "stockMoveId"=$3`,
      [q.quantity, input.counted, move.id],
      tx,
    );
    return move;
  });
}
export async function generateProcurement(ruleId: number, actor: StockActor) {
  return transaction(async (tx) => {
    const [rule] = await rows(
      `SELECT * FROM "InventoryReorderRule" WHERE id=$1 AND active`,
      [id(ruleId)],
      tx,
    );
    if (!rule) throw new Error("Active rule not found.");
    const [balance] = await rows(
      `SELECT coalesce(sum(quantity),0) qty FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2`,
      [rule.productId, rule.locationId],
      tx,
    );
    const [pending] = await rows(
      `SELECT coalesce(sum(CASE WHEN l."destinationLocationId"=$2 THEN l.quantity ELSE -l.quantity END),0) qty FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" WHERE l."productId"=$1 AND (l."destinationLocationId"=$2 OR l."sourceLocationId"=$2) AND m.status NOT IN ('Done','Cancelled','Draft')`,
      [rule.productId, rule.locationId],
      tx,
    );
    const active = await rows(
      `SELECT id FROM "InventoryProcurement" WHERE "ruleId"=$1 AND status NOT IN ('Done','Cancelled')`,
      [ruleId],
      tx,
    );
    if (active.length)
      throw new Error(
        "An open replenishment request already exists for this rule.",
      );
    const amount = replenishment(
      Number(balance.qty) + Number(pending.qty),
      Number(rule.minQty),
      Number(rule.maxQty),
      Number(rule.multipleQty),
    );
    if (!amount)
      throw new Error(
        "Forecasted stock is above the minimum; no replenishment is required.",
      );
    const [request] = await rows(
      `INSERT INTO "InventoryProcurement" (reference,"ruleId",quantity,status,"createdAt") VALUES ($1,$2,$3,'Draft',now()) RETURNING *`,
      [`REP-${randomUUID().slice(0, 12).toUpperCase()}`, ruleId, amount],
      tx,
    );
    await event(
      tx,
      actor,
      "InventoryProcurement",
      request.id,
      "Generated",
      null,
      request,
    );
    return request;
  });
}
export async function procurementAction(
  requestId: number,
  action: string,
  actor: StockActor,
) {
  return transaction(async (tx) => {
    const [r] = await rows(
      `SELECT p.*,r."productId",r."locationId",r.vendor,r.route FROM "InventoryProcurement" p JOIN "InventoryReorderRule" r ON r.id=p."ruleId" WHERE p.id=$1 FOR UPDATE OF p`,
      [id(requestId)],
      tx,
    );
    if (!r || r.status !== "Draft")
      throw new Error("Only draft requests can be processed.");
    if (action === "confirm") {
      if (r.route === "Buy") {
        const [loc] = await rows(
          `SELECT v.id FROM "StockLocation" l JOIN "StockLocation" v ON v."warehouseId"=l."warehouseId" WHERE l.id=$1 AND v."locationType"='Vendor' AND v.active ORDER BY v.id LIMIT 1`,
          [r.locationId],
          tx,
        );
        const move = await createMove(
          tx,
          {
            type: "Receipt",
            partner: r.vendor,
            origin: r.reference,
            lines: [
              {
                productId: r.productId,
                sourceId: loc.id,
                destinationId: r.locationId,
                quantity: Number(r.quantity),
              },
            ],
          },
          actor,
        );
        await rows(
          `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
          [move.id],
          tx,
        );
      } else if (r.route === "Manufacture") {
        const [bom] = await rows(
          `SELECT * FROM "BomHeader" WHERE "finishedProductId"=$1 AND status='Active' ORDER BY id DESC LIMIT 1`,
          [r.productId],
          tx,
        );
        const [routing] = await rows(
          `SELECT * FROM "RoutingHeader" WHERE "finishedProductId"=$1 AND status='Active' ORDER BY id DESC LIMIT 1`,
          [r.productId],
          tx,
        );
        if (!bom || !routing)
          throw new Error(
            "An active BOM and routing are required for manufacturing replenishment.",
          );
        const materials = await rows(
          `SELECT * FROM "BomLine" WHERE "bomId"=$1`,
          [bom.id],
          tx,
        );
        const operations = await rows(
          `SELECT op.*,wc."workCenterName" FROM "RoutingOperation" op JOIN "WorkCenter" wc ON wc.id=op."workCenterId" WHERE op."routingId"=$1 ORDER BY op.sequence`,
          [routing.id],
          tx,
        );
        const factor = Number(r.quantity) / Number(bom.productionQuantity);
        await saveManufacturing(
          {
            finishedProductId: r.productId,
            plannedQuantity: Number(r.quantity),
            status: "Planned",
            bomReference: `${bom.bomReference} / ${r.reference}`,
            routingReference: `${routing.routingReference} / ${r.reference}`,
            materials: materials.map((m) => ({
              productId: m.componentProductId,
              requiredQty: round(Number(m.quantity) * factor),
              reservedQty: 0,
            })),
            operations: operations.map((o) => ({
              sequence: o.sequence,
              operationName: o.operationName,
              workCenter: o.workCenterName,
              plannedDuration: Number(o.expectedDuration) * factor,
            })),
          },
          actor,
        );
      } else if (r.route === "Replenish from Another Warehouse") {
        const [destination] = await rows(
          `SELECT l.*,w."companyName" FROM "StockLocation" l JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE l.id=$1`,
          [r.locationId],
          tx,
        );
        const sources = await rows(
          `SELECT q.* FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" LEFT JOIN "InventoryLot" lot ON lot.id=q."lotId" WHERE q."productId"=$1 AND l."warehouseId"<>$2 AND w."companyName"=$3 AND w.status='Active' AND l.active AND l."locationType"='Internal' AND q.quantity>q.reserved AND q."packageId"=0 AND (lot."expirationDate" IS NULL OR lot."expirationDate">now()) ORDER BY lot."expirationDate" NULLS LAST,q.id`,
          [r.productId, destination.warehouseId, destination.companyName],
          tx,
        );
        let needed = Number(r.quantity);
        const lines: MoveInput["lines"] = [];
        for (const source of sources) {
          const amount = Math.min(
            needed,
            Number(source.quantity) - Number(source.reserved),
          );
          if (amount > 0) {
            lines.push({
              productId: r.productId,
              sourceId: source.locationId,
              destinationId: r.locationId,
              quantity: amount,
              lotId: source.lotId,
              owner: source.owner,
            });
            needed = round(needed - amount);
          }
          if (!needed) break;
        }
        if (needed > 0)
          throw new Error(
            `Other warehouses have insufficient unpacked stock. Shortage: ${needed}.`,
          );
        const move = await createMove(
          tx,
          { type: "Transfer", origin: r.reference, lines },
          actor,
        );
        await rows(
          `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
          [move.id],
          tx,
        );
      } else throw new Error("Unsupported procurement route.");
    } else if (action !== "cancel")
      throw new Error("Invalid procurement action.");
    await rows(
      `UPDATE "InventoryProcurement" SET status=$1 WHERE id=$2`,
      [action === "confirm" ? "Done" : "Cancelled", requestId],
      tx,
    );
    await event(tx, actor, "InventoryProcurement", requestId, action, r, null);
  });
}
export async function landedCost(recordId: number, actor: StockActor) {
  return transaction(async (tx) => {
    const [cost] = await rows(
      `SELECT * FROM "InventoryLandedCost" WHERE id=$1 FOR UPDATE`,
      [id(recordId)],
      tx,
    );
    if (!cost || cost.status !== "Draft")
      throw new Error("Only draft landed costs can be validated.");
    const [currency] = await rows(
      `SELECT value FROM "InventorySetting" WHERE key='currency'`,
      [],
      tx,
    );
    if (cost.currency !== (currency?.value || "LKR"))
      throw new Error("Landed cost must use the inventory valuation currency.");
    const lines = await rows(
      `SELECT l.*,p.weight,p.volume FROM "StockMoveLine" l JOIN "Product" p ON p.id=l."productId" JOIN "StockMove" m ON m.id=l."stockMoveId" WHERE m.id=$1 AND m.status='Done' AND m."movementType"='Receipt' AND l.owner='Company' ORDER BY l.id`,
      [cost.receiptId],
      tx,
    );
    if (!lines.length)
      throw new Error("Receipt has no eligible company-owned lines.");
    const weights = lines.map((l) =>
      cost.method === "Equal"
        ? 1
        : cost.method === "By Current Cost"
          ? Number(l.quantity) * Number(l.unitCost)
          : cost.method === "By Weight"
            ? Number(l.quantity) * Number(l.weight)
            : cost.method === "By Volume"
              ? Number(l.quantity) * Number(l.volume)
              : Number(l.quantity),
    );
    const allocations = allocateCost(Number(cost.amount), weights);
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const [layer] = await rows(
        `SELECT * FROM "InventoryCostLayer" WHERE "moveLineId"=$1 FOR UPDATE`,
        [l.id],
        tx,
      );
      if (!layer || Number(layer.remaining) !== Number(layer.quantity))
        throw new Error(
          "Landed costs must be applied before receipt stock is consumed. Accounting adjustments are required for previously consumed layers.",
        );
      await rows(
        `UPDATE "InventoryCostLayer" SET "unitCost"="unitCost"+$1 WHERE id=$2`,
        [allocations[i] / Number(layer.quantity), layer.id],
        tx,
      );
      await rows(
        `INSERT INTO "InventoryValuationEntry" ("productId","moveLineId",quantity,value,method,"createdAt") VALUES ($1,$2,0,$3,'Landed cost',now())`,
        [l.productId, l.id, allocations[i]],
        tx,
      );
      const [p] = await rows(
        `SELECT c."costingMethod" FROM "Product" p JOIN "ProductCategory" c ON c.id=p."categoryId" WHERE p.id=$1`,
        [l.productId],
        tx,
      );
      if (p?.costingMethod === "AVCO") {
        const [avg] = await rows(
          `SELECT sum(remaining*"unitCost")/nullif(sum(remaining),0) cost FROM "InventoryCostLayer" WHERE "productId"=$1 AND remaining>0`,
          [l.productId],
          tx,
        );
        await rows(
          `UPDATE "InventoryCostLayer" SET "unitCost"=$1 WHERE "productId"=$2 AND remaining>0`,
          [avg.cost, l.productId],
          tx,
        );
        await rows(
          `UPDATE "Product" SET cost=$1 WHERE id=$2`,
          [avg.cost, l.productId],
          tx,
        );
      }
    }
    const allocation = lines.map((l, i) => ({
      lineId: l.id,
      productId: l.productId,
      amount: allocations[i],
    }));
    await rows(
      `UPDATE "InventoryLandedCost" SET status='Done',allocations=$1 WHERE id=$2`,
      [JSON.stringify(allocation), recordId],
      tx,
    );
    await event(
      tx,
      actor,
      "InventoryLandedCost",
      recordId,
      "Validated",
      cost,
      allocation,
    );
  });
}
export async function batchAction(
  batchId: number,
  action: string,
  actor: StockActor,
) {
  return transaction(async (tx) => {
    const [batch] = await rows(
      `SELECT * FROM "InventoryBatch" WHERE id=$1 FOR UPDATE`,
      [id(batchId)],
      tx,
    );
    if (!batch || batch.status === "Done")
      throw new Error("Select an open batch.");
    const moves = await rows(
      `SELECT id,status FROM "StockMove" WHERE "batchId"=$1 AND status<>'Cancelled' ORDER BY id`,
      [batchId],
      tx,
    );
    if (!moves.length)
      throw new Error("Assign operations to this batch before processing.");
    if (action !== "validate") throw new Error("Invalid batch action.");
    for (const m of moves)
      if (m.status !== "Done") await postMove(tx, m.id, actor);
    await rows(
      `UPDATE "InventoryBatch" SET status='Done',"completedAt"=now() WHERE id=$1`,
      [batchId],
      tx,
    );
    await event(tx, actor, "InventoryBatch", batchId, "Validated", batch, {
      status: "Done",
    });
  });
}
export async function scanBarcode(code: string) {
  if (!code.trim()) throw new Error("Enter or scan a barcode.");
  const gs1 = parseGs1(code.trim());
  const lookupCode = gs1.barcode;
  const queries = [
    [
      "product",
      `SELECT id,"productName" AS name,"productSku" AS reference,tracking FROM "Product" WHERE (barcode=$1 OR "productSku"=$1) AND active`,
    ],
    [
      "location",
      `SELECT id,"locationName" AS name,code AS reference FROM "StockLocation" WHERE code=$1 AND active`,
    ],
    [
      "lot",
      `SELECT id,number AS name,"productId" AS reference FROM "InventoryLot" WHERE number=$1 AND active`,
    ],
    [
      "package",
      `SELECT id,reference AS name,barcode AS reference,"locationId" FROM "InventoryPackage" WHERE (barcode=$1 OR reference=$1) AND active`,
    ],
    [
      "packaging",
      `SELECT id,name,quantity AS reference,"productId" FROM "InventoryPackaging" WHERE barcode=$1 AND active`,
    ],
    [
      "operation",
      `SELECT id,"referenceNo" AS name,status AS reference FROM "StockMove" WHERE "referenceNo"=$1`,
    ],
  ];
  const matches = (
    await Promise.all(
      queries.map(async ([type, sql]) =>
        (await rows(sql, [lookupCode])).map((r) => ({ type, ...r })),
      ),
    )
  ).flat();
  if (!matches.length)
    throw new Error(
      "Barcode was not found. Check the product, location, package or lot reference.",
    );
  const results = matches as ({
    type: string;
    id: number;
    name: string;
    reference: string;
    productId?: number;
    lotId?: number;
  } & Record<string, unknown>)[];
  if (gs1.lot || gs1.serial) {
    const product = results.find((r) => r.type === "product");
    if (!product) throw new Error("GS1 product barcode is not registered.");
    const [lot] = await rows(
      `SELECT id FROM "InventoryLot" WHERE "productId"=$1 AND number=$2 AND active`,
      [product.id, gs1.lot || gs1.serial],
    );
    if (!lot)
      throw new Error("GS1 lot / serial must be registered before use.");
    product.lotId = lot.id;
  }
  return results;
}
// Used by legacy material registration and warehouse creation, with the same ledger lock.
export async function openingStock(
  tx: Tx,
  productId: number,
  amount: number,
  reserved: number,
  actor: StockActor,
) {
  const [p] = await rows(
    `SELECT * FROM "Product" WHERE id=$1`,
    [productId],
    tx,
  );
  if (!p) throw new Error("Product not found.");
  const [already] = await rows(
    `SELECT id FROM "InventoryQuant" WHERE "productId"=$1 LIMIT 1`,
    [productId],
    tx,
  );
  if (already) return;
  const [wh] = await rows(
    `SELECT * FROM "Warehouse" WHERE "warehouseName"=$1 AND status='Active' ORDER BY id LIMIT 1`,
    [p.warehouseName],
    tx,
  );
  if (!wh && (amount || reserved))
    throw new Error(
      `Assign ${p.productSku} to an active warehouse before inventory initialization.`,
    );
  if (!wh) return;
  const locations = await rows(
    `SELECT * FROM "StockLocation" WHERE "warehouseId"=$1 AND code=ANY($2::text[])`,
    [wh.id, [`${wh.warehouseCode}/STOCK`, `${wh.warehouseCode}/LOSS`]],
    tx,
  );
  const stock = locations.find((l) => l.locationType === "Internal"),
    loss = locations.find((l) => l.locationType === "Inventory Loss");
  if (!stock || !loss)
    throw new Error(
      "Warehouse default locations are missing. Run inventory initialization.",
    );
  if (amount > 0) {
    const move = await createMove(
      tx,
      {
        type: "Adjustment",
        origin: "Opening inventory",
        remarks: "Migration of existing product stock",
        lines: [
          {
            productId,
            sourceId: loss.id,
            destinationId: stock.id,
            quantity: amount,
            unitCost: Number(p.cost),
          },
        ],
      },
      actor,
    );
    await rows(
      `UPDATE "StockMove" SET status='Approved' WHERE id=$1`,
      [move.id],
      tx,
    );
    await postMove(tx, move.id, actor);
  } else await getQuant(tx, { productId }, stock.id);
  if (reserved > 0) {
    if (reserved > amount)
      throw new Error("Legacy reservations exceed available stock.");
    const q = await getQuant(tx, { productId }, stock.id);
    await rows(
      `UPDATE "InventoryQuant" SET reserved=$1 WHERE id=$2`,
      [reserved, q.id],
      tx,
    );
    await rows(
      `INSERT INTO "InventoryReservation" ("quantId",reference,quantity,status,"createdAt") VALUES ($1,'Legacy manufacturing allocation',$2,'Active',now())`,
      [q.id, reserved],
      tx,
    );
    await syncProduct(tx, productId);
  }
}

export async function packageStock(
  quantId: number,
  amount: number,
  destinationPackageId: number,
  actor: StockActor,
) {
  return transaction(async (tx) => {
    const [q] = await rows(
      `SELECT * FROM "InventoryQuant" WHERE id=$1`,
      [id(quantId)],
      tx,
    );
    if (!q) throw new Error("Stock balance not found.");
    const move = await createMove(
      tx,
      {
        type: "Packaging",
        origin: "Package contents",
        lines: [
          {
            productId: q.productId,
            sourceId: q.locationId,
            destinationId: q.locationId,
            quantity: amount,
            lotId: q.lotId,
            packageId: q.packageId,
            destinationPackageId,
            owner: q.owner,
          },
        ],
      },
      actor,
    );
    await rows(
      `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
      [move.id],
      tx,
    );
    await postMove(tx, move.id, actor);
    return move;
  });
}
export async function generateSerials(
  productId: number,
  count: number,
  prefix: string,
  actor: StockActor,
) {
  if (!Number.isInteger(count) || count < 1 || count > 1000)
    throw new Error("Generate between 1 and 1,000 serial numbers.");
  if (!prefix.trim() || prefix.length > 100)
    throw new Error("Enter a serial prefix up to 100 characters.");
  return transaction(async (tx) => {
    const [product] = await rows(
      `SELECT id FROM "Product" WHERE id=$1 AND active AND tracking='Serial'`,
      [id(productId)],
      tx,
    );
    if (!product) throw new Error("Select an active serial-tracked product.");
    for (let i = 1; i <= count; i++) {
      const [lot] = await rows(
        `INSERT INTO "InventoryLot" ("productId",number,kind) VALUES ($1,$2,'Serial') RETURNING id`,
        [productId, `${prefix.trim()}-${String(i).padStart(5, "0")}`],
        tx,
      );
      await event(tx, actor, "InventoryLot", lot.id, "Generated", null, {
        productId,
        number: `${prefix.trim()}-${String(i).padStart(5, "0")}`,
      });
    }
  });
}
