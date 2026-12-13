import { connection } from "next/server";
import { notFound } from "next/navigation";

import { MaterialDetailForm } from "@/components/inventory/material-detail-form";
import { requirePermission } from "@/lib/auth/dal";
import { type InventoryItem, toNumber } from "@/lib/inventory";
import { loadWarehouses } from "@/lib/warehouses";
import { db } from "@/prisma/db";

export const instant = false;

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("inventory.view");
  await requirePermission("inventory.valuation");
  await requirePermission("inventory.manage");
  await requirePermission("inventory.export");
  await connection();

  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const [{ options, operatingHours }, product] = await Promise.all([
    loadWarehouses(),
    db.orm.public.Product.where({ id: productId })
      .select(
        "id",
        "productSku",
        "productName",
        "productType",
        "barcode",
        "supplier",
        "warehouseName",
        "binLocation",
        "owner",
        "onHand",
        "reserved",
        "cost",
        "minThreshold",
      )
      .include("uom")
      .first(),
  ]);

  if (!product) notFound();

  const item: InventoryItem = {
    id: product.id,
    sku: product.productSku,
    name: product.productName,
    type: product.productType,
    barcode: product.barcode ?? "",
    supplier: product.supplier ?? "",
    warehouse: product.warehouseName ?? "",
    bin: product.binLocation ?? "",
    owner: product.owner ?? "",
    onHand: toNumber(product.onHand),
    reserved: toNumber(product.reserved),
    uom: product.uom?.uomCode ?? "",
    cost: toNumber(product.cost),
    minThreshold: toNumber(product.minThreshold),
  };

  const matchedWarehouse =
    options.find(
      (warehouse) =>
        warehouse.name === item.warehouse && warehouse.status === "Active",
    ) ??
    options.find((warehouse) => warehouse.name === item.warehouse) ??
    options.find((warehouse) => warehouse.status === "Active") ??
    options[0];

  return (
    <MaterialDetailForm
      item={item}
      warehouses={options}
      operatingHours={operatingHours}
      initialWarehouseId={matchedWarehouse ? String(matchedWarehouse.id) : ""}
    />
  );
}
