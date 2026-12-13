export type Row = Record<string, string | number | boolean | null>;
export type Option = {
  value: string;
  label: string;
  sourceId?: number;
  destinationId?: number;
  operation?: string;
};
export type StockActor = { id: number; name: string | null; email: string };
export const OPERATION_TYPES = [
  "Receipt",
  "Transfer",
  "Delivery",
  "Adjustment",
  "Scrap",
  "Consumption",
  "Production",
  "Dropship",
  "Return",
  "Packaging",
] as const;
export type OperationType =
  (typeof OPERATION_TYPES)[number] | "Production Hold" | "Production Scrap";
export type MoveInput = {
  id?: number;
  responsibleId?: number;
  type: OperationType;
  partner?: string;
  origin?: string;
  scheduledDate?: string;
  remarks?: string;
  batchId?: number;
  returnOfId?: number;
  lines: {
    productId: number;
    sourceId: number;
    destinationId: number;
    quantity: number;
    plannedQuantity?: number;
    unitCost?: number;
    lotId?: number;
    packageId?: number;
    destinationPackageId?: number;
    owner?: string;
    uomId?: number;
  }[];
};
export function quantity(
  value: unknown,
  label = "Quantity",
  allowZero = false,
): number {
  if (
    value === "" ||
    value === null ||
    value === undefined ||
    typeof value === "boolean"
  )
    throw new Error(`${label} is required.`);
  const n = Number(value);
  if (
    !Number.isFinite(n) ||
    n < 0 ||
    (!allowZero && n === 0) ||
    n > 1e12 ||
    Math.abs(n * 1e6 - Math.round(n * 1e6)) > 0.01
  ) {
    throw new Error(
      `${label} must be ${allowZero ? "non-negative" : "positive"}, with up to six decimal places.`,
    );
  }
  return n;
}
export function id(value: unknown, label = "Record"): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0)
    throw new Error(`Select a valid ${label.toLowerCase()}.`);
  return n;
}
export const round = (n: number) =>
  Math.round((n + Number.EPSILON) * 1e6) / 1e6;
export function replenishment(
  forecast: number,
  min: number,
  max: number,
  multiple: number,
) {
  if (forecast >= min) return 0;
  return round(Math.ceil((max - forecast) / (multiple || 1)) * (multiple || 1));
}
export function convertUom(
  qty: number,
  from: { category: string; conversionFactor: number },
  to: { category: string; conversionFactor: number },
) {
  if (from.category !== to.category)
    throw new Error("Units must belong to the same measurement category.");
  if (from.conversionFactor <= 0 || to.conversionFactor <= 0)
    throw new Error("Conversion factors must be positive.");
  return round((qty * from.conversionFactor) / to.conversionFactor);
}
export function allocateCost(amount: number, weights: number[]) {
  if (
    !weights.length ||
    weights.some((w) => w < 0) ||
    weights.reduce((a, b) => a + b, 0) <= 0
  )
    throw new Error("Allocation needs positive weights.");
  const total = weights.reduce((a, b) => a + b, 0);
  const allocations = weights.map((w) => round((amount * w) / total));
  allocations[allocations.length - 1] = round(
    allocations.at(-1)! + amount - allocations.reduce((a, b) => a + b, 0),
  );
  return allocations;
}
export function csv(rows: Row[]) {
  const columns = [...new Set(rows.flatMap(Object.keys))];
  const escape = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" +
    [
      columns.map(escape).join(","),
      ...rows.map((row) => columns.map((c) => escape(row[c])).join(",")),
    ].join("\r\n")
  );
}

export function excelXml(records: Row[]) {
  const columns = [...new Set(records.flatMap(Object.keys))];
  const escape = (value: unknown) =>
    String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const row = (values: unknown[]) =>
    `<Row>${values.map((v) => `<Cell><Data ss:Type="${typeof v === "number" ? "Number" : "String"}">${escape(v)}</Data></Cell>`).join("")}</Row>`;
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Inventory"><Table>${row(columns)}${records.map((r) => row(columns.map((c) => r[c]))).join("")}</Table></Worksheet></Workbook>`;
}
export function parseGs1(raw: string): {
  barcode: string;
  lot?: string;
  serial?: string;
  expiration?: string;
} {
  const code = raw.replace(/^\]C1/, "");
  if (!code.startsWith("01") || !/^\d{14}$/.test(code.slice(2, 16)))
    return { barcode: raw };
  const result: {
    barcode: string;
    lot?: string;
    serial?: string;
    expiration?: string;
  } = { barcode: code.slice(2, 16) };
  let tail = code.slice(16);
  while (tail) {
    if (tail[0] === "\x1d") {
      tail = tail.slice(1);
      continue;
    }
    const ai = tail.slice(0, 2);
    tail = tail.slice(2);
    if (ai === "17") {
      const value = tail.slice(0, 6);
      if (!/^\d{6}$/.test(value))
        throw new Error("Invalid GS1 expiration date.");
      result.expiration = `20${value.slice(0, 2)}-${value.slice(2, 4)}-${value.slice(4, 6) === "00" ? "01" : value.slice(4, 6)}`;
      tail = tail.slice(6);
    } else if (ai === "10" || ai === "21") {
      const end = tail.indexOf("\x1d");
      const value = end < 0 ? tail : tail.slice(0, end);
      if (!value || value.length > 20)
        throw new Error("Invalid GS1 lot / serial.");
      result[ai === "10" ? "lot" : "serial"] = value;
      tail = end < 0 ? "" : tail.slice(end + 1);
    } else throw new Error(`Unsupported GS1 application identifier: ${ai}`);
  }
  return result;
}
