export type InventoryItem = {
  id: number;
  sku: string;
  name: string;
  type: string;
  barcode: string;
  supplier: string;
  warehouse: string;
  bin: string;
  owner: string;
  onHand: number;
  reserved: number;
  uom: string;
  cost: number;
  minThreshold: number;
};

export const UOM_OPTIONS = [
  { code: "PCS", name: "Pieces" },
  { code: "KG", name: "Kilograms" },
  { code: "G", name: "Grams" },
  { code: "L", name: "Litres" },
  { code: "M", name: "Metres" },
  { code: "BOX", name: "Boxes" },
] as const;

export type InventoryFormState = {
  error?: string;
  success?: boolean;
};

export function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}
