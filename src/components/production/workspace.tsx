"use client";
import { FormDialog } from "@/components/cms/form-dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Choice } from "@/components/stock/controls";
import { display as stockDisplay, label } from "@/components/stock/format";
import {
  PRODUCTION_SECTIONS,
  PRODUCTION_MASTERS,
  MANUFACTURING_REPORTS,
} from "@/lib/production/catalog";
import {
  productionAction,
  getProductionDetail,
} from "@/app/actions/production";
import { uploadProductionDocument } from "@/app/actions/production-document";
import type { Row } from "@/lib/stock/domain";
import type { ProductionFilters } from "@/lib/production/queries";
import {
  MasterForm,
  OrderForm,
  ProductionForm,
  ActionForm,
  type Lookups,
  type Submit,
} from "./forms";
const display = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Colombo",
      }).format(new Date(value))
    : stockDisplay(value);
const hidden = new Set([
  "approvedSnapshot",
  "dependencies",
  "checklist",
  "actualResult",
  "before",
  "after",
  "storageKey",
]);
const detailHidden = new Set(["approvedSnapshot", "storageKey"]);
function Records({
  records,
  open,
}: {
  records: Row[];
  open?: (row: Row) => void;
}) {
  if (!records.length)
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
        No records match this view.
      </div>
    );
  const preferred = [
    "moNumber",
    "reference",
    "productName",
    "name",
    "workCenterName",
    "status",
    "quantity",
    "plannedQuantity",
    "accepted",
    "rejected",
    "startAt",
    "endAt",
    "createdAt",
  ];
  const keys = [
    ...new Set([
      ...preferred.filter((k) => k in records[0]),
      ...Object.keys(records[0]).filter(
        (k) => k !== "id" && !k.endsWith("Id") && !hidden.has(k),
      ),
    ]),
  ].slice(0, 9);
  return (
    <div className="overflow-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {keys.map((k) => (
              <TableHead key={k}>{label(k)}</TableHead>
            ))}
            {open && <TableHead>Details</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((r, i) => (
            <TableRow key={String(r.id ?? i)}>
              {keys.map((k) => (
                <TableCell key={k} className="max-w-64 truncate">
                  {k === "status" || k === "result" ? (
                    <Badge
                      variant={r[k] === "Fail" ? "destructive" : "secondary"}
                    >
                      {display(r[k])}
                    </Badge>
                  ) : (
                    display(r[k])
                  )}
                </TableCell>
              ))}
              {open && (
                <TableCell>
                  <Button variant="outline" size="sm" onClick={() => open(r)}>
                    Open
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
export function ProductionWorkspace({
  section,
  filters,
  records,
  total,
  page,
  lookups,
  grants,
  overview,
}: {
  section: string;
  filters: ProductionFilters;
  records: Row[];
  total: number;
  page: number;
  lookups: Lookups;
  grants: string[];
  overview?: Row[];
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [saveVersion, setSaveVersion] = useState(0);
  const [message, setMessage] = useState<{ error?: string; success?: string }>(
    {},
  );
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<{
    record: Row;
    related: Record<string, Row[]>;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [produce, setProduce] = useState(false);
  const [documentCompany, setDocumentCompany] = useState(filters.company || "");
  const [suggestion, setSuggestion] = useState<Record<string, unknown> | null>(
    null,
  );
  const can = (permission: string) =>
    grants.includes(`manufacturing.${permission}`);
  const master = PRODUCTION_MASTERS[section];
  const title =
    PRODUCTION_SECTIONS.find(([key]) => key === section)?.[1] ||
    "Manufacturing";
  const save: Submit = async (command, data) => {
    setMessage({});
    const response = await productionAction(command, data);
    setMessage(response);
    if ("suggestion" in response && response.suggestion)
      setSuggestion(response.suggestion);
    if (!response.error) {
      setSaveVersion((version) => version + 1);
      setEditing(false);
      setCreating(false);
      setProduce(false);
      if (
        detail &&
        !["create", "master", "revise", "close", "demand", "suggest"].includes(
          command,
        )
      ) {
        const result = await getProductionDetail(
          section,
          Number(detail.record.id),
        );
        if (result.detail) setDetail(result.detail);
      } else if (command !== "suggest") setDetail(null);
      router.refresh();
    }
    return !response.error;
  };
  const submit: Submit = (command, data) =>
    new Promise((resolve) => {
      start(async () => {
        try {
          resolve(await save(command, data));
        } catch {
          setMessage({ error: "Unable to save. Please try again." });
          resolve(false);
        }
      });
    });
  const run = (command: string, data: Record<string, unknown>) => {
    void submit(command, data);
  };
  const open = (row: Row) =>
    start(async () => {
      const response = await getProductionDetail(section, Number(row.id));
      if (response.error) setMessage({ error: response.error });
      if (response.detail) {
        setDetail(response.detail);
        setEditing(false);
        setProduce(false);
        setSuggestion(null);
      }
    });
  function changeFilter(key: string, value: string) {
    const params = new URLSearchParams(filters as Record<string, string>);
    params.delete("page");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`/manufacturing/manage/${section}?${params}`);
  }
  const canMaster =
    section === "memberships"
      ? grants.includes("users.manage")
      : section === "maintenance"
        ? can("maintenance")
        : section === "ecos"
          ? can("plm")
          : section === "subcontracting"
            ? can("subcontract")
            : section === "quality-points"
              ? can("quality")
              : can("configure");
  const d = detail?.record;
  const related = detail?.related || {};
  const button = (
    text: string,
    command: string,
    data: Record<string, unknown> = {},
    permission = "manage",
  ) =>
    can(permission) ? (
      <Button
        key={text}
        variant="outline"
        disabled={busy}
        onClick={() => run(command, { id: d?.id, section, ...data })}
      >
        {text}
      </Button>
    ) : null;
  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            InPrint / Manufacturing
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Plan work, track execution and release inspected finished goods.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => router.refresh()}
          >
            Refresh
          </Button>
          {can("export") && (
            <>
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <a
                    href={`/api/manufacturing/export?${new URLSearchParams({ ...filters, section })}`}
                  />
                }
              >
                Export CSV
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <a
                    href={`/api/manufacturing/export?${new URLSearchParams({ ...filters, section, format: "excel" })}`}
                  />
                }
              >
                Export Excel
              </Button>
            </>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            Print / PDF
          </Button>
          {((master && canMaster) ||
            (section === "orders" && can("manage"))) && (
            <Button
              onClick={() => {
                setMessage({});
                setCreating(!creating);
                setDetail(null);
              }}
            >
              New {section === "orders" ? "order" : "record"}
            </Button>
          )}
        </div>
      </div>
      {(message.error || message.success) && (
        <Alert variant={message.error ? "destructive" : "default"}>
          <AlertDescription role="status">
            {message.error || message.success}
          </AlertDescription>
        </Alert>
      )}
      {section === "overview" && (
        <>
          <div className="grid grid-cols-2 gap-4 2xl:grid-cols-4">
            {(overview || []).map((metric) => (
              <Card key={String(metric.name)}>
                <CardHeader>
                  <CardDescription>{String(metric.name)}</CardDescription>
                  <CardTitle className="text-3xl">
                    {display(metric.value)}
                  </CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Start manufacturing</CardTitle>
              <CardDescription>
                Configure company access, calendars and work centers; create and
                approve a BOM and routing, then create an order.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 print:hidden">
              {can("company_all") && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => run("initialize", {})}
                >
                  Initialize warehouse companies
                </Button>
              )}
              <Button
                nativeButton={false}
                render={<Link href="/manufacturing/manage/boms" />}
              >
                Configure BOMs
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/manufacturing/manage/orders" />}
              >
                Open manufacturing orders
              </Button>
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="/manufacturing-orders" />}
              >
                Legacy orders
              </Button>
            </CardContent>
          </Card>
        </>
      )}
      {creating && (
        <FormDialog
          title={
            master
              ? `New ${master.title.toLowerCase()} record`
              : "New manufacturing order"
          }
          open
          onOpenChange={setCreating}
          busy={busy}
          error={message.error}
        >
          {master ? (
            <MasterForm
              section={section}
              lookups={lookups}
              submit={submit}
              busy={busy}
              canCost={can("cost")}
            />
          ) : (
            <OrderForm
              lookups={lookups}
              submit={submit}
              busy={busy}
              canCost={can("cost")}
            />
          )}
        </FormDialog>
      )}
      {section === "scrap" && can("execute") && (
        <ActionForm
          onOpen={() => setMessage({})}
          error={message.error}
          title="Record component scrap"
          command="scrap"
          base={{}}
          fields={[
            {
              key: "moId",
              label: "Manufacturing order",
              reference: "orders",
              required: true,
            },
            {
              key: "productId",
              label: "Component",
              reference: "products",
              required: true,
            },
            {
              key: "quantity",
              label: "Scrap quantity",
              type: "number",
              required: true,
            },
            {
              key: "lotId",
              label: "Lot / serial (optional)",
              reference: "lots",
            },
            {
              key: "reason",
              label: "Reason",
              type: "textarea",
              required: true,
            },
          ]}
          lookups={lookups}
          submit={submit}
          busy={busy}
        />
      )}
      {section === "attachments" && (
        <FormDialog
          key={saveVersion}
          title="Upload a document"
          onOpenChange={(next) => {
            if (next) setMessage({});
          }}
          description="Images, PDFs or text up to 10 MB. Documents are private to their company."
          triggerLabel="Upload a document"
          busy={busy}
          error={message.error}
        >
          <form
            className="flex flex-wrap items-end gap-4"
            action={(form) =>
              start(async () => {
                const result = await uploadProductionDocument(form);
                setMessage(result);
                if (!result.error) setSaveVersion((version) => version + 1);
                router.refresh();
              })
            }
          >
            <Field className="max-w-sm">
              <FieldLabel htmlFor="doc-company">Company</FieldLabel>
              <Choice
                id="doc-company"
                name="companyId"
                required
                value={documentCompany}
                onChange={setDocumentCompany}
                options={lookups.companies}
              />
            </Field>
            <Field className="max-w-sm">
              <FieldLabel htmlFor="doc-order">Order (optional)</FieldLabel>
              <Input id="doc-order" name="moId" type="number" />
            </Field>
            <Field className="max-w-sm">
              <FieldLabel htmlFor="doc-file">Document</FieldLabel>
              <Input
                id="doc-file"
                type="file"
                name="file"
                accept="image/png,image/jpeg,application/pdf,text/plain"
                required
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Upload document
            </Button>
          </form>
        </FormDialog>
      )}
      <Card className="print:hidden">
        <CardContent className="pt-5">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const params = new URLSearchParams();
              for (const [key, value] of data)
                if (value) params.set(key, String(value));
              router.push(`/manufacturing/manage/${section}?${params}`);
            }}
          >
            <Field className="min-w-52 flex-1">
              <FieldLabel htmlFor="production-search">
                Search records
              </FieldLabel>
              <Input
                id="production-search"
                name="q"
                defaultValue={filters.q}
                placeholder="Reference, product or person"
              />
            </Field>
            <Field className="w-48">
              <FieldLabel htmlFor="production-company">Company</FieldLabel>
              <Choice
                id="production-company"
                name="company"
                value={filters.company || ""}
                onChange={(value) => changeFilter("company", value)}
                options={lookups.companies}
              />
            </Field>
            <Field className="w-40">
              <FieldLabel htmlFor="production-status">Status</FieldLabel>
              <Input
                id="production-status"
                name="status"
                defaultValue={filters.status}
                placeholder="All statuses"
              />
            </Field>
            {section === "reports" && (
              <Field className="min-w-60">
                <FieldLabel htmlFor="production-report">Report</FieldLabel>
                <Choice
                  id="production-report"
                  name="report"
                  value={filters.report || "orders"}
                  onChange={(value) => changeFilter("report", value)}
                  options={MANUFACTURING_REPORTS.filter(
                    ([key]) =>
                      can("cost") || !["costs", "variance"].includes(key),
                  ).map(([value, label]) => ({ value, label }))}
                />
              </Field>
            )}
            <Field className="w-40">
              <FieldLabel htmlFor="production-from">From</FieldLabel>
              <Input
                id="production-from"
                type="date"
                name="from"
                defaultValue={filters.from}
              />
            </Field>
            <Field className="w-40">
              <FieldLabel htmlFor="production-to">To</FieldLabel>
              <Input
                id="production-to"
                type="date"
                name="to"
                defaultValue={filters.to}
              />
            </Field>
            <Button type="submit">Apply filters</Button>
          </form>
        </CardContent>
      </Card>
      <div className="flex items-center justify-between">
        <h2 className="font-medium">
          {section === "overview" ? "Recent orders" : title}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            · {total} records
          </span>
        </h2>
        <span className="text-sm text-muted-foreground">
          Page {page} of {Math.max(1, Math.ceil(total / 30))}
        </span>
      </div>
      <Records
        records={records}
        open={
          [
            "overview",
            "reports",
            "planning",
            "costs",
            "byproducts",
            "scrap",
            "audit",
          ].includes(section)
            ? undefined
            : open
        }
      />
      <div className="flex justify-end gap-2 print:hidden">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => {
            const params = new URLSearchParams({
              ...filters,
              page: String(page - 1),
            });
            router.push(`/manufacturing/manage/${section}?${params}`);
          }}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={page * 30 >= total}
          onClick={() => {
            const params = new URLSearchParams({
              ...filters,
              page: String(page + 1),
            });
            router.push(`/manufacturing/manage/${section}?${params}`);
          }}
        >
          Next
        </Button>
      </div>
      {d && (
        <Card>
          <CardHeader>
            <div className="flex justify-between gap-4">
              <div>
                <CardTitle>
                  {String(
                    d.moNumber ||
                      d.reference ||
                      d.bomReference ||
                      d.routingReference ||
                      d.name ||
                      d.workCenterName ||
                      title,
                  )}
                </CardTitle>
                <CardDescription>
                  Record #{String(d.id)} {d.status && `· ${d.status}`}
                </CardDescription>
              </div>
              <Button
                className="print:hidden"
                variant="ghost"
                onClick={() => setDetail(null)}
              >
                Close details
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <dl className="grid gap-3 text-sm md:grid-cols-3">
              {Object.entries(d)
                .filter(([key]) => !detailHidden.has(key))
                .map(([key, value]) => (
                  <div key={key} className="min-w-0">
                    <dt className="text-muted-foreground">{label(key)}</dt>
                    <dd className="break-words font-medium">
                      {display(value)}
                    </dd>
                  </div>
                ))}
            </dl>
            <div className="flex flex-wrap gap-2 print:hidden">
              {section === "notifications" && !d.readAt && (
                <Button
                  variant="outline"
                  onClick={() => run("read", { id: d.id })}
                >
                  Mark as read
                </Button>
              )}
              {master?.fields.some((f) => f.key === "active") &&
                d.active !== false &&
                button("Archive record", "archive", {}, "configure")}
              {master &&
                canMaster &&
                (!d.status ||
                  [
                    "Draft",
                    "New",
                    "Active",
                    "Inactive",
                    "Maintenance",
                  ].includes(String(d.status))) && (
                  <Button
                    onClick={() => {
                      setMessage({});
                      setEditing(!editing);
                    }}
                  >
                    Edit record
                  </Button>
                )}
              {["boms", "routings"].includes(section) && (
                <>
                  {d.status === "Draft" &&
                    button("Approve revision", "approve", {}, "approve")}
                  {d.companyId
                    ? button("Create revision", "revise", {}, "configure")
                    : null}
                </>
              )}
              {section === "orders" && (
                <>
                  {d.status === "Draft" &&
                    button(
                      "Confirm order",
                      "order",
                      { action: "confirm" },
                      "confirm",
                    )}
                  {["Confirmed", "Planned"].includes(String(d.status)) && (
                    <>
                      {button("Reserve materials", "order", {
                        action: "reserve",
                      })}
                      {button("Release reservation", "order", {
                        action: "unreserve",
                      })}
                      {button(
                        "Plan capacity",
                        "plan",
                        { start: d.scheduledStart },
                        "plan",
                      )}
                      {button(
                        "Start production",
                        "order",
                        { action: "start" },
                        "execute",
                      )}
                    </>
                  )}
                  {["In Progress", "To Close"].includes(String(d.status)) && (
                    <>
                      {d.status === "In Progress" && can("execute") && (
                        <Button
                          disabled={busy}
                          onClick={() => {
                            setMessage({});
                            setProduce(!produce);
                          }}
                        >
                          Record production
                        </Button>
                      )}
                      {button("Close completed order", "close", {}, "validate")}
                      {button(
                        "Close and create backorder",
                        "close",
                        { backorder: true },
                        "validate",
                      )}
                    </>
                  )}
                  {!["Done", "Cancelled"].includes(String(d.status)) &&
                    button(
                      "Cancel order",
                      "order",
                      { action: "cancel" },
                      "cancel",
                    )}
                </>
              )}
              {["work-orders", "shop-floor"].includes(section) && (
                <>
                  {d.status === "Pending" &&
                    button(
                      "Start work",
                      "work",
                      { action: "start" },
                      "execute",
                    )}
                  {d.status === "In Progress" &&
                    button(
                      "Pause work",
                      "work",
                      { action: "pause" },
                      "execute",
                    )}
                  {d.status === "Paused" &&
                    button(
                      "Resume work",
                      "work",
                      { action: "resume" },
                      "execute",
                    )}
                </>
              )}
              {section === "production" &&
                d.status === "Pending Quality" &&
                button("Release inspected output", "release", {}, "validate")}
              {section === "maintenance" &&
                d.status === "New" &&
                button(
                  "Start maintenance",
                  "maintenance",
                  { action: "start" },
                  "maintenance",
                )}
              {section === "ecos" && (
                <>
                  {d.status === "Draft" &&
                    button("Submit change", "eco", { action: "submit" }, "plm")}
                  {d.status === "Submitted" &&
                    button("Start review", "eco", { action: "review" }, "plm")}
                  {d.status === "Under Review" && (
                    <>
                      {button(
                        "Approve change",
                        "eco",
                        { action: "approve" },
                        "approve",
                      )}
                      {button(
                        "Reject change",
                        "eco",
                        { action: "reject" },
                        "approve",
                      )}
                    </>
                  )}
                  {d.status === "Approved" &&
                    button(
                      "Implement effective change",
                      "eco",
                      { action: "implement" },
                      "approve",
                    )}
                </>
              )}
              {section === "subcontracting" &&
                d.status === "Draft" &&
                button(
                  "Send components to subcontractor",
                  "subcontract",
                  {},
                  "subcontract",
                )}
              {section === "demand" &&
                button(
                  "Calculate production suggestion",
                  "suggest",
                  {},
                  "plan",
                )}
              {section === "attachments" && (
                <Button
                  nativeButton={false}
                  render={<a href={`/api/manufacturing/documents/${d.id}`} />}
                >
                  Download document
                </Button>
              )}
            </div>
            {master &&
              ["boms", "routings"].includes(section) &&
              !d.companyId &&
              can("configure") && (
                <ActionForm
                  onOpen={() => setMessage({})}
                  error={message.error}
                  title="Adopt legacy revision"
                  command="revise"
                  base={{ id: d.id, section }}
                  fields={[
                    {
                      key: "companyId",
                      label: "Company",
                      reference: "companies",
                      required: true,
                    },
                  ]}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                />
              )}
            {section === "orders" &&
              ["Confirmed", "Planned"].includes(String(d.status)) &&
              can("plan") && (
                <ActionForm
                  onOpen={() => setMessage({})}
                  error={message.error}
                  title="Reschedule production"
                  command="plan"
                  base={{ id: d.id }}
                  fields={[
                    {
                      key: "start",
                      label: "New planning start",
                      type: "datetime",
                      required: true,
                    },
                  ]}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                />
              )}
            {section === "orders" && d.status === "Draft" && can("manage") && (
              <ActionForm
                onOpen={() => setMessage({})}
                error={message.error}
                title="Update draft order"
                command="edit-order"
                base={{ id: d.id }}
                fields={[
                  {
                    key: "quantity",
                    label: "Planned quantity",
                    type: "number",
                    required: true,
                    default: Number(d.plannedQuantity),
                  },
                  {
                    key: "responsibleId",
                    label: "Responsible operator",
                    reference: "users",
                    required: true,
                    default: String(d.responsibleId),
                  },
                  {
                    key: "scheduledStart",
                    label: "Scheduled start",
                    type: "datetime",
                    required: true,
                    default: String(d.scheduledStart),
                  },
                  {
                    key: "deadline",
                    label: "Deadline",
                    type: "datetime",
                    default: String(d.deadline || ""),
                  },
                  {
                    key: "priority",
                    label: "Priority",
                    type: "select",
                    options: ["Low", "Normal", "High", "Urgent"],
                    default: String(d.priority),
                  },
                  {
                    key: "overproductionPercent",
                    label: "Overproduction tolerance (%)",
                    type: "number",
                    default: Number(d.overproductionPercent),
                  },
                ]}
                lookups={lookups}
                submit={submit}
                busy={busy}
              />
            )}
            {editing && master && (
              <FormDialog
                title={`Edit ${title.toLowerCase()}`}
                open
                onOpenChange={setEditing}
                busy={busy}
                error={message.error}
              >
                <MasterForm
                  key={String(d.id)}
                  section={section}
                  record={d}
                  related={related}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                  canCost={can("cost")}
                />
              </FormDialog>
            )}
            {produce && section === "orders" && (
              <FormDialog
                title="Record production"
                open
                onOpenChange={setProduce}
                busy={busy}
                error={message.error}
              >
                <ProductionForm
                  record={d}
                  related={related}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                />
              </FormDialog>
            )}
            {suggestion && section === "demand" && (
              <div className="space-y-4">
                <p>
                  Forecast stock: {String(suggestion.forecastStock)} · Suggested
                  production: {String(suggestion.suggestedProduction)}
                </p>
                <FormDialog
                  key={saveVersion}
                  title="Create suggested production order"
                  onOpenChange={(next) => {
                    if (next) setMessage({});
                  }}
                  triggerLabel="Create suggested production order"
                  busy={busy}
                  error={message.error}
                >
                  <OrderForm
                    demandId={Number(d.id)}
                    lookups={lookups}
                    submit={submit}
                    busy={busy}
                    canCost={can("cost")}
                  />
                </FormDialog>
              </div>
            )}
            {["work-orders", "shop-floor"].includes(section) &&
              ["In Progress", "Paused"].includes(String(d.status)) &&
              can("execute") && (
                <ActionForm
                  onOpen={() => setMessage({})}
                  error={message.error}
                  title="Complete work order"
                  command="work"
                  base={{ id: d.id, action: "complete" }}
                  fields={[
                    {
                      key: "processedQuantity",
                      label: "Processed quantity",
                      type: "number",
                      required: true,
                    },
                    {
                      key: "rejectedQuantity",
                      label: "Rejected quantity",
                      type: "number",
                      default: 0,
                    },
                  ]}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                />
              )}
            {section === "quality-checks" && can("quality") && (
              <ActionForm
                onOpen={() => setMessage({})}
                error={message.error}
                title={
                  d.result === "Pending"
                    ? "Record inspection"
                    : "Record reinspection"
                }
                command="inspect"
                base={{ id: d.id, reinspect: d.result !== "Pending" }}
                fields={[
                  ...(d.type === "Measurement"
                    ? [
                        {
                          key: "measurement",
                          label: `Measurement (${d.minimum ?? "no minimum"} … ${d.maximum ?? "no maximum"})`,
                          required: true,
                        },
                      ]
                    : [
                        {
                          key: "result",
                          label: "Result",
                          type: "select" as const,
                          options: ["Pass", "Fail"],
                          required: true,
                        },
                      ]),
                  ...(d.type === "Checklist"
                    ? [
                        {
                          key: "checked",
                          label: "Completed checklist items",
                          type: "multiselect" as const,
                          reference: "inspection-checklist",
                        },
                      ]
                    : []),
                  ...(d.type === "Photograph"
                    ? [
                        {
                          key: "attachmentId",
                          label: "Photograph",
                          reference: "attachments",
                          required: true,
                        },
                      ]
                    : []),
                  { key: "notes", label: "Inspector notes", type: "textarea" },
                ]}
                lookups={{
                  ...lookups,
                  "inspection-checklist": JSON.parse(
                    String(d.checklist || "[]"),
                  ).map((s: string) => ({ value: s, label: s })),
                }}
                submit={submit}
                busy={busy}
              />
            )}
            {section === "quality-alerts" &&
              can("quality") &&
              d.status !== "Resolved" && (
                <ActionForm
                  onOpen={() => setMessage({})}
                  error={message.error}
                  title="Resolve quality alert"
                  command="resolve"
                  base={{ id: d.id }}
                  fields={[
                    {
                      key: "resolution",
                      label: "Corrective action",
                      type: "textarea",
                      required: true,
                    },
                  ]}
                  lookups={lookups}
                  submit={submit}
                  busy={busy}
                />
              )}
            {section === "maintenance" &&
              d.status === "In Progress" &&
              can("maintenance") && (
                <>
                  <ActionForm
                    onOpen={() => setMessage({})}
                    error={message.error}
                    title="Complete repair"
                    command="maintenance"
                    base={{ id: d.id, action: "repair" }}
                    fields={[
                      {
                        key: "resolution",
                        label: "Repair details",
                        type: "textarea",
                        required: true,
                      },
                    ]}
                    lookups={lookups}
                    submit={submit}
                    busy={busy}
                  />
                  <ActionForm
                    onOpen={() => setMessage({})}
                    error={message.error}
                    title="Scrap equipment"
                    command="maintenance"
                    base={{ id: d.id, action: "scrap" }}
                    fields={[
                      {
                        key: "resolution",
                        label: "Reason for disposal",
                        type: "textarea",
                        required: true,
                      },
                    ]}
                    lookups={lookups}
                    submit={submit}
                    busy={busy}
                  />
                </>
              )}
            {Object.entries(related).map(([key, rows]) => (
              <section key={key} className="space-y-3">
                <h3 className="font-medium">{label(key)}</h3>
                <Records records={rows} />
              </section>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
