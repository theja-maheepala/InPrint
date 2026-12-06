import { toNumber } from "@/lib/inventory";
import type { BomMasterRow, RoutingMasterRow } from "@/lib/manufacturing";
import { db } from "@/prisma/db";

export async function loadBomMasterRows(): Promise<BomMasterRow[]> {
  const headers = await db.orm.public.BomHeader.select(
    "id",
    "bomReference",
    "finishedProductId",
    "productionQuantity",
    "version",
    "status",
  )
    .orderBy((bom) => bom.id.desc())
    .all();

  if (headers.length === 0) return [];

  const headerIds = headers.map((header) => header.id);
  const lines = await db.orm.public.BomLine.where((line) =>
    line.bomId.in(headerIds),
  )
    .select(
      "id",
      "bomId",
      "componentProductId",
      "quantity",
      "uomId",
    )
    .all();

  const productIds = [
    ...new Set([
      ...headers.map((header) => header.finishedProductId),
      ...lines.map((line) => line.componentProductId),
    ]),
  ];
  const uomIds = [...new Set(lines.map((line) => line.uomId))];

  const [products, uoms] = await Promise.all([
    productIds.length > 0
      ? db.orm.public.Product.where((product) => product.id.in(productIds))
          .select("id", "productSku", "productName")
          .all()
      : Promise.resolve([]),
    uomIds.length > 0
      ? db.orm.public.UnitOfMeasure.where((uom) => uom.id.in(uomIds))
          .select("id", "uomCode")
          .all()
      : Promise.resolve([]),
  ]);

  const productById = new Map(products.map((product) => [product.id, product]));
  const uomById = new Map(uoms.map((uom) => [uom.id, uom]));
  const linesByBom = new Map<number, typeof lines>();
  for (const line of lines) {
    const list = linesByBom.get(line.bomId) ?? [];
    list.push(line);
    linesByBom.set(line.bomId, list);
  }

  const rows: BomMasterRow[] = [];
  for (const header of headers) {
    const finished = productById.get(header.finishedProductId);
    const bomLines = linesByBom.get(header.id) ?? [];
    if (bomLines.length === 0) {
      rows.push({
        bomReference: header.bomReference,
        version: header.version,
        status: header.status,
        productionQuantity: toNumber(header.productionQuantity),
        finishedSku: finished?.productSku ?? "",
        finishedName: finished?.productName ?? "",
        componentSku: "",
        componentName: "",
        quantity: 0,
        uom: "",
      });
      continue;
    }

    for (const line of bomLines) {
      const component = productById.get(line.componentProductId);
      rows.push({
        bomReference: header.bomReference,
        version: header.version,
        status: header.status,
        productionQuantity: toNumber(header.productionQuantity),
        finishedSku: finished?.productSku ?? "",
        finishedName: finished?.productName ?? "",
        componentSku: component?.productSku ?? "",
        componentName: component?.productName ?? "",
        quantity: toNumber(line.quantity),
        uom: uomById.get(line.uomId)?.uomCode ?? "",
      });
    }
  }

  return rows;
}

export async function loadRoutingMasterRows(): Promise<RoutingMasterRow[]> {
  const headers = await db.orm.public.RoutingHeader.select(
    "id",
    "routingReference",
    "finishedProductId",
    "version",
    "status",
  )
    .orderBy((routing) => routing.id.desc())
    .all();

  if (headers.length === 0) return [];

  const headerIds = headers.map((header) => header.id);
  const operations = await db.orm.public.RoutingOperation.where((operation) =>
    operation.routingId.in(headerIds),
  )
    .select(
      "id",
      "routingId",
      "workCenterId",
      "operationName",
      "sequence",
      "expectedDuration",
    )
    .all();

  const productIds = [
    ...new Set(headers.map((header) => header.finishedProductId)),
  ];
  const workCenterIds = [
    ...new Set(operations.map((operation) => operation.workCenterId)),
  ];

  const [products, workCenters] = await Promise.all([
    productIds.length > 0
      ? db.orm.public.Product.where((product) => product.id.in(productIds))
          .select("id", "productSku", "productName")
          .all()
      : Promise.resolve([]),
    workCenterIds.length > 0
      ? db.orm.public.WorkCenter.where((workCenter) =>
          workCenter.id.in(workCenterIds),
        )
          .select("id", "workCenterName")
          .all()
      : Promise.resolve([]),
  ]);

  const productById = new Map(products.map((product) => [product.id, product]));
  const workCenterById = new Map(
    workCenters.map((workCenter) => [workCenter.id, workCenter]),
  );
  const operationsByRouting = new Map<number, typeof operations>();
  for (const operation of operations) {
    const list = operationsByRouting.get(operation.routingId) ?? [];
    list.push(operation);
    operationsByRouting.set(operation.routingId, list);
  }

  const rows: RoutingMasterRow[] = [];
  for (const header of headers) {
    const finished = productById.get(header.finishedProductId);
    const routingOps = (operationsByRouting.get(header.id) ?? []).sort(
      (a, b) => a.sequence - b.sequence,
    );
    if (routingOps.length === 0) {
      rows.push({
        routingReference: header.routingReference,
        version: header.version,
        status: header.status,
        finishedSku: finished?.productSku ?? "",
        finishedName: finished?.productName ?? "",
        sequence: 0,
        operationName: "",
        workCenter: "",
        expectedDuration: 0,
      });
      continue;
    }

    for (const operation of routingOps) {
      rows.push({
        routingReference: header.routingReference,
        version: header.version,
        status: header.status,
        finishedSku: finished?.productSku ?? "",
        finishedName: finished?.productName ?? "",
        sequence: operation.sequence,
        operationName: operation.operationName,
        workCenter:
          workCenterById.get(operation.workCenterId)?.workCenterName ?? "",
        expectedDuration: toNumber(operation.expectedDuration),
      });
    }
  }

  return rows;
}
