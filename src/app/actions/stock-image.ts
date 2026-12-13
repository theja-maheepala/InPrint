"use server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { requirePermission } from "@/lib/auth/dal";
export async function uploadStockImage(
  form: FormData,
): Promise<{ url?: string; error?: string }> {
  await requirePermission("inventory.manage");
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0 || file.size > 5 * 1024 * 1024)
    return { error: "Choose a PNG, JPEG or WebP image up to 5 MB." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "png"
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? "jpg"
      : bytes.subarray(0, 4).toString() === "RIFF" &&
          bytes.subarray(8, 12).toString() === "WEBP"
        ? "webp"
        : null;
  if (!extension) return { error: "This file is not a supported image." };
  const filename = `${randomUUID()}.${extension}`;
  const directory = path.join(process.cwd(), "data", "inventory-images");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), bytes, { flag: "wx" });
  return { url: `/api/inventory/images/${filename}` };
}
