import { connection } from "next/server";
import { notFound } from "next/navigation";

import { MoDetailForm } from "@/components/manufacturing/mo-detail-form";
import { requirePermission } from "@/lib/auth/dal";
import { loadManufacturingOrder } from "@/lib/manufacturing-order";
import { loadLookups } from "@/lib/stock/queries";
import { loadMoProductOptions } from "@/lib/manufacturing-products";

export const instant = false;

export default async function ManufacturingOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("manufacturing.view");
  await connection();

  const { id } = await params;
  const moId = Number(id);
  if (!Number.isInteger(moId) || moId <= 0) notFound();

  const [order, { components }, lookups] = await Promise.all([
    loadManufacturingOrder(moId),
    loadMoProductOptions(),
    loadLookups(),
  ]);
  if (!order) notFound();

  return (
    <MoDetailForm
      order={order}
      components={components}
      locationOptions={lookups.locations}
      lotOptions={lookups.lots}
    />
  );
}
