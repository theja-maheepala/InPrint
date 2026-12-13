# Manufacturing workspace

Open `/manufacturing/manage/overview` from the Manufacturing sidebar link. This workspace uses the same PostgreSQL stock ledger as inventory. Legacy manufacturing orders remain available at `/manufacturing-orders`; the legacy adapter rejects edits and deletion of controlled orders.

## Installation and migration

1. Back up the database and private `data/` directory using the existing inventory backup procedure.
2. Install locked dependencies with `npm ci`, configure `.env`, and create an administrator if needed.
3. Run `npm run contract:emit`, review migration packages, then `npx prisma db migrate --yes`. The manufacturing migrations are `20261213T1102_manufacturing_management` and `20261213T1126_manufacturing_quality_sampling`; it adds models and nullable links without assigning legacy BOMs, routings or work centers to a guessed company. Legacy order creation timestamps are backfilled to the Unix epoch because historical creation dates are unavailable.
4. Run `npm run inventory:init` if inventory has not been initialized, then `npm run manufacturing:init` (also available as Initialize warehouse companies in the overview). The manufacturing initializer links warehouses to companies by existing company name, creates default working calendars, enables manufacturing for finished/semi-finished products, and gives unnumbered legacy work centers codes. It is safe to repeat.
5. Configure company membership and permissions. Assign legacy work centers to an explicit company and calendar. Adopt a legacy BOM/routing into a new draft revision, review its lines and operation durations, and approve it. Legacy routing hours become minutes during adoption.
6. Run `npm run test:manufacturing` and `npm run test:inventory`. Tests use the configured PostgreSQL database and roll back their fixtures. Never point test commands at an unrelated database.
7. Run the existing deployment build and application start procedure. Persist `data/production-documents` alongside inventory images. The application process requires write access to that directory; documents must not be served as a public static folder.

The current development session applied the manufacturing migration and initialized warehouse/company links. Production deployment, backup recovery, user acceptance and performance testing are separate environment-specific checks.

## Architecture and data flow

Next.js server components load company-scoped lists and safe lookup labels. Client forms call authenticated server actions. The server constructs an actor from the current session and persisted role permissions; it never accepts client-provided grants. Domain services repeat permission, company, assignment and state checks before writing.

All inventory and manufacturing mutations share the existing PostgreSQL transaction and advisory lock. A failure rolls back reservations, movements, valuation, output and audit history together. Nested manufacturing calls participate in the enclosing transaction. This protects the ledger from competing allocations in a single application database; the global writer lock deliberately serializes stock mutations.

```mermaid
erDiagram
  ProductionCompany ||--o{ ProductionMembership : grants
  ProductionCompany ||--o{ Warehouse : owns
  Product ||--o{ BomHeader : defines
  BomHeader ||--o{ BomLine : components
  BomHeader ||--o{ BomByproduct : outputs
  BomHeader o|--o{ BomLine : child_bom
  RoutingHeader ||--o{ RoutingOperation : operations
  WorkCenter ||--o{ RoutingOperation : performs
  ProductionCalendar ||--o{ WorkCenter : working_time
  ManufacturingOrder ||--o{ MoMaterialLine : snapshot_materials
  ManufacturingOrder ||--o{ ProductionWorkOrder : executes
  ProductionWorkOrder ||--o{ ProductionTimeLog : tracks
  ProductionWorkOrder ||--o{ ProductionScheduleSlot : reserves_capacity
  ManufacturingOrder ||--o{ ProductionRecord : batches
  ProductionRecord ||--o{ ProductionConsumption : consumes
  ProductionRecord ||--o{ ProductionOutput : produces
  ProductionOutput }o--|| StockMove : holds_and_releases
  ManufacturingOrder ||--o{ ProductionQualityCheck : inspects
  ProductionQualityCheck ||--o{ ProductionQualityAlert : failures
  ProductionEquipment ||--o{ ProductionMaintenance : serviced
  ManufacturingOrder ||--o{ ProductionSubcontract : outsources
```

Each MO copies approved BOM and routing revisions into immutable snapshot headers, flattened material requirements, operation records and a source snapshot. Explicit child BOM links are exploded recursively; missing, inactive, ineffective and circular structures are rejected. Root by-products and their cost shares are frozen. Revisions and ECO implementation change future production, while backorders copy the original snapshot even if its source revision has since been superseded.

Quantities for MO input and production records use the product's inventory UoM. BOM lines may use compatible alternative units. Routing processing/setup/cleanup values use **minutes**; the legacy operation compatibility table stores **hours**. Timestamps are stored as instants; local date/time inputs and workspace displays use Asia/Colombo. Calendar scheduling uses each calendar's configured timezone, working weekdays, daily hours and holiday dates.

## Operator manual

### Configure masters

Use Inventory product configuration to set inventory UoM, tracking, manufacturing, subcontracting and component eligibility. Create company memberships before assigning non-administrative users. Set up calendars, equipment and work centers with capacity, efficiency, rates and alternatives. Work-center rates are visible and editable only with manufacturing cost permission.

Create a BOM draft with positive component quantities, optional approved child BOMs, scrap allowances and root by-products. Set the output quantity/UoM, consumption policy and effective dates. By-product cost allocation must total at most 100 percent. Create a matching product routing with operation sequence, work center, processing/setup/cleanup minutes, dependencies, instructions and optional worksheet/mandatory inspection. Dependencies may refer to any existing sequence; cycles are rejected. Approve each revision with a separate approval permission. References and product versions must be unique within a company for new records. Approved contents cannot be overwritten; create a revision or archive them.

### Execute an order

1. Create a draft order from an approved effective BOM and matching approved routing. Choose the responsible operator, material source, production, finished-goods and scrap locations within one company. The workspace creates a separate non-usable production quality-hold location automatically. Draft quantity/responsible/schedule details can be updated before confirmation.
2. Confirm the order. This generates work orders and applicable inspections, reserves available materials and records shortage notifications. Resolve shortages before starting. Capacity planning places operations into working calendar windows, splits long jobs over days, respects dependencies, maintenance blocks and parallel capacity, and can choose configured alternative centers. Rescheduling is available before execution.
3. Start production, then start/pause/resume each work order. Only its assigned operator (or a user with assignment override) may operate it. Dependencies and live center capacity are checked. Completion records processed and rejected quantities; required operation inspections must pass. Timers count productive intervals and exclude pauses.
4. Record component scrap before output, with a reason. The movement removes real stock and its valuation is included in batch material cost. Replace material shortages before proceeding.
5. Complete the routing, then record one or more partial production batches. The batch reference prevents duplicate submissions. Enter actual component consumption, accepted/rejected totals, root by-products and output lots/serials. Batch totals and output lines must reconcile; total output cannot exceed processed work or the MO tolerance. Strict consumption must exactly match scaled BOM quantities; Allowed may consume less but not more; Flexible records actual component use. All consumed products must belong to the frozen BOM.
6. Output remains on a Production-type quality-hold location and is excluded from usable stock and valuation layers. Resolve inspections and quality alerts. Failed checks are immutable; reinspection creates a linked new result. Measurement limits determine pass/fail; checklist and photograph checks validate their required evidence.
7. Release inspected output from Production records. Accepted goods enter usable stock and valuation; rejected goods move from hold to loss. Generic inventory movements cannot bypass this hold. Complete output moves the MO to To Close. Close a complete order, or explicitly close and create a backorder for unproduced accepted quantity. Cancellation is allowed only before any production record exists. Done orders remain immutable.

### Quality, maintenance, engineering and subcontracting

Quality points apply by company/product/category and optional operation/work center. MO confirmation snapshots completion/during-manufacturing controls; work-order controls snapshot operation requirements. On Receipt controls are generated for each finished-goods batch before release. Random Sampling selects batches using the configured percentage and records each selection decision in the audit trail. A mandatory gate fails until the latest inspection in each reinspection chain passes. Resolving an alert records corrective action but does not override a failed inspection.

Maintenance requests identify equipment, technician, dates and optional center. Starting maintenance makes the equipment/center unavailable and pauses running work orders while retaining productive time. Repair records resolution and elapsed downtime and restores availability when no other request remains active. Scrapping makes the equipment and center unavailable. Due-equipment and overdue-order notifications are refreshed when the overview/notification page loads.

An ECO moves Draft → Submitted → Under Review → Approved/Rejected → Implemented. Approval/implementation require approval permission; the effective date and approved proposed revisions are checked. Implementation supersedes old master revisions while retaining existing order snapshots.

Subcontracting uses a dedicated company-owned Transit location for material at the supplier. Enable subcontracting on the product. Confirm an MO, create its subcontract record, then send components. The ledger transfers and reserves component quantities at the supplier location. Internal staff record the supplier's work and production using the same execution/quality workflow. The service cost is included in batch costing; inspected receipts update the subcontract status. Supplier invoices and payments remain outside manufacturing.

### Planning, documents and reports

MPS records demand and stock targets for a period. Suggestions use available company stock, open production, planned replenishment and the greater of forecast/actual demand. Creating a suggested draft order is idempotent per demand period; quantities and dates come from the suggestion.

Documents accept validated PNG/JPEG/PDF/text files up to 10 MB and are downloaded through authenticated, company-scoped routes. Attach a document to an MO or use its reference as a routing worksheet or quality photograph.

All lists support search, company/status/date filters and pagination. Reports cover orders, production, work orders, available stock, consumption, shortages, scrap, inspections, center time, actual cost, standard-cost variance, downtime, output-to-movement traceability, delays and finished stock. Exports use the same server-side scope and financial redaction as the list. CSV and Excel-compatible XML downloads are available (maximum 10,000 rows per export). Print/PDF uses the browser print dialog for the displayed view.

## Costing

The component ledger's outgoing valuation supplies actual material cost (including component scrap). Work orders freeze center/labor/machine hourly rates and productive time. Once routing is complete, time cost and configured order overhead/subcontract budgets are apportioned across processed quantities and frozen on each batch. Root by-product shares distribute total cost; the primary product receives the remainder. Rejected output retains its share as manufacturing waste. Incoming valuation still obeys each product category's Standard Cost, FIFO or AVCO policy; actual manufacturing cost and standard valuation can therefore differ. Variance reports compare actual batch costs to product standard cost.

## Permissions

All manufacturing roles need company membership unless they have `manufacturing.company_all`. This permission is restricted to administrators by default.

| Permission                 | Server-enforced capability                                                       |
| -------------------------- | -------------------------------------------------------------------------------- |
| manufacturing.view         | Workspace lists, safe details and documents within company scope                 |
| manufacturing.manage       | Draft orders and material reservations                                           |
| manufacturing.configure    | BOM/routing/work-center/calendar/configuration changes and revisions             |
| manufacturing.approve      | Approved master revisions and engineering approvals                              |
| manufacturing.confirm      | MO confirmation                                                                  |
| manufacturing.plan         | Capacity planning, MPS generation                                                |
| manufacturing.execute      | Assigned shop-floor work, component scrap and batch recording                    |
| manufacturing.validate     | Inspected output release and MO closure/backorders                               |
| manufacturing.cancel       | Cancel unproduced orders                                                         |
| manufacturing.quality      | Control points, inspections, reinspections and corrective actions                |
| manufacturing.maintenance  | Assigned maintenance execution                                                   |
| manufacturing.plm          | ECO submission and review                                                        |
| manufacturing.subcontract  | Outsourcing records and component sending                                        |
| manufacturing.cost         | Financial fields and cost reports; absence strips costs from server responses    |
| manufacturing.export       | Scoped report downloads                                                          |
| manufacturing.assigned_all | Operate across assignments within authorized companies; view manufacturing audit |
| manufacturing.company_all  | Cross-company administration and legacy adoption                                 |
| users.manage               | Maintain company memberships                                                     |

Default role additions: Manufacturing Engineer (configuration/PLM), Production Planner (orders/planning), Maintenance Technician (assigned maintenance). Production Manager receives manufacturing workflow permissions within company membership; operators receive assigned execution; quality and finance roles receive their respective manufacturing permissions. Existing custom roles require explicit permission updates through Roles & permissions.

## API and service surface

| Entry                                                                      | Purpose                                                                                                                                                                                                |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `productionAction(command, payload)`                                       | Authenticated Server Action for master/approve/revise/archive/create/edit-order/order/work/produce/release/close/plan/demand/suggest/inspect/resolve/maintenance/eco/subcontract/scrap/read/initialize |
| `getProductionDetail(section, id)`                                         | Authenticated, scoped detail with related materials/operations/quality/production                                                                                                                      |
| `uploadProductionDocument(FormData)`                                       | Authenticated private file upload                                                                                                                                                                      |
| `GET /api/manufacturing/export?section=reports&report=orders&format=excel` | Scoped CSV or Excel-compatible XML export                                                                                                                                                              |
| `GET /api/manufacturing/documents/:id`                                     | Scoped private attachment download                                                                                                                                                                     |

Server Actions are the application's mutation API, with Next.js same-origin action protection. They are not an externally versioned REST integration API. Domain services in `src/lib/production` can be reused by a future authenticated integration adapter, but callers must construct trusted actors rather than accept grants from a request.

## Validation and traceability

`npm run test:manufacturing` executes database-backed, rolled-back checks covering draft/approved revisions, explicit approval permissions, company/assignment boundaries, snapshots, material reservation, dependencies, scheduling, timers, strict consumption, held output, generic-inventory bypass rejection, idempotency, failed/passed reinspection history, valuation, by-products, closure/backorders, maintenance, ECOs, redaction, report queries, MPS and subcontract transfers. Serial-tracked accepted/rejected output and draft rescaling have dedicated cases. `npm run test:inventory` protects the existing inventory workflow.

| BRD area                               | Implementation                                                                           | UAT to perform with business data                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Products, inventory and warehouses     | Existing inventory ledger plus manufacturing flags and warehouse-company links           | Verify UoM conversions, locations, opening balances and barcode/lot policies            |
| BOM/routing revisions and dependencies | Draft approval, child-BOM explosion, snapshots, cycle checks, immutable approved content | Review a real multilevel product, change effectivity and compare historical MO          |
| Work centers and planning              | Calendar/timezone, capacity, alternatives, maintenance blocks, schedule slots            | Check a shift crossing holidays and a contested machine with parallel capacity          |
| MO/work-order execution                | Controlled transitions, reservations, assignment/dependency checks, productive time      | Run shortages, pauses, rejected quantities and partial close/backorder                  |
| Quality and traceability               | Required inspections, preserved reinspections, alerts, held output and ledger links      | Confirm each failed stage blocks its gate; trace serial output and consumed movement    |
| Scrap and by-products                  | Stock movements with reasons, root by-product records, cost shares                       | Reconcile physical losses, accepted/rejected output and valuation                       |
| Subcontracting                         | Company-owned supplier Transit stock, service cost and inspected receipt                 | Reconcile supplied components and partial supplier completion                           |
| Maintenance and PLM                    | Assigned maintenance/downtime, ECO approval/effectivity/supersession                     | Verify downtime, preventive due alerts and change control with actual roles             |
| Costing/reports/security               | Actual batch costs, standard variance, scoped queries/exports, cost redaction            | Finance reconciliation; verify company memberships/custom roles and export completeness |

### Practical boundaries

- On Receipt inspections apply to manufacturing finished-goods receipts. General supplier purchase-receipt inspection requires an inventory incoming-quality adapter. Sampling decisions use server-generated randomness; configure 100 percent or a mandatory control point when every batch must be inspected.
- Kit BOMs can be stored as product structures; automatic unassembled kit delivery expansion is not included. Production currently uses a matching routing and an exploded manufacturing BOM. Child semi-finished BOMs are flattened rather than creating independently scheduled child MOs.
- The schedule view is a table of dated capacity slots; drag-and-drop Gantt editing, split shifts within one day and overtime exceptions are not included. Manual processed/rejected completion and timer controls are provided; PLC/machine telemetry is not connected.
- Production batches are recorded after routing work orders finish. Partial batch quantities can be recorded and released separately; parallel batch-level work-order execution would require work-order splitting.
- Notifications are in-app. There is no external email/SMS delivery or unattended maintenance/MPS scheduler. The inventory integration outbox retains external accounting/purchasing/sales events for consumers; full accounting and supplier payments are outside scope.
- Actual cost is frozen when a batch is recorded. Component scrap must be recorded before output, and supplier/overhead budgets must be finalized before execution. There is no post-close invoice-cost reallocation.
- Manufacturing company scope covers its new services. Existing inventory/legacy administrative screens retain their earlier permission model; organization-wide tenant isolation requires a separate migration of those screens.
- Automated tests cover functional database behavior. Business sign-off, load testing, hardware barcode/printing tests, disaster recovery and deployed authentication/storage configuration still require environment-specific validation.
