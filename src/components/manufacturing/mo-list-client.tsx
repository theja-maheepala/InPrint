"use client";

import {
  AlertTriangleIcon,
  ChevronDownIcon,
  ClipboardListIcon,
  DownloadIcon,
  EyeIcon,
  FactoryIcon,
  ListTreeIcon,
  PackageCheckIcon,
  RouteIcon,
  SearchIcon,
  Trash2Icon,
  WorkflowIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { deleteManufacturingOrder } from "@/app/actions/manufacturing";
import { MetricCard } from "@/components/cms/metric-card";
import { CreateMoDialog } from "@/components/manufacturing/create-mo-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type {
  BomMasterRow,
  MoListItem,
  MoProductOption,
  RoutingMasterRow,
} from "@/lib/manufacturing";

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "In Progress", label: "In Progress" },
  { value: "Reserved", label: "Reserved" },
  { value: "Planned", label: "Planned" },
  { value: "Completed", label: "Completed" },
] as const;

const STATUS_SELECT_ITEMS = [
  { value: "all", label: "All Statuses" },
  { value: "In Progress", label: "In Progress" },
  { value: "Reserved", label: "Reserved" },
  { value: "Planned", label: "Planned" },
  { value: "Completed", label: "Completed" },
];

function downloadCsv(name: string, rows: (string | number)[][]) {
  const quote = (v: string | number) =>
    `"${String(v)
      .replace(/^[=+\-@]/, "'$&")
      .replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(quote).join(",")).join("\n")], {
      type: "text/csv",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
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

export function MoListClient({
  orders,
  finishedGoods,
  components,
  bomMaster,
  routingMaster,
}: {
  orders: MoListItem[];
  finishedGoods: MoProductOption[];
  components: MoProductOption[];
  bomMaster: BomMasterRow[];
  routingMaster: RoutingMasterRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState("orders");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [bomSearch, setBomSearch] = useState("");
  const [routingSearch, setRoutingSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<MoListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (status === "all" || o.status === status) &&
        [o.mo, o.item, o.sku, o.desc].some((v) => v.toLowerCase().includes(q)),
    );
  }, [orders, search, status]);

  const bomRows = useMemo(() => {
    const q = bomSearch.trim().toLowerCase();
    if (!q) return bomMaster;
    return bomMaster.filter((row) =>
      [
        row.bomReference,
        row.finishedSku,
        row.finishedName,
        row.componentSku,
        row.componentName,
        row.status,
      ].some((value) => value.toLowerCase().includes(q)),
    );
  }, [bomMaster, bomSearch]);

  const routingRows = useMemo(() => {
    const q = routingSearch.trim().toLowerCase();
    if (!q) return routingMaster;
    return routingMaster.filter((row) =>
      [
        row.routingReference,
        row.finishedSku,
        row.finishedName,
        row.operationName,
        row.workCenter,
        row.status,
      ].some((value) => value.toLowerCase().includes(q)),
    );
  }, [routingMaster, routingSearch]);

  const metrics = useMemo(
    () => ({
      total: orders.length,
      inProgress: orders.filter((o) => o.status === "In Progress").length,
      ready: orders.filter((o) => o.invTone !== "error").length,
      shortages: orders.filter((o) => o.invTone === "error").length,
      bomCount: new Set(bomMaster.map((row) => row.bomReference)).size,
      routingCount: new Set(routingMaster.map((row) => row.routingReference))
        .size,
    }),
    [orders, bomMaster, routingMaster],
  );

  function exportOrdersSheet() {
    downloadCsv("manufacturing-orders.csv", [
      ["MO", "Item", "SKU", "Description", "Qty", "UoM", "Status"],
      ...rows.map((o) => [o.mo, o.item, o.sku, o.desc, o.qty, o.uom, o.status]),
    ]);
  }

  function exportBomMasterSheet() {
    downloadCsv("bom-master.csv", [
      [
        "BOM Reference",
        "Version",
        "Status",
        "Production Qty",
        "Finished Good SKU",
        "Finished Good Name",
        "Component SKU",
        "Component Name",
        "Component Qty",
        "UoM",
      ],
      ...bomMaster.map((row) => [
        row.bomReference,
        row.version,
        row.status,
        row.productionQuantity,
        row.finishedSku,
        row.finishedName,
        row.componentSku,
        row.componentName,
        row.quantity,
        row.uom,
      ]),
    ]);
  }

  function exportRoutingMasterSheet() {
    downloadCsv("routing-details-master.csv", [
      [
        "Routing Reference",
        "Version",
        "Status",
        "Finished Good SKU",
        "Finished Good Name",
        "Sequence",
        "Operation Name",
        "Work Center",
        "Expected Duration (Hours)",
      ],
      ...routingMaster.map((row) => [
        row.routingReference,
        row.version,
        row.status,
        row.finishedSku,
        row.finishedName,
        row.sequence,
        row.operationName,
        row.workCenter,
        row.expectedDuration,
      ]),
    ]);
  }

  function openOrder(id: number) {
    router.push(`/manufacturing-orders/${id}`);
  }

  function askDeleteOrder(order: MoListItem) {
    if (order.status === "Completed") return;
    setDeleteError(null);
    setPendingDelete(order);
  }

  function confirmDeleteOrder() {
    if (!pendingDelete) return;
    const moId = pendingDelete.id;
    startDeleteTransition(async () => {
      const result = await deleteManufacturingOrder(moId);
      if (result.error) {
        setDeleteError(result.error);
        return;
      }
      setPendingDelete(null);
      setDeleteError(null);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete manufacturing order?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-medium text-foreground">
                {pendingDelete?.mo}
              </span>
              ? This will permanently remove the order and its linked BOM and
              routing records. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <p className="text-sm text-destructive">{deleteError}</p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => {
                setPendingDelete(null);
                setDeleteError(null);
              }}
            >
              No
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={confirmDeleteOrder}
            >
              {isDeleting ? <Spinner data-icon="inline-start" /> : null}
              {isDeleting ? "Deleting…" : "Yes, delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>Manufacturing</h1>
          <p className="text-sm text-muted-foreground">
            Orders, BOM master, and routing details from inventory-backed data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "orders" ? (
            <Select
              items={STATUS_SELECT_ITEMS}
              value={status}
              onValueChange={(value) => setStatus((value as string) || "all")}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {STATUS_SELECT_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <DownloadIcon data-icon="inline-start" />
              Export
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Download CSV</DropdownMenuLabel>
                <DropdownMenuItem onClick={exportOrdersSheet}>
                  Manufacturing Orders
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={bomMaster.length === 0}
                  onClick={exportBomMasterSheet}
                >
                  BOM Master
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={routingMaster.length === 0}
                  onClick={exportRoutingMasterSheet}
                >
                  Routing Details Master
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  Master sheets include all BOM and routing records.
                </DropdownMenuLabel>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {tab === "orders" ? (
            <CreateMoDialog
              finishedGoods={finishedGoods}
              components={components}
            />
          ) : null}
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(String(value ?? "orders"))}
      >
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="bom">BOM Master</TabsTrigger>
          <TabsTrigger value="routing">Routing Master</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Orders"
              value={metrics.total}
              icon={ClipboardListIcon}
              tone="accent"
            />
            <MetricCard
              label="In Production"
              value={metrics.inProgress}
              icon={FactoryIcon}
            />
            <MetricCard
              label="Materials Ready"
              value={metrics.ready}
              icon={PackageCheckIcon}
            />
            <MetricCard
              label="Shortages"
              value={metrics.shortages}
              icon={AlertTriangleIcon}
              tone={metrics.shortages > 0 ? "danger" : "default"}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>All Orders</CardTitle>
              <CardDescription>
                Search and filter manufacturing orders from inventory-backed
                data.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <InputGroup className="max-w-md">
                  <InputGroupAddon>
                    <SearchIcon />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search MO, SKU, or description"
                  />
                </InputGroup>
                <ToggleGroup
                  value={[status]}
                  onValueChange={(value) => {
                    if (value[0]) setStatus(value[0]);
                  }}
                  variant="outline"
                  spacing={0}
                >
                  {STATUS_FILTERS.map((filter) => (
                    <ToggleGroupItem key={filter.value} value={filter.value}>
                      {filter.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </CardContent>

            <Separator />

            <CardContent className="px-0">
              {orders.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <FactoryIcon />
                      </EmptyMedia>
                      <EmptyTitle>No manufacturing orders yet</EmptyTitle>
                      <EmptyDescription>
                        Create an order from a Finished Good and attach Raw
                        Material or Component lines from inventory.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <CreateMoDialog
                        finishedGoods={finishedGoods}
                        components={components}
                      />
                    </EmptyContent>
                  </Empty>
                </div>
              ) : rows.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No matching orders</EmptyTitle>
                      <EmptyDescription>
                        Try a different search term or status filter.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>MO #</TableHead>
                      <TableHead>Item / SKU</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>BOM / Routing</TableHead>
                      <TableHead className="text-right">Prod. Qty</TableHead>
                      <TableHead>Inventory</TableHead>
                      <TableHead className="text-right">Total Time</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((order) => (
                      <TableRow
                        key={order.id}
                        className="cursor-pointer"
                        onClick={() => openOrder(order.id)}
                      >
                        <TableCell className="font-medium">
                          {order.mo}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span>{order.item}</span>
                            <span className="text-muted-foreground">
                              {order.sku}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>{order.desc}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span>{order.bom}</span>
                            <span className="text-muted-foreground">
                              {order.routing}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {order.qty} {order.uom}
                        </TableCell>
                        <TableCell>
                          <Badge variant={inventoryBadgeVariant(order.invTone)}>
                            {order.invState}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {order.totalTime}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(order.status)}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`View ${order.mo} details`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openOrder(order.id);
                              }}
                            >
                              <EyeIcon />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={order.status === "Completed"}
                              aria-label={`Delete ${order.mo}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                askDeleteOrder(order);
                              }}
                            >
                              <Trash2Icon />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bom" className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard
              label="BOM Headers"
              value={metrics.bomCount}
              icon={ListTreeIcon}
              tone="accent"
            />
            <MetricCard
              label="Component Lines"
              value={bomMaster.length}
              icon={ClipboardListIcon}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>BOM Master</CardTitle>
              <CardDescription>
                Finished-good bills of materials with component quantities.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <InputGroup className="max-w-md">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={bomSearch}
                  onChange={(e) => setBomSearch(e.target.value)}
                  placeholder="Search BOM, finished good, or component"
                />
              </InputGroup>
            </CardContent>
            <Separator />
            <CardContent className="px-0">
              {bomMaster.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No BOM masters yet</EmptyTitle>
                      <EmptyDescription>
                        Create a manufacturing order to generate BOM master
                        records.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : bomRows.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No matching BOM lines</EmptyTitle>
                      <EmptyDescription>
                        Try a different search term.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>BOM Reference</TableHead>
                      <TableHead>Finished Good</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Prod. Qty</TableHead>
                      <TableHead>Component</TableHead>
                      <TableHead className="text-right">Comp. Qty</TableHead>
                      <TableHead>UoM</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bomRows.map((row, index) => (
                      <TableRow
                        key={`${row.bomReference}-${row.componentSku}-${index}`}
                      >
                        <TableCell className="font-medium">
                          {row.bomReference}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span>{row.finishedSku || "—"}</span>
                            <span className="text-muted-foreground">
                              {row.finishedName || "—"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>{row.version}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.productionQuantity}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span>{row.componentSku || "—"}</span>
                            <span className="text-muted-foreground">
                              {row.componentName || "—"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.componentSku ? row.quantity : "—"}
                        </TableCell>
                        <TableCell>{row.uom || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="routing" className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard
              label="Routing Headers"
              value={metrics.routingCount}
              icon={RouteIcon}
              tone="accent"
            />
            <MetricCard
              label="Operation Lines"
              value={routingMaster.length}
              icon={WorkflowIcon}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Routing Details Master</CardTitle>
              <CardDescription>
                Finished-good routings with sequenced operations and work
                centers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <InputGroup className="max-w-md">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={routingSearch}
                  onChange={(e) => setRoutingSearch(e.target.value)}
                  placeholder="Search routing, operation, or work center"
                />
              </InputGroup>
            </CardContent>
            <Separator />
            <CardContent className="px-0">
              {routingMaster.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No routing masters yet</EmptyTitle>
                      <EmptyDescription>
                        Create a manufacturing order to generate routing master
                        records.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : routingRows.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No matching routing lines</EmptyTitle>
                      <EmptyDescription>
                        Try a different search term.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Routing Reference</TableHead>
                      <TableHead>Finished Good</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Seq.</TableHead>
                      <TableHead>Operation</TableHead>
                      <TableHead>Work Center</TableHead>
                      <TableHead className="text-right">Duration (h)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {routingRows.map((row, index) => (
                      <TableRow
                        key={`${row.routingReference}-${row.sequence}-${row.operationName}-${index}`}
                      >
                        <TableCell className="font-medium">
                          {row.routingReference}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span>{row.finishedSku || "—"}</span>
                            <span className="text-muted-foreground">
                              {row.finishedName || "—"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>{row.version}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.operationName ? row.sequence : "—"}
                        </TableCell>
                        <TableCell>{row.operationName || "—"}</TableCell>
                        <TableCell>{row.workCenter || "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.operationName ? row.expectedDuration : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
