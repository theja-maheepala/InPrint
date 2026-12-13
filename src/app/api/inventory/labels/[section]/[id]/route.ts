import bwipjs from "bwip-js/node";
import { requirePermission } from "@/lib/auth/dal";
import { rows, quote } from "@/lib/stock/db";
const labels: Record<
  string,
  { table: string; field: string; fallback?: string }
> = {
  products: { table: "Product", field: "barcode", fallback: "productSku" },
  variants: { table: "Product", field: "barcode", fallback: "productSku" },
  packages: {
    table: "InventoryPackage",
    field: "barcode",
    fallback: "reference",
  },
  packaging: { table: "InventoryPackaging", field: "barcode" },
  locations: { table: "StockLocation", field: "code" },
  lots: { table: "InventoryLot", field: "number" },
};
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ section: string; id: string }> },
) {
  await requirePermission("inventory.view");
  const { section, id } = await params;
  const spec = labels[section];
  const recordId = Number(id);
  if (!spec || !Number.isSafeInteger(recordId) || recordId <= 0)
    return new Response("Not found", { status: 404 });
  const [record] = await rows(
    `SELECT * FROM ${quote(spec.table)} WHERE id=$1`,
    [recordId],
  );
  const barcode =
    record?.[spec.field] || (spec.fallback ? record?.[spec.fallback] : null);
  if (!barcode)
    return new Response("This record has no barcode", { status: 404 });
  try {
    const svg = bwipjs.toSVG({
      bcid: "code128",
      text: String(barcode),
      height: 12,
      includetext: true,
      textxalign: "center",
      backgroundcolor: "FFFFFF",
      padding: 8,
    });
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Barcode cannot be encoded as Code 128", {
      status: 400,
    });
  }
}
