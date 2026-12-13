import { notFound } from "next/navigation";
import { requirePermission, userHasPermission } from "@/lib/auth/dal";
import { SECTIONS, MASTERS } from "@/lib/stock/catalog";
import {
  loadList,
  loadLookups,
  loadOverview,
  REPORTS,
  type Filters,
} from "@/lib/stock/queries";
import { InventoryWorkspace } from "@/components/stock/workspace";

export const instant = false;
export default async function InventorySectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Filters>;
}) {
  const user = await requirePermission("inventory.view");
  const { section } = await params;
  if (!SECTIONS.some((group) => group.items.some(([key]) => key === section)))
    notFound();
  const filters = await searchParams;
  const codes = [
    "inventory.manage",
    "inventory.confirm",
    "inventory.validate",
    "inventory.approve",
    "inventory.valuation",
    "inventory.export",
    "inventory.configure",
    "inventory.archive",
    "audit.view_all",
  ] as const;
  const grants = await Promise.all(
    codes.map((code) => userHasPermission(user, code)),
  );
  const permissions = Object.fromEntries(
    codes.map((code, i) => [code, grants[i]]),
  );
  const canValue = permissions["inventory.valuation"];
  if (
    (section === "valuation" ||
      MASTERS[section]?.financial ||
      (section === "reports" &&
        REPORTS[filters.report || "stock"]?.financial)) &&
    !canValue
  )
    await requirePermission("inventory.valuation");
  if (
    [
      "settings",
      "route-rules",
      "routes",
      "operation-types",
      "integrations",
      "taxes",
    ].includes(section)
  )
    await requirePermission("inventory.configure");
  if (section === "audit") await requirePermission("audit.view_all");
  const [list, lookups, overview] = await Promise.all([
    loadList(section, filters, canValue),
    loadLookups(),
    section === "overview" ? loadOverview(canValue, filters) : null,
  ]);
  return (
    <InventoryWorkspace
      key={`${section}:${JSON.stringify(filters)}`}
      section={section}
      filters={filters}
      records={list.records}
      total={list.total}
      page={list.page}
      lookups={lookups}
      overview={overview}
      permissions={permissions}
    />
  );
}
