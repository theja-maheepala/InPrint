"use client";
import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import type { FieldSpec } from "@/lib/stock/catalog";
import type { Row, Option } from "@/lib/stock/domain";
import { display, label, dateTimeInput } from "./format";
export function Choice({
  value,
  onChange,
  options,
  placeholder = "Select…",
  name,
  required = false,
  id,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  name?: string;
  required?: boolean;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <Select
      name={name}
      value={value || null}
      onValueChange={(v) => onChange(v === "__none__" ? "" : String(v ?? ""))}
      items={options}
      required={required}
    >
      <SelectTrigger className="w-full" id={id} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {[
            ...(!required && name
              ? [{ value: "__none__", label: "None" }]
              : []),
            ...options,
          ].map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
export function FormField({
  spec,
  value,
  set,
  lookups,
}: {
  spec: FieldSpec;
  value: unknown;
  set: (v: unknown) => void;
  lookups: Record<string, Option[]>;
}) {
  const uniqueId = useId();
  const controlId = `master-${spec.key}-${uniqueId}`;
  if (spec.type === "multiselect") {
    let selected: string[] = [];
    try {
      selected = (
        Array.isArray(value) ? value : JSON.parse(String(value || "[]"))
      ).map(String);
    } catch {
      /* Empty selection is valid. */
    }
    const options = lookups[spec.reference || ""] || [];
    return (
      <Field>
        <FieldLabel htmlFor={controlId}>{spec.label}</FieldLabel>
        <Select multiple items={options} value={selected} onValueChange={set}>
          <SelectTrigger className="w-full" id={controlId}>
            <SelectValue placeholder="Select taxes" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    );
  }
  return (
    <Field>
      <FieldLabel htmlFor={controlId}>
        {spec.label}
        {spec.required ? " *" : ""}
      </FieldLabel>
      {spec.type === "select" || spec.reference || spec.type === "boolean" ? (
        <Choice
          id={controlId}
          ariaLabel={spec.label}
          name={spec.key}
          value={String(value ?? "")}
          onChange={set}
          required={spec.required}
          options={
            spec.type === "boolean"
              ? [
                  { value: "true", label: "Yes" },
                  { value: "false", label: "No" },
                ]
              : spec.reference
                ? lookups[spec.reference] || []
                : (spec.options || []).map((v) => ({ value: v, label: v }))
          }
        />
      ) : spec.type === "textarea" ? (
        <Textarea
          id={controlId}
          value={String(value ?? "")}
          required={spec.required}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <Input
          id={controlId}
          type={
            spec.type === "number"
              ? "number"
              : spec.type === "datetime"
                ? "datetime-local"
                : spec.type === "date"
                  ? "date"
                  : spec.type === "email"
                    ? "email"
                    : "text"
          }
          min={
            spec.type === "number" && !["minimum", "maximum"].includes(spec.key)
              ? 0
              : undefined
          }
          step={spec.type === "number" ? "0.000001" : undefined}
          required={spec.required}
          value={
            spec.type === "datetime"
              ? dateTimeInput(value)
              : spec.type === "date"
                ? String(value || "").slice(0, 10)
                : String(value ?? "")
          }
          onChange={(e) => set(e.target.value)}
        />
      )}
    </Field>
  );
}
export function RecordTable({
  records,
  columns,
}: {
  records: Row[];
  columns: string[];
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((k) => (
            <TableHead key={k}>{label(k)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((r, i) => (
          <TableRow key={i}>
            {columns.map((k) => (
              <TableCell key={k}>{display(r[k])}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
