"use client";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import type { Row } from "@/lib/stock/domain";
import type { loadOverview } from "@/lib/stock/queries";
import { RecordTable } from "./controls";
export type Overview = Awaited<ReturnType<typeof loadOverview>>;
export function OverviewPanel({
  data,
  canValue,
}: {
  data: Overview;
  canValue: boolean;
}) {
  canValue = canValue && data.valueAvailable;
  const cards = [
    ["products", "Total products", "products"],
    ["warehouses", "Total warehouses", "warehouses"],
    ...(canValue ? [["value", "Inventory value", "valuation"]] : []),
    ["onHand", "Stock quantity", "stock"],
    ["available", "Available stock", "stock"],
    ["reserved", "Reserved stock", "reservations"],
    ["incoming", "Incoming stock", "receipts"],
    ["outgoing", "Outgoing stock", "deliveries"],
    ["shortages", "Stock shortages", "stock?status=Low+stock"],
    ["receipts", "Pending receipts", "receipts"],
    ["deliveries", "Pending deliveries", "deliveries"],
    ["transfers", "Pending transfers", "transfers"],
  ];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([key, name, target]) => (
          <Link key={key} href={`/inventory/manage/${target}`}>
            <Card className="h-full">
              <CardHeader>
                <CardDescription>{name}</CardDescription>
                <CardTitle>
                  {Number(data.kpis[key] || 0).toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <BarCard
          title="Stock by warehouse"
          description="Quantities shown with their inventory unit."
          records={data.warehouse}
        />
        {canValue ? (
          <BarCard
            title="Stock value by category"
            description="Remaining inventory cost layers."
            records={data.categories}
          />
        ) : null}
      </div>
      {canValue ? (
        <BarCard
          title="Top 10 products by stock value"
          description="Current remaining cost layers."
          records={data.topProducts}
        />
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Low stock products</CardTitle>
          <CardDescription>
            Products below the reorder minimum for their location.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecordTable
            records={data.lowStock}
            columns={[
              "product",
              "warehouse",
              "location",
              "uom",
              "onHand",
              "forecasted",
              "minimum",
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Monthly stock movements</CardTitle>
          <CardDescription>
            Completed operations over the last twelve months.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecordTable
            records={data.movements}
            columns={["label", "type", "value"]}
          />
        </CardContent>
      </Card>
    </>
  );
}
function BarCard({
  title,
  description,
  records,
}: {
  title: string;
  description: string;
  records: Row[];
}) {
  const max = Math.max(1, ...records.map((r) => Number(r.value)));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {records.length ? (
          records.map((r, i) => (
            <div key={i} className="flex flex-col gap-1">
              <div className="flex justify-between gap-2 text-sm">
                <span>
                  {r.label} {r.uom || ""}
                </span>
                <span>
                  {Number(r.value).toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${(Math.max(0, Number(r.value)) / max) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            No stock movements recorded yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
