import "server-only";
import { Temporal } from "temporal-polyfill";
import { rows, transaction, type Tx } from "@/lib/stock/db";
import { event } from "@/lib/stock/ledger";
import { orderAccess, companyAccess } from "./access";
import {
  permit,
  array,
  dependencyOrder,
  validDate,
  type ProductionActor,
} from "./domain";
import { createOrder } from "./orders";
async function fit(
  tx: Tx,
  centerId: number,
  earliest: Date,
  minutes: number,
  companyId: number,
) {
  const [center] = await rows(
    `SELECT w.*,c.timezone,c.weekdays,c."startHour",c."endHour",c.holidays,c.active AS "calendarActive" FROM "WorkCenter" w JOIN "ProductionCalendar" c ON c.id=w."calendarId" WHERE w.id=$1 AND w."companyId"=$2`,
    [centerId, companyId],
    tx,
  );
  if (!center || center.status !== "Active" || !center.calendarActive)
    throw new Error("Configure an available work center and active calendar.");
  const occupied = await rows(
    `SELECT "startAt","endAt" FROM "ProductionScheduleSlot" WHERE "workCenterId"=$1 AND "endAt">$2`,
    [centerId, earliest],
    tx,
  );
  const outages = await rows(
    `SELECT "scheduledStart" AS "startAt","scheduledEnd" AS "endAt" FROM "ProductionMaintenance" WHERE "workCenterId"=$1 AND status NOT IN ('Repaired','Scrapped','Cancelled') AND "scheduledEnd">$2`,
    [centerId, earliest],
    tx,
  );
  const spans = (items: typeof occupied) =>
    items.map((i) => ({
      start: new Date(i.startAt).getTime(),
      end: new Date(i.endAt).getTime(),
    }));
  const booked = spans(occupied),
    blocked = spans(outages);
  const weekdays = String(center.weekdays).split(",").map(Number),
    holidays = array<string>(center.holidays);
  let cursor = Temporal.Instant.from(earliest.toISOString()).toZonedDateTimeISO(
    center.timezone,
  );
  let remaining = Math.max(1, minutes);
  const slots: { start: Date; end: Date }[] = [];
  // Minute-resolution slots support capacity, holidays, split shifts and maintenance blocks.
  for (let attempts = 0; remaining > 0 && attempts < 525600; attempts++) {
    const day = cursor.toPlainDate();
    const start = day.toZonedDateTime({
      timeZone: center.timezone,
      plainTime: { hour: Number(center.startHour) },
    });
    const end =
      Number(center.endHour) === 24
        ? day.add({ days: 1 }).toZonedDateTime({
            timeZone: center.timezone,
            plainTime: { hour: 0 },
          })
        : day.toZonedDateTime({
            timeZone: center.timezone,
            plainTime: { hour: Number(center.endHour) },
          });
    if (
      !weekdays.includes(cursor.dayOfWeek) ||
      holidays.includes(day.toString()) ||
      Temporal.ZonedDateTime.compare(cursor, end) >= 0
    ) {
      cursor = day.add({ days: 1 }).toZonedDateTime({
        timeZone: center.timezone,
        plainTime: { hour: Number(center.startHour) },
      });
      continue;
    }
    if (Temporal.ZonedDateTime.compare(cursor, start) < 0) cursor = start;
    const next = cursor.add({ minutes: 1 }),
      a = new Date(Number(cursor.epochMilliseconds)),
      b = new Date(Number(next.epochMilliseconds));
    const count = booked.filter(
      (s) => s.start < b.getTime() && s.end > a.getTime(),
    ).length;
    const unavailable = blocked.some(
      (s) => s.start < b.getTime() && s.end > a.getTime(),
    );
    if (count < Number(center.capacity) && !unavailable) {
      const previous = slots.at(-1);
      if (previous?.end.getTime() === a.getTime()) previous.end = b;
      else slots.push({ start: a, end: b });
      remaining -= 1;
    }
    cursor = next;
  }
  if (remaining > 0)
    throw new Error("No available capacity within the next year.");
  return slots;
}
export async function planOrder(
  orderId: number,
  startValue: unknown,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.plan");
  return transaction(async (tx) => {
    const mo = await orderAccess(actor, orderId, tx);
    if (!["Confirmed", "Planned"].includes(mo.status))
      throw new Error("Confirm the order before planning it.");
    const start = validDate(startValue || mo.scheduledStart, "Planning start");
    const work = await rows(
      `SELECT * FROM "ProductionWorkOrder" WHERE "moId"=$1 ORDER BY sequence`,
      [mo.id],
      tx,
    );
    await rows(
      `DELETE FROM "ProductionScheduleSlot" WHERE "workOrderId"=ANY($1::int[])`,
      [work.map((w) => w.id)],
      tx,
    );
    const ordered = dependencyOrder(
      work.map((w) => ({
        sequence: w.sequence,
        dependencies: array<number>(w.dependencies),
      })),
    );
    const ends = new Map<number, Date>();
    for (const operation of ordered) {
      const wo = work.find((w) => w.sequence === operation.sequence)!;
      const earliest = new Date(
        Math.max(
          start.getTime(),
          ...operation.dependencies.map((d) => ends.get(d)!.getTime()),
        ),
      );
      const [center] = await rows(
        `SELECT alternatives FROM "WorkCenter" WHERE id=$1`,
        [wo.workCenterId],
        tx,
      );
      let best: {
        centerId: number;
        slots: { start: Date; end: Date }[];
      } | null = null;
      for (const centerId of [
        wo.workCenterId,
        ...array<number>(center.alternatives),
      ]) {
        try {
          const slots = await fit(
            tx,
            centerId,
            earliest,
            Number(wo.plannedMinutes),
            mo.companyId,
          );
          if (!best || slots.at(-1)!.end < best.slots.at(-1)!.end)
            best = { centerId, slots };
        } catch (error) {
          if (centerId !== wo.workCenterId) continue;
          if (!array(center.alternatives).length) throw error;
        }
      }
      if (!best)
        throw new Error("No available work center or configured alternative.");
      for (const slot of best.slots)
        await rows(
          `INSERT INTO "ProductionScheduleSlot" ("workOrderId","workCenterId","startAt","endAt") VALUES ($1,$2,$3,$4)`,
          [wo.id, best.centerId, slot.start, slot.end],
          tx,
        );
      await rows(
        `UPDATE "ProductionWorkOrder" SET "workCenterId"=$1,"plannedStart"=$2,"plannedEnd"=$3 WHERE id=$4`,
        [best.centerId, best.slots[0].start, best.slots.at(-1)!.end, wo.id],
        tx,
      );
      ends.set(wo.sequence, best.slots.at(-1)!.end);
    }
    await rows(
      `UPDATE "ManufacturingOrder" SET status='Planned',"scheduledStart"=$1 WHERE id=$2`,
      [start, mo.id],
      tx,
    );
    await event(
      tx,
      actor,
      "ManufacturingOrder",
      mo.id,
      "Capacity planned",
      null,
      { start, ends: [...ends] },
    );
    return mo;
  });
}
export async function demandSuggestion(
  demandId: number,
  actor: ProductionActor,
  tx?: Tx,
) {
  const [demand] = await rows(
    `SELECT * FROM "ProductionDemand" WHERE id=$1 AND active`,
    [demandId],
    tx,
  );
  if (!demand) throw new Error("Demand period not found.");
  await companyAccess(actor, demand.companyId, tx);
  const [stock] = await rows(
    `SELECT coalesce(sum(q.quantity-q.reserved),0) free FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" WHERE q."productId"=$1 AND w."companyId"=$2 AND l."locationType" IN ('Internal','Transit') AND q.owner='Company'`,
    [demand.productId, demand.companyId],
    tx,
  );
  const [open] = await rows(
    `SELECT coalesce(sum(greatest(0,m."plannedQuantity"-coalesce((SELECT sum(r.accepted) FROM "ProductionRecord" r WHERE r."moId"=m.id),0))),0) qty FROM "ManufacturingOrder" m WHERE m."companyId"=$1 AND m."finishedProductId"=$2 AND m.status NOT IN ('Done','Cancelled') AND m."scheduledStart"<=$3`,
    [demand.companyId, demand.productId, demand.periodEnd],
    tx,
  );
  const forecast =
    Number(stock.free) +
    Number(open.qty) +
    Number(demand.plannedReplenishment) -
    Math.max(Number(demand.forecastDemand), Number(demand.actualDemand));
  return {
    ...demand,
    companyId: Number(demand.companyId),
    productId: Number(demand.productId),
    periodStart: demand.periodStart,
    periodEnd: demand.periodEnd,
    available: Number(stock.free),
    openProduction: Number(open.qty),
    forecastStock: forecast,
    suggestedProduction: Math.max(0, Number(demand.targetStock) - forecast),
  };
}
export async function generateDemand(
  demandId: number,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.plan");
  return transaction(async (tx) => {
    const demand = await demandSuggestion(demandId, actor, tx);
    const origin = `MPS:${demandId}`;
    const [existing] = await rows(
      `SELECT * FROM "ManufacturingOrder" WHERE origin=$1 AND status<>'Cancelled'`,
      [origin],
      tx,
    );
    if (existing)
      throw new Error(
        "A production order already exists for this demand period.",
      );
    if (demand.suggestedProduction <= 0)
      throw new Error("No additional production is required.");
    const order = await createOrder(
      {
        ...input,
        companyId: demand.companyId,
        quantity: demand.suggestedProduction,
        origin,
        scheduledStart: demand.periodStart,
        deadline: demand.periodEnd,
      },
      actor,
    );
    if (order.finishedProductId !== demand.productId)
      throw new Error("Select a BOM for the demand product.");
    await rows(
      `UPDATE "ProductionDemand" SET "plannedProduction"=$1 WHERE id=$2`,
      [demand.suggestedProduction, demandId],
      tx,
    );
    return order;
  });
}
