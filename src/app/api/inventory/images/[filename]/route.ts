import { readFile } from "node:fs/promises";
import path from "node:path";
import { requirePermission } from "@/lib/auth/dal";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  await requirePermission("inventory.view");
  const { filename } = await params;
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(filename))
    return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(
      path.join(process.cwd(), "data", "inventory-images", filename),
    );
    return new Response(bytes, {
      headers: {
        "Content-Type": filename.endsWith("png")
          ? "image/png"
          : filename.endsWith("jpg")
            ? "image/jpeg"
            : "image/webp",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
