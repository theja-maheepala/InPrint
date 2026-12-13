import "server-only";
import { rows, transaction } from "@/lib/stock/db";
import { companyIds } from "./access";
import { notify } from "./masters";
import type { ProductionActor } from "./domain";
export async function refreshProductionNotifications(actor: ProductionActor) {
  const companies = await companyIds(actor);
  return transaction(async (tx) => {
    const day = new Date().toISOString().slice(0, 10);
    for (const order of await rows(
      `SELECT * FROM "ManufacturingOrder" WHERE "managedFlow" AND status NOT IN ('Done','Cancelled') AND deadline<now() AND ($1::int[] IS NULL OR "companyId"=ANY($1))`,
      [companies],
      tx,
    ))
      await notify(
        tx,
        order.companyId,
        `LATE:${order.id}:${day}`,
        "Production deadline overdue",
        order.moNumber,
        "ManufacturingOrder",
        order.id,
        order.responsibleId,
      );
    for (const equipment of await rows(
      `SELECT * FROM "ProductionEquipment" WHERE status='Active' AND "nextMaintenance"<=now()+interval '7 days' AND ($1::int[] IS NULL OR "companyId"=ANY($1))`,
      [companies],
      tx,
    ))
      await notify(
        tx,
        equipment.companyId,
        `MAINT-DUE:${equipment.id}:${day}`,
        "Equipment maintenance due",
        equipment.name,
        "ProductionEquipment",
        equipment.id,
        equipment.responsibleId,
      );
  });
}
