import { connection } from "next/server";
import { notFound } from "next/navigation";

import { MoDetailForm } from "@/components/manufacturing/mo-detail-form";
import { requireUser } from "@/lib/auth/dal";
import { loadManufacturingOrder } from "@/lib/manufacturing-order";
import { loadMoProductOptions } from "@/lib/manufacturing-products";

export const instant = false;

export default async function ManufacturingOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  await connection();

  const { id } = await params;
  const moId = Number(id);
  if (!Number.isInteger(moId) || moId <= 0) notFound();

  const [order, { components }] = await Promise.all([
    loadManufacturingOrder(moId),
    loadMoProductOptions(),
  ]);
  if (!order) notFound();

  return <MoDetailForm order={order} components={components} />;
}
