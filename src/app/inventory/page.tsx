"use client";

import { useState } from "react";

type Item = {
  sku: string; name: string; type: string; supplier: string; warehouse: string; bin: string;
  owner: string; onHand: number; reserved: number; uom: string; cost: number;
  minThreshold: number; shortageNote?: string;
};

// Sample data only. Replace with database records later.
const sampleData: Item[] = [
  { sku: "RM-STL-001", name: "Steel Sheet", type: "Raw Material", supplier: "Apex Steel Corp.", warehouse: "Raw Material Warehouse", bin: "Rack A-01", owner: "Company Owned", onHand: 500, reserved: 100, uom: "KG", cost: 4.8, minThreshold: 150 },
  { sku: "CP-MTR-007", name: "Motor", type: "Component", supplier: "VoltDrive Motors", warehouse: "Raw Material Warehouse", bin: "Shelf C-12", owner: "VoltDrive (Consignment)", onHand: 100, reserved: 30, uom: "PCS", cost: 64.0, minThreshold: 50 },
  { sku: "RM-PLS-002", name: "Plastic Component", type: "Raw Material", supplier: "ChemBond Adhesives", warehouse: "Raw Material Warehouse", bin: "Rack A-04", owner: "Company Owned", onHand: 200, reserved: 50, uom: "KG", cost: 3.25, minThreshold: 60 },
  { sku: "RM-WDS-003", name: "Wooden Seat", type: "Raw Material", supplier: "Nordic Timber Co.", warehouse: "Raw Material Warehouse", bin: "Rack B-02", owner: "Company Owned", onHand: 150, reserved: 0, uom: "PCS", cost: 12.5, minThreshold: 80 },
  { sku: "RM-WDL-004", name: "Wooden Legs", type: "Raw Material", supplier: "Nordic Timber Co.", warehouse: "Raw Material Warehouse", bin: "Rack B-02", owner: "Company Owned", onHand: 500, reserved: 0, uom: "PCS", cost: 3.4, minThreshold: 200 },
  { sku: "RM-BKR-005", name: "Backrest", type: "Raw Material", supplier: "Nordic Timber Co.", warehouse: "Raw Material Warehouse", bin: "Rack B-03", owner: "Company Owned", onHand: 80, reserved: 0, uom: "PCS", cost: 9.75, minThreshold: 100, shortageNote: "Short 20 for MO-0001" },
  { sku: "RM-SCR-006", name: "Screws", type: "Raw Material", supplier: "Apex Steel Corp.", warehouse: "Raw Material Warehouse", bin: "Shelf C-04", owner: "Apex Steel (Consignment)", onHand: 1000, reserved: 0, uom: "PCS", cost: 0.08, minThreshold: 400 },
  { sku: "RM-GLU-008", name: "Wood Glue", type: "Raw Material", supplier: "ChemBond Adhesives", warehouse: "Raw Material Warehouse", bin: "Shelf C-09", owner: "Company Owned", onHand: 25, reserved: 0, uom: "L", cost: 18.0, minThreshold: 30 },
  { sku: "FG-CHR-001", name: "Finished Chair", type: "Finished Good", supplier: "Internal Production", warehouse: "Finished Goods Warehouse", bin: "Zone FG-01", owner: "Client: Oakridge Co.", onHand: 12, reserved: 0, uom: "PCS", cost: 58.2, minThreshold: 10 },
];

const available = (i: Item) => i.onHand - i.reserved;
const isLow = (i: Item) => available(i) < i.minThreshold || Boolean(i.shortageNote);
const isShort = (i: Item) => Boolean(i.shortageNote) || available(i) < i.minThreshold * 0.85;
const whLabel = (i: Item) => (i.warehouse === "Raw Material Warehouse" ? "Raw Material WH" : "Finished Goods WH");
const fmt = (n: number) => n.toLocaleString("en-US");

const typeStyle = (type: string) =>
  type === "Component"
    ? "bg-light-tertiary-container text-light-on-tertiary-container"
    : type === "Finished Good"
      ? "bg-success-container text-on-success-container"
      : "bg-light-surface-container text-light-primary";

const availStyle = (i: Item) =>
  isShort(i)
    ? "bg-light-error-container text-light-on-error-container"
    : "bg-success-container text-on-success-container";

function TypeBadge({ type }: { type: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 ${typeStyle(type)}`}>
      <span className="font-label text-label-sm">{type}</span>
    </span>
  );
}

function ShortageBadge({ item }: { item: Item }) {
  if (!isShort(item)) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-light-error-container px-2 py-0.5 text-light-on-error-container">
      <span className="h-1.5 w-1.5 rounded-full bg-light-error" aria-hidden="true" />
      <span className="font-label text-label-sm">Shortage</span>
    </span>
  );
}

const receiveBtn =
  "inline-flex items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary transition-colors duration-100 hover:bg-light-primary hover:text-light-on-primary";

function ItemCard({ item, onReceive }: { item: Item; onReceive: (sku: string) => void }) {
  return (
    <article className="flex h-full flex-col justify-between gap-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-light-primary">{item.sku}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-title text-title-md text-light-on-surface">{item.name}</span>
            <ShortageBadge item={item} />
          </div>
        </div>
        <TypeBadge type={item.type} />
      </div>

      <div className="flex flex-col gap-0.5 border-y border-light-outline-variant py-2.5">
        <span className="font-body text-body-sm text-light-on-surface">{item.bin} · {whLabel(item)}</span>
        <span className="font-body text-body-sm text-light-on-surface-variant">{item.supplier} · Owner: {item.owner}</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">On Hand</span>
            <span className="font-mono text-mono-md tabular-nums text-light-on-surface">{fmt(item.onHand)} {item.uom}</span>
          </div>
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface-variant">Available</span>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 ${availStyle(item)}`}>
              <span className="font-mono text-mono-sm tabular-nums">{fmt(available(item))} {item.uom}</span>
            </span>
          </div>
        </div>
        <button type="button" onClick={() => onReceive(item.sku)} aria-label={`Receive 10 ${item.uom} of ${item.name}`} className={`${receiveBtn} px-3 py-1.5`}>
          <span className="font-label text-label-sm">+10</span>
        </button>
      </div>
    </article>
  );
}

function ItemRow({ item, onReceive }: { item: Item; onReceive: (sku: string) => void }) {
  const cell = "px-3 py-3";
  const num = `${cell} whitespace-nowrap text-right tabular-nums`;
  return (
    <tr className="transition-colors duration-100 hover:bg-light-surface-container-low/60">
      <td className={`${cell} whitespace-nowrap`}><span className="font-mono text-mono-sm text-light-primary">{item.sku}</span></td>
      <td className={cell}>
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-body text-body-md text-light-on-surface">{item.name}</span>
            <ShortageBadge item={item} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeBadge type={item.type} />
            <span className="font-body text-body-sm text-light-on-surface-variant">{item.supplier}</span>
          </div>
        </div>
      </td>
      <td className={cell}>
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-body-sm text-light-on-surface">{item.bin} · {whLabel(item)}</span>
          <span className="font-body text-body-sm text-light-on-surface-variant">Owner: {item.owner}</span>
        </div>
      </td>
      <td className={num}><span className="font-mono text-mono-md text-light-on-surface">{fmt(item.onHand)} {item.uom}</span></td>
      <td className={num}><span className="font-mono text-mono-md text-light-secondary">{fmt(item.reserved)} {item.uom}</span></td>
      <td className={num}>
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 ${availStyle(item)}`}>
          <span className="font-mono text-mono-sm">{fmt(available(item))} {item.uom}</span>
        </span>
      </td>
      <td className={num}>
        <span className="font-mono text-mono-sm text-light-on-surface-variant">
          LKR {item.cost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </td>
      <td className={`${cell} text-right`}>
        <button type="button" onClick={() => onReceive(item.sku)} aria-label={`Receive 10 ${item.uom} of ${item.name}`} className={`${receiveBtn} px-2.5 py-1`}>
          <span className="font-label text-label-sm">+10</span>
        </button>
      </td>
    </tr>
  );
}

const navBase = "flex items-center gap-3 rounded px-3 py-2.5 transition-colors duration-100";
const navIdle = `${navBase} text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface`;

function NavLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <a href={href} className={navIdle}>
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
      <span className="font-label text-label-lg">{label}</span>
    </a>
  );
}

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>(sampleData);
  const [filter, setFilter] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"card" | "list">("card");

  const q = search.trim().toLowerCase();
  const rows = items.filter(
    (i) =>
      (warehouse === "all" || i.warehouse === warehouse) &&
      (filter === "all" || (filter === "low" ? isLow(i) : i.type === filter)) &&
      [i.sku, i.name, i.supplier, i.bin, i.owner].some((v) => v.toLowerCase().includes(q))
  );

  function quickReceive(sku: string) {
    setItems((list) =>
      list.map((i) => {
        if (i.sku !== sku) return i;
        const next = { ...i, onHand: i.onHand + 10 };
        if (available(next) >= next.minThreshold) delete next.shortageNote;
        return next;
      })
    );
  }

  function exportCsv() {
    const quote = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const lines = [
      ["SKU", "Name", "On Hand", "Reserved", "Available", "Unit", "Cost (LKR)"],
      ...rows.map((i) => [i.sku, i.name, i.onHand, i.reserved, available(i), i.uom, i.cost]),
    ];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(quote).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventory.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const pill = (value: string) =>
    `rounded-full px-3.5 py-2 transition-colors duration-100 ${
      filter === value
        ? "bg-light-primary text-light-on-primary"
        : "border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container"
    }`;

  const viewBtn = (mode: "card" | "list") =>
    `inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors duration-100 ${
      view === mode
        ? "bg-light-primary text-light-on-primary"
        : "text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
    }`;

  const kpi = "flex flex-col gap-1 rounded border border-light-outline-variant bg-light-surface-container-low p-3";
  const th = "px-3 py-3";
  const thLabel = "font-label text-label-md text-light-on-surface-variant";

  return (
    <div className="bg-light-background font-body text-light-on-background antialiased">
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=Commissioner:wght@400;500;600&family=Source+Code+Pro:wght@500&display=swap" />
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" />

      <div className="flex min-h-screen bg-light-surface">
        {/* Persistent Left Navigation Rail */}
        <aside className="flex min-h-screen w-60 shrink-0 flex-col justify-between border-r border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-2.5 px-2 py-1">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">precision_manufacturing</span>
              </div>
              <div className="flex flex-col">
                <span className="font-title text-title-md leading-tight text-light-on-surface">ForgeFlow ERP</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">Plant Operations</span>
              </div>
            </div>

            <nav aria-label="Main modules" className="flex flex-col gap-1">
              <a href="#" aria-current="page" className={`${navBase} bg-light-primary text-light-on-primary`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">inventory_2</span>
                <span className="font-label text-label-lg">Inventory &amp; Materials</span>
              </a>
              <NavLink href="#" icon="account_tree" label="Bill of Materials" />
              <NavLink href="#" icon="route" label="Routings & Centres" />
              <NavLink href="/manufacturing-orders" icon="factory" label="Manufacturing Orders" />
              <NavLink href="/production-qc" icon="verified" label="Production & QC" />
              <NavLink href="#" icon="warehouse" label="Warehouses & Bins" />
            </nav>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-6">
            {/* Hero + primary actions + KPI strip */}
            <section className="grid grid-cols-1 items-center overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest lg:grid-cols-12">
              <div className="flex flex-col gap-4 p-6 lg:col-span-7">
                <h1 className="text-balance font-headline text-headline-lg text-light-on-surface">Inventory &amp; Raw Material Entry</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2">
                    <span className="sr-only">Warehouse</span>
                    <select
                      value={warehouse}
                      onChange={(e) => setWarehouse(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                    >
                      <option value="all">All Warehouses</option>
                      <option value="Raw Material Warehouse">Raw Material Warehouse</option>
                      <option value="Finished Goods Warehouse">Finished Goods Warehouse</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex items-center justify-center gap-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 text-light-on-surface transition-colors duration-100 hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                    <span className="font-label text-label-lg">Export Ledger</span>
                  </button>
                  <a
                    href="/inventory/register"
                    className="inline-flex items-center justify-center gap-2 rounded bg-light-primary px-4 py-2 text-light-on-primary transition-colors duration-100 hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                    <span className="font-label text-label-lg">New Material</span>
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                  <article className={kpi}>
                    <span className="font-label text-label-md text-light-on-surface-variant">Active SKUs</span>
                    <span className="font-headline text-headline-lg tabular-nums text-light-primary">{items.length}</span>
                  </article>
                  <article className={kpi}>
                    <span className="font-label text-label-md text-light-on-surface-variant">Raw Materials</span>
                    <span className="font-headline text-headline-lg tabular-nums text-light-tertiary">{items.filter((i) => i.type === "Raw Material").length}</span>
                  </article>
                  <article className={kpi}>
                    <span className="font-label text-label-md text-light-on-surface-variant">Reserved</span>
                    <span className="font-headline text-headline-lg tabular-nums text-light-secondary">{fmt(items.reduce((a, i) => a + i.reserved, 0))}</span>
                  </article>
                  <article className={kpi}>
                    <span className="font-label text-label-md text-light-on-surface-variant">Shortages</span>
                    <span className="font-headline text-headline-lg tabular-nums text-light-error">{items.filter(isLow).length}</span>
                  </article>
                </div>
              </div>

              <div className="h-56 lg:col-span-5 lg:h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/warehouse-hero.jpg"
                  alt="Warehouse"
                  className="h-full w-full object-cover"
                />
              </div>
            </section>

            {/* Search, filter pills & view switcher */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div role="group" aria-label="Filter by product type" className="flex flex-wrap items-center gap-2">
                {[
                  ["all", "All Items"],
                  ["Raw Material", "Raw Materials"],
                  ["Component", "Components"],
                  ["Finished Good", "Finished Goods"],
                  ["low", "Low Stock"],
                ].map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={pill(value)}>
                    <span className="font-label text-label-md">{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label className="relative flex w-64 items-center">
                  <span className="sr-only">Search inventory</span>
                  <span aria-hidden="true" className="material-symbols-outlined pointer-events-none absolute left-3 text-[18px] text-light-on-surface-variant">search</span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    type="search"
                    placeholder="Search SKU, material, bin..."
                    className="w-full rounded-full border border-light-outline-variant bg-light-surface-container-low py-2 pl-9 pr-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <div role="group" aria-label="Product view mode" className="inline-flex items-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-low p-1">
                  <button type="button" aria-pressed={view === "card"} onClick={() => setView("card")} className={viewBtn("card")}>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">grid_view</span>
                    <span className="font-label text-label-md">Card</span>
                  </button>
                  <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={viewBtn("list")}>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_list</span>
                    <span className="font-label text-label-md">List</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Inventory items */}
            <section aria-label="Inventory items" className="flex flex-col gap-3">
              {view === "card" ? (
                <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {rows.map((item) => <ItemCard key={item.sku} item={item} onReceive={quickReceive} />)}
                </div>
              ) : (
                <div className="w-full overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
                        <tr>
                          <th scope="col" className={th}><span className={thLabel}>SKU</span></th>
                          <th scope="col" className={th}><span className={thLabel}>Product</span></th>
                          <th scope="col" className={th}><span className={thLabel}>Bin / Owner</span></th>
                          <th scope="col" className={`${th} text-right`}><span className={thLabel}>On Hand</span></th>
                          <th scope="col" className={`${th} text-right`}><span className={thLabel}>Reserved</span></th>
                          <th scope="col" className={`${th} text-right`}><span className={thLabel}>Available</span></th>
                          <th scope="col" className={`${th} text-right`}><span className={thLabel}>Cost</span></th>
                          <th scope="col" className={`${th} text-right`}><span className={thLabel}>Action</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {rows.map((item) => <ItemRow key={item.sku} item={item} onReceive={quickReceive} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {rows.length === 0 && (
                <p className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-4 py-6 text-center font-body text-body-md text-light-on-surface-variant">
                  No inventory items match your filters.
                </p>
              )}

              <div className="flex items-center justify-between rounded border border-light-outline-variant bg-light-surface-container-low px-4 py-3">
                <span className="font-body text-body-sm text-light-on-surface-variant">Showing {rows.length} of {items.length} inventory items</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">Formula: Available = On Hand − Reserved</span>
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}