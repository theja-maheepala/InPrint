"use server";
import { revalidatePath } from "next/cache";
import { requirePermission, userHasPermission } from "@/lib/auth/dal";
import type { PermissionCode } from "@/lib/rbac";
import { MASTERS } from "@/lib/stock/catalog";
import { saveMaster, archiveMaster } from "@/lib/stock/masters";
import { transitionMove } from "@/lib/stock/ledger";
import {
  createOperation,
  countStock,
  reserveStock,
  releaseReservation,
  generateProcurement,
  procurementAction,
  landedCost,
  batchAction,
  scanBarcode,
  packageStock,
  generateSerials,
} from "@/lib/stock/workflows";
import { moveDetails } from "@/lib/stock/queries";
import type { MoveInput, Row } from "@/lib/stock/domain";

export type StockResult = {
  error?: string;
  success?: string;
  id?: number;
  records?: Row[];
};
export async function stockAction(
  command: string,
  payload: Record<string, unknown>,
): Promise<StockResult> {
  const permission: PermissionCode =
    command === "master" &&
    ["settings", "routes", "route-rules", "operation-types", "taxes"].includes(
      String(payload.section),
    )
      ? "inventory.configure"
      : command === "archive"
        ? "inventory.archive"
        : command === "transition" && payload.action === "approve"
          ? "inventory.approve"
          : command === "transition" && payload.action === "confirm"
            ? "inventory.confirm"
            : (command === "transition" && payload.action === "validate") ||
                ["landed", "batch", "pack"].includes(command)
              ? "inventory.validate"
              : "inventory.manage";
  const actor = await requirePermission(permission);
  try {
    if (["Production Hold", "Production Scrap"].includes(String(payload.type)))
      return { error: "Use the manufacturing workspace to record production." };
    if (command === "transition") {
      const { rows } = await import("@/lib/stock/db");
      const [move] = await rows(
        `SELECT "movementType" FROM "StockMove" WHERE id=$1`,
        [payload.id],
      );
      if (
        move &&
        ["Production Hold", "Production Scrap"].includes(
          String(move.movementType),
        )
      )
        return { error: "Use the manufacturing workspace for this movement." };
    }
    if (
      command === "archive" &&
      [
        "routes",
        "route-rules",
        "settings",
        "operation-types",
        "taxes",
      ].includes(String(payload.section)) &&
      !(await userHasPermission(actor, "inventory.configure"))
    )
      return { error: "Configuration permission is required." };
    if (!(await userHasPermission(actor, "inventory.valuation"))) {
      const data = payload.data as Record<string, unknown> | undefined;
      if (
        command === "master" &&
        ["products", "variants"].includes(String(payload.section)) &&
        data?.cost !== undefined
      )
        return {
          error: "Valuation permission is required to set product costs.",
        };
      if (
        command === "create" &&
        Array.isArray(payload.lines) &&
        payload.lines.some(
          (line) =>
            line &&
            typeof line === "object" &&
            (line as Record<string, unknown>).unitCost !== undefined,
        )
      )
        return {
          error: "Valuation permission is required to enter unit costs.",
        };
    }
    let resultId: number | undefined;
    if (command === "master") {
      if (
        MASTERS[String(payload.section)]?.financial &&
        !(await userHasPermission(actor, "inventory.valuation"))
      )
        return { error: "Inventory valuation permission is required." };
      resultId = (
        await saveMaster(
          String(payload.section),
          payload.data as Record<string, unknown>,
          actor,
        )
      ).id;
    } else if (command === "archive")
      await archiveMaster(String(payload.section), Number(payload.id), actor);
    else if (command === "create")
      resultId = (await createOperation(payload as unknown as MoveInput, actor))
        .id;
    else if (command === "transition") {
      const result = await transitionMove(
        Number(payload.id),
        String(payload.action),
        actor,
      );
      resultId = result?.id;
    } else if (command === "count")
      resultId = (
        await countStock(
          {
            quantId: Number(payload.quantId),
            counted: Number(payload.counted),
            reason: String(payload.reason || ""),
          },
          actor,
        )
      ).id;
    else if (command === "serials")
      await generateSerials(
        Number(payload.productId),
        Number(payload.quantity),
        String(payload.prefix || ""),
        actor,
      );
    else if (command === "pack")
      resultId = (
        await packageStock(
          Number(payload.quantId),
          Number(payload.quantity),
          Number(payload.packageId),
          actor,
        )
      ).id;
    else if (command === "reserve")
      await reserveStock(
        Number(payload.quantId),
        Number(payload.quantity),
        String(payload.reference || ""),
        actor,
      );
    else if (command === "release")
      await releaseReservation(Number(payload.id), actor);
    else if (command === "replenish")
      resultId = (await generateProcurement(Number(payload.id), actor)).id;
    else if (command === "procurement") {
      if (!(await userHasPermission(actor, "inventory.confirm")))
        return { error: "Confirm permission is required." };
      await procurementAction(
        Number(payload.id),
        String(payload.action),
        actor,
      );
    } else if (command === "landed") {
      if (!(await userHasPermission(actor, "inventory.valuation")))
        return { error: "Valuation permission is required." };
      await landedCost(Number(payload.id), actor);
    } else if (command === "batch")
      await batchAction(Number(payload.id), String(payload.action), actor);
    else return { error: "Unknown inventory command." };
    revalidatePath("/inventory", "layout");
    revalidatePath("/");
    revalidatePath("/manufacturing-orders", "layout");
    return { success: "Saved successfully.", id: resultId };
  } catch (error) {
    const e = error as Error & { code?: string };
    if (e.code === "23505")
      return {
        error: "This code or reference already exists. Enter a unique value.",
      };
    if (e.code === "23503")
      return { error: "A linked record was not found or is still in use." };
    console.error("Inventory command failed", e);
    return {
      error: e.code
        ? "The database could not complete this operation. Check the record and try again."
        : e.message || "Unable to complete inventory operation.",
    };
  }
}
export async function scanStockBarcode(code: string) {
  await requirePermission("inventory.view");
  try {
    return { matches: await scanBarcode(code) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Barcode not found.",
    };
  }
}
export async function loadStockMove(recordId: number) {
  const actor = await requirePermission("inventory.view");
  return moveDetails(
    recordId,
    await userHasPermission(actor, "inventory.valuation"),
  );
}
