"use client";
import { FormDialog } from "@/components/cms/form-dialog";

import {
  ArrowLeftIcon,
  TriangleAlertIcon,
  PartyPopperIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import type { Option } from "@/lib/stock/domain";
import { updateManufacturingOrder } from "@/app/actions/manufacturing";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  hasMaterialStorageShortage,
  MO_OPERATION_STATUS_ITEMS,
  MO_STATUS_ITEMS,
  stockAvailableForLine,
  type ManufacturingFormState,
  type MoListItem,
  type MoMaterialDetail,
  type MoProductOption,
  type MoRoutingDetail,
} from "@/lib/manufacturing";

type EditableMaterial = MoMaterialDetail & { key: string };
type EditableOperation = MoRoutingDetail & { key: string };

let rowSeed = 0;
function nextKey(prefix: string) {
  rowSeed += 1;
  return `${prefix}-${rowSeed}`;
}

function statusBadgeVariant(status: string) {
  if (status === "Completed") return "secondary" as const;
  if (status === "In Progress") return "default" as const;
  return "outline" as const;
}

function inventoryBadgeVariant(tone: MoListItem["invTone"]) {
  if (tone === "error") return "destructive" as const;
  if (tone === "success") return "secondary" as const;
  return "outline" as const;
}

function toEditableMaterials(list: MoMaterialDetail[]): EditableMaterial[] {
  return list.map((row) => ({ ...row, key: `m-${row.id}` }));
}

function toEditableOperations(list: MoRoutingDetail[]): EditableOperation[] {
  return list.map((row) => ({ ...row, key: `o-${row.id}` }));
}

export function MoDetailForm({
  order,
  components,
  locationOptions = [],
  lotOptions = [],
}: {
  order: MoListItem;
  components: MoProductOption[];
  locationOptions?: Option[];
  lotOptions?: Option[];
}) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateManufacturingOrder,
    undefined as ManufacturingFormState | undefined,
  );
  const [destination, setDestination] = useState("");
  const [finishedLots, setFinishedLots] = useState<string[]>([]);
  const [status, setStatus] = useState(order.status);
  const [materials, setMaterials] = useState<EditableMaterial[]>(
    toEditableMaterials(order.materials),
  );
  const [operations, setOperations] = useState<EditableOperation[]>(
    toEditableOperations(order.operations),
  );
  const [completedDialogOpen, setCompletedDialogOpen] = useState(false);
  const [shortageDialogOpen, setShortageDialogOpen] = useState(false);

  const showCompletedRibbon =
    status === "Completed" || order.status === "Completed";

  const savedReservedById = useMemo(() => {
    const map = new Map<number, number>();
    for (const material of order.materials) {
      map.set(material.id, material.reservedQty);
    }
    return map;
  }, [order.materials]);

  const storageIssues = useMemo(
    () =>
      materials.filter((material) =>
        hasMaterialStorageShortage(
          material,
          savedReservedById.get(material.id),
        ),
      ),
    [materials, savedReservedById],
  );

  useEffect(() => {
    setStatus(order.status);
    setMaterials(toEditableMaterials(order.materials));
    setOperations(toEditableOperations(order.operations));
  }, [order]);

  useEffect(() => {
    if (!state?.success) return;
    setFormOpen(false);
    if (state.completed) setCompletedDialogOpen(true);
    router.refresh();
  }, [state, router]);

  const componentItems = useMemo(
    () =>
      components.map((product) => ({
        value: String(product.id),
        label: `${product.sku} · ${product.name}`,
      })),
    [components],
  );

  function onStatusChange(value: string | null) {
    const next = value || status;
    if (next === "Completed" && storageIssues.length > 0) {
      setShortageDialogOpen(true);
      return;
    }
    setStatus(next);
  }

  function onSave(event: FormEvent<HTMLFormElement>) {
    if (status === "Completed" && storageIssues.length > 0) {
      event.preventDefault();
      setShortageDialogOpen(true);
    }
  }

  const materialPayload = materials
    .filter((material) => material.productId > 0)
    .map((material) => ({
      id: material.id,
      productId: material.productId,
      requiredQty: material.requiredQty,
      reservedQty: material.reservedQty,
    }));

  const operationPayload = operations
    .filter(
      (operation) =>
        operation.operationName.trim() && operation.workCenter.trim(),
    )
    .map((operation) => ({
      id: operation.id,
      operationId: operation.operationId,
      sequence: operation.sequence,
      operationName: operation.operationName.trim(),
      workCenter: operation.workCenter.trim(),
      plannedDuration: operation.plannedDuration,
      status: operation.status,
    }));

  function updateMaterial(key: string, patch: Partial<EditableMaterial>) {
    setMaterials((list) =>
      list.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function updateOperation(key: string, patch: Partial<EditableOperation>) {
    setOperations((list) =>
      list.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function onComponentChange(key: string, productId: string | null) {
    if (!productId) return;
    const product = components.find((item) => String(item.id) === productId);
    if (!product) return;
    const qty = Math.max(1, Number(order.qty) || 1);
    updateMaterial(key, {
      productId: product.id,
      code: product.sku,
      desc: product.name,
      uom: product.uom,
      onHand: product.onHand,
      reserved: product.reserved,
      available: availableQty(product),
      requiredQty: qty,
      reservedQty: qty,
    });
  }

  function addMaterial() {
    const qty = Math.max(1, Number(order.qty) || 1);
    setMaterials((list) => [
      ...list,
      {
        key: nextKey("new-m"),
        id: 0,
        productId: 0,
        code: "",
        desc: "",
        uom: "",
        requiredQty: qty,
        reservedQty: qty,
        consumedQty: 0,
        onHand: 0,
        reserved: 0,
        available: 0,
      },
    ]);
  }

  function addOperation() {
    setOperations((list) => [
      ...list,
      {
        key: nextKey("new-o"),
        id: 0,
        operationId: 0,
        sequence: (list.length + 1) * 10,
        operationName: "",
        workCenter: "",
        plannedDuration: 1,
        status: "Pending",
      },
    ]);
  }

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {showCompletedRibbon ? (
        <div
          aria-hidden
          className="pointer-events-none absolute top-24 right-0 z-20"
        >
          <div className="rounded-l-md bg-primary px-2.5 py-10 text-primary-foreground shadow-md">
            <span className="block text-xs font-semibold uppercase tracking-[0.22em] [writing-mode:vertical-rl]">
              Completed
            </span>
          </div>
        </div>
      ) : null}

      <Dialog open={completedDialogOpen} onOpenChange={setCompletedDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <PartyPopperIcon />
            </div>
            <DialogTitle>Congratulations!</DialogTitle>
            <DialogDescription>
              Successfully completed the manufacturing order {order.mo}. Great
              work getting this production run over the finish line.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      <Dialog open={shortageDialogOpen} onOpenChange={setShortageDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <TriangleAlertIcon />
            </div>
            <DialogTitle>Cannot mark as Completed</DialogTitle>
            <DialogDescription>
              There is a storage shortage for one or more BOM materials. Receive
              or free enough stock before completing {order.mo}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {storageIssues.map((material) => {
              const free = stockAvailableForLine(
                material,
                savedReservedById.get(material.id),
              );
              const need = Math.max(material.reservedQty, material.requiredQty);
              return (
                <div
                  key={material.key}
                  className="rounded-lg border px-3 py-2 text-sm"
                >
                  <div className="font-medium">
                    {material.code} · {material.desc}
                  </div>
                  <div className="text-muted-foreground">
                    Available {free} {material.uom} · Need {need} {material.uom}{" "}
                    · Short {Math.max(0, need - free)} {material.uom}
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      <div className="mb-4 flex flex-col gap-4">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href="/manufacturing-orders" />}
          className="w-fit"
        >
          Back to manufacturing orders
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>{order.mo}</CardTitle>
            <CardDescription>
              {order.item} · {order.sku}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd>{order.status}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Quantity</dt>
                <dd>
                  {order.qty} {order.uom}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">BOM / routing</dt>
                <dd>
                  {order.bom} / {order.routing}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
      <FormDialog
        title={
          order.status === "Completed"
            ? "Manufacturing order details"
            : "Edit manufacturing order"
        }
        triggerLabel={
          order.status === "Completed" ? "View order details" : "Edit order"
        }
        open={formOpen}
        onOpenChange={(next) => {
          if (next) {
            setStatus(order.status);
            setMaterials(toEditableMaterials(order.materials));
            setOperations(toEditableOperations(order.operations));
          }
          setFormOpen(next);
        }}
        busy={pending}
      >
        <form
          action={formAction}
          onSubmit={onSave}
          className={
            showCompletedRibbon
              ? "flex flex-col gap-6 pr-10"
              : "flex flex-col gap-6"
          }
        >
          <fieldset
            disabled={order.status === "Completed"}
            className="contents"
          >
            <legend className="sr-only">Manufacturing order</legend>
            <input type="hidden" name="destinationId" value={destination} />
            <input
              type="hidden"
              name="finishedLotIds"
              value={finishedLots.join(",")}
            />
            <input type="hidden" name="moId" value={order.id} />
            <input type="hidden" name="status" value={status} />
            <input
              type="hidden"
              name="materials"
              value={JSON.stringify(materialPayload)}
            />
            <input
              type="hidden"
              name="operations"
              value={JSON.stringify(operationPayload)}
            />

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-fit"
                  render={<Link href="/manufacturing-orders" />}
                  nativeButton={false}
                >
                  <ArrowLeftIcon data-icon="inline-start" />
                  Back to manufacturing orders
                </Button>
                <div className="flex flex-col gap-2">
                  <h1>{order.mo}</h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {order.desc} · {order.sku}
                    </span>
                    <Badge variant={statusBadgeVariant(status)}>{status}</Badge>
                    <Badge variant={inventoryBadgeVariant(order.invTone)}>
                      {order.invState}
                    </Badge>
                  </div>
                </div>
              </div>
              <Button
                type="submit"
                disabled={
                  pending ||
                  materialPayload.length === 0 ||
                  operationPayload.length === 0
                }
              >
                {pending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <SaveIcon data-icon="inline-start" />
                )}
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </div>

            {storageIssues.length > 0 && status !== "Completed" ? (
              <Alert variant="destructive">
                <AlertTitle>Storage shortage</AlertTitle>
                <AlertDescription>
                  {storageIssues.length} material
                  {storageIssues.length === 1 ? " has" : "s have"} insufficient
                  stock. Status Completed is blocked until stock is available.
                </AlertDescription>
              </Alert>
            ) : null}

            {state?.error ? (
              <Alert variant="destructive">
                <AlertTitle>Could not save order</AlertTitle>
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            ) : null}

            {state?.success ? (
              <Alert>
                <AlertTitle>Saved</AlertTitle>
                <AlertDescription>
                  Manufacturing order details were updated successfully.
                </AlertDescription>
              </Alert>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>Order summary</CardTitle>
                <CardDescription>
                  Update production quantity, status, and references.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>Finished-goods destination</FieldLabel>
                    <Select
                      items={locationOptions}
                      value={destination || null}
                      onValueChange={(v) => setDestination(String(v || ""))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select before completing production" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {locationOptions.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>Finished-goods lots / serials</FieldLabel>
                    <Select
                      multiple
                      items={lotOptions}
                      value={finishedLots}
                      onValueChange={(v) => setFinishedLots(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Required for tracked finished goods" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {lotOptions.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mo-number">MO number</FieldLabel>
                    <Input id="mo-number" readOnly value={order.mo} />
                  </Field>
                  <Field>
                    <FieldLabel>Status</FieldLabel>
                    <Select
                      items={[...MO_STATUS_ITEMS]}
                      value={status}
                      onValueChange={(value) =>
                        onStatusChange(
                          typeof value === "string"
                            ? value
                            : String(value ?? ""),
                        )
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {MO_STATUS_ITEMS.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      Choose Draft, Planned, Reserved, In Progress, or
                      Completed. Completed is blocked while any BOM material is
                      short on stock.
                    </FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mo-item">Finished good</FieldLabel>
                    <Input
                      id="mo-item"
                      readOnly
                      value={`${order.item} · ${order.desc}`}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mo-qty">
                      Production quantity
                    </FieldLabel>
                    <Input
                      id="mo-qty"
                      name="plannedQuantity"
                      type="number"
                      min="1"
                      required
                      defaultValue={String(order.qty)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mo-bom">BOM number</FieldLabel>
                    <Input
                      id="mo-bom"
                      name="bomReference"
                      required
                      defaultValue={order.bom}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mo-routing">Routing number</FieldLabel>
                    <Input
                      id="mo-routing"
                      name="routingReference"
                      required
                      defaultValue={order.routing}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Unit</FieldLabel>
                    <Input readOnly value={order.uom} />
                  </Field>
                  <Field>
                    <FieldLabel>Total time</FieldLabel>
                    <Input readOnly value={order.totalTime} />
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <CardTitle>BOM materials</CardTitle>
                    <CardDescription>
                      Edit required quantities or add more components.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={components.length === 0}
                    onClick={addMaterial}
                  >
                    <PlusIcon data-icon="inline-start" />
                    Add Component
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="px-0">
                {components.length === 0 ? (
                  <p className="px-6 text-sm text-muted-foreground">
                    Register Raw Material or Component products in inventory
                    first.
                  </p>
                ) : materials.length === 0 ? (
                  <p className="px-6 text-sm text-muted-foreground">
                    No BOM components yet. Add at least one component.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Component</TableHead>
                        <TableHead className="text-right">Req. Qty</TableHead>
                        <TableHead className="text-right">
                          Reserved Qty
                        </TableHead>
                        <TableHead className="text-right">Avail.</TableHead>
                        <TableHead className="text-right">Consumed</TableHead>
                        <TableHead className="w-12">
                          <span className="sr-only">Remove</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {materials.map((material) => {
                        const rowItems = [
                          { value: null, label: "Select material" },
                          ...componentItems,
                        ];
                        const isNew = material.id <= 0;
                        const free = stockAvailableForLine(
                          material,
                          savedReservedById.get(material.id),
                        );
                        const need = Math.max(
                          material.reservedQty,
                          material.requiredQty,
                        );
                        const isShort = material.productId > 0 && free < need;
                        return (
                          <TableRow key={material.key}>
                            <TableCell>
                              {isNew ? (
                                <Select
                                  items={rowItems}
                                  value={
                                    material.productId
                                      ? String(material.productId)
                                      : null
                                  }
                                  onValueChange={(value) =>
                                    onComponentChange(
                                      material.key,
                                      value as string | null,
                                    )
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
                              ) : (
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-medium">
                                    {material.code}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {material.desc}
                                  </span>
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Input
                                type="number"
                                min="0"
                                step="any"
                                required
                                value={String(material.requiredQty)}
                                onChange={(e) =>
                                  updateMaterial(material.key, {
                                    requiredQty: Number(e.target.value || 0),
                                  })
                                }
                                className="ml-auto w-28 text-right"
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex flex-col items-end gap-1">
                                <Input
                                  type="number"
                                  min="0"
                                  step="any"
                                  required
                                  value={String(material.reservedQty)}
                                  onChange={(e) =>
                                    updateMaterial(material.key, {
                                      reservedQty: Number(e.target.value || 0),
                                    })
                                  }
                                  className="ml-auto w-28 text-right"
                                />
                                {material.productId ? (
                                  <span className="text-muted-foreground">
                                    In stock reserved {material.reserved}{" "}
                                    {material.uom}
                                  </span>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              {material.productId ? (
                                <Badge
                                  variant={
                                    isShort ? "destructive" : "secondary"
                                  }
                                >
                                  {isShort
                                    ? `${free} ${material.uom} · Short ${Math.max(0, need - free)}`
                                    : `${free} ${material.uom}`}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-muted-foreground">
                              {material.reservedQty} {material.uom || ""}
                            </TableCell>
                            <TableCell>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Remove component"
                                disabled={
                                  materials.length === 1 ||
                                  material.consumedQty > 0
                                }
                                onClick={() =>
                                  setMaterials((list) =>
                                    list.filter(
                                      (row) => row.key !== material.key,
                                    ),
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <CardTitle>Routing operations</CardTitle>
                    <CardDescription>
                      Edit existing operations or add new ones.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addOperation}
                  >
                    <PlusIcon data-icon="inline-start" />
                    Add Operation
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="px-0">
                {operations.length === 0 ? (
                  <p className="px-6 text-sm text-muted-foreground">
                    No routing operations yet. Add at least one operation.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20">Seq</TableHead>
                        <TableHead>Operation</TableHead>
                        <TableHead>Work Center</TableHead>
                        <TableHead className="text-right">Hrs</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-12">
                          <span className="sr-only">Remove</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {operations.map((operation) => (
                        <TableRow key={operation.key}>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              required
                              value={String(operation.sequence)}
                              onChange={(e) =>
                                updateOperation(operation.key, {
                                  sequence: Number(e.target.value || 0),
                                })
                              }
                              className="w-16"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              required
                              placeholder="e.g. Cutting"
                              value={operation.operationName}
                              onChange={(e) =>
                                updateOperation(operation.key, {
                                  operationName: e.target.value,
                                })
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              required
                              placeholder="e.g. CNC Line 1"
                              value={operation.workCenter}
                              onChange={(e) =>
                                updateOperation(operation.key, {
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
                              value={String(operation.plannedDuration)}
                              onChange={(e) =>
                                updateOperation(operation.key, {
                                  plannedDuration: Number(e.target.value || 0),
                                })
                              }
                              className="ml-auto w-24 text-right"
                            />
                          </TableCell>
                          <TableCell>
                            <Select
                              items={[...MO_OPERATION_STATUS_ITEMS]}
                              value={operation.status}
                              onValueChange={(value) =>
                                updateOperation(operation.key, {
                                  status: (value as string) || operation.status,
                                })
                              }
                            >
                              <SelectTrigger className="w-36">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                  {MO_OPERATION_STATUS_ITEMS.map((item) => (
                                    <SelectItem
                                      key={item.value}
                                      value={item.value}
                                    >
                                      {item.label}
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Remove operation"
                              disabled={operations.length === 1}
                              onClick={() =>
                                setOperations((list) =>
                                  list.filter(
                                    (row) => row.key !== operation.key,
                                  ),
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
                )}
              </CardContent>
              <CardFooter className="justify-end">
                <Button
                  type="submit"
                  disabled={
                    pending ||
                    materialPayload.length === 0 ||
                    operationPayload.length === 0
                  }
                >
                  {pending ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <SaveIcon data-icon="inline-start" />
                  )}
                  {pending ? "Saving…" : "Save changes"}
                </Button>
              </CardFooter>
            </Card>
          </fieldset>
        </form>
      </FormDialog>
    </div>
  );
}
