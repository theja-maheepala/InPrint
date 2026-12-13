import "server-only";
import { rows, transaction, quote } from "@/lib/stock/db";
import { createMove, postMove, event } from "@/lib/stock/ledger";
import { id, round, type MoveInput } from "@/lib/stock/domain";
import { companyAccess, orderAccess } from "./access";
import { availableQuants, releaseReservations, reserveOrder } from "./orders";
import { permit, finite, type ProductionActor } from "./domain";
import { PRODUCTION_MASTERS } from "./catalog";
export async function archiveProduction(
  section: string,
  recordId: number,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.configure");
  const spec = PRODUCTION_MASTERS[section];
  if (!spec?.fields.some((f) => f.key === "active"))
    throw new Error(
      "This record uses a controlled lifecycle instead of archiving.",
    );
  return transaction(async (tx) => {
    const [record] = await rows(
      `SELECT * FROM ${quote(spec.table)} WHERE id=$1 FOR UPDATE`,
      [id(recordId)],
      tx,
    );
    if (!record) throw new Error("Record not found.");
    await companyAccess(
      actor,
      section === "companies" ? record.id : record.companyId,
      tx,
    );
    if (section === "companies") permit(actor, "manufacturing.company_all");
    await rows(
      `UPDATE ${quote(spec.table)} SET active=false WHERE id=$1`,
      [record.id],
      tx,
    );
    await event(tx, actor, spec.table, record.id, "Archived", record, {
      active: false,
    });
    return record;
  });
}
export async function readNotification(
  recordId: number,
  actor: ProductionActor,
) {
  return transaction(async (tx) => {
    const [notification] = await rows(
      `SELECT * FROM "ProductionNotification" WHERE id=$1`,
      [id(recordId)],
      tx,
    );
    if (!notification) throw new Error("Notification not found.");
    await companyAccess(actor, notification.companyId, tx);
    if (notification.userId && notification.userId !== actor.id)
      throw new Error("This notification belongs to another user.");
    await rows(
      `UPDATE "ProductionNotification" SET "readAt"=coalesce("readAt",now()) WHERE id=$1`,
      [notification.id],
      tx,
    );
    return notification;
  });
}
export async function scrapMaterials(
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.execute");
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, input.moId, tx);
    if (mo.status !== "In Progress")
      throw new Error("Start the manufacturing order before recording scrap.");
    if (
      !actor.grants.includes("manufacturing.assigned_all") &&
      mo.responsibleId !== actor.id
    )
      throw new Error("Only the responsible operator can record scrap.");
    const [record] = await rows(
      `SELECT id FROM "ProductionRecord" WHERE "moId"=$1 LIMIT 1`,
      [mo.id],
      tx,
    );
    if (record)
      throw new Error(
        "Record component scrap before finished output so its cost can be allocated.",
      );
    const productId = id(input.productId),
      qty = finite(input.quantity, "Scrap quantity");
    const reason = String(input.reason || "").trim();
    if (!reason) throw new Error("A scrap reason is required.");
    const [component] = await rows(
      `SELECT id FROM "MoMaterialLine" WHERE "moId"=$1 AND "productId"=$2`,
      [mo.id, productId],
      tx,
    );
    if (!component) throw new Error("Select a component from the order's BOM.");
    await releaseReservations(tx, mo.id);
    let needed = qty;
    const lines: MoveInput["lines"] = [];
    for (const q of await availableQuants(tx, mo, productId)) {
      if (input.lotId && Number(input.lotId) !== q.lotId) continue;
      const amount = Math.min(needed, Number(q.quantity) - Number(q.reserved));
      if (amount <= 0) continue;
      lines.push({
        productId,
        sourceId: mo.sourceLocationId,
        destinationId: mo.scrapLocationId,
        quantity: amount,
        lotId: q.lotId || undefined,
        packageId: q.packageId || undefined,
        owner: q.owner,
      });
      needed = round(needed - amount);
      if (!needed) break;
    }
    if (needed > 0)
      throw new Error("Insufficient available component stock to scrap.");
    const move = await createMove(
      tx,
      { type: "Scrap", origin: mo.moNumber, remarks: reason, lines },
      actor,
    );
    await rows(
      `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
      [move.id],
      tx,
    );
    await postMove(tx, move.id, actor);
    await reserveOrder(tx, mo.id, actor);
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      "Component scrap recorded",
      null,
      { moveId: move.id, productId, quantity: qty, reason },
    );
    return move;
  });
}
