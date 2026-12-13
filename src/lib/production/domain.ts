import { Temporal } from "temporal-polyfill";
import type { StockActor, Row } from "@/lib/stock/domain";
export type ProductionActor = StockActor & { grants: readonly string[] };
export type ProductionState = { error?: string; success?: string; id?: number };
export type ComponentInput = {
  productId: number;
  quantity: number;
  uomId: number;
  childBomId?: number;
  scrapPercent?: number;
  operationSequence?: number;
  notes?: string;
};
export type OperationInput = {
  name: string;
  sequence: number;
  workCenterId: number;
  minutes: number;
  setupMinutes?: number;
  cleanupMinutes?: number;
  dependencies: number[];
  instructions?: string;
  worksheetId?: number;
  qualityRequired?: boolean;
};
export type OutputInput = {
  productId: number;
  quantity: number;
  accepted: number;
  rejected: number;
  lotId?: number;
  destinationId: number;
  kind?: string;
};
export type ProductionInput = {
  moId: number;
  quantity: number;
  accepted: number;
  rejected: number;
  consumptions: { productId: number; quantity: number }[];
  outputs: OutputInput[];
  notes?: string;
  key: string;
};
export const GRANTS = [
  "manufacturing.view",
  "manufacturing.manage",
  "manufacturing.configure",
  "manufacturing.approve",
  "manufacturing.confirm",
  "manufacturing.execute",
  "manufacturing.plan",
  "manufacturing.validate",
  "manufacturing.cancel",
  "manufacturing.cost",
  "manufacturing.export",
  "manufacturing.quality",
  "manufacturing.maintenance",
  "manufacturing.plm",
  "manufacturing.subcontract",
  "manufacturing.company_all",
  "manufacturing.assigned_all",
] as const;
export function permit(actor: ProductionActor, grant: string) {
  if (!actor.grants.includes(grant))
    throw new Error(`Permission denied: ${grant}.`);
}
export function finite(value: unknown, label: string, allowZero = false) {
  const n = Number(value);
  if (
    value === "" ||
    value == null ||
    !Number.isFinite(n) ||
    n < 0 ||
    (!allowZero && n === 0) ||
    n > 1e9
  )
    throw new Error(
      `${label} must be ${allowZero ? "non-negative" : "positive"}.`,
    );
  return n;
}
export function array<T = Record<string, unknown>>(
  value: unknown,
  label = "Lines",
): T[] {
  let data = value;
  if (typeof data === "string")
    try {
      data = JSON.parse(data);
    } catch {
      throw new Error(`${label} must contain valid JSON.`);
    }
  if (!Array.isArray(data) || data.length > 1000)
    throw new Error(`${label} must be a list of up to 1,000 entries.`);
  return data as T[];
}
export function validDate(value: unknown, label: string) {
  const raw = String(value);
  const date = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(raw)
    ? new Date(
        Number(
          Temporal.PlainDateTime.from(raw).toZonedDateTime("Asia/Colombo")
            .epochMilliseconds,
        ),
      )
    : new Date(raw);
  if (!Number.isFinite(date.getTime())) throw new Error(`${label} is invalid.`);
  return date;
}
export function dependencyOrder<
  T extends { sequence: number; dependencies: number[] },
>(operations: T[]): T[] {
  const bySeq = new Map(operations.map((o) => [o.sequence, o]));
  if (bySeq.size !== operations.length)
    throw new Error("Operation sequences must be unique.");
  const active = new Set<number>(),
    done = new Set<number>(),
    result: T[] = [];
  function visit(o: T) {
    if (active.has(o.sequence))
      throw new Error("Circular operation dependencies are not permitted.");
    if (done.has(o.sequence)) return;
    active.add(o.sequence);
    for (const seq of o.dependencies) {
      const dependency = bySeq.get(seq);
      if (!dependency) throw new Error("Operation dependency was not found.");
      visit(dependency);
    }
    active.delete(o.sequence);
    done.add(o.sequence);
    result.push(o);
  }
  for (const o of [...operations].sort((a, b) => a.sequence - b.sequence))
    visit(o);
  return result;
}
export function financialSafe(records: Row[], canCost: boolean) {
  if (canCost) return records;
  return records.map(
    (record) =>
      Object.fromEntries(
        Object.entries(record).filter(
          ([key]) =>
            !/(cost|rate|budget|value|variance)/i.test(key) &&
            ![
              "before",
              "after",
              "snapshot",
              "approvedSnapshot",
              "payload",
            ].includes(key),
        ),
      ) as Row,
  );
}
