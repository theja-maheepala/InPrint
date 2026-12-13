import { requirePermission, userHasPermission } from "@/lib/auth/dal";
import { loadList, REPORTS, type Filters } from "@/lib/stock/queries";
import { MASTERS, SECTIONS } from "@/lib/stock/catalog";
import { csv, excelXml } from "@/lib/stock/domain";
export async function GET(request: Request) {
  const user = await requirePermission("inventory.export");
  await requirePermission("inventory.view");
  const url = new URL(request.url),
    section = url.searchParams.get("section") || "stock";
  if (!SECTIONS.some((g) => g.items.some(([key]) => key === section)))
    return Response.json(
      { error: "Unknown inventory section" },
      { status: 400 },
    );
  const canValue = await userHasPermission(user, "inventory.valuation");
  const filters = Object.fromEntries(url.searchParams) as Filters;
  if (
    (section === "valuation" ||
      MASTERS[section]?.financial ||
      (section === "reports" &&
        REPORTS[filters.report || "stock"]?.financial)) &&
    !canValue
  )
    return Response.json(
      { error: "Valuation permission required" },
      { status: 403 },
    );
  if (
    [
      "settings",
      "routes",
      "route-rules",
      "operation-types",
      "integrations",
      "taxes",
    ].includes(section)
  )
    await requirePermission("inventory.configure");
  if (section === "audit") await requirePermission("audit.view_all");
  const result = await loadList(section, filters, canValue, true);
  const excel = url.searchParams.get("format") === "excel";
  return new Response(excel ? excelXml(result.records) : csv(result.records), {
    headers: {
      "Content-Type": excel
        ? "application/vnd.ms-excel; charset=utf-8"
        : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inventory-${section}.${excel ? "xml" : "csv"}"`,
      "Cache-Control": "no-store",
    },
  });
}
