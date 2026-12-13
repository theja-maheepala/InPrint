import "server-only";
import { rows, transaction, quote } from "@/lib/stock/db";
import { id, type Row, type Option } from "@/lib/stock/domain";
import { PRODUCTION_MASTERS, MANUFACTURING_REPORTS } from "./catalog";
import { companyIds, companyAccess, orderAccess } from "./access";
import { financialSafe, permit, type ProductionActor } from "./domain";
export type ProductionFilters = {
  q?: string;
  status?: string;
  company?: string;
  page?: string;
  report?: string;
  from?: string;
  to?: string;
  sort?: string;
  direction?: string;
  group?: string;
};
const views: Record<string, string> = {
  orders: `SELECT m.*,p."productName",c.name AS company FROM "ManufacturingOrder" m JOIN "Product" p ON p.id=m."finishedProductId" JOIN "ProductionCompany" c ON c.id=m."companyId" WHERE m."managedFlow"`,
  "work-orders": `SELECT w.*,m."companyId",m."moNumber",c."workCenterName",u.name AS operator FROM "ProductionWorkOrder" w JOIN "ManufacturingOrder" m ON m.id=w."moId" JOIN "WorkCenter" c ON c.id=w."workCenterId" LEFT JOIN "User" u ON u.id=w."assignedId"`,
  production: `SELECT r.*,m."companyId",m."moNumber",p."productName",u.name AS employee FROM "ProductionRecord" r JOIN "ManufacturingOrder" m ON m.id=r."moId" JOIN "Product" p ON p.id=m."finishedProductId" JOIN "User" u ON u.id=r."employeeId"`,
  "quality-checks": `SELECT q.*,m."companyId",m."moNumber",u.name AS inspector FROM "ProductionQualityCheck" q JOIN "ManufacturingOrder" m ON m.id=q."moId" LEFT JOIN "User" u ON u.id=q."inspectorId"`,
  "quality-alerts": `SELECT q.*,m."companyId",m."moNumber" FROM "ProductionQualityAlert" q JOIN "ManufacturingOrder" m ON m.id=q."moId"`,
  maintenance: `SELECT x.*,e."companyId",e.name AS equipment FROM "ProductionMaintenance" x JOIN "ProductionEquipment" e ON e.id=x."equipmentId"`,
  planning: `SELECT s.*,m."companyId",m."moNumber",w.name AS operation,w.status,w.sequence,c."workCenterName" FROM "ProductionScheduleSlot" s JOIN "ProductionWorkOrder" w ON w.id=s."workOrderId" JOIN "ManufacturingOrder" m ON m.id=w."moId" JOIN "WorkCenter" c ON c.id=s."workCenterId"`,
  byproducts: `SELECT o.*,r."moId",m."companyId",m."moNumber",p."productName",r.status FROM "ProductionOutput" o JOIN "ProductionRecord" r ON r.id=o."recordId" JOIN "ManufacturingOrder" m ON m.id=r."moId" JOIN "Product" p ON p.id=o."productId" WHERE o.kind='By-product'`,
  scrap: `SELECT l.id,m."companyId",m."moNumber",s."movementType",p."productName",l.quantity,l."lotId",s."completedAt" FROM "StockMoveLine" l JOIN "StockMove" s ON s.id=l."stockMoveId" JOIN "ManufacturingOrder" m ON m."moNumber"=s.origin JOIN "Product" p ON p.id=l."productId" WHERE s.status='Done' AND s."movementType" IN ('Scrap','Production Scrap')`,
  consumption: `SELECT c.*,m."companyId",m."moNumber",p."productName",r."createdAt" FROM "ProductionConsumption" c JOIN "ProductionRecord" r ON r.id=c."recordId" JOIN "ManufacturingOrder" m ON m.id=r."moId" JOIN "Product" p ON p.id=c."productId"`,
  shortage: `SELECT l.*,m."companyId",m."moNumber",p."productName",greatest(0,l."requiredQuantity"-l."consumedQuantity"-l."reservedQuantity") AS shortage FROM "MoMaterialLine" l JOIN "ManufacturingOrder" m ON m.id=l."moId" JOIN "Product" p ON p.id=l."productId" WHERE m."managedFlow" AND m.status NOT IN ('Done','Cancelled')`,
  availability: `SELECT q.id,w."companyId",p."productName",l.code AS location,q.quantity,q.reserved,q.quantity-q.reserved AS available,q."lotId",q.owner,p."productType" FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" JOIN "Product" p ON p.id=q."productId" WHERE l."locationType" IN ('Internal','Transit')`,
  utilization: `SELECT w.id,w."companyId",w."workCenterName",w.capacity,coalesce(sum(o."plannedMinutes"),0) AS "plannedMinutes",coalesce(sum(o."productiveSeconds"),0)/60 AS "productiveMinutes",count(o.id) AS operations FROM "WorkCenter" w LEFT JOIN "ProductionWorkOrder" o ON o."workCenterId"=w.id GROUP BY w.id`,
  variance: `SELECT m.id,m."companyId",m."moNumber",m."plannedQuantity",coalesce(sum(r.accepted),0) AS accepted,coalesce(sum(r.rejected),0) AS rejected,coalesce(sum(r."totalCost"),0) AS "actualCost",m."plannedQuantity"*p.cost AS "standardCost",coalesce(sum(r."totalCost"),0)-m."plannedQuantity"*p.cost AS "costVariance" FROM "ManufacturingOrder" m JOIN "Product" p ON p.id=m."finishedProductId" LEFT JOIN "ProductionRecord" r ON r."moId"=m.id WHERE m."managedFlow" GROUP BY m.id,p.cost`,
  traceability: `SELECT o.*,m."companyId",m."moNumber",p."productName",r.reference AS production,lot.number AS lot FROM "ProductionOutput" o JOIN "ProductionRecord" r ON r.id=o."recordId" JOIN "ManufacturingOrder" m ON m.id=r."moId" JOIN "Product" p ON p.id=o."productId" LEFT JOIN "InventoryLot" lot ON lot.id=o."lotId"`,
  notifications: `SELECT * FROM "ProductionNotification"`,
  attachments: `SELECT id,"companyId",filename,"mimeType",size,"moId","createdAt" FROM "ProductionAttachment"`,
  audit: `SELECT e.*,a."companyId" FROM "InventoryEvent" e JOIN (SELECT 'ManufacturingOrder' AS entity,x.* FROM (SELECT id,"companyId" FROM "ManufacturingOrder" WHERE "managedFlow") x UNION ALL SELECT 'ProductionRecord' AS entity,x.* FROM (SELECT r.id,m."companyId" FROM "ProductionRecord" r JOIN "ManufacturingOrder" m ON m.id=r."moId") x UNION ALL SELECT 'ProductionWorkOrder' AS entity,x.* FROM (SELECT r.id,m."companyId" FROM "ProductionWorkOrder" r JOIN "ManufacturingOrder" m ON m.id=r."moId") x UNION ALL SELECT 'ProductionQualityCheck' AS entity,x.* FROM (SELECT r.id,m."companyId" FROM "ProductionQualityCheck" r JOIN "ManufacturingOrder" m ON m.id=r."moId") x UNION ALL SELECT 'ProductionQualityAlert' AS entity,x.* FROM (SELECT r.id,m."companyId" FROM "ProductionQualityAlert" r JOIN "ManufacturingOrder" m ON m.id=r."moId") x UNION ALL SELECT 'ProductionMaintenance' AS entity,x.* FROM (SELECT r.id,e."companyId" FROM "ProductionMaintenance" r JOIN "ProductionEquipment" e ON e.id=r."equipmentId") x UNION ALL SELECT 'ProductionCompany' AS entity,x.* FROM (SELECT id,id AS "companyId" FROM "ProductionCompany") x UNION ALL SELECT 'StockMove' AS entity,x.* FROM (SELECT r.id,m."companyId" FROM "StockMove" r JOIN "ManufacturingOrder" m ON m."moNumber"=r.origin WHERE m."managedFlow") x UNION ALL SELECT 'BomHeader' AS entity,x.* FROM (SELECT id,"companyId" FROM "BomHeader") x UNION ALL SELECT 'RoutingHeader' AS entity,x.* FROM (SELECT id,"companyId" FROM "RoutingHeader") x UNION ALL SELECT 'WorkCenter' AS entity,x.* FROM (SELECT id,"companyId" FROM "WorkCenter") x UNION ALL SELECT 'ProductionCalendar' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionCalendar") x UNION ALL SELECT 'ProductionEquipment' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionEquipment") x UNION ALL SELECT 'ProductionMembership' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionMembership") x UNION ALL SELECT 'ProductionDemand' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionDemand") x UNION ALL SELECT 'ProductionChangeOrder' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionChangeOrder") x UNION ALL SELECT 'ProductionSubcontract' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionSubcontract") x UNION ALL SELECT 'ProductionAttachment' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionAttachment") x UNION ALL SELECT 'ProductionMaintenanceTeam' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionMaintenanceTeam") x UNION ALL SELECT 'ProductionQualityPoint' AS entity,x.* FROM (SELECT id,"companyId" FROM "ProductionQualityPoint") x) a ON a.entity=e.entity AND a.id=e."entityId"`,
};
function source(section: string, report?: string) {
  let key = section;
  if (section === "reports") {
    if (!MANUFACTURING_REPORTS.some(([r]) => r === report)) key = "orders";
    else key = report!;
  }
  const aliases: Record<string, string> = {
    "shop-floor": "work-orders",
    costs: "production",
    quality: "quality-checks",
    downtime: "maintenance",
    delays: "orders",
    "finished-stock": "availability",
    overview: "orders",
  };
  key = aliases[key] || key;
  const master = PRODUCTION_MASTERS[key];
  return {
    key,
    sql: views[key] || (master ? `SELECT * FROM ${quote(master.table)}` : null),
  };
}
function serial(records: Record<string, unknown>[]): Row[] {
  return JSON.parse(JSON.stringify(records));
}
export async function listProduction(
  section: string,
  filters: ProductionFilters,
  actor: ProductionActor,
  exporting = false,
) {
  permit(actor, "manufacturing.view");
  const { key, sql } = source(section, filters.report);
  if (!sql) throw new Error("Unknown manufacturing section.");
  if (["costs", "variance"].includes(filters.report || section))
    permit(actor, "manufacturing.cost");
  if (section === "memberships") permit(actor, "users.manage");
  if (section === "audit") permit(actor, "manufacturing.assigned_all");
  const companies = await companyIds(actor);
  const clauses: string[] = [],
    values: unknown[] = [];
  function add(value: unknown) {
    values.push(value);
    return `$${values.length}`;
  }
  if (companies) {
    if (key === "companies") clauses.push(`t.id=ANY(${add(companies)}::int[])`);
    else clauses.push(`t."companyId"=ANY(${add(companies)}::int[])`);
  }
  if (filters.company) {
    await companyAccess(actor, filters.company);
    clauses.push(
      `${key === "companies" ? "t.id" : 't."companyId"'}=${add(id(filters.company))}`,
    );
  }
  if (key === "notifications")
    clauses.push(`(t."userId" IS NULL OR t."userId"=${add(actor.id)})`);
  if (
    key === "work-orders" &&
    !actor.grants.includes("manufacturing.assigned_all")
  )
    clauses.push(`t."assignedId"=${add(actor.id)}`);
  if (filters.q)
    clauses.push(
      `to_jsonb(t)::text ILIKE ${add(`%${filters.q.slice(0, 200)}%`)}`,
    );
  if (filters.status)
    clauses.push(`to_jsonb(t)->>'status'=${add(filters.status)}`);
  if (filters.from)
    clauses.push(
      `coalesce(to_jsonb(t)->>'createdAt',to_jsonb(t)->>'scheduledStart',to_jsonb(t)->>'startAt')>=${add(filters.from)}`,
    );
  if (filters.to)
    clauses.push(
      `coalesce(to_jsonb(t)->>'createdAt',to_jsonb(t)->>'scheduledStart',to_jsonb(t)->>'startAt')<=${add(filters.to + "T23:59:59.999Z")}`,
    );
  if (filters.report === "delays")
    clauses.push(`t.deadline<now() AND t.status NOT IN ('Done','Cancelled')`);
  if (filters.report === "finished-stock")
    clauses.push(
      `t."productType" IN ('Finished Good','Semi-Finished Product')`,
    );
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const page = Math.max(1, Math.min(100000, Number(filters.page) || 1));
  const size = exporting ? 10000 : 30;
  const sort =
    filters.sort && /^[a-zA-Z][a-zA-Z0-9]*$/.test(filters.sort)
      ? filters.sort
      : "id";
  const direction = filters.direction === "asc" ? "ASC" : "DESC";
  const [count] = await rows(
    `SELECT count(*) n FROM (${sql}) t ${where}`,
    values,
  );
  const records = await rows(
    `SELECT * FROM (${sql}) t ${where} ORDER BY ${sort === "id" ? `t.id ${direction}` : `CASE WHEN jsonb_typeof(to_jsonb(t)->${add(sort)})='number' THEN (to_jsonb(t)->>${add(sort)})::numeric END ${direction} NULLS LAST,to_jsonb(t)->>${add(sort)} ${direction},t.id DESC`} LIMIT ${size} OFFSET ${exporting ? 0 : (page - 1) * size}`,
    values,
  );
  return {
    records: financialSafe(
      serial(records),
      actor.grants.includes("manufacturing.cost"),
    ),
    total: Number(count.n),
    page,
  };
}
export async function productionLookups(actor: ProductionActor) {
  const companies = await companyIds(actor);
  const definitions: Record<string, [string, string, string?]> = {
    companies: ["ProductionCompany", "name"],
    users: ["User", "name"],
    products: ["Product", "productName"],
    uom: ["UnitOfMeasure", "uomName"],
    locations: ["StockLocation", "code"],
    categories: ["ProductCategory", "categoryName"],
    calendars: ["ProductionCalendar", "name"],
    "work-centers": ["WorkCenter", "workCenterName"],
    teams: ["ProductionMaintenanceTeam", "name"],
    equipment: ["ProductionEquipment", "name"],
    boms: ["BomHeader", "bomReference"],
    routings: ["RoutingHeader", "routingReference"],
    orders: ["ManufacturingOrder", "moNumber"],
    attachments: ["ProductionAttachment", "filename"],
    lots: ["InventoryLot", "number"],
  };
  const result: Record<string, Option[]> = {};
  for (const [key, [table, label]] of Object.entries(definitions)) {
    let where = "";
    const scoped = [
      "calendars",
      "work-centers",
      "teams",
      "equipment",
      "boms",
      "routings",
      "orders",
      "attachments",
    ].includes(key);
    if (companies && scoped) where = ` WHERE "companyId"=ANY($1::int[])`;
    if (key === "users" && companies && !actor.grants.includes("users.manage"))
      where = ` WHERE id IN (SELECT "userId" FROM "ProductionMembership" WHERE "companyId"=ANY($1::int[]))`;
    if (key === "companies" && companies) where = ` WHERE id=ANY($1::int[])`;
    if (key === "locations" && companies)
      where = ` WHERE "warehouseId" IN (SELECT id FROM "Warehouse" WHERE "companyId"=ANY($1::int[]))`;
    if (["boms", "routings"].includes(key))
      where += (where ? " AND " : " WHERE ") + `status<>'Snapshot'`;
    const data = await rows(
      `SELECT id,${quote(label)} AS label FROM ${quote(table)}${where} ORDER BY id`,
      where.includes("$1") ? [companies] : [],
    );
    result[key] = data.map((r) => ({
      value: String(r.id),
      label: `${r.label || key} (#${r.id})`,
    }));
  }
  return result;
}
export async function productionDetail(
  section: string,
  recordId: number,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.view");
  return transaction(async (tx) => {
    if (section === "memberships") permit(actor, "users.manage");
    if (section === "audit") permit(actor, "manufacturing.assigned_all");
    const { sql } = source(section);
    if (!sql) throw new Error("Unknown section.");
    const [record] = await rows(
      `SELECT * FROM (${sql}) t WHERE id=$1`,
      [id(recordId)],
      tx,
    );
    if (!record) throw new Error("Record not found.");
    if (
      section === "notifications" &&
      record.userId &&
      record.userId !== actor.id
    )
      throw new Error("This notification belongs to another user.");
    if (section === "companies")
      await companyAccess(actor, record.id, tx, true);
    else if (record.companyId)
      await companyAccess(actor, record.companyId, tx, true);
    else permit(actor, "manufacturing.company_all");
    if (
      ["work-orders", "shop-floor"].includes(section) &&
      !actor.grants.includes("manufacturing.assigned_all") &&
      record.assignedId !== actor.id
    )
      throw new Error("Work order is assigned to another operator.");
    const related: Record<string, Row[]> = {};
    if (section === "boms") {
      related.components = serial(
        await rows(`SELECT * FROM "BomLine" WHERE "bomId"=$1`, [recordId], tx),
      );
      related.byproducts = serial(
        await rows(
          `SELECT * FROM "BomByproduct" WHERE "bomId"=$1`,
          [recordId],
          tx,
        ),
      );
    }
    if (section === "routings")
      related.operations = serial(
        await rows(
          `SELECT * FROM "RoutingOperation" WHERE "routingId"=$1 ORDER BY sequence`,
          [recordId],
          tx,
        ),
      );
    if (section === "orders") {
      await orderAccess(actor, recordId, tx, true);
      related.materials = serial(
        await rows(
          `SELECT l.*,p."productName",p."uomId" FROM "MoMaterialLine" l JOIN "Product" p ON p.id=l."productId" WHERE l."moId"=$1`,
          [recordId],
          tx,
        ),
      );
      related.operations = serial(
        await rows(
          `SELECT * FROM "ProductionWorkOrder" WHERE "moId"=$1 ORDER BY sequence`,
          [recordId],
          tx,
        ),
      );
      related.inspections = serial(
        await rows(
          `SELECT * FROM "ProductionQualityCheck" WHERE "moId"=$1 ORDER BY id`,
          [recordId],
          tx,
        ),
      );
      related.production = serial(
        await rows(
          `SELECT * FROM "ProductionRecord" WHERE "moId"=$1 ORDER BY id`,
          [recordId],
          tx,
        ),
      );
      const snapshot = JSON.parse(record.approvedSnapshot);
      related.byproducts = serial(snapshot.byproducts || []);
    }
    for (const key of Object.keys(related))
      related[key] = financialSafe(
        related[key],
        actor.grants.includes("manufacturing.cost"),
      );
    return {
      record: financialSafe(
        serial([record]),
        actor.grants.includes("manufacturing.cost"),
      )[0],
      related,
    };
  });
}
export async function productionOverview(actor: ProductionActor) {
  const companies = await companyIds(actor);
  const scope = companies === null ? null : companies;
  const result = await rows(
    `SELECT 'Open manufacturing orders' AS name,count(*)::text AS value FROM "ManufacturingOrder" WHERE "managedFlow" AND status NOT IN ('Done','Cancelled') AND ($1::int[] IS NULL OR "companyId"=ANY($1)) UNION ALL SELECT 'Active work orders',count(*)::text FROM "ProductionWorkOrder" w JOIN "ManufacturingOrder" m ON m.id=w."moId" WHERE w.status='In Progress' AND ($1::int[] IS NULL OR m."companyId"=ANY($1)) UNION ALL SELECT 'Pending inspections',count(*)::text FROM "ProductionQualityCheck" q JOIN "ManufacturingOrder" m ON m.id=q."moId" WHERE q.result='Pending' AND m.status NOT IN ('Done','Cancelled') AND ($1::int[] IS NULL OR m."companyId"=ANY($1)) UNION ALL SELECT 'Output on quality hold',coalesce(sum(r.quantity),0)::text FROM "ProductionRecord" r JOIN "ManufacturingOrder" m ON m.id=r."moId" WHERE r.status='Pending Quality' AND ($1::int[] IS NULL OR m."companyId"=ANY($1))`,
    [scope],
  );
  return serial(result);
}
