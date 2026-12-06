"use client";

import {
  AlertTriangleIcon,
  BoxesIcon,
  DownloadIcon,
  EyeIcon,
  LockIcon,
  PackageIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { receiveStock } from "@/app/actions/inventory";
import { MetricCard } from "@/components/cms/metric-card";
import { ImportMaterialsMenu } from "@/components/inventory/import-materials-menu";
import { OperatingHoursList } from "@/components/inventory/operating-hours-list";
import { RegisterMaterialDialog } from "@/components/inventory/register-material-dialog";
import { WarehouseList } from "@/components/inventory/warehouse-list";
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
import type { InventoryItem } from "@/lib/inventory";
import type {
  OperatingHoursOption,
  WarehouseListItem,
  WarehouseOption,
} from "@/lib/warehouse";

const available = (item: InventoryItem) => item.onHand - item.reserved;
const isLow = (item: InventoryItem) =>
  item.minThreshold > 0 && available(item) < item.minThreshold;
const fmt = (n: number) => n.toLocaleString("en-US");

const TYPE_FILTERS = [
  { value: "all", label: "All" },
  { value: "Raw Material", label: "Raw Materials" },
  { value: "Component", label: "Components" },
  { value: "Finished Good", label: "Finished Goods" },
  { value: "low", label: "Low Stock" },
] as const;

const WAREHOUSE_SECTION_ITEMS = [
  { value: "warehouses", label: "Warehouse" },
  { value: "operating-hours", label: "Operating Hours" },
];

function typeBadgeVariant(type: string) {
  if (type === "Finished Good") return "secondary" as const;
  if (type === "Component") return "outline" as const;
  return "default" as const;
}

function downloadCsv(name: string, rows: (string | number)[][]) {
  const quote = (v: string | number) =>
    `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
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

export function InventoryClient({
  items,
  warehouses,
  warehouseOptions,
  operatingHours,
}: {
  items: InventoryItem[];
  warehouses: WarehouseListItem[];
  warehouseOptions: WarehouseOption[];
  operatingHours: OperatingHoursOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState("materials");
  const [warehousePage, setWarehousePage] = useState<
    "warehouses" | "operating-hours"
  >("warehouses");
  const [filter, setFilter] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [search, setSearch] = useState("");
  const [receivingId, setReceivingId] = useState<number | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (item) =>
        (warehouse === "all" || item.warehouse === warehouse) &&
        (filter === "all" ||
          (filter === "low" ? isLow(item) : item.type === filter)) &&
        [item.sku, item.name, item.supplier, item.bin, item.owner].some((v) =>
          v.toLowerCase().includes(q),
        ),
    );
  }, [filter, items, search, warehouse]);

  const metrics = useMemo(
    () => ({
      total: items.length,
      raw: items.filter((item) => item.type === "Raw Material").length,
      reserved: items.reduce((sum, item) => sum + item.reserved, 0),
      shortages: items.filter(isLow).length,
    }),
    [items],
  );

  const warehouseItems = useMemo(() => {
    const names = [
      ...new Set(
        [
          ...warehouses.map((w) => w.name.trim()),
          ...items.map((item) => item.warehouse.trim()),
        ].filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));
    return [
      { value: "all", label: "All Warehouses" },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [items, warehouses]);

  function quickReceive(id: number) {
    setReceivingId(id);
    startTransition(async () => {
      await receiveStock(id);
      router.refresh();
      setReceivingId(null);
    });
  }

  function exportCsv() {
    downloadCsv("inventory.csv", [
      ["SKU", "Name", "On Hand", "Reserved", "Available", "Unit", "Cost (LKR)"],
      ...rows.map((item) => [
        item.sku,
        item.name,
        item.onHand,
        item.reserved,
        available(item),
        item.uom,
        item.cost,
      ]),
    ]);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>
            Inventory
          </h1>
          <p className="text-sm text-muted-foreground">
            Track materials and the warehouses that store them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "materials" ? (
            <>
              <Select
                items={warehouseItems}
                value={warehouse}
                onValueChange={(value) =>
                  setWarehouse((value as string) || "all")
                }
              >
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {warehouseItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={exportCsv}>
                <DownloadIcon data-icon="inline-start" />
                Export
              </Button>
              <ImportMaterialsMenu />
              <RegisterMaterialDialog
                warehouses={warehouseOptions}
                operatingHours={operatingHours}
              />
            </>
          ) : null}
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(String(value ?? "materials"))}
      >
        <div className="flex flex-wrap items-center gap-3">
          <TabsList>
            <TabsTrigger value="materials">Materials</TabsTrigger>
            <TabsTrigger value="warehouses">Warehouses</TabsTrigger>
          </TabsList>
          {tab === "warehouses" ? (
            <Select
              items={WAREHOUSE_SECTION_ITEMS}
              value={warehousePage}
              onValueChange={(value) =>
                setWarehousePage(
                  value === "operating-hours"
                    ? "operating-hours"
                    : "warehouses",
                )
              }
            >
              <SelectTrigger className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {WAREHOUSE_SECTION_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : null}
        </div>

        <TabsContent value="materials" className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Active SKUs"
              value={metrics.total}
              icon={PackageIcon}
              tone="accent"
            />
            <MetricCard
              label="Raw Materials"
              value={metrics.raw}
              icon={BoxesIcon}
            />
            <MetricCard
              label="Reserved"
              value={fmt(metrics.reserved)}
              icon={LockIcon}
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
              <CardTitle>Stock ledger</CardTitle>
              <CardDescription>
                Search inventory and receive stock against registered products.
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
                    placeholder="Search SKU, material, or bin"
                  />
                </InputGroup>
                <ToggleGroup
                  value={[filter]}
                  onValueChange={(value) => {
                    if (value[0]) setFilter(value[0]);
                  }}
                  variant="outline"
                  spacing={0}
                >
                  {TYPE_FILTERS.map((item) => (
                    <ToggleGroupItem key={item.value} value={item.value}>
                      {item.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </CardContent>

            <Separator />

            <CardContent className="px-0">
              {items.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <PackageIcon />
                      </EmptyMedia>
                      <EmptyTitle>No materials registered</EmptyTitle>
                      <EmptyDescription>
                        Create a warehouse, then register your first product to
                        start tracking inventory.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                      <ImportMaterialsMenu />
                      <RegisterMaterialDialog
                        warehouses={warehouseOptions}
                        operatingHours={operatingHours}
                      />
                    </EmptyContent>
                  </Empty>
                </div>
              ) : rows.length === 0 ? (
                <div className="p-6">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No matching items</EmptyTitle>
                      <EmptyDescription>
                        Try a different search term, warehouse, or product
                        filter.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead className="text-right">On Hand</TableHead>
                      <TableHead className="text-right">Reserved</TableHead>
                      <TableHead className="text-right">Available</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((item) => {
                      const avail = available(item);
                      const low = isLow(item);
                      return (
                        <TableRow
                          key={item.id}
                          className="cursor-pointer"
                          onClick={() => router.push(`/inventory/${item.id}`)}
                        >
                          <TableCell className="font-medium">
                            {item.sku}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <span>{item.name}</span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={typeBadgeVariant(item.type)}>
                                  {item.type}
                                </Badge>
                                {low ? (
                                  <Badge variant="destructive">Low stock</Badge>
                                ) : null}
                                <span className="text-muted-foreground">
                                  {item.supplier || "—"}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-0.5">
                              <span>{item.bin || "—"}</span>
                              <span className="text-muted-foreground">
                                {item.warehouse || "—"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {fmt(item.onHand)} {item.uom}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {fmt(item.reserved)} {item.uom}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={low ? "destructive" : "secondary"}>
                              {fmt(avail)} {item.uom}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            LKR{" "}
                            {item.cost.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div
                              className="flex justify-end gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`View ${item.sku} details`}
                                onClick={() =>
                                  router.push(`/inventory/${item.id}`)
                                }
                              >
                                <EyeIcon />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={pending}
                                onClick={() => quickReceive(item.id)}
                              >
                                {receivingId === item.id ? (
                                  <Spinner data-icon="inline-start" />
                                ) : (
                                  <PlusIcon data-icon="inline-start" />
                                )}
                                +10
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="warehouses" className="flex flex-col gap-6">
          {warehousePage === "warehouses" ? (
            <WarehouseList
              warehouses={warehouses}
              operatingHours={operatingHours}
            />
          ) : (
            <OperatingHoursList operatingHours={operatingHours} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
