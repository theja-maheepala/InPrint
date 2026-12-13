"use client";
import { FormDialog } from "@/components/cms/form-dialog";

import { ArrowLeftIcon, SaveIcon } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { updateMaterial } from "@/app/actions/inventory";
import { CreateWarehouseDialog } from "@/components/inventory/create-warehouse-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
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
import {
  type InventoryFormState,
  type InventoryItem,
  UOM_OPTIONS,
} from "@/lib/inventory";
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

function typeBadgeVariant(type: string) {
  if (type === "Finished Good") return "secondary" as const;
  if (type === "Component") return "outline" as const;
  return "default" as const;
}

export function MaterialDetailForm({
  item,
  warehouses: initialWarehouses,
  operatingHours,
  initialWarehouseId,
}: {
  item: InventoryItem;
  warehouses: WarehouseOption[];
  operatingHours: OperatingHoursOption[];
  initialWarehouseId: string;
}) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateMaterial,
    undefined as InventoryFormState | undefined,
  );
  const [type, setType] = useState(item.type);
  const [uom, setUom] = useState(item.uom || "PCS");
  const [warehouses, setWarehouses] = useState(initialWarehouses);
  const [warehouseId, setWarehouseId] = useState(initialWarehouseId);
  const [createWarehouseOpen, setCreateWarehouseOpen] = useState(false);

  useEffect(() => {
    setWarehouses(initialWarehouses);
  }, [initialWarehouses]);

  useEffect(() => {
    if (state?.success) {
      setFormOpen(false);
      router.refresh();
    }
  }, [state, router]);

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

  const available = item.onHand - item.reserved;
  const low = item.minThreshold > 0 && available < item.minThreshold;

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
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href="/inventory" />}
          className="w-fit"
        >
          Back to inventory
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>{item.name}</CardTitle>
            <CardDescription>
              {item.sku} · {item.type}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Warehouse</dt>
                <dd>{item.warehouse || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">On hand</dt>
                <dd>
                  {item.onHand} {item.uom}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Reserved</dt>
                <dd>
                  {item.reserved} {item.uom}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
      <FormDialog
        title="Edit material"
        triggerLabel="Edit material"
        open={formOpen}
        onOpenChange={(next) => {
          if (next) {
            setType(item.type);
            setUom(item.uom || "PCS");
            setWarehouseId(initialWarehouseId);
          }
          setFormOpen(next);
        }}
        busy={pending}
      >
        <form
          action={formAction}
          className="mx-auto flex w-full max-w-4xl flex-col gap-6"
        >
          <input type="hidden" name="productId" value={item.id} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="uom" value={uom} />
          <input type="hidden" name="warehouseId" value={warehouseId} />

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit"
                render={<Link href="/inventory" />}
                nativeButton={false}
              >
                <ArrowLeftIcon data-icon="inline-start" />
                Back to inventory
              </Button>
              <div className="flex flex-col gap-2">
                <h1>{item.name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {item.sku}
                  </span>
                  <Badge variant={typeBadgeVariant(item.type)}>
                    {item.type}
                  </Badge>
                  {low ? (
                    <Badge variant="destructive">Low stock</Badge>
                  ) : (
                    <Badge variant="secondary">In stock</Badge>
                  )}
                </div>
              </div>
            </div>
            <Button type="submit" disabled={pending || !warehouseId}>
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>

          {state?.error ? (
            <Alert variant="destructive">
              <AlertTitle>Could not save material</AlertTitle>
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          {state?.success ? (
            <Alert>
              <AlertTitle>Saved</AlertTitle>
              <AlertDescription>
                Material details were updated successfully.
              </AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Product details</CardTitle>
              <CardDescription>
                Edit the product master data for this material.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldSet>
                <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="sku">Product code</FieldLabel>
                    <Input
                      id="sku"
                      name="sku"
                      required
                      defaultValue={item.sku}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="barcode">Barcode</FieldLabel>
                    <Input
                      id="barcode"
                      name="barcode"
                      defaultValue={item.barcode}
                      placeholder="Optional"
                    />
                  </Field>
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="name">Product name</FieldLabel>
                    <Input
                      id="name"
                      name="name"
                      required
                      defaultValue={item.name}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Product type</FieldLabel>
                    <Select
                      items={TYPE_ITEMS}
                      value={type}
                      onValueChange={(value) =>
                        setType((value as string) || type)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {TYPE_ITEMS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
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
                      onValueChange={(value) =>
                        setUom((value as string) || uom)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {UOM_ITEMS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="supplier">Primary supplier</FieldLabel>
                    <Input
                      id="supplier"
                      name="supplier"
                      required
                      defaultValue={item.supplier}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="price">
                      Purchase price (LKR)
                    </FieldLabel>
                    <Input
                      id="price"
                      name="price"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      defaultValue={String(item.cost)}
                    />
                  </Field>
                </FieldGroup>
              </FieldSet>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
              <CardDescription>
                Warehouse storage and ownership for this material.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Warehouse</FieldLabel>
                  {activeWarehouses.length === 0 ? (
                    <div className="flex flex-col gap-2">
                      <FieldDescription>
                        Create an active warehouse before saving.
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
                            .filter(
                              (option) =>
                                option.value !== CREATE_WAREHOUSE_VALUE,
                            )
                            .map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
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
                  <FieldLabel htmlFor="bin">Storage location</FieldLabel>
                  <Input id="bin" name="bin" required defaultValue={item.bin} />
                </Field>
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="owner">Stock owner</FieldLabel>
                  <Input
                    id="owner"
                    name="owner"
                    required
                    defaultValue={item.owner}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Stock levels</CardTitle>
              <CardDescription>
                View ledger stock and update the reorder threshold. Use Stock
                overview to count or move inventory.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldSet>
                <FieldLegend className="sr-only">Stock</FieldLegend>
                <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="qty">On hand</FieldLabel>
                    <Input
                      id="qty"
                      name="qty"
                      type="number"
                      min="0"
                      required
                      readOnly
                      defaultValue={String(item.onHand)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="minThreshold">
                      Min threshold
                    </FieldLabel>
                    <Input
                      id="minThreshold"
                      name="minThreshold"
                      type="number"
                      min="0"
                      required
                      defaultValue={String(item.minThreshold)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Reserved</FieldLabel>
                    <Input readOnly value={`${item.reserved} ${item.uom}`} />
                    <FieldDescription>
                      Reserved for open manufacturing orders (on hand stays
                      until the order is completed).
                    </FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel>Available</FieldLabel>
                    <Input readOnly value={`${available} ${item.uom}`} />
                    <FieldDescription>
                      Available = On hand − Reserved.
                    </FieldDescription>
                  </Field>
                </FieldGroup>
              </FieldSet>
            </CardContent>
            <CardFooter className="justify-end">
              <Button type="submit" disabled={pending || !warehouseId}>
                {pending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <SaveIcon data-icon="inline-start" />
                )}
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </FormDialog>

      <CreateWarehouseDialog
        operatingHours={operatingHours}
        open={createWarehouseOpen}
        onOpenChange={setCreateWarehouseOpen}
        showTrigger={false}
        onCreated={(warehouse) => {
          setWarehouses((list) => {
            if (list.some((entry) => entry.id === warehouse.id)) return list;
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
