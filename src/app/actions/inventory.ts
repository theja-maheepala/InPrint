"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/dal";
import { buildAuditChanges, recordAudit } from "@/lib/audit";
import {
  type InventoryFormState,
  toNumber,
  UOM_OPTIONS,
} from "@/lib/inventory";
import {
  MATERIAL_TYPES,
  MATERIAL_UOM_CODES,
  parseCsv,
  rowsToMaterialRecords,
  type MaterialCsvRow,
} from "@/lib/inventory-csv";
import { db } from "@/prisma/db";

const UOM_NAME_BY_CODE = Object.fromEntries(
  UOM_OPTIONS.map((u) => [u.code, u.name]),
) as Record<string, string>;

const MATERIAL_TYPE_SET = new Set<string>(MATERIAL_TYPES);
const MATERIAL_UOM_SET = new Set<string>(MATERIAL_UOM_CODES);

export type MaterialCsvImportResult = {
  created: number;
  skipped: number;
  errors: Array<{ row: number; sku?: string; message: string }>;
  error?: string;
  success?: boolean;
};

async function findOrCreateUom(code: string) {
  const uomCode = code.trim().toUpperCase();
  const existing = await db.orm.public.UnitOfMeasure.where({ uomCode }).first();
  if (existing) return existing;

  return db.orm.public.UnitOfMeasure.create({
    uomCode,
    uomName: UOM_NAME_BY_CODE[uomCode] ?? uomCode,
  });
}

function validateMaterialCsvRow(row: MaterialCsvRow): string | null {
  if (!row.sku) return "Product code (sku) is required.";
  if (!row.name) return "Product name is required.";
  if (!row.type) return "Product type is required.";
  if (!MATERIAL_TYPE_SET.has(row.type)) {
    return `Invalid type "${row.type}". Use: ${MATERIAL_TYPES.join(", ")}.`;
  }
  if (!row.uom) return "Unit of measure (uom) is required.";
  if (!MATERIAL_UOM_SET.has(row.uom.toUpperCase())) {
    return `Invalid uom "${row.uom}". Use: ${MATERIAL_UOM_CODES.join(", ")}.`;
  }
  if (!row.supplier) return "Supplier is required.";
  if (!row.warehouse_code) return "Warehouse code is required.";
  if (!row.bin) return "Storage location (bin) is required.";
  if (!row.owner) return "Stock owner is required.";
  if (toNumber(row.price) < 0) return "Purchase price cannot be negative.";
  if (toNumber(row.qty) < 0) return "Initial quantity cannot be negative.";
  return null;
}

export async function registerMaterial(
  _prevState: InventoryFormState | undefined,
  formData: FormData,
): Promise<InventoryFormState> {
  const actor = await requireUser();

  const sku = String(formData.get("sku") ?? "")
    .trim()
    .toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const uomCode = String(formData.get("uom") ?? "")
    .trim()
    .toUpperCase();
  const supplier = String(formData.get("supplier") ?? "").trim();
  const barcode = String(formData.get("barcode") ?? "").trim();
  const warehouseId = Number(formData.get("warehouseId"));
  const bin = String(formData.get("bin") ?? "").trim();
  const owner = String(formData.get("owner") ?? "").trim();
  const cost = toNumber(formData.get("price"));
  const qty = toNumber(formData.get("qty"));

  if (!sku) return { error: "Product code is required." };
  if (!name) return { error: "Product name is required." };
  if (!type) return { error: "Product type is required." };
  if (!uomCode) return { error: "Unit of measure is required." };
  if (!supplier) return { error: "Supplier is required." };
  if (!Number.isInteger(warehouseId) || warehouseId <= 0) {
    return { error: "Select a warehouse." };
  }
  if (!bin) return { error: "Storage location is required." };
  if (!owner) return { error: "Stock owner is required." };
  if (cost < 0) return { error: "Purchase price cannot be negative." };
  if (qty < 0) return { error: "Initial quantity cannot be negative." };

  const warehouse = await db.orm.public.Warehouse.where({
    id: warehouseId,
  }).first();
  if (!warehouse) {
    return { error: "Selected warehouse was not found." };
  }
  if (warehouse.status !== "Active") {
    return { error: "Select an active warehouse." };
  }

  const existing = await db.orm.public.Product.where({
    productSku: sku,
  }).first();
  if (existing) {
    return { error: `SKU ${sku} is already registered.` };
  }

  const uom = await findOrCreateUom(uomCode);

  const product = await db.orm.public.Product.create({
    productName: name,
    productSku: sku,
    productType: type,
    uomId: uom.id,
    salesPrice: "0",
    cost: String(cost),
    barcode: barcode || null,
    supplier,
    warehouseName: warehouse.warehouseName,
    binLocation: bin,
    owner,
    onHand: String(qty),
    reserved: "0",
    minThreshold: "0",
  });

  await recordAudit({
    actor,
    action: "MATERIAL_CREATED",
    summary: `Registered material ${sku}`,
    entityType: "Product",
    entityId: product.id,
    changes: buildAuditChanges({
      after: {
        sku,
        name,
        type,
        uom: uomCode,
        supplier,
        barcode: barcode || null,
        warehouse: warehouse.warehouseName,
        bin,
        owner,
        cost,
        qty,
      },
    }),
  });

  revalidatePath("/inventory");
  return { success: true };
}

export async function updateMaterial(
  _prevState: InventoryFormState | undefined,
  formData: FormData,
): Promise<InventoryFormState> {
  const actor = await requireUser();

  const productId = Number(formData.get("productId"));
  const sku = String(formData.get("sku") ?? "")
    .trim()
    .toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const uomCode = String(formData.get("uom") ?? "")
    .trim()
    .toUpperCase();
  const supplier = String(formData.get("supplier") ?? "").trim();
  const barcode = String(formData.get("barcode") ?? "").trim();
  const warehouseId = Number(formData.get("warehouseId"));
  const bin = String(formData.get("bin") ?? "").trim();
  const owner = String(formData.get("owner") ?? "").trim();
  const cost = toNumber(formData.get("price"));
  const qty = toNumber(formData.get("qty"));
  const minThreshold = toNumber(formData.get("minThreshold"));

  if (!Number.isInteger(productId) || productId <= 0) {
    return { error: "Invalid material." };
  }
  if (!sku) return { error: "Product code is required." };
  if (!name) return { error: "Product name is required." };
  if (!type) return { error: "Product type is required." };
  if (!uomCode) return { error: "Unit of measure is required." };
  if (!supplier) return { error: "Supplier is required." };
  if (!Number.isInteger(warehouseId) || warehouseId <= 0) {
    return { error: "Select a warehouse." };
  }
  if (!bin) return { error: "Storage location is required." };
  if (!owner) return { error: "Stock owner is required." };
  if (cost < 0) return { error: "Purchase price cannot be negative." };
  if (qty < 0) return { error: "On-hand quantity cannot be negative." };
  if (minThreshold < 0) return { error: "Min threshold cannot be negative." };

  const product = await db.orm.public.Product.where({ id: productId }).first();
  if (!product) {
    return { error: "Material was not found." };
  }

  const skuOwner = await db.orm.public.Product.where({
    productSku: sku,
  }).first();
  if (skuOwner && skuOwner.id !== productId) {
    return { error: `SKU ${sku} is already registered.` };
  }

  const warehouse = await db.orm.public.Warehouse.where({
    id: warehouseId,
  }).first();
  if (!warehouse) {
    return { error: "Selected warehouse was not found." };
  }
  if (warehouse.status !== "Active") {
    return { error: "Select an active warehouse." };
  }

  if (qty < toNumber(product.reserved)) {
    return {
      error: `On-hand quantity cannot be below reserved (${toNumber(product.reserved)}).`,
    };
  }

  const uom = await findOrCreateUom(uomCode);

  await db.orm.public.Product.where({ id: productId }).update({
    productName: name,
    productSku: sku,
    productType: type,
    uomId: uom.id,
    cost: String(cost),
    barcode: barcode || null,
    supplier,
    warehouseName: warehouse.warehouseName,
    binLocation: bin,
    owner,
    onHand: String(qty),
    minThreshold: String(minThreshold),
  });

  await recordAudit({
    actor,
    action: "MATERIAL_UPDATED",
    summary: `Updated material ${sku}`,
    entityType: "Product",
    entityId: productId,
    changes: buildAuditChanges({
      before: {
        sku: product.productSku,
        name: product.productName,
        type: product.productType,
        supplier: product.supplier,
        barcode: product.barcode,
        warehouse: product.warehouseName,
        bin: product.binLocation,
        owner: product.owner,
        cost: toNumber(product.cost),
        qty: toNumber(product.onHand),
        minThreshold: toNumber(product.minThreshold),
      },
      after: {
        sku,
        name,
        type,
        uom: uomCode,
        supplier,
        barcode: barcode || null,
        warehouse: warehouse.warehouseName,
        bin,
        owner,
        cost,
        qty,
        minThreshold,
      },
    }),
  });

  revalidatePath("/inventory");
  revalidatePath(`/inventory/${productId}`);
  return { success: true };
}

export async function receiveStock(productId: number) {
  const actor = await requireUser();

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new Error("Invalid product.");
  }

  const product = await db.orm.public.Product.where({ id: productId }).first();
  if (!product) {
    throw new Error("Product not found.");
  }

  const previousQty = toNumber(product.onHand);
  const nextQty = previousQty + 10;

  await db.orm.public.Product.where({ id: productId }).update({
    onHand: String(nextQty),
  });

  await recordAudit({
    actor,
    action: "MATERIAL_STOCK_RECEIVED",
    summary: `Received +10 stock for ${product.productSku}`,
    entityType: "Product",
    entityId: product.id,
    changes: buildAuditChanges({
      before: { onHand: previousQty },
      after: { onHand: nextQty },
      meta: { delta: 10, sku: product.productSku },
    }),
  });

  revalidatePath("/inventory");
  revalidatePath(`/inventory/${productId}`);
}

export async function importMaterialsFromCsv(
  formData: FormData,
): Promise<MaterialCsvImportResult> {
  const actor = await requireUser();

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { created: 0, skipped: 0, errors: [], error: "Choose a CSV file to import." };
  }
  if (file.size === 0) {
    return { created: 0, skipped: 0, errors: [], error: "The selected file is empty." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return {
      created: 0,
      skipped: 0,
      errors: [],
      error: "CSV file must be 2 MB or smaller.",
    };
  }

  const text = await file.text();
  const parsed = rowsToMaterialRecords(parseCsv(text));
  if (parsed.error) {
    return { created: 0, skipped: 0, errors: [], error: parsed.error };
  }

  const warehouses = await db.orm.public.Warehouse.select(
    "id",
    "warehouseCode",
    "warehouseName",
    "status",
  ).all();
  const warehouseByCode = new Map(
    warehouses.map((warehouse) => [
      warehouse.warehouseCode.trim().toUpperCase(),
      warehouse,
    ]),
  );

  const seenSkus = new Set<string>();
  const createdSkus: string[] = [];
  let created = 0;
  let skipped = 0;
  const errors: MaterialCsvImportResult["errors"] = [];

  for (const [index, row] of parsed.records.entries()) {
    const rowNumber = index + 2;
    const sku = row.sku.trim().toUpperCase();
    const validationError = validateMaterialCsvRow({
      ...row,
      sku,
      uom: row.uom.trim().toUpperCase(),
    });

    if (validationError) {
      errors.push({ row: rowNumber, sku: sku || undefined, message: validationError });
      skipped += 1;
      continue;
    }

    if (seenSkus.has(sku)) {
      errors.push({
        row: rowNumber,
        sku,
        message: `Duplicate SKU ${sku} in the CSV file.`,
      });
      skipped += 1;
      continue;
    }
    seenSkus.add(sku);

    const warehouseCode = row.warehouse_code.trim().toUpperCase();
    const warehouse = warehouseByCode.get(warehouseCode);
    if (!warehouse) {
      errors.push({
        row: rowNumber,
        sku,
        message: `Warehouse code ${warehouseCode} was not found.`,
      });
      skipped += 1;
      continue;
    }
    if (warehouse.status !== "Active") {
      errors.push({
        row: rowNumber,
        sku,
        message: `Warehouse ${warehouseCode} is not active.`,
      });
      skipped += 1;
      continue;
    }

    const existing = await db.orm.public.Product.where({
      productSku: sku,
    }).first();
    if (existing) {
      errors.push({
        row: rowNumber,
        sku,
        message: `SKU ${sku} is already registered.`,
      });
      skipped += 1;
      continue;
    }

    try {
      const uom = await findOrCreateUom(row.uom);
      await db.orm.public.Product.create({
        productName: row.name.trim(),
        productSku: sku,
        productType: row.type.trim(),
        uomId: uom.id,
        salesPrice: "0",
        cost: String(toNumber(row.price)),
        barcode: row.barcode.trim() || null,
        supplier: row.supplier.trim(),
        warehouseName: warehouse.warehouseName,
        binLocation: row.bin.trim(),
        owner: row.owner.trim(),
        onHand: String(toNumber(row.qty)),
        reserved: "0",
        minThreshold: "0",
      });
      created += 1;
      createdSkus.push(sku);
    } catch (error) {
      errors.push({
        row: rowNumber,
        sku,
        message:
          error instanceof Error
            ? error.message
            : "Could not create this material.",
      });
      skipped += 1;
    }
  }

  if (created > 0) {
    await recordAudit({
      actor,
      action: "MATERIAL_CSV_IMPORTED",
      summary: `Imported ${created} material${created === 1 ? "" : "s"} from CSV`,
      entityType: "Product",
      changes: buildAuditChanges({
        after: {
          created,
          skipped,
          fileName: file.name,
        },
        meta: {
          createdSkus,
          errorCount: errors.length,
        },
      }),
    });
    revalidatePath("/inventory");
  }

  return {
    created,
    skipped,
    errors: errors.slice(0, 50),
    success: created > 0,
    error:
      created === 0
        ? "No materials were imported. Fix the row errors and try again."
        : undefined,
  };
}
