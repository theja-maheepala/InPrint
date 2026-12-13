import { readFile } from "node:fs/promises";
import path from "node:path";
import { productionActor } from "@/lib/production/actor";
import { companyAccess } from "@/lib/production/access";
import { rows } from "@/lib/stock/db";
import { id } from "@/lib/stock/domain";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await productionActor();
  try {
    const [record] = await rows(
      `SELECT * FROM "ProductionAttachment" WHERE id=$1`,
      [id((await params).id)],
    );
    if (!record) return new Response("Not found", { status: 404 });
    await companyAccess(actor, record.companyId);
    if (!/^[a-f0-9-]{36}$/.test(record.storageKey))
      throw new Error("Invalid document.");
    const data = await readFile(
      path.join(
        process.cwd(),
        "data",
        "production-documents",
        record.storageKey,
      ),
    );
    return new Response(data, {
      headers: {
        "Content-Type": record.mimeType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(record.filename)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Document unavailable", { status: 403 });
  }
}
