import "server-only";
import { rows, transaction } from "./db";
import { defaults, event } from "./ledger";
import { openingStock } from "./workflows";
import type { StockActor } from "./domain";
export async function initializeInventory(actor: StockActor) {
  return transaction(async (tx) => {
    const [done] = await rows(
      `SELECT id FROM "InventorySetting" WHERE key='ledgerInitialized'`,
      [],
      tx,
    );
    if (done) return { initialized: false };
    const labels = await rows(
      `SELECT DISTINCT "warehouseName" FROM "Product" WHERE ("onHand">0 OR reserved>0) AND "warehouseName" IS NOT NULL`,
      [],
      tx,
    );
    for (const source of labels) {
      const [known] = await rows(
        `SELECT id FROM "Warehouse" WHERE "warehouseName"=$1`,
        [source.warehouseName],
        tx,
      );
      if (!known)
        await rows(
          `INSERT INTO "Warehouse" ("warehouseName","warehouseCode","companyName",address,city,province,district,"postalCode","contactPerson","contactNumber","contactEmail",status,remarks) VALUES ($1,$2,'Legacy stock import','','','','','','','','','Active','Imported from an existing stock label. Review company, address and contact details.')`,
          [
            source.warehouseName,
            `LEGACY-${String(source.warehouseName)
              .replace(/[^a-z0-9]/gi, "")
              .slice(0, 30)
              .toUpperCase()}`,
          ],
          tx,
        );
    }
    const warehouses = await rows(`SELECT id FROM "Warehouse"`, [], tx);
    for (const wh of warehouses) await defaults(tx, wh.id);
    let [category] = await rows(
      `SELECT id FROM "ProductCategory" WHERE code='GENERAL'`,
      [],
      tx,
    );
    if (!category)
      [category] = await rows(
        `INSERT INTO "ProductCategory" ("categoryName",code) VALUES ('General inventory','GENERAL') RETURNING id`,
        [],
        tx,
      );
    await rows(
      `UPDATE "Product" SET "categoryId"=$1 WHERE "categoryId" IS NULL`,
      [category.id],
      tx,
    );
    const units = await rows(`SELECT * FROM "UnitOfMeasure"`, [], tx);
    for (const u of units) {
      const codes: Record<string, [string, number]> = {
        KG: ["Weight", 1],
        G: ["Weight", 0.001],
        L: ["Volume", 1],
        ML: ["Volume", 0.001],
        M: ["Length", 1],
        CM: ["Length", 0.01],
      };
      const conversion = codes[u.uomCode.toUpperCase()] || ["Units", 1];
      await rows(
        `UPDATE "UnitOfMeasure" SET category=$1,"conversionFactor"=$2 WHERE id=$3`,
        [conversion[0], conversion[1], u.id],
        tx,
      );
    }
    const products = await rows(`SELECT * FROM "Product" ORDER BY id`, [], tx);
    for (const p of products)
      await openingStock(tx, p.id, Number(p.onHand), Number(p.reserved), actor);
    for (const p of products) {
      if (Number(p.reserved) <= 0) continue;
      const [legacy] = await rows(
        `SELECT * FROM "InventoryReservation" WHERE reference='Legacy manufacturing allocation' AND "quantId" IN (SELECT id FROM "InventoryQuant" WHERE "productId"=$1) AND status='Active'`,
        [p.id],
        tx,
      );
      if (!legacy) continue;
      let remaining = Number(legacy.quantity);
      const materialLines = await rows(
        `SELECT l.* FROM "MoMaterialLine" l JOIN "ManufacturingOrder" m ON m.id=l."moId" WHERE l."productId"=$1 AND m.status<>'Completed' ORDER BY l.id`,
        [p.id],
        tx,
      );
      for (const line of materialLines) {
        const amount = Math.min(
          remaining,
          Math.max(
            0,
            Number(line.reservedQuantity) - Number(line.consumedQuantity),
          ),
        );
        if (amount > 0) {
          await rows(
            `INSERT INTO "InventoryReservation" ("quantId",reference,quantity,status,"createdAt") VALUES ($1,$2,$3,'Active',now())`,
            [legacy.quantId, `MO:${line.moId}`, amount],
            tx,
          );
          remaining -= amount;
        }
      }
      if (remaining > 0)
        await rows(
          `UPDATE "InventoryReservation" SET quantity=$1 WHERE id=$2`,
          [remaining, legacy.id],
          tx,
        );
      else
        await rows(
          `UPDATE "InventoryReservation" SET status='Released' WHERE id=$1`,
          [legacy.id],
          tx,
        );
    }
    for (const [key, value] of [
      ["ledgerInitialized", "true"],
      ["removalStrategy", "FIFO"],
      ["expirationPolicy", "Restrict"],
      ["currency", "LKR"],
      ["receiptTolerancePercent", "0"],
      ["deliveryTolerancePercent", "0"],
    ])
      await rows(
        `INSERT INTO "InventorySetting" (key,value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING`,
        [key, value],
        tx,
      );
    await event(tx, actor, "InventorySetting", 0, "Initialized", null, {
      products: products.length,
      warehouses: warehouses.length,
    });
    return {
      initialized: true,
      products: products.length,
      warehouses: warehouses.length,
    };
  });
}
