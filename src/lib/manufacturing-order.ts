import { toNumber } from "@/lib/inventory";
import {
  stockAvailableForLine,
  type MoListItem,
} from "@/lib/manufacturing";
import { db } from "@/prisma/db";

export async function loadManufacturingOrder(
  moId: number,
): Promise<MoListItem | null> {
  const mo = await db.orm.public.ManufacturingOrder.where({ id: moId })
    .select(
      "id",
      "moNumber",
      "plannedQuantity",
      "status",
      "finishedProductId",
      "bomId",
      "routingId",
    )
    .first();

  if (!mo) return null;

  const [bom, routing, materialLines, operationLines] = await Promise.all([
    db.orm.public.BomHeader.where({ id: mo.bomId })
      .select("id", "bomReference")
      .first(),
    db.orm.public.RoutingHeader.where({ id: mo.routingId })
      .select("id", "routingReference")
      .first(),
    db.orm.public.MoMaterialLine.where({ moId: mo.id })
      .select(
        "id",
        "moId",
        "productId",
        "requiredQuantity",
        "reservedQuantity",
        "consumedQuantity",
      )
      .all(),
    db.orm.public.MoOperationLine.where({ moId: mo.id })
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
      mo.finishedProductId,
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

  const productById = new Map(products.map((p) => [p.id, p]));
  const routingOpById = new Map(routingOperations.map((op) => [op.id, op]));
  const workCenterById = new Map(workCenters.map((wc) => [wc.id, wc]));
  const finished = productById.get(mo.finishedProductId);

  const materials = materialLines.map((line) => {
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

  const operations = operationLines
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
    bom: bom?.bomReference ?? "",
    routing: routing?.routingReference ?? "",
    qty: toNumber(mo.plannedQuantity),
    uom: finished?.uom?.uomCode ?? "",
    invState: shortages > 0 ? `Shortage (${shortages})` : "Sufficient",
    invTone: shortages > 0 ? "error" : "success",
    totalTime: `${totalHours.toFixed(1)} Hours`,
    status: mo.status,
    materials,
    operations,
  };
}
