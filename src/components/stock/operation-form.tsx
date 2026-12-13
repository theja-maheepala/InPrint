"use client";
import { useState } from "react";
import { PlusIcon } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { scanStockBarcode } from "@/app/actions/stock";
import type { Row, Option, MoveInput, OperationType } from "@/lib/stock/domain";
import { Choice } from "./controls";
type DraftLine = {
  productId: string;
  uomId: string;
  sourceId: string;
  destinationId: string;
  quantity: string;
  plannedQuantity: string;
  unitCost: string;
  lotId: string;
  packageId: string;
  owner: string;
};
const blankLine = (): DraftLine => ({
  productId: "",
  uomId: "",
  sourceId: "",
  destinationId: "",
  quantity: "1",
  plannedQuantity: "1",
  unitCost: "",
  lotId: "",
  packageId: "",
  owner: "Company",
});
export function OperationForm({
  type,
  lookups,
  canValue,
  initial,
  pending,
  onSave,
  onCancel,
}: {
  initial: Record<string, unknown>;
  type: OperationType;
  lookups: Record<string, Option[]>;
  canValue: boolean;
  pending: boolean;
  onSave: (input: MoveInput) => void;
  onCancel: () => void;
}) {
  const [responsible, setResponsible] = useState(
    String(initial.responsibleId || ""),
  );
  const [operationPreset, setOperationPreset] = useState("");
  const [partner, setPartner] = useState(String(initial.partner || ""));
  const [origin, setOrigin] = useState(String(initial.origin || ""));
  const [date, setDate] = useState(
    String(initial.scheduledDate || "").slice(0, 10),
  );
  const [remarks, setRemarks] = useState(String(initial.remarks || ""));
  const [batch, setBatch] = useState(String(initial.batchId || ""));
  const [lines, setLines] = useState<DraftLine[]>(() =>
    Array.isArray(initial.lines)
      ? (initial.lines as Row[]).map((l) => ({
          productId: String(l.productId),
          uomId: "",
          sourceId: String(l.sourceLocationId),
          destinationId: String(l.destinationLocationId),
          quantity: String(l.quantity),
          plannedQuantity: String(l.plannedQuantity),
          unitCost: String(l.unitCost ?? ""),
          lotId: String(l.lotId || ""),
          packageId: String(l.packageId || ""),
          owner: String(l.owner || "Company"),
        }))
      : [blankLine()],
  );
  const [barcode, setBarcode] = useState("");
  const [scanError, setScanError] = useState("");
  const update = (index: number, key: keyof DraftLine, value: string) =>
    setLines((current) =>
      current.map((l, i) => (i === index ? { ...l, [key]: value } : l)),
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>New {type.toLowerCase()}</CardTitle>
        <CardDescription>
          Save a draft, confirm it, then validate to post stock. Use Stock
          overview → Count for counted inventory adjustments.
        </CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            id: initial.id ? Number(initial.id) : undefined,
            type,
            responsibleId: responsible ? Number(responsible) : undefined,
            partner,
            origin,
            scheduledDate: date || undefined,
            remarks,
            batchId: batch ? Number(batch) : undefined,
            lines: lines.map((l) => ({
              productId: Number(l.productId),
              uomId: l.uomId ? Number(l.uomId) : undefined,
              sourceId: Number(l.sourceId),
              destinationId: Number(l.destinationId),
              quantity: Number(l.quantity),
              plannedQuantity: Number(l.plannedQuantity),
              unitCost: l.unitCost ? Number(l.unitCost) : undefined,
              lotId: l.lotId ? Number(l.lotId) : undefined,
              packageId: l.packageId ? Number(l.packageId) : undefined,
              owner: l.owner,
            })),
          });
        }}
      >
        <CardContent className="flex flex-col gap-5">
          <FieldGroup className="grid gap-3 md:grid-cols-2">
            <Field>
              <FieldLabel>Operation type defaults</FieldLabel>
              <Choice
                ariaLabel="Operation type defaults"
                value={operationPreset}
                onChange={(v) => {
                  setOperationPreset(v);
                  const preset = lookups.operationTypes?.find(
                    (o) => o.value === v,
                  );
                  if (preset)
                    setLines((current) =>
                      current.map((l) => ({
                        ...l,
                        sourceId: String(preset.sourceId || ""),
                        destinationId: String(preset.destinationId || ""),
                      })),
                    );
                }}
                options={(lookups.operationTypes || []).filter(
                  (o) => o.operation === type,
                )}
              />
            </Field>
            <Field>
              <FieldLabel>Responsible user (defaults to you)</FieldLabel>
              <Choice
                ariaLabel="Responsible user"
                value={responsible}
                onChange={setResponsible}
                options={lookups.users || []}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="partner">Supplier / customer</FieldLabel>
              <Input
                id="partner"
                required={["Receipt", "Delivery", "Dropship"].includes(type)}
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="origin">
                Purchase / sales / manufacturing reference
              </FieldLabel>
              <Input
                id="origin"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="schedule">Scheduled date</FieldLabel>
              <Input
                id="schedule"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>Picking batch</FieldLabel>
              <Choice
                ariaLabel="Picking batch"
                value={batch}
                onChange={setBatch}
                options={lookups.batches || []}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="op-remarks">
                Remarks / correction reason
              </FieldLabel>
              <Textarea
                id="op-remarks"
                required={["Adjustment", "Scrap"].includes(type)}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="line-barcode">
                Scan product, location, lot / serial or package
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="line-barcode"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      document.getElementById("scan-line-button")?.click();
                    }
                  }}
                />
                <Button
                  id="scan-line-button"
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    const r = await scanStockBarcode(barcode);
                    if (r.error) {
                      setScanError(r.error);
                      return;
                    }
                    const matches = (r.matches || []) as {
                      type: string;
                      id: number;
                      reference: string;
                      productId?: number;
                      lotId?: number;
                      tracking?: string;
                      locationId?: number;
                    }[];
                    const product = matches.find(
                      (m) => m.type === "product" || m.type === "packaging",
                    );
                    const location = matches.find((m) => m.type === "location");
                    const lot = matches.find((m) => m.type === "lot");
                    const pack = matches.find((m) => m.type === "package");
                    const previous = lines.at(-1) || blankLine();
                    if (product) {
                      const productId = String(
                        product.type === "packaging"
                          ? product.productId
                          : product.id,
                      );
                      const lotId = String(product.lotId || "");
                      const amount =
                        product.type === "packaging"
                          ? Number(product.reference)
                          : 1;
                      if (
                        product.tracking === "Serial" &&
                        lotId &&
                        lines.some((l) => l.lotId === lotId)
                      ) {
                        setScanError(
                          "This serial is already on the operation.",
                        );
                        return;
                      }
                      setLines((current) => {
                        const index =
                          product.tracking !== "Serial"
                            ? current.findIndex(
                                (l) =>
                                  l.productId === productId &&
                                  l.lotId === lotId &&
                                  l.sourceId === previous.sourceId &&
                                  l.destinationId === previous.destinationId,
                              )
                            : -1;
                        if (index >= 0)
                          return current.map((l, i) =>
                            i === index
                              ? {
                                  ...l,
                                  quantity: String(Number(l.quantity) + amount),
                                  plannedQuantity: String(
                                    Number(l.plannedQuantity) + amount,
                                  ),
                                }
                              : l,
                          );
                        return [
                          ...current.filter((l) => l.productId),
                          {
                            ...blankLine(),
                            productId,
                            lotId,
                            quantity: String(amount),
                            plannedQuantity: String(amount),
                            sourceId: previous.sourceId,
                            destinationId: previous.destinationId,
                          },
                        ];
                      });
                    } else if (location) {
                      update(
                        lines.length - 1,
                        previous.sourceId ? "destinationId" : "sourceId",
                        String(location.id),
                      );
                    } else if (lot) {
                      if (
                        previous.productId &&
                        previous.productId !== String(lot.reference)
                      ) {
                        setScanError(
                          "This lot / serial belongs to another product.",
                        );
                        return;
                      }
                      setLines((current) =>
                        current.map((l, i) =>
                          i === current.length - 1
                            ? {
                                ...l,
                                productId: String(lot.reference),
                                lotId: String(lot.id),
                              }
                            : l,
                        ),
                      );
                    } else if (pack) {
                      setLines((current) =>
                        current.map((l, i) =>
                          i === current.length - 1
                            ? {
                                ...l,
                                packageId: String(pack.id),
                                sourceId:
                                  l.sourceId || String(pack.locationId || ""),
                              }
                            : l,
                        ),
                      );
                    } else {
                      setScanError(
                        "Scan a product, location, lot, serial or package for this operation.",
                      );
                      return;
                    }
                    setBarcode("");
                    setScanError("");
                  }}
                >
                  Apply scan
                </Button>
              </div>
              {scanError ? (
                <p role="alert" className="text-sm text-destructive">
                  {scanError}
                </p>
              ) : null}
            </Field>
          </FieldGroup>
          {lines.map((line, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle>Product line {index + 1}</CardTitle>
              </CardHeader>
              <CardContent>
                <FieldGroup className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                  {(
                    [
                      ["productId", "Product", "products"],
                      ["uomId", "Unit (defaults to inventory unit)", "uom"],
                      ["sourceId", "Source location", "locations"],
                      ["destinationId", "Destination location", "locations"],
                      ["lotId", "Lot / serial", "lots"],
                      ["packageId", "Package", "packages"],
                    ] as const
                  ).map(([key, name, lookup]) => (
                    <Field key={key}>
                      <FieldLabel>{name}</FieldLabel>
                      <Choice
                        ariaLabel={name}
                        name={`${key}-${index}`}
                        required={[
                          "productId",
                          "sourceId",
                          "destinationId",
                        ].includes(key)}
                        value={line[key]}
                        onChange={(v) => update(index, key, v)}
                        options={lookups[lookup] || []}
                      />
                    </Field>
                  ))}
                  {(
                    [
                      ["plannedQuantity", "Planned quantity"],
                      ["quantity", "Processed quantity"],
                      ...(canValue ? [["unitCost", "Unit cost"]] : []),
                    ] as [keyof DraftLine, string][]
                  ).map(([key, name]) => (
                    <Field key={key}>
                      <FieldLabel htmlFor={`${key}-${index}`}>
                        {name}
                      </FieldLabel>
                      <Input
                        id={`${key}-${index}`}
                        type="number"
                        min={key === "unitCost" ? 0 : "0.000001"}
                        step="0.000001"
                        required={key !== "unitCost"}
                        value={line[key]}
                        onChange={(e) => update(index, key, e.target.value)}
                      />
                    </Field>
                  ))}
                  <Field>
                    <FieldLabel htmlFor={`owner-${index}`}>
                      Stock owner
                    </FieldLabel>
                    <Input
                      id={`owner-${index}`}
                      required
                      value={line.owner}
                      onChange={(e) => update(index, "owner", e.target.value)}
                      placeholder="Company or supplier name"
                    />
                  </Field>
                </FieldGroup>
              </CardContent>
              <CardFooter className="mt-3">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={lines.length === 1}
                  onClick={() => setLines(lines.filter((_, i) => i !== index))}
                >
                  Remove line
                </Button>
              </CardFooter>
            </Card>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => setLines([...lines, blankLine()])}
          >
            <PlusIcon data-icon="inline-start" />
            Add product line
          </Button>
        </CardContent>
        <CardFooter className="mt-4 gap-2">
          <Button disabled={pending} type="submit">
            {pending ? "Saving…" : "Save draft"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Discard
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
