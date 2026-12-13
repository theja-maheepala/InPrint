import { connection } from "next/server";

import { InventoryClient } from "@/components/inventory/inventory-client";
import { requirePermission } from "@/lib/auth/dal";
import { type InventoryItem, toNumber } from "@/lib/inventory";
import { loadWarehouses } from "@/lib/warehouses";
import { db } from "@/prisma/db";

export const instant = false;

export default async function InventoryPage() {
  await requirePermission("inventory.view");
  await requirePermission("inventory.valuation");
  await requirePermission("inventory.manage");
  await requirePermission("inventory.export");
  await connection();

  const [{ warehouses, options, operatingHours }, products] = await Promise.all(
    [
      loadWarehouses(),
      db.orm.public.Product.select(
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
        .orderBy((p) => p.productSku.asc())
        .all(),
    ],
  );

  const items: InventoryItem[] = products.map((product) => ({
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
  }));

  return (
    <InventoryClient
      items={items}
      warehouses={warehouses}
      warehouseOptions={options}
      operatingHours={operatingHours}
    />
  );
}
