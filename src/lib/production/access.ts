import "server-only";
import { rows, type Tx } from "@/lib/stock/db";
import { id } from "@/lib/stock/domain";
import { permit, type ProductionActor } from "./domain";
export async function companyIds(
  actor: ProductionActor,
  tx?: Tx,
): Promise<number[] | null> {
  if (actor.grants.includes("manufacturing.company_all")) return null;
  return (
    await rows(
      `SELECT "companyId" FROM "ProductionMembership" WHERE "userId"=$1`,
      [actor.id],
      tx,
    )
  ).map((r) => r.companyId);
}
export async function companyAccess(
  actor: ProductionActor,
  companyId: unknown,
  tx?: Tx,
  allowInactive = false,
) {
  const key = id(companyId, "company");
  const [company] = await rows(
    `SELECT * FROM "ProductionCompany" WHERE id=$1 AND (active OR $2)`,
    [key, allowInactive],
    tx,
  );
  if (!company) throw new Error("Select an active company.");
  const allowed = await companyIds(actor, tx);
  if (allowed && !allowed.includes(key))
    throw new Error("Permission denied for this company.");
  return company;
}
export async function orderAccess(
  actor: ProductionActor,
  orderId: unknown,
  tx: Tx,
  allowInactive = false,
) {
  const [mo] = await rows(
    `SELECT * FROM "ManufacturingOrder" WHERE id=$1 FOR UPDATE`,
    [id(orderId, "manufacturing order")],
    tx,
  );
  if (!mo || !mo.managedFlow)
    throw new Error("Select an order in the manufacturing workspace.");
  await companyAccess(actor, mo.companyId, tx, allowInactive);
  return mo;
}
export async function workAccess(
  actor: ProductionActor,
  workId: unknown,
  tx: Tx,
) {
  const [wo] = await rows(
    `SELECT * FROM "ProductionWorkOrder" WHERE id=$1 FOR UPDATE`,
    [id(workId, "work order")],
    tx,
  );
  if (!wo) throw new Error("Work order not found.");
  const mo = await orderAccess(actor, wo.moId, tx);
  if (
    !actor.grants.includes("manufacturing.assigned_all") &&
    wo.assignedId !== actor.id
  )
    throw new Error("Only assigned operators can execute this work order.");
  return { wo, mo };
}
export function configurationAccess(actor: ProductionActor, section: string) {
  permit(
    actor,
    section === "memberships" ? "users.manage" : "manufacturing.configure",
  );
}
