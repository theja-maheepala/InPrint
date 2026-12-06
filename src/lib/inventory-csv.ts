import { UOM_OPTIONS } from "@/lib/inventory";

export const MATERIAL_CSV_HEADERS = [
  "sku",
  "name",
  "type",
  "uom",
  "supplier",
  "barcode",
  "warehouse_code",
  "bin",
  "owner",
  "price",
  "qty",
] as const;

export type MaterialCsvHeader = (typeof MATERIAL_CSV_HEADERS)[number];

export type MaterialCsvRow = Record<MaterialCsvHeader, string>;

export const MATERIAL_TYPES = [
  "Raw Material",
  "Component",
  "Finished Good",
] as const;

export const MATERIAL_UOM_CODES = UOM_OPTIONS.map((u) => u.code);

/** Sample rows that open cleanly in Excel and match registration rules. */
export const MATERIAL_CSV_SAMPLE_ROWS: MaterialCsvRow[] = [
  {
    sku: "RM-STL-001",
    name: "Steel Sheet",
    type: "Raw Material",
    uom: "PCS",
    supplier: "Apex Steel Corp.",
    barcode: "",
    warehouse_code: "WH-001",
    bin: "Rack A-01",
    owner: "Internal",
    price: "1250.00",
    qty: "100",
  },
  {
    sku: "CMP-BRKT-010",
    name: "Bracket Assembly",
    type: "Component",
    uom: "PCS",
    supplier: "Precision Parts Ltd",
    barcode: "8901002003001",
    warehouse_code: "WH-001",
    bin: "Bin B-12",
    owner: "Internal",
    price: "85.50",
    qty: "250",
  },
];

export function buildMaterialCsvTemplate(): string {
  const header = MATERIAL_CSV_HEADERS.join(",");
  const rows = MATERIAL_CSV_SAMPLE_ROWS.map((row) =>
    MATERIAL_CSV_HEADERS.map((key) => csvEscape(row[key])).join(","),
  );
  // UTF-8 BOM helps Excel detect encoding correctly.
  return `\uFEFF${[header, ...rows].join("\n")}\n`;
}

export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function parseCsv(text: string): string[][] {
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell.trim());
      cell = "";
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      continue;
    }
    cell += char;
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);

  return rows;
}

export function rowsToMaterialRecords(rows: string[][]): {
  records: MaterialCsvRow[];
  error?: string;
} {
  if (rows.length === 0) {
    return { records: [], error: "The CSV file is empty." };
  }

  const headerRow = rows[0].map((h) => h.trim().toLowerCase());
  const missing = MATERIAL_CSV_HEADERS.filter(
    (header) => !headerRow.includes(header),
  );
  if (missing.length > 0) {
    return {
      records: [],
      error: `Missing required columns: ${missing.join(", ")}.`,
    };
  }

  const indexByHeader = Object.fromEntries(
    MATERIAL_CSV_HEADERS.map((header) => [header, headerRow.indexOf(header)]),
  ) as Record<MaterialCsvHeader, number>;

  const records: MaterialCsvRow[] = [];
  for (const raw of rows.slice(1)) {
    if (raw.every((value) => value.trim() === "")) continue;
    const record = {} as MaterialCsvRow;
    for (const header of MATERIAL_CSV_HEADERS) {
      record[header] = String(raw[indexByHeader[header]] ?? "").trim();
    }
    records.push(record);
  }

  if (records.length === 0) {
    return { records: [], error: "No data rows found in the CSV file." };
  }

  return { records };
}
