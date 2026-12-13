import { toNumber } from "@/lib/inventory";
import type { MoProductOption } from "@/lib/manufacturing";
import { db } from "@/prisma/db";

function mapProduct(product: {
  id: number;
  productSku: string;
  productName: string;
  productType: string;
  onHand: unknown;
  reserved: unknown;
  uomId: number;
  uom?: { uomCode: string } | null;
}): MoProductOption {
  return {
    id: product.id,
    sku: product.productSku,
    name: product.productName,
    type: product.productType,
    uom: product.uom?.uomCode ?? "",
    uomId: product.uomId,
    onHand: toNumber(product.onHand),
    reserved: toNumber(product.reserved),
  };
}

export async function loadMoProductOptions() {
  const [finishedRows, componentRows] = await Promise.all([
    db.orm.public.Product.where({ productType: "Finished Good", active: true })
      .select(
        "active",
        "id",
        "productSku",
        "productName",
        "productType",
        "onHand",
        "reserved",
        "uomId",
      )
      .include("uom")
      .orderBy((p) => p.productSku.asc())
      .all(),
    db.orm.public.Product.where((p) =>
      p.productType.in(["Raw Material", "Component"]),
    )
      .select(
        "active",
        "id",
        "productSku",
        "productName",
        "productType",
        "onHand",
        "reserved",
        "uomId",
      )
      .include("uom")
      .orderBy((p) => p.productSku.asc())
      .all(),
  ]);

  return {
    finishedGoods: finishedRows.map(mapProduct),
    components: componentRows.filter((p) => p.active).map(mapProduct),
  };
}
