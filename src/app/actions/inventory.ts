"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/dal";
import type { InventoryFormState } from "@/lib/inventory";
import {
  MATERIAL_TYPES,
  MATERIAL_UOM_CODES,
  parseCsv,
  rowsToMaterialRecords,
} from "@/lib/inventory-csv";
import {
  saveLegacyMaterial,
  draftLegacyReceipt,
  type LegacyMaterial,
} from "@/lib/stock/legacy";
import { rows } from "@/lib/stock/db";
export type MaterialCsvImportResult = {
  created: number;
  skipped: number;
  errors: Array<{ row: number; sku?: string; message: string }>;
  error?: string;
  success?: boolean;
};
function input(form: FormData): LegacyMaterial {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  return {
    sku: text("sku").toUpperCase(),
    name: text("name"),
    type: text("type"),
    uom: text("uom").toUpperCase(),
    supplier: text("supplier"),
    barcode: text("barcode"),
    warehouseId: Number(text("warehouseId")),
    bin: text("bin"),
    owner: text("owner"),
    price: form.get("price"),
    qty: form.get("qty"),
    minThreshold: form.get("minThreshold") || 0,
  };
}
function errorMessage(e: unknown) {
  const error = e as Error & { code?: string };
  return error.code === "23505"
    ? "This SKU or barcode already exists."
    : error.code
      ? "Could not save the material. Check its linked records."
      : error.message;
}
export async function registerMaterial(
  _state: InventoryFormState | undefined,
  form: FormData,
): Promise<InventoryFormState> {
  const actor = await requirePermission("inventory.manage");
  await requirePermission("inventory.valuation");
  try {
    await saveLegacyMaterial(input(form), actor);
    revalidatePath("/inventory", "layout");
    return { success: true };
  } catch (e) {
    return { error: errorMessage(e) };
  }
}
export async function updateMaterial(
  _state: InventoryFormState | undefined,
  form: FormData,
): Promise<InventoryFormState> {
  const actor = await requirePermission("inventory.manage");
  await requirePermission("inventory.valuation");
  try {
    await saveLegacyMaterial(input(form), actor, Number(form.get("productId")));
    revalidatePath("/inventory", "layout");
    return { success: true };
  } catch (e) {
    return { error: errorMessage(e) };
  }
}
export async function receiveStock(productId: number) {
  const actor = await requirePermission("inventory.manage");
  await draftLegacyReceipt(productId, actor);
  revalidatePath("/inventory", "layout");
  redirect("/inventory/manage/receipts");
}
export async function importMaterialsFromCsv(
  form: FormData,
): Promise<MaterialCsvImportResult> {
  const actor = await requirePermission("inventory.manage");
  await requirePermission("inventory.valuation");
  const file = form.get("file");
  const empty = { created: 0, skipped: 0, errors: [] };
  if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024)
    return { ...empty, error: "Choose a non-empty CSV file up to 2 MB." };
  const parsed = rowsToMaterialRecords(parseCsv(await file.text()));
  if (parsed.error) return { ...empty, error: parsed.error };
  const warehouses = await rows(
    `SELECT id,"warehouseCode" FROM "Warehouse" WHERE status='Active'`,
  );
  const seen = new Set<string>();
  const result: MaterialCsvImportResult = { ...empty, errors: [] };
  for (const [index, row] of parsed.records.entries()) {
    const sku = row.sku.trim().toUpperCase();
    try {
      if (seen.has(sku)) throw new Error("Duplicate SKU in this CSV file.");
      seen.add(sku);
      if (!(MATERIAL_TYPES as readonly string[]).includes(row.type))
        throw new Error("Invalid material type.");
      if (
        !(MATERIAL_UOM_CODES as readonly string[]).includes(
          row.uom.toUpperCase(),
        )
      )
        throw new Error("Invalid unit of measure.");
      const warehouse = warehouses.find(
        (w) =>
          w.warehouseCode.toUpperCase() === row.warehouse_code.toUpperCase(),
      );
      if (!warehouse)
        throw new Error("Warehouse code was not found or is inactive.");
      await saveLegacyMaterial(
        {
          sku,
          name: row.name,
          type: row.type,
          uom: row.uom.toUpperCase(),
          supplier: row.supplier,
          barcode: row.barcode,
          warehouseId: warehouse.id,
          bin: row.bin,
          owner: row.owner,
          price: row.price,
          qty: row.qty,
        },
        actor,
      );
      result.created++;
    } catch (e) {
      result.skipped++;
      result.errors.push({ row: index + 2, sku, message: errorMessage(e) });
    }
  }
  revalidatePath("/inventory", "layout");
  return {
    ...result,
    errors: result.errors.slice(0, 50),
    success: result.created > 0,
    error: result.created
      ? undefined
      : "No materials were imported. Review the row errors.",
  };
}
