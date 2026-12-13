"use server";
import { revalidatePath } from "next/cache";
import { productionActor } from "@/lib/production/actor";
import {
  saveProductionMaster,
  approveMaster,
  reviseMaster,
} from "@/lib/production/masters";
import {
  createOrder,
  orderAction,
  editDraftOrder,
} from "@/lib/production/orders";
import {
  recordProduction,
  releaseProduction,
  closeOrder,
} from "@/lib/production/execution";
import { workAction } from "@/lib/production/work";
import { inspect, resolveAlert } from "@/lib/production/quality";
import {
  planOrder,
  generateDemand,
  demandSuggestion,
} from "@/lib/production/planning";
import {
  maintenanceAction,
  ecoAction,
  sendSubcontract,
} from "@/lib/production/lifecycle";
import { productionDetail } from "@/lib/production/queries";
import { initializeProduction } from "@/lib/production/initialize";
import {
  archiveProduction,
  readNotification,
  scrapMaterials,
} from "@/lib/production/operations";
import { id } from "@/lib/stock/domain";
import type { ProductionInput } from "@/lib/production/domain";
export async function productionAction(
  command: string,
  input: Record<string, unknown>,
) {
  const actor = await productionActor();
  try {
    let result: unknown;
    switch (command) {
      case "archive":
        result = await archiveProduction(
          String(input.section),
          id(input.id),
          actor,
        );
        break;
      case "read":
        result = await readNotification(id(input.id), actor);
        break;
      case "scrap":
        result = await scrapMaterials(input, actor);
        break;
      case "initialize":
        result = await initializeProduction(actor);
        break;
      case "master":
        result = await saveProductionMaster(
          String(input.section),
          input,
          actor,
        );
        break;
      case "approve":
        result = await approveMaster(
          String(input.section),
          id(input.id),
          actor,
        );
        break;
      case "revise":
        result = await reviseMaster(
          String(input.section),
          id(input.id),
          input.companyId ? id(input.companyId) : undefined,
          actor,
        );
        break;
      case "edit-order":
        result = await editDraftOrder(id(input.id), input, actor);
        break;
      case "create":
        result = await createOrder(input, actor);
        break;
      case "order":
        result = await orderAction(id(input.id), String(input.action), actor);
        break;
      case "work":
        result = await workAction(
          id(input.id),
          String(input.action),
          input,
          actor,
        );
        break;
      case "produce":
        result = await recordProduction(
          input as unknown as ProductionInput,
          actor,
        );
        break;
      case "release":
        result = await releaseProduction(id(input.id), actor);
        break;
      case "close":
        result = await closeOrder(
          id(input.id),
          input.backorder === true,
          actor,
        );
        break;
      case "inspect":
        result = await inspect(id(input.id), input, actor);
        break;
      case "resolve":
        result = await resolveAlert(
          id(input.id),
          String(input.resolution || ""),
          actor,
        );
        break;
      case "plan":
        result = await planOrder(id(input.id), input.start, actor);
        break;
      case "demand":
        result = await generateDemand(id(input.id), input, actor);
        break;
      case "suggest":
        return {
          success: "Planning suggestion calculated.",
          suggestion: await demandSuggestion(id(input.id), actor),
        };
      case "maintenance":
        result = await maintenanceAction(
          id(input.id),
          String(input.action),
          input,
          actor,
        );
        break;
      case "eco":
        result = await ecoAction(id(input.id), String(input.action), actor);
        break;
      case "subcontract":
        result = await sendSubcontract(id(input.id), actor);
        break;
      default:
        throw new Error("Unknown manufacturing command.");
    }
    revalidatePath("/manufacturing/manage", "layout");
    revalidatePath("/inventory/manage", "layout");
    revalidatePath("/manufacturing-orders");
    return {
      success: "Manufacturing record saved.",
      id:
        result && typeof result === "object" && "id" in result
          ? Number(result.id)
          : undefined,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to save manufacturing record.",
    };
  }
}
export async function getProductionDetail(section: string, recordId: number) {
  const actor = await productionActor();
  try {
    return { detail: await productionDetail(section, recordId, actor) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to load record.",
    };
  }
}
