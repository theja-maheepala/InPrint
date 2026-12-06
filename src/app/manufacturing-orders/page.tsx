"use client";

import { useState } from "react";

const initialOrders = [
      { mo: 'MO-0001', item: 'FG-001', sku: 'FG-CHR-001', desc: 'Finished Chair', bom: 'BOM-CHAIR-001', routing: 'RT-CHAIR-01', qty: 100, uom: 'PCS', invState: 'Shortage (1)', invTone: 'error', totalTime: '12.5 Hours', status: 'Planned' },
      { mo: 'MO-0002', item: 'FG-003', sku: 'FG-DSK-003', desc: 'Steel Desk Frame', bom: 'BOM-DESK-003', routing: 'RT-DESK-03', qty: 40, uom: 'SET', invState: 'Reserved', invTone: 'success', totalTime: '11.5 Hours', status: 'In Progress' },
      { mo: 'MO-0003', item: 'FG-002', sku: 'FG-TBL-002', desc: 'Oak Dining Table', bom: 'BOM-TABLE-002', routing: 'RT-TABLE-02', qty: 25, uom: 'PCS', invState: 'Sufficient', invTone: 'success', totalTime: '14.0 Hours', status: 'Reserved' },
      { mo: 'MO-0004', item: 'FG-001', sku: 'FG-CHR-001', desc: 'Finished Chair', bom: 'BOM-CHAIR-001', routing: 'RT-CHAIR-01', qty: 60, uom: 'PCS', invState: 'Consumed', invTone: 'neutral', totalTime: '9.5 Hours', status: 'Completed' },
      { mo: 'MO-0005', item: 'FG-004', sku: 'FG-CAB-004', desc: 'Modular Storage Cabinet', bom: 'BOM-CAB-004', routing: 'RT-CAB-04', qty: 15, uom: 'PCS', invState: 'Reserved', invTone: 'success', totalTime: '16.0 Hours', status: 'In Progress' },
      { mo: 'MO-0006', item: 'FG-003', sku: 'FG-DSK-003', desc: 'Steel Desk Frame', bom: 'BOM-DESK-003', routing: 'RT-DESK-03', qty: 30, uom: 'SET', invState: 'Consumed', invTone: 'neutral', totalTime: '8.5 Hours', status: 'Completed' }
    ];

type Order = (typeof initialOrders)[number];
type Spec = {
  bom: { level: string; code: string; desc: string; uom: string; perUnit: number; stock: number }[];
  routing: { op: string; type: string; wc: string; sendAhead: number; scrap: number; setup: number; wait: number; move: number; run: number; unit: string }[];
};
type Draft = { qty: string; status: string; bom: string; routing: string; actual: Record<number, string> };

// Sample data only. Replace with database records later.
const moDetailsStore: Record<string, Spec> = {
      'FG-001': {
        bom: [
          { level: 'L1', code: 'RM-WDN-001', desc: 'Kiln-dried Oak Frame', uom: 'PCS', perUnit: 1, stock: 150 },
          { level: 'L1', code: 'RM-BKR-005', desc: 'Molded Backrest', uom: 'PCS', perUnit: 1, stock: 80 },
          { level: 'L1', code: 'RM-SCR-012', desc: 'Steel Fastener Kit', uom: 'SET', perUnit: 1, stock: 340 }
        ],
        routing: [
          { op: '10', type: 'Work Center', wc: 'WC-CUT-01', sendAhead: 25, scrap: 2.5, setup: 0.5, wait: 0.25, move: 0.25, run: 3.5, unit: 'Hours' },
          { op: '20', type: 'Machine', wc: 'WC-ASM-02', sendAhead: 20, scrap: 1.0, setup: 0.5, wait: 0.5, move: 0.25, run: 4.5, unit: 'Hours' },
          { op: '30', type: 'QC Bench', wc: 'WC-FIN-04', sendAhead: 10, scrap: 0.5, setup: 0.25, wait: 0.25, move: 0.25, run: 1.5, unit: 'Hours' }
        ]
      },
      'FG-002': {
        bom: [
          { level: 'L1', code: 'RM-TOP-008', desc: 'Solid Oak Tabletop', uom: 'PCS', perUnit: 1, stock: 45 },
          { level: 'L1', code: 'RM-LEG-004', desc: 'Tapered Table Leg', uom: 'PCS', perUnit: 4, stock: 180 }
        ],
        routing: [
          { op: '10', type: 'Work Center', wc: 'WC-MIL-01', sendAhead: 10, scrap: 3.0, setup: 1.0, wait: 0.5, move: 0.5, run: 6.0, unit: 'Hours' },
          { op: '20', type: 'Finishing', wc: 'WC-FIN-02', sendAhead: 5, scrap: 1.5, setup: 0.5, wait: 1.0, move: 0.5, run: 4.0, unit: 'Hours' }
        ]
      },
      'FG-003': {
        bom: [
          { level: 'L2', code: 'RM-STL-019', desc: 'Cold-Rolled Steel Tube', uom: 'KG', perUnit: 12, stock: 1200 },
          { level: 'L2', code: 'RM-PWD-003', desc: 'Matte Black Powder Coat', uom: 'KG', perUnit: 1, stock: 95 }
        ],
        routing: [
          { op: '10', type: 'Welding', wc: 'WC-WLD-01', sendAhead: 15, scrap: 2.0, setup: 0.75, wait: 0.25, move: 0.25, run: 5.0, unit: 'Hours' },
          { op: '20', type: 'Coating', wc: 'WC-COT-01', sendAhead: 15, scrap: 1.0, setup: 0.5, wait: 1.5, move: 0.25, run: 3.0, unit: 'Hours' }
        ]
      },
      'FG-004': {
        bom: [
          { level: 'L1', code: 'RM-PNL-011', desc: 'Birch Side Panel', uom: 'PCS', perUnit: 2, stock: 80 },
          { level: 'L1', code: 'RM-HNG-007', desc: 'Soft-Close Hinge Set', uom: 'SET', perUnit: 4, stock: 160 }
        ],
        routing: [
          { op: '10', type: 'CNC Router', wc: 'WC-CNC-02', sendAhead: 5, scrap: 1.5, setup: 1.0, wait: 0.5, move: 0.5, run: 8.0, unit: 'Hours' },
          { op: '20', type: 'Assembly', wc: 'WC-ASM-05', sendAhead: 5, scrap: 0.5, setup: 0.5, wait: 0.5, move: 0.5, run: 4.5, unit: 'Hours' }
        ]
      }
    };

const td = "px-2.5 py-2 text-body-sm";

function downloadCsv(name: string, rows: (string | number)[][]) {
  const quote = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(quote).join(",")).join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function OrderRow({ order: o, onView }: { order: Order; onView: () => void }) {
  const cell = "px-3 py-3 text-body-sm";
  const inv = o.invTone === "error" ? "bg-light-error-container text-light-on-error-container"
    : o.invTone === "success" ? "bg-success-container text-on-success-container" : "bg-light-surface-container text-light-on-surface-variant";
  const state = o.status === "In Progress" ? "bg-light-primary-container text-light-on-primary-container"
    : o.status === "Completed" ? "bg-success-container text-on-success-container" : "bg-light-surface-container text-light-on-surface";
  return (
    <tr>
      <td className={`${cell} font-mono text-light-primary`}>{o.mo}</td>
      <td className={`${cell} font-mono`}>{o.item}<br />{o.sku}</td>
      <td className={cell}>{o.desc}</td>
      <td className={`${cell} font-mono`}>{o.bom}<br />{o.routing}</td>
      <td className={`${cell} text-right font-mono`}>{o.qty} {o.uom}</td>
      <td className={cell}><span className={`rounded-full px-2 py-0.5 ${inv}`}>{o.invState}</span></td>
      <td className={`${cell} text-right font-mono`}>{o.totalTime}</td>
      <td className={cell}><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 ${state}`}>{o.status}</span></td>
      <td className={`${cell} text-center`}>
        <button type="button" onClick={onView} aria-label={`View ${o.mo} details`} className="h-8 w-8 rounded border border-light-outline-variant text-light-primary">
          <span className="material-symbols-outlined text-[18px]">visibility</span>
        </button>
      </td>
    </tr>
  );
}

export default function ManufacturingOrdersPage() {
  const [orders, setOrders] = useState(initialOrders);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("orders");
  const [selected, setSelected] = useState<Order | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [used, setUsed] = useState<Record<string, Record<number, string>>>({});
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");

  const q = search.trim().toLowerCase();
  const rows = orders.filter((o) =>
    (status === "all" || o.status === status) &&
    [o.mo, o.item, o.sku, o.desc].some((v) => v.toLowerCase().includes(q))
  );
  const spec = moDetailsStore[selected?.item ?? "FG-001"];

  const pill = (v: string) => `px-3 py-1.5 rounded-full border text-label-md ${status === v
    ? "border-light-primary bg-light-primary text-light-on-primary" : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant"}`;
  const tabClass = (v: string) => `inline-flex items-center gap-2 px-4 py-2 rounded text-label-lg ${tab === v
    ? "bg-light-primary text-light-on-primary" : "text-light-on-surface-variant"}`;

  function view(o: Order) {
    setSelected(o);
    setDraft({ qty: String(o.qty), status: o.status, bom: o.bom, routing: o.routing, actual: used[o.mo] ?? {} });
    setEditing(false);
    setMessage("");
  }

  function save() {
    if (!selected || !draft) return;
    const qty = Number(draft.qty);
    if (!(qty >= 1)) {
      alert("Production quantity must be at least 1.");
      return;
    }
    const next = { ...selected, qty, status: draft.status, bom: draft.bom.trim() || selected.bom, routing: draft.routing.trim() || selected.routing };
    setOrders((list) => list.map((o) => (o.mo === next.mo ? next : o)));
    setUsed((all) => ({ ...all, [next.mo]: draft.actual }));
    setSelected(next);
    setEditing(false);
    setMessage(`Updated ${next.mo}. Not saved to the database yet.`);
  }

  function downloadSpec() {
    if (!selected) return;
    downloadCsv(`${selected.mo}-spec.csv`, [
      ["Component", "Description", "UoM", "Required Qty"],
      ...spec.bom.map((c) => [c.code, c.desc, c.uom, c.perUnit * selected.qty]),
      [],
      ["Op", "Type", "Work Center", "Setup", "Wait", "Move", "Run", "Unit"],
      ...spec.routing.map((r) => [r.op, r.type, r.wc, r.setup, r.wait, r.move, r.run, r.unit]),
    ]);
  }

  function exportSheet() {
    if (tab === "orders") {
      downloadCsv("manufacturing-orders.csv", [["MO", "Item", "SKU", "Description", "Qty", "UoM", "Status"],
        ...rows.map((o) => [o.mo, o.item, o.sku, o.desc, o.qty, o.uom, o.status])]);
      return;
    }
    const table = document.querySelector(tab === "bom" ? "#tabPanelBom table" : "#tabPanelRouting table");
    if (!table) return;
    downloadCsv(`${tab}.csv`, Array.from(table.querySelectorAll("tr"), (tr) => Array.from(tr.children, (c) => c.textContent?.trim() ?? "")));
  }

  return (
    <div className="bg-light-background text-light-on-background font-body antialiased">
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=Commissioner:wght@400;500;600&family=Source+Code+Pro:wght@500&display=swap" />
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" />
<div className="min-h-screen flex bg-light-surface">

    {/* Persistent Left Navigation Rail (Shell Parity) */}
    <aside className="w-60 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between p-4">
      <div className="flex flex-col gap-6">
        {/* Brand Mark */}
        <div className="flex items-center gap-2.5 px-2 py-1">
          <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">precision_manufacturing</span>
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-light-on-surface leading-tight">ForgeFlow ERP</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">Plant Operations</span>
          </div>
        </div>

        {/* Primary Module Navigation */}
        <nav aria-label="Main modules" className="flex flex-col gap-1">
          <a href="/inventory" className="flex items-center gap-3 px-3 py-2.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-100">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">inventory_2</span>
            <span className="font-label text-label-lg">Inventory &amp; Materials</span>
          </a>
          
          
          <a href="/manufacturing-orders" aria-current="page" className="flex items-center gap-3 px-3 py-2.5 rounded bg-light-primary text-light-on-primary transition-colors duration-100">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">factory</span>
            <span className="font-label text-label-lg">Manufacturing Orders</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-100">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span>
            <span className="font-label text-label-lg">Production &amp; QC</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-100">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">warehouse</span>
            <span className="font-label text-label-lg">Warehouses &amp; Bins</span>
          </a>
        </nav>
      </div>
    </aside>

    {/* Main Workspace */}
    <div className="flex-1 min-w-0 flex flex-col">

      {/* Top App Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Manufacturing Orders</h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label className="flex items-center gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant sr-only">Order Status</span>
            <select id="moStatusFilter" value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none">
              <option value="all">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Reserved">Reserved</option>
              <option value="Planned">Planned</option>
              <option value="Completed">Completed</option>
            </select>
          </label>

          <button id="exportMasterBtn" type="button" onClick={exportSheet} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
            <span className="font-label text-label-lg">Export Master</span>
          </button>

          <button
  type="button"
  onClick={() => window.location.href = "/manufacturing-orders/new"}
  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
>
  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
  <span className="font-label text-label-lg">New Order</span>
</button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 flex flex-col gap-5 min-w-0">

        {/* 4 KPI Summary Cards */}
        <section aria-label="Manufacturing order metrics" className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-stretch">
          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">Total Orders</span>
              <span className="w-6 h-6 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">factory</span>
              </span>
            </div>
            <span id="kpiTotalMos" className="font-headline text-headline-lg text-light-primary tabular-nums">{orders.length}</span>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">In Production</span>
              <span className="w-6 h-6 rounded bg-light-tertiary text-light-on-tertiary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">precision_manufacturing</span>
              </span>
            </div>
            <span id="kpiInProgress" className="font-headline text-headline-lg text-light-tertiary tabular-nums">{orders.filter((o) => o.status === "In Progress").length}</span>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">Materials Ready</span>
              <span className="w-6 h-6 rounded bg-success text-on-success flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">check_circle</span>
              </span>
            </div>
            <span id="kpiReady" className="font-headline text-headline-lg text-success tabular-nums">{orders.filter((o) => o.invTone !== "error").length}</span>
          </article>

          <article className="h-full rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">Shortages</span>
              <span className="w-6 h-6 rounded bg-light-error text-light-on-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">warning</span>
              </span>
            </div>
            <span id="kpiShortages" className="font-headline text-headline-lg text-light-error tabular-nums">{orders.filter((o) => o.invTone === "error").length}</span>
          </article>
        </section>

        {/* View Switcher Tabs: Manufacturing Orders / BOM / Routing Details */}
        <div role="tablist" aria-label="Manufacturing views" className="inline-flex items-center gap-1 p-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest self-center">
          <button type="button" role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")} className={tabClass("orders")}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">factory</span>
            <span className="font-label text-label-lg">Manufacturing Orders</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "bom"} onClick={() => setTab("bom")} className={tabClass("bom")}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">account_tree</span>
            <span className="font-label text-label-lg">BOM</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "routing"} onClick={() => setTab("routing")} className={tabClass("routing")}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">route</span>
            <span className="font-label text-label-lg">Routing Details</span>
          </button>
        </div>

        <div id="tabPanelOrders" role="tabpanel" className={tab === "orders" ? "flex flex-col gap-5" : "hidden"}>
          {/* Search & Status Filter Strip */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
          <label className="relative flex-1 min-w-64">
            <span className="sr-only">Search manufacturing orders</span>
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">search</span>
            <input id="moSearchInput" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by MO #, item number, SKU, or description..." className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none" />
          </label>

          <div className="flex items-center gap-1.5" role="group" aria-label="Quick status filters">
            <button type="button" onClick={() => setStatus("all")} className={pill("all")}>All</button>
            <button type="button" onClick={() => setStatus("In Progress")} className={pill("In Progress")}>In Progress</button>
            <button type="button" onClick={() => setStatus("Reserved")} className={pill("Reserved")}>Reserved</button>
            <button type="button" onClick={() => setStatus("Planned")} className={pill("Planned")}>Planned</button>
            <button type="button" onClick={() => setStatus("Completed")} className={pill("Completed")}>Completed</button>
          </div>
        </div>

        {/* All Manufacturing Orders Table */}
        <section className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
          <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-3">
            <h2 className="font-title text-title-md text-light-on-surface">All Manufacturing Orders</h2>
            <span id="moListCount" className="font-body text-body-sm text-light-on-surface-variant">{`${rows.length} Orders`}</span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">MO #</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Item / SKU</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Description</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">BOM / Routing</span></th>
                <th scope="col" className="px-3 py-2.5 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Prod. Qty</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Inventory State</span></th>
                <th scope="col" className="px-3 py-2.5 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Total Time</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Status</span></th>
                <th scope="col" className="px-3 py-2.5 text-center"><span className="font-label text-label-md text-light-on-surface-variant">Action</span></th>
              </tr>
            </thead>
            <tbody id="moTableBody" className="divide-y divide-light-outline-variant">
{rows.map((o) => <OrderRow key={o.mo} order={o} onView={() => view(o)} />)}
</tbody>
          </table>
        </section>

        {/* MO Details Panel (BOM Details & Routing Details + Edit / Save) */}
        {selected && draft && (
<section id="moDetailPanel" className="flex rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-5 flex-col gap-5 shadow-sm">
          <header className="flex items-center justify-between gap-4 pb-3 border-b border-light-outline-variant flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <span id="detailMoCode" className="font-mono text-mono-md px-2.5 py-1 rounded bg-light-primary text-light-on-primary">{selected.mo}</span>
              <div className="flex flex-col">
                <h2 id="detailMoTitle" className="font-title text-title-lg text-light-on-surface">{selected.desc} ({selected.item} · {selected.sku})</h2>
                <span id="detailMoSub" className="font-body text-body-sm text-light-on-surface-variant">{selected.bom} · {selected.routing} · {selected.qty} {selected.uom}</span>
              </div>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close MO details" className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-100">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              <span className="font-label text-label-sm">Close</span>
            </button>
          </header>

          {/* Editable Order Summary Fields */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Production Quantity</span>
              <input id="detailProdQty" type="number" min="1" disabled={!editing} value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low disabled:opacity-75 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Order Status</span>
              <select id="detailStatus" disabled={!editing} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low disabled:opacity-75 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none">
                <option value="Planned">Planned</option>
                <option value="Reserved">Reserved</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">BOM Number</span>
              <input id="detailBomNo" type="text" disabled={!editing} value={draft.bom} onChange={(e) => setDraft({ ...draft, bom: e.target.value })} className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low disabled:opacity-75 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Routing Number</span>
              <input id="detailRoutingNo" type="text" disabled={!editing} value={draft.routing} onChange={(e) => setDraft({ ...draft, routing: e.target.value })} className="w-full px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low disabled:opacity-75 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none" />
            </label>
          </div>

          {/* BOM Details Table */}
          <div className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
            <div className="px-4 py-2.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">account_tree</span>
              <h3 className="font-title text-title-md text-light-on-surface">BOM Details</h3>
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-3 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Level</span></th>
                  <th scope="col" className="px-3 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Component</span></th>
                  <th scope="col" className="px-3 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Description</span></th>
                  <th scope="col" className="px-3 py-2"><span className="font-label text-label-md text-light-on-surface-variant">UoM</span></th>
                  <th scope="col" className="px-3 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Req. Qty</span></th>
                  <th scope="col" className="px-3 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Actual Used</span></th>
                  <th scope="col" className="px-3 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Available State</span></th>
                </tr>
              </thead>
              <tbody id="detailBomBody" className="divide-y divide-light-outline-variant">
{spec.bom.map((c, idx) => {
  const need = (Number(draft.qty) || 0) * c.perUnit;
  const ok = c.stock >= need;
  return (
    <tr key={c.code}>
      <td className={td}>{c.level}</td>
      <td className={`${td} text-light-primary`}>{c.code}</td>
      <td className={td}>{c.desc}</td>
      <td className={td}>{c.uom}</td>
      <td className={`${td} text-right`}>{need}</td>
      <td className={`${td} text-right`}>
        <input type="number" min="0" aria-label={`Actual used ${c.code}`} disabled={!editing} value={draft.actual[idx] ?? String(need)}
          onChange={(e) => setDraft({ ...draft, actual: { ...draft.actual, [idx]: e.target.value } })}
          className="w-20 rounded border border-light-outline-variant px-2 py-1 text-right" />
      </td>
      <td className={td}>
        <span className={`rounded-full px-2 py-0.5 ${ok ? "bg-success-container text-on-success-container" : "bg-light-error-container text-light-on-error-container"}`}>
          {c.stock} {c.uom} · {ok ? "Sufficient" : `Short ${need - c.stock}`}
        </span>
      </td>
    </tr>
  );
})}
</tbody>
            </table>
          </div>

          {/* Routing Details Table */}
          <div className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
            <div className="px-4 py-2.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">route</span>
              <h3 className="font-title text-title-md text-light-on-surface">Routing Details</h3>
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-2.5 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Op #</span></th>
                  <th scope="col" className="px-2.5 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Type / WC #</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Send-Ahead</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Scrap %</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Setup</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Wait</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Move</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Run</span></th>
                  <th scope="col" className="px-2.5 py-2 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Total</span></th>
                  <th scope="col" className="px-2.5 py-2"><span className="font-label text-label-md text-light-on-surface-variant">Unit</span></th>
                </tr>
              </thead>
              <tbody id="detailRoutingBody" className="divide-y divide-light-outline-variant">
{spec.routing.map((r) => (
  <tr key={r.op}>
    <td className={`${td} text-light-primary`}>{r.op}</td>
    <td className={td}>{r.type}<br />{r.wc}</td>
    {[r.sendAhead, `${r.scrap}%`, r.setup, r.wait, r.move, r.run, Number((r.setup + r.wait + r.move + r.run).toFixed(2))].map((v, i) => (
      <td key={i} className={`${td} text-right`}>{v}</td>
    ))}
    <td className={td}>{r.unit}</td>
  </tr>
))}
</tbody>
            </table>
          </div>

          <div hidden={!message} className="rounded border border-success bg-success-container text-on-success-container px-3 py-2 items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
            <span id="detailSaveFeedbackText" className="font-body text-body-sm">{message}</span>
          </div>

          {/* Edit, Save & Download Spec Footer */}
          <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              
              <button id="detailDownloadSpecBtn" type="button" onClick={downloadSpec} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                <span className="font-label text-label-lg">Download Spec (CSV)</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button id="detailEditBtn" type="button" onClick={() => { setEditing(true); setMessage(""); }} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-100">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                <span className="font-label text-label-lg">Edit</span>
              </button>
              <button id="detailSaveBtn" type="button" onClick={save} disabled={!editing} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-100">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">save</span>
                <span className="font-label text-label-lg">Save</span>
              </button>
            </div>
          </footer>
        </section>
)}
        </div>

        {/* Master of BOMs Tab Panel */}
        <section id="tabPanelBom" role="tabpanel" className={tab === "bom" ? "w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden" : "hidden"}>
          <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">account_tree</span>
              <h2 className="font-title text-title-md text-light-on-surface">Master of Bill of Materials (BOM)</h2>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">9 Component Lines · 4 BOMs</span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">BOM #</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Finished Item</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Level</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Component</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Description</span></th>
                <th scope="col" className="px-3 py-2.5 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Qty / Unit</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Status</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-CHAIR-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-001 · Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-WDN-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Kiln-dried Oak Frame</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">1 PCS</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-CHAIR-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-001 · Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-BKR-005</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Molded Backrest</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">1 PCS</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-CHAIR-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-001 · Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-SCR-012</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Steel Fastener Kit</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">1 SET</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-TABLE-002</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-002 · Oak Dining Table</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-TOP-008</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Solid Oak Tabletop</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">1 PCS</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-TABLE-002</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-002 · Oak Dining Table</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-LEG-004</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Tapered Table Leg</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">4 PCS</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-DESK-003</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-003 · Steel Desk Frame</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L2</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-STL-019</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Cold-Rolled Steel Tube</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">12 KG</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-DESK-003</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-003 · Steel Desk Frame</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L2</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-PWD-003</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Matte Black Powder Coat</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">1 KG</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-CAB-004</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-004 · Modular Storage Cabinet</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-PNL-011</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Birch Side Panel</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">2 PCS</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">BOM-CAB-004</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">FG-004 · Modular Storage Cabinet</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface-variant">L1</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">RM-HNG-007</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Soft-Close Hinge Set</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-on-surface">4 SET</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"><span className="font-label text-label-sm">Active</span></span></td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Master of Routing Details Tab Panel */}
        <section id="tabPanelRouting" role="tabpanel" className={tab === "routing" ? "w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden" : "hidden"}>
          <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">route</span>
              <h2 className="font-title text-title-md text-light-on-surface">Master of Routing Details</h2>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">9 Operation Lines · 4 Routings</span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Routing #</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Item No.</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Item Description</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Op #</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Type</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Work Center #</span></th>
                <th scope="col" className="px-3 py-2.5 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Scrap %</span></th>
                <th scope="col" className="px-3 py-2.5 text-right"><span className="font-label text-label-md text-light-on-surface-variant">Total Time</span></th>
                <th scope="col" className="px-3 py-2.5"><span className="font-label text-label-md text-light-on-surface-variant">Time Unit</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-CHAIR-01</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">10</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Work Center</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-CUT-01</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">2.5%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">4.5</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-CHAIR-01</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">20</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Machine</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-ASM-02</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">1.0%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">5.75</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-CHAIR-01</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-001</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Finished Chair</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">30</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">QC Bench</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-FIN-04</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">0.5%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">2.25</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-TABLE-02</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-002</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Oak Dining Table</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">10</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Work Center</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-MIL-01</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">3.0%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">8.0</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-TABLE-02</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-002</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Oak Dining Table</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">20</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Finishing</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-FIN-02</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">1.5%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">6.0</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-DESK-03</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-003</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Steel Desk Frame</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">10</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Welding</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-WLD-01</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">2.0%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">6.25</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-DESK-03</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-003</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Steel Desk Frame</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">20</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Coating</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-COT-01</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">1.0%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">5.25</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-CAB-04</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-004</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Modular Storage Cabinet</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">10</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">CNC Router</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-CNC-02</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">1.5%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">10.0</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
              <tr>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-secondary">RT-CAB-04</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">FG-004</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-md text-light-on-surface">Modular Storage Cabinet</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-on-surface">20</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface">Assembly</span></td>
                <td className="px-3 py-3"><span className="font-mono text-mono-sm text-light-primary">WC-ASM-05</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-sm text-light-on-surface-variant">0.5%</span></td>
                <td className="px-3 py-3 text-right tabular-nums"><span className="font-mono text-mono-md text-light-primary">6.0</span></td>
                <td className="px-3 py-3"><span className="font-body text-body-sm text-light-on-surface-variant">Hours</span></td>
              </tr>
            </tbody>
          </table>
        </section>

      </main>
    </div>
  </div>
    </div>
  );
}