"use server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { productionActor } from "@/lib/production/actor";
import { companyAccess, orderAccess } from "@/lib/production/access";
import { permit } from "@/lib/production/domain";
import { rows, transaction } from "@/lib/stock/db";
import { event } from "@/lib/stock/ledger";
import { revalidatePath } from "next/cache";
export async function uploadProductionDocument(form: FormData) {
  const actor = await productionActor();
  let savedPath: string | undefined;
  try {
    if (
      !actor.grants.some((g) =>
        [
          "manufacturing.manage",
          "manufacturing.quality",
          "manufacturing.configure",
        ].includes(g),
      )
    )
      permit(actor, "manufacturing.manage");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024)
      throw new Error("Choose an image, PDF or text document up to 10 MB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const png = bytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const pdf = bytes.subarray(0, 5).toString() === "%PDF-";
    const text = file.type === "text/plain" && !bytes.includes(0);
    const mime = png
      ? "image/png"
      : jpeg
        ? "image/jpeg"
        : pdf
          ? "application/pdf"
          : text
            ? "text/plain"
            : null;
    if (!mime) throw new Error("Unsupported document format.");
    const key = randomUUID();
    const dir = path.join(process.cwd(), "data", "production-documents");
    const result = await transaction(async (tx) => {
      const company = await companyAccess(actor, form.get("companyId"), tx);
      const moId = Number(form.get("moId")) || null;
      if (moId) {
        const mo = await orderAccess(actor, moId, tx);
        if (mo.companyId !== company.id)
          throw new Error("Order and document company must match.");
      }
      await mkdir(dir, { recursive: true });
      savedPath = path.join(dir, key);
      await writeFile(savedPath, bytes, { flag: "wx" });
      const [record] = await rows(
        `INSERT INTO "ProductionAttachment" ("companyId",filename,"storageKey","mimeType",size,"uploadedId","moId","createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,now()) RETURNING id`,
        [
          company.id,
          file.name.slice(0, 200),
          key,
          mime,
          file.size,
          actor.id,
          moId,
        ],
        tx,
      );
      await event(
        tx,
        actor,
        "ProductionAttachment",
        record.id,
        "Document uploaded",
        null,
        { filename: file.name },
      );
      return record;
    });
    revalidatePath("/manufacturing/manage/attachments");
    return { success: "Document uploaded.", id: result.id as number };
  } catch (error) {
    if (savedPath) await unlink(savedPath).catch(() => {});
    return { error: error instanceof Error ? error.message : "Upload failed." };
  }
}
