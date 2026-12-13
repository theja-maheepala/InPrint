import "server-only";
import { rows, transaction } from "./db";
import { quantity, id, type StockActor } from "./domain";
import { openingStock } from "./workflows";
import { defaults, createMove, event, revalueStandardCost } from "./ledger";
import { UOM_OPTIONS } from "@/lib/inventory";
export type LegacyMaterial = {
  sku: string;
  name: string;
  type: string;
  uom: string;
  supplier: string;
  barcode: string;
  warehouseId: number;
  bin: string;
  owner: string;
  price: unknown;
  qty: unknown;
  minThreshold?: unknown;
};
export async function saveLegacyMaterial(
  input: LegacyMaterial,
  actor: StockActor,
  productId?: number,
) {
  for (const key of [
    "sku",
    "name",
    "type",
    "uom",
    "supplier",
    "bin",
    "owner",
  ] as const)
    if (!input[key].trim()) throw new Error(`${key} is required.`);
  const cost = quantity(input.price, "Cost", true),
    qty = quantity(input.qty, "Quantity", true);
  return transaction(async (tx) => {
    const [warehouse] = await rows(
      `SELECT * FROM "Warehouse" WHERE id=$1 AND status='Active'`,
      [id(input.warehouseId)],
      tx,
    );
    if (!warehouse) throw new Error("Select an active warehouse.");
    await defaults(tx, warehouse.id);
    const [before] = productId
      ? await rows(
          `SELECT * FROM "Product" WHERE id=$1 FOR UPDATE`,
          [id(productId)],
          tx,
        )
      : [];
    if (productId && !before) throw new Error("Material not found.");
    if (before && !before.active)
      throw new Error(
        "Archived products cannot be edited from the material register.",
      );
    if (before && Number(before.onHand) !== qty)
      throw new Error(
        "Use Inventory → Stock overview → Count to adjust on-hand stock with approval.",
      );
    if (
      before &&
      Number(before.onHand) > 0 &&
      before.warehouseName !== warehouse.warehouseName
    )
      throw new Error(
        "Use an internal transfer to change the warehouse for existing stock.",
      );
    let [unit] = await rows(
      `SELECT * FROM "UnitOfMeasure" WHERE "uomCode"=$1 AND active ORDER BY id LIMIT 1`,
      [input.uom],
      tx,
    );
    if (!unit)
      [unit] = await rows(
        `INSERT INTO "UnitOfMeasure" ("uomName","uomCode") VALUES ($1,$2) RETURNING *`,
        [
          UOM_OPTIONS.find((u) => u.code === input.uom)?.name || input.uom,
          input.uom,
        ],
        tx,
      );
    if (before && before.uomId !== unit.id)
      throw new Error(
        "Use the product master to review unit-of-measure changes.",
      );
    const [category] = await rows(
      `SELECT id FROM "ProductCategory" WHERE code='GENERAL'`,
      [],
      tx,
    );
    if (!category)
      throw new Error("Initialize inventory before registering materials.");
    const values = [
      input.name,
      input.sku,
      input.type,
      unit.id,
      String(cost),
      input.barcode || null,
      input.supplier,
      warehouse.warehouseName,
      input.bin,
      input.owner,
    ];
    const [product] = productId
      ? await rows(
          `UPDATE "Product" SET "productName"=$1,"productSku"=$2,"productType"=$3,"uomId"=$4,cost=$5,barcode=$6,supplier=$7,"warehouseName"=$8,"binLocation"=$9,owner=$10,"minThreshold"=$11 WHERE id=$12 RETURNING *`,
          [
            ...values,
            quantity(input.minThreshold ?? 0, "Minimum threshold", true),
            productId,
          ],
          tx,
        )
      : await rows(
          `INSERT INTO "Product" ("productName","productSku","productType","uomId",cost,barcode,supplier,"warehouseName","binLocation",owner,"categoryId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
          [...values, category.id],
          tx,
        );
    if (productId && Number(before.cost) !== cost)
      await revalueStandardCost(tx, product.id, cost);
    if (!productId) await openingStock(tx, product.id, qty, 0, actor);
    await event(
      tx,
      actor,
      "Product",
      product.id,
      productId ? "Updated" : "Created",
      before,
      product,
    );
    return product;
  });
}
export async function draftLegacyReceipt(productId: number, actor: StockActor) {
  return transaction(async (tx) => {
    const [p] = await rows(
      `SELECT * FROM "Product" WHERE id=$1 AND active`,
      [id(productId)],
      tx,
    );
    if (!p) throw new Error("Active product not found.");
    const [wh] = await rows(
      `SELECT id FROM "Warehouse" WHERE "warehouseName"=$1 AND status='Active' ORDER BY id LIMIT 1`,
      [p.warehouseName],
      tx,
    );
    if (!wh) throw new Error("Select a warehouse in the inventory workspace.");
    await defaults(tx, wh.id);
    const [source] = await rows(
      `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Vendor' ORDER BY id LIMIT 1`,
      [wh.id],
      tx,
    );
    const [dest] = await rows(
      `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Internal' ORDER BY id LIMIT 1`,
      [wh.id],
      tx,
    );
    return createMove(
      tx,
      {
        type: "Receipt",
        partner: p.supplier || "Review supplier",
        origin: "Material register",
        lines: [
          {
            productId,
            sourceId: source.id,
            destinationId: dest.id,
            quantity: 10,
            unitCost: Number(p.cost),
          },
        ],
      },
      actor,
    );
  });
}
