"use client";

import { FactoryIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useActionState, useMemo, useState } from "react";

import { createManufacturingOrder } from "@/app/actions/manufacturing";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  availableQty,
  type ManufacturingFormState,
  type MoProductOption,
} from "@/lib/manufacturing";

type BomRow = {
  key: string;
  productId: string;
  requiredQty: string;
  reservedQty: string;
};

type RoutingRow = {
  key: string;
  sequence: string;
  operationName: string;
  workCenter: string;
  plannedDuration: string;
};

let rowSeed = 0;
function nextKey() {
  rowSeed += 1;
  return `row-${rowSeed}`;
}

function emptyRoutingRow(sequence = 10): RoutingRow {
  return {
    key: nextKey(),
    sequence: String(sequence),
    operationName: "",
    workCenter: "",
    plannedDuration: "1",
  };
}

export function CreateMoForm({
  finishedGoods,
  components,
}: {
  finishedGoods: MoProductOption[];
  components: MoProductOption[];
}) {
  const [state, formAction, pending] = useActionState(
    createManufacturingOrder,
    undefined as ManufacturingFormState | undefined,
  );
  const [finishedId, setFinishedId] = useState(
    finishedGoods[0] ? String(finishedGoods[0].id) : "",
  );
  const [bomRef, setBomRef] = useState(
    finishedGoods[0] ? `BOM-${finishedGoods[0].sku}` : "",
  );
  const [routingRef, setRoutingRef] = useState(
    finishedGoods[0] ? `RT-${finishedGoods[0].sku}` : "",
  );
  const [prodQty, setProdQty] = useState("1");
  const [rows, setRows] = useState<BomRow[]>([
    { key: nextKey(), productId: "", requiredQty: "1", reservedQty: "1" },
  ]);
  const [routingRows, setRoutingRows] = useState<RoutingRow[]>([
    emptyRoutingRow(10),
  ]);

  const finishedItems = useMemo(
    () =>
      finishedGoods.map((product) => ({
        value: String(product.id),
        label: `${product.sku} · ${product.name}`,
      })),
    [finishedGoods],
  );

  const componentItems = useMemo(
    () =>
      components.map((product) => ({
        value: String(product.id),
        label: `${product.sku} · ${product.name}`,
      })),
    [components],
  );

  const finished = useMemo(
    () =>
      finishedGoods.find((product) => String(product.id) === finishedId) ??
      null,
    [finishedGoods, finishedId],
  );

  const componentPayload = rows
    .filter((row) => row.productId)
    .map((row) => ({
      productId: Number(row.productId),
      requiredQty: Number(row.requiredQty || 0),
      reservedQty: Number(row.reservedQty || 0),
    }));

  const operationPayload = routingRows
    .filter((row) => row.operationName.trim() && row.workCenter.trim())
    .map((row) => ({
      sequence: Number(row.sequence || 0),
      operationName: row.operationName.trim(),
      workCenter: row.workCenter.trim(),
      plannedDuration: Number(row.plannedDuration || 0),
    }));

  function selectFinished(value: string | null) {
    if (!value) return;
    setFinishedId(value);
    const product = finishedGoods.find((item) => String(item.id) === value);
    if (!product) return;
    setBomRef(`BOM-${product.sku}`);
    setRoutingRef(`RT-${product.sku}`);
  }

  function updateRow(key: string, patch: Partial<BomRow>) {
    setRows((list) =>
      list.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function updateRoutingRow(key: string, patch: Partial<RoutingRow>) {
    setRoutingRows((list) =>
      list.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function onComponentChange(key: string, productId: string | null) {
    if (!productId) return;
    const product = components.find((item) => String(item.id) === productId);
    const qty = product ? String(Math.max(1, Number(prodQty) || 1)) : "";
    updateRow(key, {
      productId,
      requiredQty: qty,
      reservedQty: qty,
    });
  }

  if (finishedGoods.length === 0) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="p-4">
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FactoryIcon />
              </EmptyMedia>
              <EmptyTitle>No finished goods yet</EmptyTitle>
              <EmptyDescription>
                Register a Finished Good in inventory before creating a
                manufacturing order.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                render={<a href="/inventory" />}
                nativeButton={false}
              >
                <PlusIcon data-icon="inline-start" />
                Open Inventory
              </Button>
            </EmptyContent>
          </Empty>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="finishedProductId" value={finishedId} />
      <input
        type="hidden"
        name="components"
        value={JSON.stringify(componentPayload)}
      />
      <input
        type="hidden"
        name="operations"
        value={JSON.stringify(operationPayload)}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Item Number</FieldLabel>
            <Select
              items={finishedItems}
              value={finishedId}
              onValueChange={(value) => selectFinished(value as string | null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {finishedItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="mo-sku">SKU Number</FieldLabel>
            <Input id="mo-sku" readOnly value={finished?.sku ?? ""} />
          </Field>

          <Field>
            <FieldLabel htmlFor="mo-bom">BOM Number</FieldLabel>
            <Input
              id="mo-bom"
              name="bomReference"
              value={bomRef}
              onChange={(e) => setBomRef(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="mo-routing">Routing Number</FieldLabel>
            <Input
              id="mo-routing"
              name="routingReference"
              value={routingRef}
              onChange={(e) => setRoutingRef(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="mo-qty">Production Quantity</FieldLabel>
            <Input
              id="mo-qty"
              name="plannedQuantity"
              type="number"
              min="1"
              required
              value={prodQty}
              onChange={(e) => setProdQty(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="mo-uom">Unit of Measure</FieldLabel>
            <Input id="mo-uom" readOnly value={finished?.uom ?? ""} />
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="mo-desc">Item Description</FieldLabel>
            <Input id="mo-desc" readOnly value={finished?.name ?? ""} />
          </Field>
        </FieldGroup>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">BOM Components</span>
              <FieldDescription>
                Set required and reserved qty; available stock updates against
                the reserved amount
              </FieldDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={components.length === 0}
              onClick={() => {
                const qty = String(Math.max(1, Number(prodQty) || 1));
                setRows((list) => [
                  ...list,
                  {
                    key: nextKey(),
                    productId: "",
                    requiredQty: qty,
                    reservedQty: qty,
                  },
                ]);
              }}
            >
              <PlusIcon data-icon="inline-start" />
              Add Component
            </Button>
          </div>

          {components.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyTitle>No components available</EmptyTitle>
                <EmptyDescription>
                  Register Raw Material or Component products in inventory
                  first.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>UoM</TableHead>
                  <TableHead className="text-right">Req. Qty</TableHead>
                  <TableHead className="text-right">Reserved Qty</TableHead>
                  <TableHead className="text-right">Available Qty</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Remove</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const product =
                    components.find(
                      (item) => String(item.id) === row.productId,
                    ) ?? null;
                  const reserve = Number(row.reservedQty || 0);
                  const stock = product ? availableQty(product) : 0;
                  const currentReserved = product?.reserved ?? 0;
                  const sufficient = !product || stock >= reserve;
                  const rowItems = [
                    { value: null, label: "Select material" },
                    ...componentItems,
                  ];

                  return (
                    <TableRow key={row.key}>
                      <TableCell>
                        <Select
                          items={rowItems}
                          value={row.productId || null}
                          onValueChange={(value) =>
                            onComponentChange(row.key, value as string | null)
                          }
                        >
                          <SelectTrigger className="w-full min-w-44">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                              {rowItems.map((item) => (
                                <SelectItem
                                  key={String(item.value)}
                                  value={item.value}
                                >
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {product?.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {product?.uom ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={row.requiredQty}
                          onChange={(e) =>
                            updateRow(row.key, {
                              requiredQty: e.target.value,
                            })
                          }
                          className="ml-auto w-24 text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end gap-1">
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={row.reservedQty}
                            onChange={(e) =>
                              updateRow(row.key, {
                                reservedQty: e.target.value,
                              })
                            }
                            className="ml-auto w-24 text-right"
                          />
                          {product ? (
                            <span className="text-muted-foreground">
                              In stock reserved {currentReserved} {product.uom}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {product ? (
                          <Badge
                            variant={sufficient ? "secondary" : "destructive"}
                          >
                            {sufficient
                              ? `${stock} ${product.uom}`
                              : `${stock} ${product.uom} · Short ${Math.max(0, reserve - stock)}`}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove component"
                          disabled={rows.length === 1}
                          onClick={() =>
                            setRows((list) =>
                              list.filter((item) => item.key !== row.key),
                            )
                          }
                        >
                          <Trash2Icon />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">Routing Operations</span>
              <FieldDescription>
                Define the work centers and durations for this product
              </FieldDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setRoutingRows((list) => [
                  ...list,
                  emptyRoutingRow((list.length + 1) * 10),
                ])
              }
            >
              <PlusIcon data-icon="inline-start" />
              Add Operation
            </Button>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Seq</TableHead>
                <TableHead>Operation</TableHead>
                <TableHead>Work Center</TableHead>
                <TableHead className="text-right">Duration (hrs)</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Remove</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routingRows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={row.sequence}
                      onChange={(e) =>
                        updateRoutingRow(row.key, {
                          sequence: e.target.value,
                        })
                      }
                      className="w-16"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      required
                      placeholder="e.g. Cutting"
                      value={row.operationName}
                      onChange={(e) =>
                        updateRoutingRow(row.key, {
                          operationName: e.target.value,
                        })
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      required
                      placeholder="e.g. CNC Line 1"
                      value={row.workCenter}
                      onChange={(e) =>
                        updateRoutingRow(row.key, {
                          workCenter: e.target.value,
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={row.plannedDuration}
                      onChange={(e) =>
                        updateRoutingRow(row.key, {
                          plannedDuration: e.target.value,
                        })
                      }
                      className="ml-auto w-24 text-right"
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove operation"
                      disabled={routingRows.length === 1}
                      onClick={() =>
                        setRoutingRows((list) =>
                          list.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      <Trash2Icon />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {state?.error ? (
          <Alert variant="destructive">
            <AlertTitle>Could not create order</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter className="sm:justify-between">
        <span className="text-sm text-muted-foreground">
          {componentPayload.length} BOM · {operationPayload.length} routing
        </span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button
            type="submit"
            disabled={
              pending ||
              components.length === 0 ||
              componentPayload.length === 0 ||
              operationPayload.length === 0
            }
          >
            {pending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <FactoryIcon data-icon="inline-start" />
            )}
            {pending ? "Creating…" : "Create Order"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
