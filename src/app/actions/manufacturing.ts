"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/dal";
import { buildAuditChanges, recordAudit } from "@/lib/audit";
import { toNumber } from "@/lib/inventory";
import {
  adjustProductReserved,
  consumeReservedStock,
} from "@/lib/inventory-stock";
import type { ManufacturingFormState } from "@/lib/manufacturing";
import { db } from "@/prisma/db";

type ComponentInput = {
  productId: number;
  requiredQty: number;
  reservedQty: number;
};

type RoutingInput = {
  sequence: number;
  operationName: string;
  workCenter: string;
  plannedDuration: number;
};

function parseComponents(raw: FormDataEntryValue | null): ComponentInput[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row) => {
        const requiredQty = toNumber(
          (row as { requiredQty?: unknown }).requiredQty,
        );
        const reservedRaw = (row as { reservedQty?: unknown }).reservedQty;
        return {
          productId: Number((row as { productId?: unknown }).productId),
          requiredQty,
          reservedQty:
            reservedRaw === undefined || reservedRaw === null || reservedRaw === ""
              ? requiredQty
              : toNumber(reservedRaw),
        };
      })
      .filter((row) => Number.isInteger(row.productId) && row.productId > 0);
  } catch {
    return [];
  }
}

function parseOperations(raw: FormDataEntryValue | null): RoutingInput[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row, index) => ({
        sequence:
          Number((row as { sequence?: unknown }).sequence) || (index + 1) * 10,
        operationName: String(
          (row as { operationName?: unknown }).operationName ?? "",
        ).trim(),
        workCenter: String(
          (row as { workCenter?: unknown }).workCenter ?? "",
        ).trim(),
        plannedDuration: toNumber(
          (row as { plannedDuration?: unknown }).plannedDuration,
        ),
      }))
      .filter((row) => row.operationName.length > 0);
  } catch {
    return [];
  }
}

async function nextMoNumber() {
  const latest = await db.orm.public.ManufacturingOrder.select("moNumber")
    .orderBy((mo) => mo.id.desc())
    .first();

  const match = latest?.moNumber?.match(/(\d+)\s*$/);
  const next = match ? Number(match[1]) + 1 : 1;
  return `MO-${String(next).padStart(4, "0")}`;
}

async function findOrCreateWorkCenter(workCenterName: string) {
  const name = workCenterName.trim() || "Default Work Center";
  const existing = await db.orm.public.WorkCenter.where({
    workCenterName: name,
  }).first();
  if (existing) return existing;

  return db.orm.public.WorkCenter.create({
    workCenterName: name,
    costPerHour: "0",
  });
}

export async function createManufacturingOrder(
  _prevState: ManufacturingFormState | undefined,
  formData: FormData,
): Promise<ManufacturingFormState> {
  const actor = await requireUser();

  const finishedProductId = Number(formData.get("finishedProductId"));
  const bomReference =
    String(formData.get("bomReference") ?? "").trim() || undefined;
  const routingReference =
    String(formData.get("routingReference") ?? "").trim() || undefined;
  const plannedQuantity = toNumber(formData.get("plannedQuantity"));
  const components = parseComponents(formData.get("components"));
  const operations = parseOperations(formData.get("operations"));

  if (!Number.isInteger(finishedProductId) || finishedProductId <= 0) {
    return { error: "Select a finished good from inventory." };
  }
  if (plannedQuantity < 1) {
    return { error: "Production quantity must be at least 1." };
  }
  if (components.length === 0) {
    return { error: "Add at least one BOM component." };
  }
  if (components.some((c) => c.requiredQty < 0)) {
    return { error: "Required quantities cannot be negative." };
  }
  if (components.some((c) => c.reservedQty < 0)) {
    return { error: "Reserved quantities cannot be negative." };
  }
  if (operations.length === 0) {
    return { error: "Add at least one routing operation." };
  }
  if (operations.some((op) => !op.workCenter)) {
    return { error: "Each routing operation needs a work center." };
  }
  if (operations.some((op) => op.plannedDuration < 0)) {
    return { error: "Routing durations cannot be negative." };
  }

  const finished = await db.orm.public.Product.where({
    id: finishedProductId,
  }).first();
  if (!finished || finished.productType !== "Finished Good") {
    return { error: "Item number must be a Finished Good from inventory." };
  }

  const componentIds = [...new Set(components.map((c) => c.productId))];
  const componentProducts = await db.orm.public.Product.where((p) =>
    p.id.in(componentIds),
  )
    .select("id", "productType", "uomId")
    .all();

  if (componentProducts.length !== componentIds.length) {
    return { error: "One or more BOM components were not found in inventory." };
  }
  if (
    componentProducts.some(
      (p) =>
        p.productType !== "Raw Material" && p.productType !== "Component",
    )
  ) {
    return {
      error:
        "BOM components must be Raw Material or Component products from inventory.",
    };
  }

  const productById = new Map(componentProducts.map((p) => [p.id, p]));
  const sku = finished.productSku;
  const bomRef = bomReference ?? `BOM-${sku}`;
  const routingRef = routingReference ?? `RT-${sku}`;
  const moNumber = await nextMoNumber();

  const bom = await db.orm.public.BomHeader.create({
    finishedProductId,
    bomReference: bomRef,
    productionQuantity: String(plannedQuantity),
    version: "1",
    status: "Active",
  });

  const bomLines = [];
  for (const component of components) {
    const product = productById.get(component.productId)!;
    const line = await db.orm.public.BomLine.create({
      bomId: bom.id,
      componentProductId: component.productId,
      quantity: String(component.requiredQty),
      uomId: product.uomId,
    });
    bomLines.push({ line, component });
  }

  const routing = await db.orm.public.RoutingHeader.create({
    finishedProductId,
    routingReference: routingRef,
    version: "1",
    status: "Active",
  });

  const createdOperations = [];
  for (const [index, operation] of operations.entries()) {
    const workCenter = await findOrCreateWorkCenter(operation.workCenter);
    const routingOp = await db.orm.public.RoutingOperation.create({
      routingId: routing.id,
      workCenterId: workCenter.id,
      operationName: operation.operationName,
      sequence: operation.sequence || (index + 1) * 10,
      expectedDuration: String(operation.plannedDuration),
    });
    createdOperations.push({
      routingOp,
      workCenter,
      plannedDuration: operation.plannedDuration,
    });
  }

  const mo = await db.orm.public.ManufacturingOrder.create({
    moNumber,
    finishedProductId,
    bomId: bom.id,
    routingId: routing.id,
    plannedQuantity: String(plannedQuantity),
    status: "Planned",
  });

  for (const created of createdOperations) {
    await db.orm.public.MoOperationLine.create({
      moId: mo.id,
      operationId: created.routingOp.id,
      workCenterId: created.workCenter.id,
      plannedDuration: String(created.plannedDuration),
      actualDuration: "0",
      status: "Pending",
    });
  }

  for (const { line, component } of bomLines) {
    await db.orm.public.MoMaterialLine.create({
      moId: mo.id,
      bomLineId: line.id,
      productId: component.productId,
      requiredQuantity: String(component.requiredQty),
      reservedQuantity: String(component.reservedQty),
      consumedQuantity: "0",
    });
    await adjustProductReserved(component.productId, component.reservedQty);
  }

  await recordAudit({
    actor,
    action: "MANUFACTURING_ORDER_CREATED",
    summary: `Created manufacturing order ${mo.moNumber}`,
    entityType: "ManufacturingOrder",
    entityId: mo.id,
    changes: buildAuditChanges({
      after: {
        moNumber: mo.moNumber,
        finishedProductId,
        finishedSku: finished.productSku,
        plannedQuantity,
        status: mo.status,
        bomReference: bomRef,
        routingReference: routingRef,
        componentCount: components.length,
        operationCount: operations.length,
      },
    }),
  });

  revalidatePath("/manufacturing-orders");
  revalidatePath("/inventory");
  redirect("/manufacturing-orders");
}

type MaterialUpdateInput = {
  id: number;
  productId: number;
  requiredQty: number;
  reservedQty: number;
};

type OperationUpdateInput = {
  id: number;
  operationId: number;
  sequence: number;
  operationName: string;
  workCenter: string;
  plannedDuration: number;
  status: string;
};

function parseMaterialUpdates(
  raw: FormDataEntryValue | null,
): MaterialUpdateInput[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row) => {
        const requiredQty = toNumber(
          (row as { requiredQty?: unknown }).requiredQty,
        );
        const reservedRaw = (row as { reservedQty?: unknown }).reservedQty;
        return {
          id: Number((row as { id?: unknown }).id) || 0,
          productId: Number((row as { productId?: unknown }).productId),
          requiredQty,
          reservedQty:
            reservedRaw === undefined ||
            reservedRaw === null ||
            reservedRaw === ""
              ? requiredQty
              : toNumber(reservedRaw),
        };
      })
      .filter(
        (row) => Number.isInteger(row.productId) && row.productId > 0,
      );
  } catch {
    return [];
  }
}

function parseOperationUpdates(
  raw: FormDataEntryValue | null,
): OperationUpdateInput[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row, index) => ({
        id: Number((row as { id?: unknown }).id) || 0,
        operationId: Number((row as { operationId?: unknown }).operationId) || 0,
        sequence:
          Number((row as { sequence?: unknown }).sequence) || (index + 1) * 10,
        operationName: String(
          (row as { operationName?: unknown }).operationName ?? "",
        ).trim(),
        workCenter: String(
          (row as { workCenter?: unknown }).workCenter ?? "",
        ).trim(),
        plannedDuration: toNumber(
          (row as { plannedDuration?: unknown }).plannedDuration,
        ),
        status: String((row as { status?: unknown }).status ?? "Pending").trim(),
      }))
      .filter((row) => row.operationName.length > 0 && row.workCenter.length > 0);
  } catch {
    return [];
  }
}

export async function updateManufacturingOrder(
  _prevState: ManufacturingFormState | undefined,
  formData: FormData,
): Promise<ManufacturingFormState> {
  const actor = await requireUser();

  const moId = Number(formData.get("moId"));
  const status = String(formData.get("status") ?? "").trim();
  const plannedQuantity = toNumber(formData.get("plannedQuantity"));
  const bomReference = String(formData.get("bomReference") ?? "").trim();
  const routingReference = String(formData.get("routingReference") ?? "").trim();
  const materials = parseMaterialUpdates(formData.get("materials"));
  const operations = parseOperationUpdates(formData.get("operations"));

  if (!Number.isInteger(moId) || moId <= 0) {
    return { error: "Invalid manufacturing order." };
  }
  if (!status) return { error: "Status is required." };
  if (plannedQuantity < 1) {
    return { error: "Production quantity must be at least 1." };
  }
  if (!bomReference) return { error: "BOM number is required." };
  if (!routingReference) return { error: "Routing number is required." };
  if (materials.length === 0) {
    return { error: "Add at least one BOM component." };
  }
  if (materials.some((m) => m.requiredQty < 0)) {
    return { error: "Required quantities cannot be negative." };
  }
  if (materials.some((m) => m.reservedQty < 0)) {
    return { error: "Reserved quantities cannot be negative." };
  }
  if (operations.length === 0) {
    return { error: "Add at least one routing operation." };
  }
  if (operations.some((op) => op.plannedDuration < 0)) {
    return { error: "Routing durations cannot be negative." };
  }

  const mo = await db.orm.public.ManufacturingOrder.where({ id: moId }).first();
  if (!mo) return { error: "Manufacturing order was not found." };

  const productIds = [...new Set(materials.map((m) => m.productId))];
  const products = await db.orm.public.Product.where((p) =>
    p.id.in(productIds),
  )
    .select(
      "id",
      "productType",
      "uomId",
      "onHand",
      "productSku",
      "productName",
    )
    .all();
  if (products.length !== productIds.length) {
    return { error: "One or more BOM components were not found in inventory." };
  }
  if (
    products.some(
      (p) =>
        p.productType !== "Raw Material" && p.productType !== "Component",
    )
  ) {
    return {
      error:
        "BOM components must be Raw Material or Component products from inventory.",
    };
  }
  const productById = new Map(products.map((p) => [p.id, p]));

  const existingMaterialLines = await db.orm.public.MoMaterialLine.where({
    moId,
  })
    .select(
      "id",
      "productId",
      "requiredQuantity",
      "reservedQuantity",
      "consumedQuantity",
      "bomLineId",
    )
    .all();
  const existingMaterialById = new Map(
    existingMaterialLines.map((line) => [line.id, line]),
  );
  const existingMaterialIds = new Set(existingMaterialLines.map((line) => line.id));
  const existingOperationIds = new Set(
    (
      await db.orm.public.MoOperationLine.where({ moId }).select("id").all()
    ).map((line) => line.id),
  );

  const previousStatus = mo.status;

  if (previousStatus !== "Completed" && status === "Completed") {
    const stockProducts = await db.orm.public.Product.where((p) =>
      p.id.in(productIds),
    )
      .select("id", "onHand", "reserved", "productSku")
      .all();
    const stockById = new Map(stockProducts.map((p) => [p.id, p]));

    const heldByProduct = new Map<number, number>();
    for (const line of existingMaterialLines) {
      heldByProduct.set(
        line.productId,
        (heldByProduct.get(line.productId) ?? 0) +
          toNumber(line.reservedQuantity),
      );
    }

    const neededByProduct = new Map<number, number>();
    for (const material of materials) {
      const need = Math.max(material.reservedQty, material.requiredQty);
      neededByProduct.set(
        material.productId,
        (neededByProduct.get(material.productId) ?? 0) + need,
      );
    }

    const shortages: string[] = [];
    for (const [productId, need] of neededByProduct) {
      const product = stockById.get(productId);
      if (!product) continue;
      const onHand = toNumber(product.onHand);
      const reserved = toNumber(product.reserved);
      const held = heldByProduct.get(productId) ?? 0;
      const otherReserved = Math.max(0, reserved - held);
      const free = onHand - otherReserved;
      if (free < need) {
        shortages.push(
          `${product.productSku} (available ${free}, need ${need}, short ${need - free})`,
        );
      }
    }
    if (shortages.length > 0) {
      return {
        error: `Cannot complete this manufacturing order due to storage shortage: ${shortages.join("; ")}.`,
      };
    }
  }

  await db.orm.public.ManufacturingOrder.where({ id: moId }).update({
    plannedQuantity: String(plannedQuantity),
    status,
  });

  await db.orm.public.BomHeader.where({ id: mo.bomId }).update({
    bomReference,
    productionQuantity: String(plannedQuantity),
  });

  await db.orm.public.RoutingHeader.where({ id: mo.routingId }).update({
    routingReference,
  });

  for (const material of materials) {
    if (material.id > 0) {
      const line = existingMaterialById.get(material.id);
      if (!line || line.productId !== material.productId) {
        return { error: "One or more BOM material lines are invalid." };
      }
      if (material.requiredQty < toNumber(line.consumedQuantity)) {
        return {
          error:
            "Required qty cannot be below consumed qty for a material line.",
        };
      }
      if (material.reservedQty < toNumber(line.consumedQuantity)) {
        return {
          error:
            "Reserved qty cannot be below consumed qty for a material line.",
        };
      }
      const previousReserved = toNumber(line.reservedQuantity);
      const reserveDelta = material.reservedQty - previousReserved;
      await db.orm.public.MoMaterialLine.where({ id: material.id }).update({
        requiredQuantity: String(material.requiredQty),
        reservedQuantity: String(material.reservedQty),
      });
      await db.orm.public.BomLine.where({ id: line.bomLineId }).update({
        quantity: String(material.requiredQty),
      });
      if (previousStatus !== "Completed" && status !== "Completed") {
        await adjustProductReserved(material.productId, reserveDelta);
      }
      existingMaterialIds.delete(material.id);
      continue;
    }

    const product = productById.get(material.productId)!;
    const bomLine = await db.orm.public.BomLine.create({
      bomId: mo.bomId,
      componentProductId: material.productId,
      quantity: String(material.requiredQty),
      uomId: product.uomId,
    });
    await db.orm.public.MoMaterialLine.create({
      moId,
      bomLineId: bomLine.id,
      productId: material.productId,
      requiredQuantity: String(material.requiredQty),
      reservedQuantity: String(material.reservedQty),
      consumedQuantity: "0",
    });
    if (status !== "Completed") {
      await adjustProductReserved(material.productId, material.reservedQty);
    }
  }

  for (const leftoverId of existingMaterialIds) {
    const line = existingMaterialById.get(leftoverId);
    if (!line) continue;
    if (toNumber(line.consumedQuantity) > 0) {
      return {
        error:
          "Cannot remove a material line that already has consumed quantity.",
      };
    }
    const releaseQty = toNumber(line.reservedQuantity);
    await db.orm.public.MoMaterialLine.where({ id: leftoverId }).delete();
    await db.orm.public.BomLine.where({ id: line.bomLineId }).delete();
    if (previousStatus !== "Completed") {
      await adjustProductReserved(line.productId, -releaseQty);
    }
  }

  if (previousStatus !== "Completed" && status === "Completed") {
    const finalLines = await db.orm.public.MoMaterialLine.where({ moId })
      .select(
        "id",
        "productId",
        "requiredQuantity",
        "reservedQuantity",
        "consumedQuantity",
      )
      .all();
    for (const line of finalLines) {
      const remaining =
        toNumber(line.reservedQuantity) - toNumber(line.consumedQuantity);
      if (remaining > 0) {
        await consumeReservedStock(line.productId, remaining);
        await db.orm.public.MoMaterialLine.where({ id: line.id }).update({
          consumedQuantity: String(line.reservedQuantity),
        });
      }
    }
  }

  for (const [index, operation] of operations.entries()) {
    const workCenter = await findOrCreateWorkCenter(operation.workCenter);

    if (operation.id > 0) {
      const line = await db.orm.public.MoOperationLine.where({
        id: operation.id,
      }).first();
      if (!line || line.moId !== moId) {
        return { error: "One or more routing operation lines are invalid." };
      }
      await db.orm.public.RoutingOperation.where({
        id: operation.operationId,
      }).update({
        operationName: operation.operationName,
        sequence: operation.sequence || (index + 1) * 10,
        expectedDuration: String(operation.plannedDuration),
        workCenterId: workCenter.id,
      });
      await db.orm.public.MoOperationLine.where({ id: operation.id }).update({
        workCenterId: workCenter.id,
        plannedDuration: String(operation.plannedDuration),
        status: operation.status || "Pending",
      });
      existingOperationIds.delete(operation.id);
      continue;
    }

    const routingOp = await db.orm.public.RoutingOperation.create({
      routingId: mo.routingId,
      workCenterId: workCenter.id,
      operationName: operation.operationName,
      sequence: operation.sequence || (index + 1) * 10,
      expectedDuration: String(operation.plannedDuration),
    });
    await db.orm.public.MoOperationLine.create({
      moId,
      operationId: routingOp.id,
      workCenterId: workCenter.id,
      plannedDuration: String(operation.plannedDuration),
      actualDuration: "0",
      status: operation.status || "Pending",
    });
  }

  for (const leftoverId of existingOperationIds) {
    const line = await db.orm.public.MoOperationLine.where({
      id: leftoverId,
    }).first();
    if (!line || line.moId !== moId) continue;
    await db.orm.public.MoOperationLine.where({ id: leftoverId }).delete();
    await db.orm.public.RoutingOperation.where({
      id: line.operationId,
    }).delete();
  }

  await recordAudit({
    actor,
    action: "MANUFACTURING_ORDER_UPDATED",
    summary: `Updated manufacturing order ${mo.moNumber}`,
    entityType: "ManufacturingOrder",
    entityId: mo.id,
    changes: buildAuditChanges({
      before: {
        status: previousStatus,
        plannedQuantity: toNumber(mo.plannedQuantity),
      },
      after: {
        status,
        plannedQuantity,
        bomReference,
        routingReference,
        materialCount: materials.length,
        operationCount: operations.length,
      },
    }),
  });

  revalidatePath("/manufacturing-orders");
  revalidatePath(`/manufacturing-orders/${moId}`);
  revalidatePath("/inventory");
  for (const productId of productIds) {
    revalidatePath(`/inventory/${productId}`);
  }
  return {
    success: true,
    completed: previousStatus !== "Completed" && status === "Completed",
  };
}

export async function deleteManufacturingOrder(
  moId: number,
): Promise<ManufacturingFormState> {
  const actor = await requireUser();

  if (!Number.isInteger(moId) || moId <= 0) {
    return { error: "Invalid manufacturing order." };
  }

  const mo = await db.orm.public.ManufacturingOrder.where({ id: moId }).first();
  if (!mo) return { error: "Manufacturing order was not found." };

  const materialLines = await db.orm.public.MoMaterialLine.where({ moId })
    .select(
      "id",
      "productId",
      "bomLineId",
      "reservedQuantity",
      "consumedQuantity",
    )
    .all();
  const operationLines = await db.orm.public.MoOperationLine.where({ moId })
    .select("id", "operationId")
    .all();

  if (mo.status !== "Completed") {
    for (const line of materialLines) {
      const releaseQty =
        toNumber(line.reservedQuantity) - toNumber(line.consumedQuantity);
      if (releaseQty > 0) {
        await adjustProductReserved(line.productId, -releaseQty);
      }
    }
  }

  const productionRows = await db.orm.public.MoProduction.where({ moId })
    .select("id")
    .all();
  for (const row of productionRows) {
    await db.orm.public.MoProduction.where({ id: row.id }).delete();
  }
  for (const line of materialLines) {
    await db.orm.public.MoMaterialLine.where({ id: line.id }).delete();
  }
  for (const line of operationLines) {
    await db.orm.public.MoOperationLine.where({ id: line.id }).delete();
  }
  await db.orm.public.ManufacturingOrder.where({ id: moId }).delete();

  const bomLines = await db.orm.public.BomLine.where({ bomId: mo.bomId })
    .select("id")
    .all();
  for (const line of bomLines) {
    await db.orm.public.BomLine.where({ id: line.id }).delete();
  }
  await db.orm.public.BomHeader.where({ id: mo.bomId }).delete();

  const routingOps = await db.orm.public.RoutingOperation.where({
    routingId: mo.routingId,
  })
    .select("id")
    .all();
  for (const op of routingOps) {
    await db.orm.public.RoutingOperation.where({ id: op.id }).delete();
  }
  await db.orm.public.RoutingHeader.where({ id: mo.routingId }).delete();

  const productIds = [...new Set(materialLines.map((line) => line.productId))];

  await recordAudit({
    actor,
    action: "MANUFACTURING_ORDER_DELETED",
    summary: `Deleted manufacturing order ${mo.moNumber}`,
    entityType: "ManufacturingOrder",
    entityId: mo.id,
    changes: buildAuditChanges({
      before: {
        moNumber: mo.moNumber,
        status: mo.status,
        plannedQuantity: toNumber(mo.plannedQuantity),
        finishedProductId: mo.finishedProductId,
      },
    }),
  });

  revalidatePath("/manufacturing-orders");
  revalidatePath(`/manufacturing-orders/${moId}`);
  revalidatePath("/inventory");
  for (const productId of productIds) {
    revalidatePath(`/inventory/${productId}`);
  }

  return { success: true };
}
