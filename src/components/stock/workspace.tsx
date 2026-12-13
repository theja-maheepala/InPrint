"use client";
import { FormDialog } from "@/components/cms/form-dialog";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import {
  PlusIcon,
  RefreshCwIcon,
  DownloadIcon,
  PrinterIcon,
  XIcon,
  ScanBarcodeIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import {
  MASTERS,
  SECTIONS,
  OPERATION_SECTIONS,
  REPORT_OPTIONS,
} from "@/lib/stock/catalog";
import type { Row, Option, OperationType } from "@/lib/stock/domain";
import type { Filters } from "@/lib/stock/queries";
import { display, label, selectionNames } from "./format";
import { Choice, FormField, RecordTable } from "./controls";
import { OverviewPanel, type Overview } from "./overview";
import { OperationForm } from "./operation-form";
import { uploadStockImage } from "@/app/actions/stock-image";
import {
  stockAction,
  scanStockBarcode,
  loadStockMove,
  type StockResult,
} from "@/app/actions/stock";

type Props = {
  section: string;
  filters: Filters;
  records: Row[];
  total: number;
  page: number;
  lookups: Record<string, Option[]>;
  overview: Overview | null;
  permissions: Record<string, boolean>;
};
const reportOptions = REPORT_OPTIONS;
export function InventoryWorkspace(props: Props) {
  const { section, records, total, page, lookups, overview, permissions } =
    props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saveVersion, setSaveVersion] = useState(0);
  const [message, setMessage] = useState<StockResult>({});
  const [editor, setEditor] = useState<Record<string, unknown> | null>(null);
  const [masterDetail, setMasterDetail] = useState<Row | null>(null);
  const [details, setDetails] = useState<Awaited<
    ReturnType<typeof loadStockMove>
  > | null>(null);
  const [filter, setFilter] = useState<Filters>(props.filters);
  const [serialProduct, setSerialProduct] = useState("");
  const [serialCount, setSerialCount] = useState("1");
  const [serialPrefix, setSerialPrefix] = useState("");
  const [scan, setScan] = useState("");
  const [matches, setMatches] = useState<Row[]>([]);
  const [stockTask, setStockTask] = useState<{
    row: Row;
    type: "count" | "reserve" | "pack";
  } | null>(null);
  const [destinationPackage, setDestinationPackage] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const can = (permission: string) => !!permissions[`inventory.${permission}`];
  const spec = MASTERS[section];
  const operation = OPERATION_SECTIONS[section];
  const title =
    SECTIONS.flatMap<readonly [string, string]>((g) => g.items).find(
      ([key]) => key === section,
    )?.[1] || "Inventory";
  function openEditor(data: Record<string, unknown>) {
    setMessage({});
    setEditor(data);
  }
  function openStockTask(task: NonNullable<typeof stockTask>) {
    setMessage({});
    setStockTask(task);
  }
  function navigate(next: Filters) {
    const params = new URLSearchParams(
      Object.entries(next)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, String(v)]),
    );
    router.push(`/inventory/manage/${section}?${params}`);
  }
  function run(
    command: string,
    payload: Record<string, unknown>,
    onSuccess?: () => void,
  ) {
    setMessage({});
    start(async () => {
      const result = await stockAction(command, payload);
      setMessage(result);
      if (!result.error) {
        setSaveVersion((version) => version + 1);
        onSuccess?.();
        router.refresh();
        if (details && command === "transition")
          setDetails(await loadStockMove(Number(details.move.id)));
      }
    });
  }
  function openMove(moveId: number) {
    start(async () => {
      try {
        setDetails(await loadStockMove(moveId));
      } catch (e) {
        setMessage({
          error: e instanceof Error ? e.message : "Could not load operation.",
        });
      }
    });
  }
  const visibleFields = spec?.fields.filter(
    (f) => can("valuation") || !["cost"].includes(f.key),
  );
  const columns = records.length
    ? Object.keys(records[0]).filter(
        (k) =>
          ![
            "before",
            "after",
            "allocations",
            "attributes",
            "notes",
            "remarks",
            "passwordHash",
            "payload",
            "warehouseIds",
          ].includes(k),
      )
    : [];
  const preferred =
    section === "products" || section === "variants"
      ? [
          "imageUrl",
          "productName",
          "productSku",
          "barcode",
          "goodsType",
          "productType",
          "categoryId",
          "uomId",
          ...(can("valuation") ? ["cost", "salesPrice"] : []),
          "onHand",
          "forecasted",
          "active",
        ]
      : section === "warehouses"
        ? [
            "warehouseCode",
            "warehouseName",
            "address",
            "contactPerson",
            "contactNumber",
            "numberOfLocations",
            "status",
          ]
        : section === "locations"
          ? [
              "locationName",
              "code",
              "warehouseId",
              "parentId",
              "locationType",
              "capacity",
              "currentUtilization",
              "active",
            ]
          : spec
            ? [
                ...(["products", "variants"].includes(section)
                  ? ["imageUrl"]
                  : []),
                ...visibleFields!
                  .map((f) => f.key)
                  .filter(
                    (k) =>
                      ![
                        "purchaseUomId",
                        "notes",
                        "imageUrl",
                        "salesEnabled",
                        "purchaseEnabled",
                      ].includes(k),
                  )
                  .slice(0, 8),
                ...(["products", "variants"].includes(section)
                  ? ["onHand", "reserved", "forecasted", "active"]
                  : []),
              ]
            : operation
              ? [
                  "id",
                  "referenceNo",
                  "partner",
                  "source",
                  "destination",
                  "origin",
                  "responsible",
                  "scheduledDate",
                  "completedAt",
                  "lineCount",
                  "status",
                ]
              : section === "stock" || section === "consignment"
                ? [
                    "product",
                    "sku",
                    "warehouse",
                    "location",
                    "lotSerial",
                    "owner",
                    "onHand",
                    "reserved",
                    "freeToUse",
                    "incoming",
                    "outgoing",
                    "forecasted",
                  ]
                : section === "history"
                  ? [
                      "reference",
                      "type",
                      "status",
                      "product",
                      "source",
                      "destination",
                      "quantity",
                      "lotSerial",
                      "completedAt",
                    ]
                  : columns.filter(
                      (k) =>
                        ![
                          "categoryId",
                          "productId",
                          "warehouseId",
                          "locationId",
                          "lotId",
                          "packageId",
                          "active",
                          "minThreshold",
                        ].includes(k),
                    );
  const grouped = props.filters.group;
  const filterWarehouse =
    !!operation ||
    ([
      "stock",
      "history",
      "consignment",
      "locations",
      "reservations",
      "expiration",
      "warehouses",
      "reports",
    ].includes(section) &&
      !(
        section === "reports" &&
        [
          "valuation",
          "valuation-history",
          "turnover",
          "scrap-rate",
          "slow-moving",
          "dead-stock",
          "expiration",
          "replenishment",
        ].includes(filter.report || "stock")
      ));
  const filterCategory =
    [
      "products",
      "variants",
      "stock",
      "history",
      "consignment",
      "valuation",
      "reports",
    ].includes(section) &&
    !(
      section === "reports" &&
      ["warehouse", "location", "replenishment", "expiration"].includes(
        filter.report || "stock",
      )
    );
  const filterDates =
    !!operation ||
    ["history", "audit", "integrations", "replenishment"].includes(section) ||
    (section === "reports" &&
      ["movements", "adjustments", "scrap", "consumption"].includes(
        filter.report || "",
      ));
  const tableColumns = preferred.filter((k) => columns.includes(k));
  const formTitle = editor?.id
    ? `Edit ${title.toLowerCase()}`
    : `New ${title.toLowerCase()}`;
  const exportQuery = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(props.filters)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, String(v)]),
    ),
    section,
  }).toString();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">
            Inventory & warehouse management
          </p>
          <h1>{title}</h1>
          <p className="text-sm text-muted-foreground">
            Manage stock, trace every movement, and keep warehouse operations
            connected.
          </p>
        </div>
        {can("valuation") && can("manage") && can("export") ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/inventory" />}
          >
            Material register
          </Button>
        ) : null}
      </div>
      <div className="grid min-w-0 gap-6">
        <div className="flex min-w-0 flex-col gap-5">
          {message.error || message.success ? (
            <Alert variant={message.error ? "destructive" : "default"}>
              <AlertTitle>
                {message.error ? "Unable to complete operation" : "Saved"}
              </AlertTitle>
              <AlertDescription>
                {message.error || message.success}
              </AlertDescription>
            </Alert>
          ) : null}
          {overview ? (
            <Card className="print:hidden">
              <CardHeader>
                <CardTitle>Dashboard filters</CardTitle>
                <CardDescription>
                  Stock balances are current. Date filters apply to completed
                  movement trends; valuation is shown when viewing all
                  warehouses.
                </CardDescription>
              </CardHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(filter);
                }}
              >
                <CardContent>
                  <FieldGroup className="grid gap-3 lg:grid-cols-2">
                    <Field>
                      <FieldLabel>Warehouse</FieldLabel>
                      <Choice
                        ariaLabel="Warehouse"
                        value={filter.warehouse || "all"}
                        options={[
                          { value: "all", label: "All warehouses" },
                          ...(lookups.warehouses || []),
                        ]}
                        onChange={(v) =>
                          setFilter({
                            ...filter,
                            warehouse: v === "all" ? "" : v,
                          })
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Product category</FieldLabel>
                      <Choice
                        ariaLabel="Product category"
                        value={filter.category || "all"}
                        options={[
                          { value: "all", label: "All categories" },
                          ...(lookups.categories || []),
                        ]}
                        onChange={(v) =>
                          setFilter({
                            ...filter,
                            category: v === "all" ? "" : v,
                          })
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Company</FieldLabel>
                      <Choice
                        ariaLabel="Company"
                        value={filter.company || "all"}
                        options={[
                          { value: "all", label: "All companies" },
                          ...(lookups.companies || []),
                        ]}
                        onChange={(v) =>
                          setFilter({
                            ...filter,
                            company: v === "all" ? "" : v,
                          })
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="overview-from">
                        Movement period from
                      </FieldLabel>
                      <Input
                        id="overview-from"
                        type="date"
                        value={filter.from || ""}
                        onChange={(e) =>
                          setFilter({ ...filter, from: e.target.value })
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="overview-to">
                        Movement period to
                      </FieldLabel>
                      <Input
                        id="overview-to"
                        type="date"
                        value={filter.to || ""}
                        onChange={(e) =>
                          setFilter({ ...filter, to: e.target.value })
                        }
                      />
                    </Field>
                  </FieldGroup>
                </CardContent>
                <CardFooter className="mt-4">
                  <Button disabled={pending} type="submit">
                    Apply filters
                  </Button>
                </CardFooter>
              </form>
            </Card>
          ) : null}
          {overview ? (
            <OverviewPanel data={overview} canValue={can("valuation")} />
          ) : null}
          {section !== "overview" && section !== "barcode" ? (
            <>
              <Card className="print:hidden">
                <CardHeader>
                  <CardTitle>{title}</CardTitle>
                  <CardDescription>
                    {total.toLocaleString()} records · Search, filter and open a
                    record to continue.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      navigate({ ...filter, page: "1" });
                    }}
                  >
                    <FieldGroup className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                      <Field>
                        <FieldLabel htmlFor="stock-search">Search</FieldLabel>
                        <Input
                          id="stock-search"
                          placeholder="Name, reference, SKU…"
                          value={filter.search || ""}
                          onChange={(e) =>
                            setFilter({ ...filter, search: e.target.value })
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel>Status</FieldLabel>
                        <Choice
                          ariaLabel="Status"
                          value={filter.status || "all"}
                          options={[
                            { value: "all", label: "All statuses" },
                            ...(["stock", "consignment"].includes(section)
                              ? ["Low stock", "Negative stock"]
                              : spec?.archive === "active"
                                ? ["Active", "Archived"]
                                : [
                                    "Draft",
                                    "Confirmed",
                                    "Waiting",
                                    "Ready",
                                    "Pending Approval",
                                    "Approved",
                                    "Done",
                                    "Cancelled",
                                    "Active",
                                    "Released",
                                    "Expired",
                                    "Expiring soon",
                                    "Removal required",
                                  ]
                            ).map((v) => ({ value: v, label: v })),
                          ]}
                          onChange={(v) =>
                            setFilter({
                              ...filter,
                              status: v === "all" ? "" : v,
                            })
                          }
                        />
                      </Field>
                      {section === "reports" ? (
                        <Field>
                          <FieldLabel>Report</FieldLabel>
                          <Choice
                            ariaLabel="Report"
                            value={filter.report || "stock"}
                            options={reportOptions.filter(
                              (o) =>
                                can("valuation") ||
                                !("financial" in o && o.financial),
                            )}
                            onChange={(v) => setFilter({ report: v })}
                          />
                        </Field>
                      ) : (
                        <>
                          {filterWarehouse ? (
                            <Field>
                              <FieldLabel>Warehouse</FieldLabel>
                              <Choice
                                ariaLabel="Warehouse"
                                value={filter.warehouse || "all"}
                                options={[
                                  { value: "all", label: "All warehouses" },
                                  ...(lookups.warehouses || []),
                                ]}
                                onChange={(v) =>
                                  setFilter({
                                    ...filter,
                                    warehouse: v === "all" ? "" : v,
                                  })
                                }
                              />
                            </Field>
                          ) : null}
                        </>
                      )}
                      {filterDates ? (
                        <>
                          <Field>
                            <FieldLabel htmlFor="filter-from">
                              From date
                            </FieldLabel>
                            <Input
                              id="filter-from"
                              type="date"
                              value={filter.from || ""}
                              onChange={(e) =>
                                setFilter({ ...filter, from: e.target.value })
                              }
                            />
                          </Field>
                          <Field>
                            <FieldLabel htmlFor="filter-to">To date</FieldLabel>
                            <Input
                              id="filter-to"
                              type="date"
                              value={filter.to || ""}
                              onChange={(e) =>
                                setFilter({ ...filter, to: e.target.value })
                              }
                            />
                          </Field>
                        </>
                      ) : null}
                      {filterCategory ? (
                        <Field>
                          <FieldLabel>Category</FieldLabel>
                          <Choice
                            ariaLabel="Product category"
                            value={filter.category || "all"}
                            options={[
                              { value: "all", label: "All categories" },
                              ...(lookups.categories || []),
                            ]}
                            onChange={(v) =>
                              setFilter({
                                ...filter,
                                category: v === "all" ? "" : v,
                              })
                            }
                          />
                        </Field>
                      ) : null}
                      <Field>
                        <FieldLabel>Group by</FieldLabel>
                        <Choice
                          ariaLabel="Group by"
                          value={filter.group || "none"}
                          onChange={(v) =>
                            setFilter({
                              ...filter,
                              group: v === "none" ? "" : v,
                            })
                          }
                          options={[
                            { value: "none", label: "No grouping" },
                            ...tableColumns
                              .filter((k) =>
                                [
                                  "status",
                                  "productType",
                                  "category",
                                  "categoryId",
                                  "warehouse",
                                  "warehouseId",
                                  "location",
                                  "owner",
                                  "movementType",
                                  "type",
                                  "costingMethod",
                                  "active",
                                  "company",
                                ].includes(k),
                              )
                              .map((k) => ({
                                value: k,
                                label:
                                  spec?.fields.find((f) => f.key === k)
                                    ?.label || label(k),
                              })),
                          ]}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2 lg:col-span-2 2xl:col-span-3">
                        <Button type="submit" disabled={pending}>
                          Apply filters
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setFilter({});
                            navigate({});
                          }}
                        >
                          Clear
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => router.refresh()}
                        >
                          <RefreshCwIcon data-icon="inline-start" />
                          Refresh
                        </Button>
                        {can("export") ? (
                          <Button
                            type="button"
                            variant="outline"
                            nativeButton={false}
                            render={
                              <a
                                href={`/api/inventory/export?${exportQuery}`}
                              />
                            }
                          >
                            <DownloadIcon data-icon="inline-start" />
                            Export CSV
                          </Button>
                        ) : null}
                        {can("export") ? (
                          <Button
                            type="button"
                            variant="outline"
                            nativeButton={false}
                            render={
                              <a
                                href={`/api/inventory/export?${exportQuery}&format=excel`}
                              />
                            }
                          >
                            Export Excel
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => window.print()}
                        >
                          <PrinterIcon data-icon="inline-start" />
                          Print / PDF
                        </Button>
                        {can("manage") && (spec || operation) ? (
                          <Button
                            type="button"
                            onClick={() => {
                              setDetails(null);
                              openEditor({});
                            }}
                          >
                            <PlusIcon data-icon="inline-start" />
                            New
                          </Button>
                        ) : null}
                      </div>
                    </FieldGroup>
                  </form>
                </CardContent>
              </Card>
              {section === "lots" && can("manage") ? (
                <FormDialog
                  key={saveVersion}
                  title="Generate serial numbers"
                  onOpenChange={(next) => {
                    if (next) setMessage({});
                  }}
                  triggerLabel="Generate serial numbers"
                  busy={pending}
                  error={message.error}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      run("serials", {
                        productId: Number(serialProduct),
                        quantity: Number(serialCount),
                        prefix: serialPrefix,
                      });
                    }}
                  >
                    <CardContent>
                      <FieldGroup className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                        <Field>
                          <FieldLabel>Serial-tracked product</FieldLabel>
                          <Choice
                            ariaLabel="Serial-tracked product"
                            value={serialProduct}
                            onChange={setSerialProduct}
                            required
                            options={lookups.products || []}
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="serial-prefix">
                            Prefix
                          </FieldLabel>
                          <Input
                            id="serial-prefix"
                            required
                            value={serialPrefix}
                            onChange={(e) => setSerialPrefix(e.target.value)}
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="serial-count">
                            Number of units
                          </FieldLabel>
                          <Input
                            id="serial-count"
                            type="number"
                            min="1"
                            max="1000"
                            required
                            value={serialCount}
                            onChange={(e) => setSerialCount(e.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                    </CardContent>
                    <CardFooter className="mt-4">
                      <Button disabled={pending} type="submit">
                        Generate serials
                      </Button>
                    </CardFooter>
                  </form>
                </FormDialog>
              ) : null}
              {editor && spec ? (
                <FormDialog
                  title={formTitle}
                  description="Fields marked * are required. Quantities change through stock operations."
                  open
                  onOpenChange={(next) => {
                    if (!next) setEditor(null);
                  }}
                  busy={pending}
                  error={message.error}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      run("master", { section, data: editor }, () =>
                        setEditor(null),
                      );
                    }}
                  >
                    <CardContent>
                      <FieldGroup className="grid gap-4 md:grid-cols-2">
                        {visibleFields!
                          .filter((f) => f.key !== "imageUrl")
                          .map((f) => (
                            <FormField
                              key={f.key}
                              spec={f}
                              value={editor[f.key] ?? f.default}
                              set={(v) => setEditor({ ...editor, [f.key]: v })}
                              lookups={lookups}
                            />
                          ))}
                      </FieldGroup>
                      {["products", "variants"].includes(section) ? (
                        <Field className="mt-4">
                          <FieldLabel htmlFor="product-image-upload">
                            Upload product image
                          </FieldLabel>
                          <Input
                            id="product-image-upload"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const form = new FormData();
                                form.set("image", file);
                                start(async () => {
                                  const result = await uploadStockImage(form);
                                  if (result.error)
                                    setMessage({ error: result.error });
                                  else
                                    setEditor((current) =>
                                      current
                                        ? { ...current, imageUrl: result.url }
                                        : current,
                                    );
                                });
                              }
                            }}
                          />
                        </Field>
                      ) : null}
                    </CardContent>
                    <CardFooter className="mt-4 gap-2">
                      <Button disabled={pending} type="submit">
                        {pending ? "Saving…" : "Save"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setEditor(null)}
                      >
                        Discard
                      </Button>
                    </CardFooter>
                  </form>
                </FormDialog>
              ) : null}
              {editor && operation ? (
                <FormDialog
                  title={formTitle}
                  open
                  onOpenChange={(next) => {
                    if (!next) setEditor(null);
                  }}
                  busy={pending}
                  error={message.error}
                >
                  <OperationForm
                    type={operation as OperationType}
                    lookups={lookups}
                    canValue={can("valuation")}
                    initial={editor}
                    pending={pending}
                    onCancel={() => setEditor(null)}
                    onSave={(input) =>
                      run(
                        "create",
                        input as unknown as Record<string, unknown>,
                        () => setEditor(null),
                      )
                    }
                  />
                </FormDialog>
              ) : null}
              {stockTask ? (
                <FormDialog
                  title={
                    stockTask.type === "count"
                      ? "Count inventory"
                      : stockTask.type === "pack"
                        ? "Pack / unpack stock"
                        : "Reserve stock"
                  }
                  open
                  onOpenChange={(next) => {
                    if (!next) setStockTask(null);
                  }}
                  busy={pending}
                  error={message.error}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(
                        stockTask.type,
                        {
                          quantId: stockTask.row.id,
                          packageId: Number(destinationPackage),
                          [stockTask.type === "count" ? "counted" : "quantity"]:
                            Number(amount),
                          [stockTask.type === "count" ? "reason" : "reference"]:
                            reason,
                        },
                        () => setStockTask(null),
                      );
                    }}
                  >
                    <CardContent>
                      <FieldGroup>
                        {stockTask.type === "pack" ? (
                          <Field>
                            <FieldLabel>Destination package</FieldLabel>
                            <Choice
                              ariaLabel="Destination package"
                              value={destinationPackage || "0"}
                              onChange={setDestinationPackage}
                              options={[
                                { value: "0", label: "Unpacked / loose stock" },
                                ...(lookups.packages || []),
                              ]}
                            />
                          </Field>
                        ) : null}
                        <Field>
                          <FieldLabel htmlFor="task-amount">
                            {stockTask.type === "count"
                              ? "Counted quantity"
                              : "Quantity to reserve"}
                          </FieldLabel>
                          <Input
                            id="task-amount"
                            type="number"
                            step="0.000001"
                            min="0"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="task-reason">
                            {stockTask.type === "count"
                              ? "Correction reason"
                              : stockTask.type === "pack"
                                ? "Packing note"
                                : "Related operation reference"}
                          </FieldLabel>
                          <Input
                            id="task-reason"
                            required
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                    </CardContent>
                    <CardFooter className="mt-4 gap-2">
                      <Button disabled={pending} type="submit">
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setStockTask(null)}
                      >
                        Discard
                      </Button>
                    </CardFooter>
                  </form>
                </FormDialog>
              ) : null}
              <Card>
                <CardContent className="pt-4">
                  {records.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {tableColumns.map((k) => (
                            <TableHead key={k}>
                              <button
                                className="text-left"
                                onClick={() =>
                                  navigate({
                                    ...props.filters,
                                    sort: k,
                                    direction:
                                      props.filters.sort === k &&
                                      props.filters.direction === "asc"
                                        ? "desc"
                                        : "asc",
                                  })
                                }
                              >
                                {spec?.fields.find((f) => f.key === k)?.label ||
                                  label(k)}{" "}
                                {props.filters.sort === k
                                  ? props.filters.direction === "asc"
                                    ? "↑"
                                    : "↓"
                                  : ""}
                              </button>
                            </TableHead>
                          ))}
                          <TableHead className="print:hidden">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {records.map((row, index) => (
                          <Fragment key={`${row.id}-${index}`}>
                            {grouped &&
                            (index === 0 ||
                              row[grouped] !== records[index - 1][grouped]) ? (
                              <TableRow>
                                <TableCell colSpan={tableColumns.length + 1}>
                                  <Badge variant="secondary">
                                    {label(grouped)}: {display(row[grouped])}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ) : null}
                            <TableRow>
                              {tableColumns.map((k) => (
                                <TableCell key={k}>
                                  {k === "imageUrl" ? (
                                    row[k] ? (
                                      <Image
                                        src={String(row[k])}
                                        alt={String(
                                          row.productName || "Product",
                                        )}
                                        width={48}
                                        height={48}
                                        unoptimized
                                        className="size-12 rounded-md object-contain"
                                      />
                                    ) : (
                                      "—"
                                    )
                                  ) : k === "status" ? (
                                    <Badge
                                      variant={
                                        row[k] === "Done"
                                          ? "default"
                                          : "secondary"
                                      }
                                    >
                                      {display(row[k])}
                                    </Badge>
                                  ) : spec?.fields.find((f) => f.key === k)
                                      ?.reference ? (
                                    lookups[
                                      spec.fields.find((f) => f.key === k)!
                                        .reference!
                                    ]?.find((o) => o.value === String(row[k]))
                                      ?.label || display(row[k])
                                  ) : (
                                    display(row[k])
                                  )}
                                </TableCell>
                              ))}
                              <TableCell className="print:hidden">
                                <div className="flex gap-1">
                                  {operation || section === "history" ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() =>
                                        openMove(Number(row.moveId || row.id))
                                      }
                                    >
                                      View
                                    </Button>
                                  ) : null}
                                  {spec ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setMasterDetail(row)}
                                    >
                                      View
                                    </Button>
                                  ) : null}
                                  {spec && can("manage") ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        openEditor({ ...row });
                                        setDetails(null);
                                      }}
                                    >
                                      Edit
                                    </Button>
                                  ) : null}
                                  {spec?.archive && can("archive") ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={
                                        pending ||
                                        row.active === false ||
                                        row.status === "Inactive"
                                      }
                                      onClick={() => {
                                        if (
                                          window.confirm("Archive this record?")
                                        )
                                          run("archive", {
                                            section,
                                            id: row.id,
                                          });
                                      }}
                                    >
                                      Archive
                                    </Button>
                                  ) : null}
                                  {section === "stock" && can("manage") ? (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          openStockTask({ row, type: "count" });
                                          setAmount("");
                                          setReason("");
                                        }}
                                      >
                                        Count
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          openStockTask({
                                            row,
                                            type: "reserve",
                                          });
                                          setAmount("");
                                          setReason("");
                                        }}
                                      >
                                        Reserve
                                      </Button>
                                      {can("validate") ? (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => {
                                            openStockTask({
                                              row,
                                              type: "pack",
                                            });
                                            setAmount("");
                                            setReason("Package contents");
                                            setDestinationPackage("");
                                          }}
                                        >
                                          Pack / unpack
                                        </Button>
                                      ) : null}
                                    </>
                                  ) : null}
                                  {section === "expiration" && can("manage") ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        const location =
                                          lookups.locations?.find(
                                            (l) =>
                                              l.value ===
                                              String(row.locationId),
                                          );
                                        const dest = lookups.locations?.find(
                                          (l) =>
                                            l.label.includes(
                                              "Inventory Loss",
                                            ) &&
                                            l.label.split(" / ")[0] ===
                                              location?.label.split(" / ")[0],
                                        );
                                        if (!dest) {
                                          setMessage({
                                            error:
                                              "Open Scrap and choose the configured loss location.",
                                          });
                                          return;
                                        }
                                        run("create", {
                                          type: "Scrap",
                                          remarks: `Expiration review: ${row.number}`,
                                          lines: [
                                            {
                                              productId: Number(row.productId),
                                              sourceId: Number(row.locationId),
                                              destinationId: Number(dest.value),
                                              quantity: Number(row.quantity),
                                              lotId: Number(row.lotId),
                                              packageId: Number(row.packageId),
                                              owner: row.owner,
                                            },
                                          ],
                                        });
                                      }}
                                    >
                                      Draft scrap
                                    </Button>
                                  ) : null}
                                  {section === "reservations" &&
                                  row.status === "Active" &&
                                  can("manage") ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={pending}
                                      onClick={() =>
                                        run("release", { id: row.id })
                                      }
                                    >
                                      Release
                                    </Button>
                                  ) : null}
                                  {section === "reordering-rules" &&
                                  can("manage") ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={pending}
                                      onClick={() =>
                                        run("replenish", { id: row.id })
                                      }
                                    >
                                      Check replenishment
                                    </Button>
                                  ) : null}
                                  {section === "replenishment" &&
                                  row.status === "Draft" &&
                                  can("confirm") ? (
                                    <>
                                      <Button
                                        size="sm"
                                        disabled={pending}
                                        onClick={() =>
                                          run("procurement", {
                                            id: row.id,
                                            action: "confirm",
                                          })
                                        }
                                      >
                                        Generate procurement
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={pending}
                                        onClick={() =>
                                          run("procurement", {
                                            id: row.id,
                                            action: "cancel",
                                          })
                                        }
                                      >
                                        Cancel
                                      </Button>
                                    </>
                                  ) : null}
                                  {section === "landed-costs" &&
                                  row.status === "Draft" &&
                                  can("validate") ? (
                                    <Button
                                      size="sm"
                                      disabled={pending}
                                      onClick={() =>
                                        run("landed", { id: row.id })
                                      }
                                    >
                                      Allocate & validate
                                    </Button>
                                  ) : null}
                                  {section === "batches" &&
                                  row.status !== "Done" &&
                                  can("validate") ? (
                                    <Button
                                      size="sm"
                                      disabled={pending}
                                      onClick={() =>
                                        run("batch", {
                                          id: row.id,
                                          action: "validate",
                                        })
                                      }
                                    >
                                      Validate batch
                                    </Button>
                                  ) : null}
                                </div>
                              </TableCell>
                            </TableRow>
                          </Fragment>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <Empty>
                      <EmptyHeader>
                        <EmptyTitle>No records found</EmptyTitle>
                        <EmptyDescription>
                          Create a record or adjust the filters to get started.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </CardContent>
                <CardFooter className="justify-between print:hidden">
                  <p className="text-sm text-muted-foreground">
                    Page {page} of {Math.max(1, Math.ceil(total / 25))} ·{" "}
                    {total} records
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() =>
                        navigate({ ...props.filters, page: String(page - 1) })
                      }
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      disabled={page * 25 >= total}
                      onClick={() =>
                        navigate({ ...props.filters, page: String(page + 1) })
                      }
                    >
                      Next
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            </>
          ) : null}
          {masterDetail && spec ? (
            <Card>
              <CardHeader>
                <div className="flex justify-between gap-2">
                  <CardTitle>Record details</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Close details"
                    onClick={() => setMasterDetail(null)}
                  >
                    <XIcon />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {masterDetail.imageUrl ? (
                  <Image
                    src={String(masterDetail.imageUrl)}
                    alt={String(masterDetail.productName || "Product")}
                    width={160}
                    height={160}
                    unoptimized
                    className="size-40 rounded-md object-contain"
                  />
                ) : null}
                {[
                  "products",
                  "variants",
                  "packages",
                  "lots",
                  "locations",
                ].includes(section) ||
                (section === "packaging" && masterDetail.barcode) ? (
                  <div className="flex flex-col items-start gap-2">
                    <Image
                      src={`/api/inventory/labels/${section}/${masterDetail.id}`}
                      alt="Scannable barcode label"
                      width={320}
                      height={110}
                      unoptimized
                      className="max-w-full object-contain"
                    />
                    <Button
                      variant="outline"
                      nativeButton={false}
                      className="print:hidden"
                      render={
                        <Link
                          href={`/inventory/labels/${section}/${masterDetail.id}`}
                        />
                      }
                    >
                      Open printable label
                    </Button>
                  </div>
                ) : null}
                <dl className="grid gap-3 sm:grid-cols-2">
                  {visibleFields!
                    .filter((f) => f.key !== "imageUrl")
                    .map((f) => (
                      <div key={f.key}>
                        <dt className="text-sm text-muted-foreground">
                          {f.label}
                        </dt>
                        <dd>
                          {f.type === "multiselect"
                            ? selectionNames(
                                masterDetail[f.key],
                                lookups[f.reference || ""] || [],
                              )
                            : f.reference
                              ? lookups[f.reference]?.find(
                                  (o) =>
                                    o.value === String(masterDetail[f.key]),
                                )?.label || display(masterDetail[f.key])
                              : display(masterDetail[f.key])}
                        </dd>
                      </div>
                    ))}
                </dl>
                {["products", "variants"].includes(section) ? (
                  <div className="flex gap-2">
                    <Button
                      nativeButton={false}
                      variant="outline"
                      render={
                        <Link
                          href={`/inventory/manage/stock?product=${masterDetail.id}`}
                        />
                      }
                    >
                      View stock
                    </Button>
                    <Button
                      nativeButton={false}
                      variant="outline"
                      render={
                        <Link
                          href={`/inventory/manage/history?product=${masterDetail.id}`}
                        />
                      }
                    >
                      View movements
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
          {details ? (
            <Card>
              <CardHeader>
                <div className="flex justify-between gap-2">
                  <CardTitle>{details.move.referenceNo}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Close operation"
                    onClick={() => setDetails(null)}
                  >
                    <XIcon />
                  </Button>
                </div>
                <CardDescription>
                  {details.move.movementType} ·{" "}
                  {details.move.partner || "Internal operation"} ·{" "}
                  {details.move.origin || "No origin reference"}
                </CardDescription>
                <Badge>{details.move.status}</Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2 print:hidden">
                  {details.move.status === "Draft" &&
                  operation &&
                  can("manage") ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        openEditor({ ...details.move, lines: details.lines });
                        setDetails(null);
                      }}
                    >
                      Edit draft
                    </Button>
                  ) : null}
                  {moveButtons(
                    String(details.move.status),
                    String(details.move.movementType),
                    can,
                  ).map(([action, name]) => (
                    <Button
                      key={action}
                      variant={action === "validate" ? "default" : "outline"}
                      disabled={pending}
                      onClick={() =>
                        run("transition", { id: details.move.id, action })
                      }
                    >
                      {name}
                    </Button>
                  ))}
                  <Button variant="outline" onClick={() => window.print()}>
                    Print document
                  </Button>
                </div>
                <RecordTable
                  records={details.lines}
                  columns={[
                    "product",
                    "sku",
                    "source",
                    "destination",
                    "plannedQuantity",
                    "quantity",
                    "lotSerial",
                    ...(can("valuation") ? ["unitCost"] : []),
                  ]}
                />
                <p className="text-sm">{display(details.move.remarks)}</p>
                <h3>History</h3>
                <RecordTable
                  records={details.history}
                  columns={["action", "actorName", "createdAt"]}
                />
              </CardContent>
            </Card>
          ) : null}
          {section === "barcode" ? (
            <Card>
              <CardHeader>
                <CardTitle>Barcode operations</CardTitle>
                <CardDescription>
                  Use a keyboard-wedge scanner or enter a product, lot,
                  location, package, or operation barcode.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    start(async () => {
                      const result = await scanStockBarcode(scan);
                      setMessage(
                        result.error
                          ? { error: result.error }
                          : { success: "Barcode recognized." },
                      );
                      setMatches((result.matches || []) as Row[]);
                    });
                  }}
                >
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="barcode-input">Barcode</FieldLabel>
                      <Input
                        id="barcode-input"
                        autoFocus
                        value={scan}
                        onChange={(e) => setScan(e.target.value)}
                        placeholder="Scan or type a barcode"
                        required
                        autoComplete="off"
                      />
                    </Field>
                    <Button disabled={pending} type="submit">
                      <ScanBarcodeIcon data-icon="inline-start" />
                      Scan
                    </Button>
                  </FieldGroup>
                </form>
                <RecordTable
                  records={matches}
                  columns={["type", "name", "reference"]}
                />
                {matches
                  .filter((m) => m.type === "operation")
                  .map((m) => (
                    <Button
                      key={String(m.id)}
                      variant="outline"
                      onClick={() => openMove(Number(m.id))}
                    >
                      Open {m.name}
                    </Button>
                  ))}
                <div className="flex flex-wrap gap-2">
                  {["receipts", "deliveries", "transfers", "stock"].map(
                    (key) => (
                      <Button
                        key={key}
                        variant="outline"
                        nativeButton={false}
                        render={<Link href={`/inventory/manage/${key}`} />}
                      >
                        {label(key)}
                      </Button>
                    ),
                  )}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
function moveButtons(
  status: string,
  type: string,
  can: (p: string) => boolean,
) {
  const buttons: string[][] = [];
  if (status === "Draft" && can("confirm"))
    buttons.push(["confirm", "Confirm"]);
  if (status === "Pending Approval" && can("approve"))
    buttons.push(["approve", "Approve adjustment"]);
  if (
    ["Confirmed", "Waiting", "Ready"].includes(status) &&
    type !== "Adjustment" &&
    can("manage")
  )
    buttons.push(["reserve", "Check availability & reserve"]);
  if (
    ["Confirmed", "Waiting", "Ready", "Approved"].includes(status) &&
    can("validate")
  )
    buttons.push(["validate", "Validate"]);
  if (!["Done", "Cancelled"].includes(status) && can("manage"))
    buttons.push(["cancel", "Cancel"]);
  if (status === "Cancelled" && can("manage"))
    buttons.push(["reset", "Reset to draft"]);
  if (status === "Done" && can("manage"))
    buttons.push(["return", "Create return"]);
  if (can("manage")) buttons.push(["duplicate", "Duplicate"]);
  return buttons;
}
