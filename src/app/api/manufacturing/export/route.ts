import { productionActor } from "@/lib/production/actor";
import { permit } from "@/lib/production/domain";
import {
  listProduction,
  type ProductionFilters,
} from "@/lib/production/queries";
import { csv, excelXml } from "@/lib/stock/domain";
export async function GET(request: Request) {
  const actor = await productionActor();
  try {
    permit(actor, "manufacturing.export");
    const params = new URL(request.url).searchParams;
    const section = params.get("section") || "orders";
    const result = await listProduction(
      section,
      Object.fromEntries(params) as ProductionFilters,
      actor,
      true,
    );
    const excel = params.get("format") === "excel";
    return new Response(
      excel ? excelXml(result.records) : csv(result.records),
      {
        headers: {
          "Content-Type": excel
            ? "application/vnd.ms-excel; charset=utf-8"
            : "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="manufacturing.${excel ? "xml" : "csv"}"`,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 403 },
    );
  }
}
