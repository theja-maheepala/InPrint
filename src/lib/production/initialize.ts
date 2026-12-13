import "server-only";
import { rows, transaction } from "@/lib/stock/db";
import { defaults, event } from "@/lib/stock/ledger";
import { permit, type ProductionActor } from "./domain";
export async function initializeProduction(actor: ProductionActor) {
  permit(actor, "manufacturing.company_all");
  return transaction(async (tx) => {
    for (const warehouse of await rows(
      `SELECT * FROM "Warehouse" ORDER BY id`,
      [],
      tx,
    )) {
      const name = String(warehouse.companyName || "InPrint").trim();
      await rows(
        `INSERT INTO "ProductionCompany" (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
        [name],
        tx,
      );
      const [company] = await rows(
        `SELECT id FROM "ProductionCompany" WHERE name=$1`,
        [name],
        tx,
      );
      await rows(
        `UPDATE "Warehouse" SET "companyId"=coalesce("companyId",$1) WHERE id=$2`,
        [company.id, warehouse.id],
        tx,
      );
      await defaults(tx, warehouse.id);
      const [calendar] = await rows(
        `SELECT id FROM "ProductionCalendar" WHERE "companyId"=$1 LIMIT 1`,
        [company.id],
        tx,
      );
      if (!calendar)
        await rows(
          `INSERT INTO "ProductionCalendar" ("companyId",name) VALUES ($1,'Standard working week')`,
          [company.id],
          tx,
        );
    }
    await rows(
      `UPDATE "Product" SET "canManufacture"=true WHERE "productType" IN ('Finished Good','Semi-Finished Product')`,
      [],
      tx,
    );
    await rows(
      `UPDATE "WorkCenter" SET code='LEGACY-WC-'||id WHERE code IS NULL`,
      [],
      tx,
    );
    await event(
      tx,
      actor,
      "ProductionCompany",
      0,
      "Manufacturing initialized",
      null,
      null,
    );
    return {
      success:
        "Companies, warehouse links, calendars and production locations initialized. Assign legacy work centers and approve reusable revisions before creating orders.",
    };
  });
}
