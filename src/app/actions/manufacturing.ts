"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/dal";
import type { ManufacturingFormState } from "@/lib/manufacturing";
import {
  saveManufacturing,
  deleteManufacturing,
  type ManufacturingInput,
} from "@/lib/stock/manufacturing";
function parseArray(raw: FormDataEntryValue | null): Record<string, unknown>[] {
  if (typeof raw !== "string")
    throw new Error("Add materials and routing operations.");
  const data: unknown = JSON.parse(raw);
  if (
    !Array.isArray(data) ||
    data.length > 500 ||
    data.some((r) => !r || typeof r !== "object")
  )
    throw new Error("Invalid order lines.");
  return data;
}
function input(form: FormData, update = false): ManufacturingInput {
  const materials = parseArray(form.get(update ? "materials" : "components"));
  const operations = parseArray(form.get("operations"));
  return {
    id: update ? Number(form.get("moId")) : undefined,
    finishedProductId: update
      ? undefined
      : Number(form.get("finishedProductId")),
    plannedQuantity: Number(form.get("plannedQuantity")),
    status: update ? String(form.get("status") || "") : "Planned",
    bomReference: String(form.get("bomReference") || ""),
    routingReference: String(form.get("routingReference") || ""),
    destinationId: form.get("destinationId")
      ? Number(form.get("destinationId"))
      : undefined,
    lotIds: String(form.get("finishedLotIds") || "")
      .split(",")
      .filter(Boolean)
      .map(Number),
    materials: materials.map((m) => ({
      productId: Number(m.productId),
      requiredQty: Number(m.requiredQty),
      reservedQty:
        m.reservedQty === undefined
          ? Number(m.requiredQty)
          : Number(m.reservedQty),
    })),
    operations: operations.map((o, i) => ({
      sequence: Number(o.sequence) || (i + 1) * 10,
      operationName: String(o.operationName || ""),
      workCenter: String(o.workCenter || ""),
      plannedDuration: Number(o.plannedDuration),
      status: String(o.status || "Pending"),
    })),
  };
}
function refresh(moId?: number) {
  revalidatePath("/manufacturing-orders", "layout");
  revalidatePath("/inventory", "layout");
  revalidatePath("/");
  if (moId) revalidatePath(`/manufacturing-orders/${moId}`);
}
function failure(e: unknown): ManufacturingFormState {
  const error = e as Error & { code?: string };
  console.error("Manufacturing operation failed", error);
  return {
    error: error.code
      ? "Could not save this order. Check linked records and references."
      : error.message || "Could not save this order.",
  };
}
export async function createManufacturingOrder(
  _state: ManufacturingFormState | undefined,
  form: FormData,
): Promise<ManufacturingFormState> {
  const actor = await requirePermission("manufacturing.manage");
  try {
    await saveManufacturing(input(form), actor);
  } catch (e) {
    return failure(e);
  }
  refresh();
  redirect("/manufacturing-orders");
}
export async function updateManufacturingOrder(
  _state: ManufacturingFormState | undefined,
  form: FormData,
): Promise<ManufacturingFormState> {
  const actor = await requirePermission("manufacturing.manage");
  if (form.get("status") === "Completed")
    await requirePermission("inventory.validate");
  try {
    const data = input(form, true);
    await saveManufacturing(data, actor);
    refresh(data.id);
    return { success: true, completed: data.status === "Completed" };
  } catch (e) {
    return failure(e);
  }
}
export async function deleteManufacturingOrder(
  moId: number,
): Promise<ManufacturingFormState> {
  const actor = await requirePermission("manufacturing.manage");
  try {
    await deleteManufacturing(moId, actor);
    refresh(moId);
    return { success: true };
  } catch (e) {
    return failure(e);
  }
}
