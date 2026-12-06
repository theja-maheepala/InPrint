"use client";

import { FormEvent, useState } from "react";

const INITIAL = {
  sku: "", barcode: "", name: "", type: "Raw Material", uom: "PCS",
  supplier: "Apex Steel Corp.", price: "", warehouse: "Raw Material Warehouse",
  bin: "Rack A-01", owner: "Company Owned", qty: "100",
};

const input =
  "w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary";
const label = "font-label text-label-md text-light-on-surface";

const navBase = "flex items-center gap-3 rounded px-3 py-2.5 transition-colors duration-100";

function NavLink({ href, icon, text }: { href: string; icon: string; text: string }) {
  return (
    <a href={href} className={`${navBase} text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface`}>
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
      <span className="font-label text-label-lg">{text}</span>
    </a>
  );
}

export default function RegisterMaterialPage() {
  const [form, setForm] = useState(INITIAL);
  const [feedback, setFeedback] = useState("");

  const set = (key: keyof typeof INITIAL) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const sku = form.sku.trim().toUpperCase();
    const owner = form.owner.trim() || "Company Owned";
    // Sample only. Replace with a database/API call later.
    setFeedback(
      `Registered ${form.name.trim()} (${sku}) owned by ${owner} with ${Number(form.qty || 0).toLocaleString("en-US")} ${form.uom} in ${form.bin}. Not saved to the database yet.`
    );
    setForm(INITIAL);
  }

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
              <a href="/inventory" aria-current="page" className={`${navBase} bg-light-primary text-light-on-primary`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">inventory_2</span>
                <span className="font-label text-label-lg">Inventory &amp; Materials</span>
              </a>
              <NavLink href="#" icon="account_tree" text="Bill of Materials" />
              <NavLink href="#" icon="route" text="Routings & Centres" />
              <NavLink href="/manufacturing-orders" icon="factory" text="Manufacturing Orders" />
              <NavLink href="/production-qc" icon="verified" text="Production & QC" />
              <NavLink href="#" icon="warehouse" text="Warehouses & Bins" />
            </nav>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 p-6">
            {/* Contextual Back Bar */}
            <div className="flex items-center justify-between gap-4">
              <a
                href="/inventory"
                className="inline-flex items-center gap-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-light-on-surface transition-colors duration-100 hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
                <span className="font-label text-label-md">Inventory &amp; Materials</span>
              </a>
            </div>

            <section>
              <form onSubmit={submit} className="flex flex-col gap-5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm">
                <header className="flex items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
                  <div className="flex flex-col gap-0.5">
                    <h1 className="font-headline text-headline-lg text-light-on-surface">Register Material</h1>
                    <p className="font-body text-body-sm text-light-on-surface-variant">Add to Product Master and assign initial warehouse bin</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-light-surface-container px-3 py-1 text-light-on-surface-variant">
                    <span className="font-label text-label-md">New Entry</span>
                  </span>
                </header>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* Step 1 */}
                  <div className="flex flex-col gap-3.5">
                    <span className="font-label text-label-md text-light-primary">1. Product Master Details</span>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className={label}>Product Code</span>
                        <input value={form.sku} onChange={set("sku")} type="text" required placeholder="RM-PLS-008" className={`${input} font-mono text-mono-md`} />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className={label}>Barcode</span>
                        <input value={form.barcode} onChange={set("barcode")} type="text" placeholder="89012345008" className={`${input} font-mono text-mono-md`} />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className={label}>Product Name</span>
                      <input value={form.name} onChange={set("name")} type="text" required placeholder="e.g. Oak Armrest Pair" className={`${input} font-body text-body-md`} />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className={label}>Product Type</span>
                        <select value={form.type} onChange={set("type")} className={`${input} font-body text-body-md`}>
                          <option value="Raw Material">Raw Material</option>
                          <option value="Component">Component</option>
                          <option value="Finished Good">Finished Good</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className={label}>Unit (UoM)</span>
                        <select value={form.uom} onChange={set("uom")} className={`${input} font-body text-body-md`}>
                          <option value="PCS">Pieces (PCS)</option>
                          <option value="KG">Kilograms (KG)</option>
                          <option value="G">Grams (G)</option>
                          <option value="L">Litres (L)</option>
                          <option value="M">Metres (M)</option>
                          <option value="BOX">Boxes</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className={label}>Primary Supplier</span>
                        <select value={form.supplier} onChange={set("supplier")} className={`${input} font-body text-body-md`}>
                          <option value="Apex Steel Corp.">Apex Steel Corp.</option>
                          <option value="Nordic Timber Co.">Nordic Timber Co.</option>
                          <option value="VoltDrive Motors">VoltDrive Motors</option>
                          <option value="ChemBond Adhesives">ChemBond Adhesives</option>
                          <option value="Internal Production">Internal Production</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className={label}>Purchase Price (LKR)</span>
                        <input value={form.price} onChange={set("price")} type="number" step="0.01" min="0" required placeholder="14.50" className={`${input} font-mono text-mono-md tabular-nums`} />
                      </label>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex flex-col gap-3.5 lg:border-l lg:border-light-outline-variant lg:pl-6">
                    <span className="font-label text-label-md text-light-primary">2. Warehouse &amp; Initial Balance</span>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className={label}>Warehouse</span>
                        <select value={form.warehouse} onChange={set("warehouse")} className={`${input} font-body text-body-md`}>
                          <option value="Raw Material Warehouse">Raw Material WH</option>
                          <option value="Finished Goods Warehouse">Finished Goods WH</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className={label}>Storage Location</span>
                        <select value={form.bin} onChange={set("bin")} className={`${input} font-body text-body-md`}>
                          <option value="Rack A-01">Rack A-01</option>
                          <option value="Rack A-04">Rack A-04</option>
                          <option value="Rack B-02">Rack B-02</option>
                          <option value="Shelf C-12">Shelf C-12</option>
                          <option value="Zone FG-01">Zone FG-01</option>
                        </select>
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className={label}>Stock Owner</span>
                      <input value={form.owner} onChange={set("owner")} type="text" required className={`${input} font-body text-body-md`} />
                    </label>

                    <div className="grid grid-cols-2 items-end gap-3">
                      <label className="flex flex-col gap-1">
                        <span className={label}>Initial On-Hand Qty</span>
                        <input value={form.qty} onChange={set("qty")} type="number" min="0" required className={`${input} font-mono text-mono-md tabular-nums`} />
                      </label>
                      <div className="flex flex-col rounded border border-success bg-success-container px-3 py-2">
                        <span className="font-label text-label-sm text-on-success-container">Available Preview</span>
                        <span className="font-mono text-mono-md tabular-nums text-on-success-container">
                          {Number(form.qty || 0).toLocaleString("en-US")} {form.uom}
                        </span>
                      </div>
                    </div>

                    {feedback && (
                      <div role="status" className="flex items-center gap-2 rounded border border-success bg-success-container px-3 py-2 text-on-success-container">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                        <span className="font-body text-body-sm">{feedback}</span>
                      </div>
                    )}

                    <footer className="mt-auto flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => { setForm(INITIAL); setFeedback(""); }}
                        className="inline-flex items-center justify-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 text-light-on-surface transition-colors duration-100 hover:bg-light-surface-container-low"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">restart_alt</span>
                        <span className="font-label text-label-lg">Reset</span>
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center rounded bg-light-primary px-5 py-2 text-light-on-primary transition-colors duration-100 hover:bg-light-primary-container"
                      >
                        <span className="font-label text-label-lg">Register Material</span>
                      </button>
                    </footer>
                  </div>
                </div>
              </form>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}