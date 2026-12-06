"use client";

import { PackagePlusIcon } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";

import { registerMaterial } from "@/app/actions/inventory";
import { CreateWarehouseDialog } from "@/components/inventory/create-warehouse-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { type InventoryFormState, UOM_OPTIONS } from "@/lib/inventory";
import {
  CREATE_WAREHOUSE_VALUE,
  type OperatingHoursOption,
  type WarehouseOption,
} from "@/lib/warehouse";

const TYPE_ITEMS = [
  { value: "Raw Material", label: "Raw Material" },
  { value: "Component", label: "Component" },
  { value: "Finished Good", label: "Finished Good" },
];

const UOM_ITEMS = UOM_OPTIONS.map((u) => ({
  value: u.code,
  label: `${u.name} (${u.code})`,
}));

export function RegisterMaterialForm({
  warehouses: initialWarehouses,
  operatingHours,
  onSuccess,
}: {
  warehouses: WarehouseOption[];
  operatingHours: OperatingHoursOption[];
  onSuccess?: () => void;
}) {
  const [state, formAction, pending] = useActionState<
    InventoryFormState | undefined,
    FormData
  >(registerMaterial, undefined);
  const [type, setType] = useState("Raw Material");
  const [uom, setUom] = useState("PCS");
  const [warehouses, setWarehouses] = useState(initialWarehouses);
  const [warehouseId, setWarehouseId] = useState(
    String(
      initialWarehouses.find((w) => w.status === "Active")?.id ??
        initialWarehouses[0]?.id ??
        "",
    ),
  );
  const [createWarehouseOpen, setCreateWarehouseOpen] = useState(false);

  useEffect(() => {
    setWarehouses(initialWarehouses);
  }, [initialWarehouses]);

  useEffect(() => {
    if (state?.success) onSuccess?.();
  }, [state?.success, onSuccess]);

  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === "Active"),
    [warehouses],
  );

  const warehouseItems = useMemo(
    () => [
      ...activeWarehouses.map((w) => ({
        value: String(w.id),
        label: `${w.code} · ${w.name}`,
      })),
      { value: CREATE_WAREHOUSE_VALUE, label: "+ Create new warehouse…" },
    ],
    [activeWarehouses],
  );

  function onWarehouseChange(value: string | null) {
    if (!value) return;
    if (value === CREATE_WAREHOUSE_VALUE) {
      setCreateWarehouseOpen(true);
      return;
    }
    setWarehouseId(value);
  }

  return (
    <>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="uom" value={uom} />
        <input type="hidden" name="warehouseId" value={warehouseId} />
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="sku">Product Code</FieldLabel>
              <Input id="sku" name="sku" required placeholder="SKU-001" />
            </Field>
            <Field>
              <FieldLabel htmlFor="barcode">Barcode</FieldLabel>
              <Input id="barcode" name="barcode" placeholder="Optional" />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="name">Product Name</FieldLabel>
              <Input
                id="name"
                name="name"
                required
                placeholder="Product name"
              />
            </Field>
            <Field>
              <FieldLabel>Product Type</FieldLabel>
              <Select
                items={TYPE_ITEMS}
                value={type}
                onValueChange={(value) => setType((value as string) || type)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {TYPE_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Unit (UoM)</FieldLabel>
              <Select
                items={UOM_ITEMS}
                value={uom}
                onValueChange={(value) => setUom((value as string) || uom)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {UOM_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="supplier">Primary Supplier</FieldLabel>
              <Input
                id="supplier"
                name="supplier"
                required
                placeholder="Supplier name"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="price">Purchase Price (LKR)</FieldLabel>
              <Input
                id="price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="0.00"
              />
            </Field>
            <Field>
              <FieldLabel>Warehouse</FieldLabel>
              {activeWarehouses.length === 0 ? (
                <div className="flex flex-col gap-2">
                  <FieldDescription>
                    Create an active warehouse before registering materials.
                  </FieldDescription>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateWarehouseOpen(true)}
                  >
                    + Create new warehouse…
                  </Button>
                </div>
              ) : (
                <Select
                  items={warehouseItems}
                  value={warehouseId || null}
                  onValueChange={(value) =>
                    onWarehouseChange(value as string | null)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {warehouseItems
                        .filter((item) => item.value !== CREATE_WAREHOUSE_VALUE)
                        .map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                    </SelectGroup>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectItem value={CREATE_WAREHOUSE_VALUE}>
                        + Create new warehouse…
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="bin">Storage Location</FieldLabel>
              <Input
                id="bin"
                name="bin"
                required
                placeholder="Bin / rack / zone"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="owner">Stock Owner</FieldLabel>
              <Input id="owner" name="owner" required placeholder="Owner" />
            </Field>
            <Field>
              <FieldLabel htmlFor="qty">Initial On-Hand Qty</FieldLabel>
              <Input
                id="qty"
                name="qty"
                type="number"
                min="0"
                required
                defaultValue="0"
              />
            </Field>
          </FieldGroup>

          {state?.error ? (
            <Alert variant="destructive">
              <AlertTitle>Could not register material</AlertTitle>
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button
            type="submit"
            disabled={pending || !warehouseId || activeWarehouses.length === 0}
          >
            {pending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <PackagePlusIcon data-icon="inline-start" />
            )}
            {pending ? "Saving…" : "Register Material"}
          </Button>
        </DialogFooter>
      </form>

      <CreateWarehouseDialog
        operatingHours={operatingHours}
        open={createWarehouseOpen}
        onOpenChange={setCreateWarehouseOpen}
        showTrigger={false}
        onCreated={(warehouse) => {
          setWarehouses((list) => {
            if (list.some((item) => item.id === warehouse.id)) return list;
            return [...list, warehouse].sort((a, b) =>
              a.name.localeCompare(b.name),
            );
          });
          setWarehouseId(String(warehouse.id));
        }}
      />
    </>
  );
}
