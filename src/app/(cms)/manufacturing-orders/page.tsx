import { connection } from "next/server";

import { MoListClient } from "@/components/manufacturing/mo-list-client";
import { requirePermission } from "@/lib/auth/dal";
import { toNumber } from "@/lib/inventory";
import { stockAvailableForLine, type MoListItem } from "@/lib/manufacturing";
import {
  loadBomMasterRows,
  loadRoutingMasterRows,
} from "@/lib/manufacturing-masters";
import { loadMoProductOptions } from "@/lib/manufacturing-products";
import { db } from "@/prisma/db";

export const instant = false;

export default async function ManufacturingOrdersPage() {
  await requirePermission("manufacturing.view");
  await connection();

  const [{ finishedGoods, components }, rows, bomMaster, routingMaster] =
    await Promise.all([
      loadMoProductOptions(),
      db.orm.public.ManufacturingOrder.select(
        "id",
        "moNumber",
        "plannedQuantity",
        "status",
        "finishedProductId",
        "bomId",
        "routingId",
      )
        .orderBy((mo) => mo.id.desc())
        .all(),
      loadBomMasterRows(),
      loadRoutingMasterRows(),
    ]);

  if (rows.length === 0) {
    return (
      <MoListClient
        orders={[]}
        finishedGoods={finishedGoods}
        components={components}
        bomMaster={bomMaster}
        routingMaster={routingMaster}
      />
    );
  }

  const moIds = rows.map((mo) => mo.id);
  const bomIds = [...new Set(rows.map((mo) => mo.bomId))];
  const routingIds = [...new Set(rows.map((mo) => mo.routingId))];

  const [boms, routings, materialLines, operationLines] = await Promise.all([
    db.orm.public.BomHeader.where((b) => b.id.in(bomIds))
      .select("id", "bomReference")
      .all(),
    db.orm.public.RoutingHeader.where((r) => r.id.in(routingIds))
      .select("id", "routingReference")
      .all(),
    db.orm.public.MoMaterialLine.where((l) => l.moId.in(moIds))
      .select(
        "id",
        "moId",
        "productId",
        "requiredQuantity",
        "reservedQuantity",
        "consumedQuantity",
      )
      .all(),
    db.orm.public.MoOperationLine.where((l) => l.moId.in(moIds))
      .select(
        "id",
        "moId",
        "operationId",
        "workCenterId",
        "plannedDuration",
        "status",
      )
      .all(),
  ]);

  const productIds = [
    ...new Set([
      ...rows.map((mo) => mo.finishedProductId),
      ...materialLines.map((line) => line.productId),
    ]),
  ];
  const routingOperationIds = [
    ...new Set(operationLines.map((line) => line.operationId)),
  ];
  const workCenterIds = [
    ...new Set(operationLines.map((line) => line.workCenterId)),
  ];

  const [products, routingOperations, workCenters] = await Promise.all([
    db.orm.public.Product.where((p) => p.id.in(productIds))
      .select("id", "productSku", "productName", "onHand", "reserved", "uomId")
      .include("uom")
      .all(),
    routingOperationIds.length > 0
      ? db.orm.public.RoutingOperation.where((op) =>
          op.id.in(routingOperationIds),
        )
          .select("id", "operationName", "sequence")
          .all()
      : Promise.resolve([]),
    workCenterIds.length > 0
      ? db.orm.public.WorkCenter.where((wc) => wc.id.in(workCenterIds))
          .select("id", "workCenterName")
          .all()
      : Promise.resolve([]),
  ]);

  const bomById = new Map(boms.map((b) => [b.id, b]));
  const routingById = new Map(routings.map((r) => [r.id, r]));
  const productById = new Map(products.map((p) => [p.id, p]));
  const routingOpById = new Map(routingOperations.map((op) => [op.id, op]));
  const workCenterById = new Map(workCenters.map((wc) => [wc.id, wc]));
  const materialsByMo = new Map<number, typeof materialLines>();
  for (const line of materialLines) {
    const list = materialsByMo.get(line.moId) ?? [];
    list.push(line);
    materialsByMo.set(line.moId, list);
  }
  const operationsByMo = new Map<number, typeof operationLines>();
  for (const line of operationLines) {
    const list = operationsByMo.get(line.moId) ?? [];
    list.push(line);
    operationsByMo.set(line.moId, list);
  }

  const orders: MoListItem[] = rows.map((mo) => {
    const finished = productById.get(mo.finishedProductId);
    const materials = (materialsByMo.get(mo.id) ?? []).map((line) => {
      const product = productById.get(line.productId);
      const onHand = product ? toNumber(product.onHand) : 0;
      const reserved = product ? toNumber(product.reserved) : 0;
      const reservedQty = toNumber(line.reservedQuantity);
      const material = {
        id: line.id,
        productId: line.productId,
        code: product?.productSku ?? `P-${line.productId}`,
        desc: product?.productName ?? "Unknown product",
        uom: product?.uom?.uomCode ?? "",
        requiredQty: toNumber(line.requiredQuantity),
        reservedQty,
        consumedQty: toNumber(line.consumedQuantity),
        onHand,
        reserved,
        available: 0,
      };
      material.available = stockAvailableForLine(material, reservedQty);
      return material;
    });

    const operations = (operationsByMo.get(mo.id) ?? [])
      .map((line) => {
        const routingOp = routingOpById.get(line.operationId);
        const workCenter = workCenterById.get(line.workCenterId);
        return {
          id: line.id,
          operationId: line.operationId,
          sequence: routingOp?.sequence ?? 0,
          operationName: routingOp?.operationName ?? "Operation",
          workCenter: workCenter?.workCenterName ?? "—",
          plannedDuration: toNumber(line.plannedDuration),
          status: line.status,
        };
      })
      .sort((a, b) => a.sequence - b.sequence);

    const shortages = materials.filter(
      (m) => m.available < m.requiredQty,
    ).length;
    const totalHours = operations.reduce(
      (sum, line) => sum + line.plannedDuration,
      0,
    );

    return {
      id: mo.id,
      mo: mo.moNumber,
      item: finished?.productSku ?? "",
      sku: finished?.productSku ?? "",
      desc: finished?.productName ?? "Unknown product",
      bom: bomById.get(mo.bomId)?.bomReference ?? "",
      routing: routingById.get(mo.routingId)?.routingReference ?? "",
      qty: toNumber(mo.plannedQuantity),
      uom: finished?.uom?.uomCode ?? "",
      invState: shortages > 0 ? `Shortage (${shortages})` : "Sufficient",
      invTone: shortages > 0 ? "error" : "success",
      totalTime: `${totalHours.toFixed(1)} Hours`,
      status: mo.status,
      materials,
      operations,
    };
  });

  return (
    <MoListClient
      orders={orders}
      finishedGoods={finishedGoods}
      components={components}
      bomMaster={bomMaster}
      routingMaster={routingMaster}
    />
  );
}
