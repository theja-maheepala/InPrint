export type MoProductOption = {
  id: number;
  sku: string;
  name: string;
  type: string;
  uom: string;
  uomId: number;
  onHand: number;
  reserved: number;
};

export type MoMaterialDetail = {
  id: number;
  productId: number;
  code: string;
  desc: string;
  uom: string;
  requiredQty: number;
  reservedQty: number;
  consumedQty: number;
  onHand: number;
  reserved: number;
  available: number;
};

export type MoRoutingDetail = {
  id: number;
  operationId: number;
  sequence: number;
  operationName: string;
  workCenter: string;
  plannedDuration: number;
  status: string;
};

export type MoListItem = {
  id: number;
  mo: string;
  item: string;
  sku: string;
  desc: string;
  bom: string;
  routing: string;
  qty: number;
  uom: string;
  invState: string;
  invTone: "error" | "success" | "neutral";
  totalTime: string;
  status: string;
  materials: MoMaterialDetail[];
  operations: MoRoutingDetail[];
};

export type ManufacturingFormState = {
  error?: string;
  success?: boolean;
  completed?: boolean;
};

export type BomMasterRow = {
  bomReference: string;
  version: string;
  status: string;
  productionQuantity: number;
  finishedSku: string;
  finishedName: string;
  componentSku: string;
  componentName: string;
  quantity: number;
  uom: string;
};

export type RoutingMasterRow = {
  routingReference: string;
  version: string;
  status: string;
  finishedSku: string;
  finishedName: string;
  sequence: number;
  operationName: string;
  workCenter: string;
  expectedDuration: number;
};

export const MO_STATUS_ITEMS = [
  { value: "Draft", label: "Draft" },
  { value: "Planned", label: "Planned" },
  { value: "Reserved", label: "Reserved" },
  { value: "In Progress", label: "In Progress" },
  { value: "Completed", label: "Completed" },
] as const;

export const MO_OPERATION_STATUS_ITEMS = [
  { value: "Pending", label: "Pending" },
  { value: "In Progress", label: "In Progress" },
  { value: "Completed", label: "Completed" },
] as const;

export function availableQty(
  product: Pick<MoProductOption, "onHand" | "reserved">,
) {
  return product.onHand - product.reserved;
}

/**
 * Stock this MO line can still use. Counts this line's own held reservation as
 * available to it so Available/shortage is not double-counted.
 */
export function stockAvailableForLine(
  material: Pick<
    MoMaterialDetail,
    "id" | "onHand" | "reserved" | "reservedQty"
  >,
  savedReservedQty?: number,
) {
  const held =
    material.id > 0
      ? Math.max(0, savedReservedQty ?? material.reservedQty)
      : 0;
  const otherReserved = Math.max(0, material.reserved - held);
  return material.onHand - otherReserved;
}

export function hasMaterialStorageShortage(
  material: Pick<
    MoMaterialDetail,
    "id" | "productId" | "onHand" | "reserved" | "reservedQty" | "requiredQty"
  >,
  savedReservedQty?: number,
) {
  if (material.productId <= 0) return false;
  const free = stockAvailableForLine(material, savedReservedQty);
  return free < material.reservedQty || free < material.requiredQty;
}
