"use client";
import { FormDialog } from "@/components/cms/form-dialog";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { Card, CardContent } from "@/components/ui/card";
import { dateTimeInput } from "@/components/stock/format";
import { FormField } from "@/components/stock/controls";
import { PRODUCTION_MASTERS } from "@/lib/production/catalog";
import type { FieldSpec } from "@/lib/stock/catalog";
import type { Row, Option } from "@/lib/stock/domain";
export type Lookups = Record<string, Option[]>;
export type Submit = (
  command: string,
  data: Record<string, unknown>,
) => Promise<boolean>;
const ref = (
  key: string,
  label: string,
  reference: string,
  required = true,
): FieldSpec => ({ key, label, reference, required });
const num = (key: string, label: string, value = 0): FieldSpec => ({
  key,
  label,
  type: "number",
  default: value,
  required: true,
});
const text = (key: string, label: string, required = false): FieldSpec => ({
  key,
  label,
  required,
});
const numeric = new Set([
  "productId",
  "uomId",
  "childBomId",
  "scrapPercent",
  "operationSequence",
  "costPercent",
  "quantity",
  "accepted",
  "rejected",
  "lotId",
  "destinationId",
  "sequence",
  "workCenterId",
  "minutes",
  "setupMinutes",
  "cleanupMinutes",
  "worksheetId",
]);
function normalize(data: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      key === "qualityRequired"
        ? value === true || value === "true"
        : key === "dependencies"
          ? (Array.isArray(value) ? value : []).map(Number)
          : numeric.has(key)
            ? value === ""
              ? null
              : Number(value)
            : value,
    ]),
  );
}
export function Fields({
  fields,
  data,
  set,
  lookups,
}: {
  fields: FieldSpec[];
  data: Record<string, unknown>;
  set: (data: Record<string, unknown>) => void;
  lookups: Lookups;
}) {
  return (
    <FieldGroup className="grid gap-4 md:grid-cols-2">
      {fields.map((f) =>
        ["checklist", "holidays"].includes(f.key) ? (
          <Field key={f.key}>
            <FieldLabel htmlFor={`prod-${f.key}`}>
              {f.key === "checklist"
                ? "Checklist items (one per line)"
                : "Holiday dates (one per line)"}
            </FieldLabel>
            <Textarea
              id={`prod-${f.key}`}
              value={(() => {
                try {
                  return (
                    typeof data[f.key] === "string"
                      ? JSON.parse(String(data[f.key]))
                      : data[f.key] || []
                  ).join("\n");
                } catch {
                  return "";
                }
              })()}
              onChange={(e) =>
                set({
                  ...data,
                  [f.key]: JSON.stringify(
                    e.target.value.split("\n").filter(Boolean),
                  ),
                })
              }
            />
          </Field>
        ) : (
          <FormField
            key={f.key}
            spec={f}
            value={data[f.key] ?? f.default}
            set={(value) => set({ ...data, [f.key]: value })}
            lookups={lookups}
          />
        ),
      )}
    </FieldGroup>
  );
}
export function LineEditor({
  title,
  fields,
  lines,
  set,
  lookups,
}: {
  title: string;
  fields: FieldSpec[];
  lines: Record<string, unknown>[];
  set: (lines: Record<string, unknown>[]) => void;
  lookups: Lookups;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{title}</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            set([
              ...lines,
              Object.fromEntries(fields.map((f) => [f.key, f.default ?? ""])),
            ])
          }
        >
          Add line
        </Button>
      </div>
      {!lines.length && (
        <p className="text-sm text-muted-foreground">
          No {title.toLowerCase()} added.
        </p>
      )}
      {lines.map((line, i) => (
        <Card key={i}>
          <CardContent className="pt-4">
            <Fields
              fields={fields}
              data={line}
              set={(value) =>
                set(lines.map((old, j) => (i === j ? value : old)))
              }
              lookups={lookups}
            />
            <Button
              className="mt-3"
              variant="ghost"
              size="sm"
              onClick={() => set(lines.filter((_, j) => j !== i))}
            >
              Remove line {i + 1}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
const componentFields = [
  ref("productId", "Component", "products"),
  num("quantity", "Quantity", 1),
  ref("uomId", "Unit of measure", "uom"),
  ref("childBomId", "Child BOM (optional)", "boms", false),
  num("scrapPercent", "Scrap allowance (%)"),
  text("notes", "Notes"),
];
const byproductFields = [
  ref("productId", "By-product", "products"),
  num("quantity", "Quantity", 1),
  ref("uomId", "Unit of measure", "uom"),
  num("costPercent", "Cost allocation (%)"),
];
export function MasterForm({
  section,
  record,
  related = {},
  lookups,
  submit,
  busy,
  canCost,
}: {
  section: string;
  record?: Row;
  related?: Record<string, Row[]>;
  lookups: Lookups;
  submit: Submit;
  busy: boolean;
  canCost: boolean;
}) {
  const spec = PRODUCTION_MASTERS[section];
  const [data, set] = useState<Record<string, unknown>>(
    record ||
      Object.fromEntries(spec.fields.map((f) => [f.key, f.default ?? ""])),
  );
  const [components, setComponents] = useState<Record<string, unknown>[]>(
    (related.components || []).map((c) => ({
      ...c,
      productId: c.componentProductId,
    })),
  );
  const [byproducts, setByproducts] = useState<Record<string, unknown>[]>(
    related.byproducts || [],
  );
  const [operations, setOperations] = useState<Record<string, unknown>[]>(
    (related.operations || []).map((o) => ({
      ...o,
      name: o.operationName,
      minutes: o.expectedDuration,
      dependencies: JSON.parse(String(o.dependencies || "[]")),
    })),
  );
  const fields = spec.fields.filter(
    (f) => canCost || !/(cost|rate|budget|PerHour)/i.test(f.key),
  );
  const operationFields: FieldSpec[] = [
    text("name", "Operation name", true),
    num("sequence", "Sequence", 10),
    ref("workCenterId", "Work center", "work-centers"),
    num("minutes", "Processing minutes", 1),
    num("setupMinutes", "Setup minutes"),
    num("cleanupMinutes", "Cleanup minutes"),
    {
      key: "dependencies",
      label: "Preceding operations",
      type: "multiselect",
      reference: "operation-sequences",
    },
    text("instructions", "Instructions"),
    ref("worksheetId", "Worksheet", "attachments", false),
    {
      key: "qualityRequired",
      label: "Mandatory inspection",
      type: "boolean",
      default: false,
    },
  ];
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit("master", {
          ...data,
          section,
          ...(section === "boms"
            ? {
                lines: components.map(normalize),
                byproducts: byproducts.map(normalize),
              }
            : {}),
          ...(section === "routings"
            ? { operations: operations.map(normalize) }
            : {}),
        });
      }}
    >
      <Fields fields={fields} data={data} set={set} lookups={lookups} />
      {section === "boms" && (
        <>
          <LineEditor
            title="Components"
            fields={componentFields}
            lines={components}
            set={setComponents}
            lookups={lookups}
          />
          <LineEditor
            title="By-products"
            fields={byproductFields}
            lines={byproducts}
            set={setByproducts}
            lookups={lookups}
          />
        </>
      )}
      {section === "routings" && (
        <LineEditor
          title="Operations"
          fields={operationFields}
          lines={operations}
          set={setOperations}
          lookups={{
            ...lookups,
            "operation-sequences": operations
              .filter((o) => o.sequence)
              .map((o) => ({
                value: String(o.sequence),
                label: `${o.sequence} · ${o.name || "Operation"}`,
              })),
          }}
        />
      )}
      <Button type="submit" disabled={busy}>
        Save{" "}
        {section === "boms" || section === "routings"
          ? "draft revision"
          : "record"}
      </Button>
    </form>
  );
}
export const orderFields: FieldSpec[] = [
  ref("companyId", "Company", "companies"),
  ref("bomId", "Approved BOM", "boms"),
  ref("routingId", "Approved routing", "routings"),
  num("quantity", "Production quantity", 1),
  ref("responsibleId", "Responsible operator", "users"),
  ref("sourceLocationId", "Material source", "locations"),
  ref("productionLocationId", "Production location", "locations"),
  ref("destinationLocationId", "Finished goods location", "locations"),
  ref("scrapLocationId", "Scrap location", "locations"),
  {
    key: "scheduledStart",
    label: "Scheduled start",
    type: "datetime",
    required: true,
  },
  { key: "deadline", label: "Deadline", type: "datetime" },
  {
    key: "priority",
    label: "Priority",
    options: ["Normal", "Low", "High", "Urgent"],
    type: "select",
    default: "Normal",
  },
  text("origin", "Source reference"),
  num("overproductionPercent", "Overproduction tolerance (%)"),
  num("overheadBudget", "Overhead budget"),
  num("subcontractCost", "Subcontract cost"),
];
export function OrderForm({
  lookups,
  submit,
  busy,
  canCost,
  demandId,
}: {
  lookups: Lookups;
  submit: Submit;
  busy: boolean;
  canCost: boolean;
  demandId?: number;
}) {
  const [data, set] = useState<Record<string, unknown>>(
    Object.fromEntries(
      orderFields.map((f) => [
        f.key,
        f.default ??
          (f.key === "scheduledStart"
            ? dateTimeInput(new Date().toISOString())
            : ""),
      ]),
    ),
  );
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(demandId ? "demand" : "create", { ...data, id: demandId });
      }}
    >
      <Fields
        fields={orderFields.filter(
          (f) =>
            (canCost || !/(cost|budget)/i.test(f.key)) &&
            (!demandId ||
              ![
                "quantity",
                "companyId",
                "origin",
                "scheduledStart",
                "deadline",
              ].includes(f.key)),
        )}
        data={data}
        set={set}
        lookups={lookups}
      />
      <Button type="submit" disabled={busy}>
        {demandId
          ? "Create suggested production order"
          : "Create manufacturing order"}
      </Button>
    </form>
  );
}
export function ProductionForm({
  record,
  related,
  lookups,
  submit,
  busy,
}: {
  record: Row;
  related: Record<string, Row[]>;
  lookups: Lookups;
  submit: Submit;
  busy: boolean;
}) {
  const [key] = useState(() => `PROD-${crypto.randomUUID()}`);
  const [qty, setQty] = useState("1"),
    [accepted, setAccepted] = useState("1"),
    [rejected, setRejected] = useState("0"),
    [notes, setNotes] = useState("");
  const [consumptions, setConsumptions] = useState(
    (related.materials || []).map((m) => ({
      productId: Number(m.productId),
      quantity: Number(m.requiredQuantity) / Number(record.plannedQuantity),
    })),
  );
  const initial = [
    {
      productId: Number(record.finishedProductId),
      quantity: 1,
      accepted: 1,
      rejected: 0,
      destinationId: Number(record.destinationLocationId),
      lotId: "",
    },
    ...(related.byproducts || []).map((b) => ({
      productId: Number(b.productId),
      quantity: Number(b.quantity) / Number(record.plannedQuantity),
      accepted: Number(b.quantity) / Number(record.plannedQuantity),
      rejected: 0,
      destinationId: Number(record.destinationLocationId),
      lotId: "",
    })),
  ];
  const [outputs, setOutputs] = useState<Record<string, unknown>[]>(initial);
  function changeQuantity(value: string) {
    setQty(value);
    setAccepted(value);
    setRejected("0");
    setConsumptions(
      (related.materials || []).map((m) => ({
        productId: Number(m.productId),
        quantity:
          (Number(m.requiredQuantity) * Number(value)) /
          Number(record.plannedQuantity),
      })),
    );
    setOutputs(
      initial.map((o) => ({
        ...o,
        quantity: Number(o.quantity) * Number(value),
        accepted: Number(o.accepted) * Number(value),
      })),
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit("produce", {
          moId: record.id,
          key,
          quantity: Number(qty),
          accepted: Number(accepted),
          rejected: Number(rejected),
          consumptions,
          outputs: outputs.map(normalize),
          notes,
        });
      }}
    >
      <p className="text-sm text-muted-foreground">
        Record actual component use and output. Finished goods remain on quality
        hold until operations and inspections are complete.
      </p>
      <FieldGroup className="grid gap-4 md:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="batch-qty">Produced quantity</FieldLabel>
          <Input
            id="batch-qty"
            type="number"
            min="0.000001"
            step="any"
            value={qty}
            onChange={(e) => changeQuantity(e.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="batch-accepted">Accepted</FieldLabel>
          <Input
            id="batch-accepted"
            type="number"
            min="0"
            step="any"
            value={accepted}
            onChange={(e) => setAccepted(e.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="batch-rejected">Rejected</FieldLabel>
          <Input
            id="batch-rejected"
            type="number"
            min="0"
            step="any"
            value={rejected}
            onChange={(e) => setRejected(e.target.value)}
            required
          />
        </Field>
      </FieldGroup>
      <h3 className="font-medium">Actual material consumption</h3>
      {consumptions.map((c, i) => (
        <Field key={c.productId}>
          <FieldLabel htmlFor={`consumption-${i}`}>
            {
              lookups.products.find((p) => Number(p.value) === c.productId)
                ?.label
            }
          </FieldLabel>
          <Input
            id={`consumption-${i}`}
            type="number"
            min="0"
            step="any"
            value={c.quantity}
            onChange={(e) =>
              setConsumptions(
                consumptions.map((old, j) =>
                  i === j ? { ...old, quantity: Number(e.target.value) } : old,
                ),
              )
            }
          />
        </Field>
      ))}
      <LineEditor
        title="Output and tracking"
        fields={[
          ref("productId", "Product", "products"),
          num("quantity", "Produced quantity", 1),
          num("accepted", "Accepted", 1),
          num("rejected", "Rejected"),
          ref("lotId", "Lot / serial", "lots", false),
          ref("destinationId", "Destination", "locations"),
        ]}
        lines={outputs}
        set={setOutputs}
        lookups={lookups}
      />
      <Field>
        <FieldLabel htmlFor="production-notes">Production notes</FieldLabel>
        <Textarea
          id="production-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      <Button type="submit" disabled={busy}>
        Record production on quality hold
      </Button>
    </form>
  );
}
export function ActionForm({
  title,
  command,
  base,
  fields,
  lookups,
  submit,
  busy,
  error,
  onOpen,
}: {
  title: string;
  command: string;
  base: Record<string, unknown>;
  fields: FieldSpec[];
  lookups: Lookups;
  submit: Submit;
  busy: boolean;
  error?: string;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [data, set] = useState<Record<string, unknown>>(
    Object.fromEntries(fields.map((f) => [f.key, f.default ?? ""])),
  );
  return (
    <FormDialog
      title={title}
      triggerLabel={title}
      open={open}
      onOpenChange={(next) => {
        if (next) {
          set(Object.fromEntries(fields.map((f) => [f.key, f.default ?? ""])));
          onOpen?.();
        }
        setOpen(next);
      }}
      busy={busy}
      error={error}
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await submit(command, { ...base, ...data })) setOpen(false);
        }}
      >
        <Fields fields={fields} data={data} set={set} lookups={lookups} />
        <Button type="submit" disabled={busy}>
          {title}
        </Button>
      </form>
    </FormDialog>
  );
}
