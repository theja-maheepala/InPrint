# Inventory and warehouse management

Open **Inventory** in the sidebar, or `/inventory/manage/overview`. The original material register remains available to users with valuation permission because it displays costs. Its stock quantities are read-only; receipts and approved counts use the movement ledger.

## Setup and migrations

Use the project's PostgreSQL 18 service and the existing authentication setup. Set `DATABASE_URL` and `SESSION_SECRET` in `.env`, seed an administrator, then run:

```sh
npm ci
npx --no-install prisma db migrate --yes
npm run inventory:init
npm run dev
```

`inventory:init` runs once, in one transaction, under the inventory writer lock. It creates default stock, input, quality, output, vendor, customer, production, inventory-loss and transit locations. Existing product quantities become completed opening adjustments and remaining stock cost layers. Existing manufacturing allocations become reservations. Products without a category receive the General inventory category.

Legacy warehouse labels without a matching warehouse record are preserved in separate imported warehouses. Their address/company/contact configuration must be reviewed; the initializer does not invent those details. Initialization stops and rolls back if a stock balance cannot be migrated safely. Re-running the initializer after completion makes no stock changes.

Do not change the Prisma contract directly in production. Keep the generated JSON/types and migration packages together, apply the migrations, and run the initializer before deploying code that uses the ledger.

## Stock operations

1. Create goods products, categories, units, warehouses and locations. Services cannot appear in stock movements. Each variant is a separate product identity with its own SKU, barcode, attributes and balances.
2. Create a receipt, transfer, delivery, adjustment, scrap or dropship draft. Choose product lines, locations, planned/processed quantities and tracking identities. Quantities are stored in the product's inventory UoM; compatible alternate units are converted before posting.
3. Confirm the draft. Confirmation records expected incoming/outgoing stock without changing on-hand balances. Drafts can be edited. Cancel eligible operations or reset a cancelled operation to draft.
4. Reserve confirmed outgoing stock when required. A reservation reduces free stock without changing on-hand quantity. Cancelling its operation releases it.
5. Validate to post movements and balances atomically. Insufficient free stock, duplicate serials, archived references, incompatible locations, expired lots and invalid precision prevent posting. Retrying validation does not post a second time.
6. Partial processed quantities create a separate draft backorder for the outstanding quantity. A completed operation is immutable; use its linked return operation for reversal.

A stock count is created from **Stock overview → Count**. The system records the original system quantity and counted quantity. It requires confirmation, separate adjustment approval, and validation. If stock changed since counting, validation rejects the stale count. Cancel it and count again.

Use **Stock overview → Pack / unpack** to record package-content movements. Transfers move a package's complete contents together. Unpack first if it must be split. Company-owned stock contributes to valuation; supplier-owned consignment stock remains separately identifiable and is excluded from company valuation. Dropship movements go directly from vendor to customer locations.

Inventory writes use one PostgreSQL transaction and a database advisory lock, shared across the new inventory services and legacy/manufacturing adapters. Product on-hand/reserved fields are compatibility summaries of internal/transit quants, rather than editable sources of stock.

## Manufacturing

Manufacturing orders snapshot BOM and routing requirements. Reserving, changing or deleting an eligible order updates its reservations atomically. Completion consumes actual components through stock movements, receives finished goods into the selected destination, records lot/serial references, and creates the production record in the same transaction. A failed completion rolls everything back. Completed orders cannot be reset or deleted.

Select a destination location before completion. Lot-tracked output needs a selected lot; serial output needs one unique serial per produced unit. FIFO/FEFO selection applies to available manufacturing components. Expired components are excluded.

## Replenishment and warehouse routes

Reorder rules use location forecast, minimum, maximum and order multiple. Open proposals are deduplicated. Procurement generation creates a referenced receipt for Buy, a production order from an active BOM/routing for Manufacture, or an internal transfer from available stock in another warehouse of the same company. Generated operations still need their normal confirmation/validation steps.

Push rules generate the next confirmed movement after an eligible receipt, transfer or production receipt. Invalid circular routes and ambiguous matching push rules are rejected. Batch, wave and cluster records group operations for atomic batch validation; specialized picking optimization is not implemented.

For scheduled proposal generation, the host can run:

```sh
npm run inventory:replenish
```

This creates proposals only. Install the command in the deployment's scheduler if automatic replenishment is required; this change does not install a machine-wide cron job.

## Tracking, labels and reports

Lots and serials have manufacture, expiration, best-before, removal and alert dates. Generate serial identities from the Lots / serials screen, then receive them as individual units. Expiration views can stage a scrap draft.

Barcode input supports keyboard-wedge scanners, registered product/SKU, location, lot/serial, package and operation references. GS1 input supports AI 01 (GTIN), 10 (lot), 17 (expiration), and 21 (serial), with group separators for variable-length fields. Other GS1 identifiers and camera-scanning UI are not implemented. Product, location, package and lot details provide printable Code 128 labels.

Listings provide database search, applicable filters, global grouping/sorting and 25-row pagination. CSV and Excel SpreadsheetML exports contain up to 10,000 filtered rows; Excel output is `.xml`, not `.xlsx`. Use Print / PDF for browser-generated PDFs. Product image uploads accept PNG/JPEG/WebP up to 5 MB and are stored privately under `data/inventory-images`; mount persistent storage for that directory in deployment.

The dashboard shows current stock/availability, pending operations, shortages, warehouse quantities, category value, top products, low stock and movement trends. Warehouse, company, category and movement-period filters are available. Date filters affect movement trends; balances remain current. Valuation is a product-level cost pool, so value charts are shown for the all-warehouse view rather than suggesting an exact warehouse cost allocation.

Reports include stock, forecasts, warehouse/location balances, movements, valuation history, traceability, replenishment, adjustments, count accuracy, scrap, expiration and consumption. Additional management reports define dead stock as no delivery/consumption in 90 days; slow moving as positive 90-day usage below 10% of current stock; scrap rate as the scrap share of outbound quantities; and turnover as 90-day delivery costs divided by average opening/closing inventory value. These definitions are explicit report defaults, not configurable demand-planning rules.

## Costing and external module integration

FIFO consumes remaining incoming cost layers in order. AVCO maintains a weighted average across remaining layers. Standard Cost uses configured cost and records revaluation entries when it changes. Landed costs allocate by equal share, quantity, current cost, weight or volume; the final allocation reconciles rounding. Apply landed costs before affected stock is consumed. Previously consumed layers require a separate accounting adjustment.

Posting creates durable integration outbox records for Purchasing, Sales, Quality, Manufacturing and automated Accounting, as applicable. `dispatchInventoryEvents` accepts host-owned handlers and marks an event processed only after its handler succeeds. Handlers must deduplicate by the supplied reference because delivery is at least once. The surrounding application owns provider clients, credentials and scheduling.

Purchasing, Sales, Quality and Accounting consumers are not supplied by this repository. Events remain pending until those modules register handlers. This implementation does not send purchase orders, post journals into an external accounting service, or perform quality inspections. Automatic valuation is therefore staged for integration, not a live accounting connection.

## Permissions and operational boundaries

System roles include inventory/warehouse managers, warehouse operators, procurement, production, quality, finance and management, alongside the existing administrator/user roles. Permissions separately control viewing, master management, confirmation, validation, adjustment approval, valuation, exports, configuration and archiving. Server pages/actions enforce permissions as well as hiding unavailable controls. Inventory audit events persist actor, timestamp, record reference, action and before/after values alongside the operation transaction. Financial values are removed from inventory responses for users without valuation permission.

The existing authentication and role model is application-wide. Company names and filters are supported; company-membership isolation, company-specific product costing/currencies and independent legal-entity accounting are not implemented. Do not deploy this as an isolated multi-tenant service without adding that policy. Supplier/customer entries are partner references in operations, pending integration with their owning modules.

Negative usable stock is prevented. Expiration defaults to Restrict. Route rules, tolerance percentages, removal strategy and currency are configured in Inventory settings. Currency changes are blocked after valuation layers exist. Capacity checks require compatible inventory/capacity units; mixed-dimension capacity planning is outside this implementation.

## Backup and recovery

```sh
npm run database:backup
npm run database:restore -- /absolute/path/backup.dump --confirm-restore
```

Backup requires a compatible `pg_dump`. It writes a custom-format dump to `BACKUP_DIR`, restricts file permissions, and retains matching backup files for `BACKUP_RETENTION_DAYS`. Run it through the deployment scheduler and maintain an off-machine copy. Restore requires `pg_restore` and the explicit confirmation flag, and replaces the database selected by `DATABASE_URL` in a single restore transaction. Test recovery against a separate database before setting recovery objectives. No backup schedule, production restore, retention policy or recovery-time guarantee is activated automatically.

## Verification

```sh
npx --no-install tsc --noEmit
npm run test:inventory
npm run lint
npm run build
```

The inventory suite exercises real PostgreSQL inside a rolled-back transaction: product/SKU validation, warehouses/default locations, receipts, transfers, deliveries, reservations, approved adjustments, scrap, replenishment, lots/serials, manufacturing, FIFO/AVCO, archives, role grants, returns, partial receipts, landed costs, package contents, stale counts, push routes, integration outbox, writer exclusion, exports, all report queries and stock/movement reconciliation. It needs an existing administrator. PostgreSQL sequences can advance during rolled-back tests; no fixture records remain.

Repository-wide lint has existing errors in generated Prisma declarations and older components. New inventory sources are checked separately. Production build verification in this execution environment encountered a Turbopack CSS-loader subprocess panic when local port binding was denied; development-browser checks and database tests do not establish that the production build passes. High-volume load tests, physical scanner/label-printer testing, off-machine backup recovery, external integration consumers and end-user UAT remain deployment acceptance work.
