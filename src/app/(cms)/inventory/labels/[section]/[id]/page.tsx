import Image from "next/image";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/dal";
import { rows, quote } from "@/lib/stock/db";
import { PrintInventoryDocument } from "@/components/stock/print-document";
const sources: Record<string, { table: string; name: string }> = {
  products: { table: "Product", name: "productName" },
  variants: { table: "Product", name: "productName" },
  packages: { table: "InventoryPackage", name: "reference" },
  packaging: { table: "InventoryPackaging", name: "name" },
  locations: { table: "StockLocation", name: "locationName" },
  lots: { table: "InventoryLot", name: "number" },
};
export const instant = false;
export default async function InventoryLabelPage({
  params,
}: {
  params: Promise<{ section: string; id: string }>;
}) {
  await requirePermission("inventory.view");
  const { section, id } = await params;
  const spec = sources[section],
    recordId = Number(id);
  if (!spec || !Number.isSafeInteger(recordId) || recordId <= 0) notFound();
  const [record] = await rows(
    `SELECT * FROM ${quote(spec.table)} WHERE id=$1`,
    [recordId],
  );
  if (!record) notFound();
  return (
    <div className="flex flex-col items-start gap-4">
      <h1>{String(record[spec.name])}</h1>
      <Image
        src={`/api/inventory/labels/${section}/${id}`}
        alt={`Barcode for ${record[spec.name]}`}
        width={400}
        height={160}
        unoptimized
        className="max-w-full object-contain"
      />
      <PrintInventoryDocument />
    </div>
  );
}
