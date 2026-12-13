import { notFound } from "next/navigation";
import { refreshProductionNotifications } from "@/lib/production/notifications";
import { productionActor } from "@/lib/production/actor";
import { PRODUCTION_SECTIONS } from "@/lib/production/catalog";
import {
  listProduction,
  productionLookups,
  productionOverview,
  type ProductionFilters,
} from "@/lib/production/queries";
import { ProductionWorkspace } from "@/components/production/workspace";
export const instant = false;
export default async function ManufacturingPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<ProductionFilters>;
}) {
  const actor = await productionActor();
  const { section } = await params;
  if (!PRODUCTION_SECTIONS.some(([key]) => key === section)) notFound();
  const filters = await searchParams;
  if (section === "overview" || section === "notifications")
    await refreshProductionNotifications(actor);
  const [list, lookups, overview] = await Promise.all([
    listProduction(section, filters, actor),
    productionLookups(actor),
    section === "overview" ? productionOverview(actor) : undefined,
  ]);
  return (
    <ProductionWorkspace
      key={`${section}:${JSON.stringify(filters)}`}
      section={section}
      filters={filters}
      {...list}
      lookups={lookups}
      overview={overview}
      grants={[...actor.grants]}
    />
  );
}
