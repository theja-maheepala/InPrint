import "server-only";
import { MASTERS, OPERATION_SECTIONS } from "./catalog";
import { rows, quote } from "./db";
import type { Option, Row } from "./domain";

export const STOCK_SQL = `SELECT q.id,p."productName" AS product,p."productSku" AS sku,p."categoryId",c."categoryName" AS category,q."productId",w."warehouseName" AS warehouse,w."companyName" AS company,l."warehouseId",l."locationName" AS location,q."locationId",lot.number AS "lotSerial",q."lotId",q."packageId",q.owner,q.quantity AS "onHand",q.reserved,(q.quantity-q.reserved) AS "freeToUse",coalesce(pending.incoming,0) AS incoming,coalesce(pending.outgoing,0) AS outgoing,(q.quantity+coalesce(pending.incoming,0)-coalesce(pending.outgoing,0)) AS forecasted,u."uomCode" AS uom,coalesce(rr."minQty",p."minThreshold") AS "minThreshold",p.active,(sum(q.quantity+coalesce(pending.incoming,0)-coalesce(pending.outgoing,0)) OVER (PARTITION BY q."productId",q."locationId")<coalesce(rr."minQty",p."minThreshold")) AS "lowStock" FROM "InventoryQuant" q JOIN "Product" p ON p.id=q."productId" LEFT JOIN "ProductCategory" c ON c.id=p."categoryId" JOIN "StockLocation" l ON l.id=q."locationId" JOIN "Warehouse" w ON w.id=l."warehouseId" LEFT JOIN "InventoryLot" lot ON lot.id=q."lotId" JOIN "UnitOfMeasure" u ON u.id=p."uomId" LEFT JOIN "InventoryReorderRule" rr ON rr."productId"=q."productId" AND rr."locationId"=q."locationId" AND rr.active LEFT JOIN LATERAL (SELECT sum(CASE WHEN ml."destinationLocationId"=q."locationId" THEN ml.quantity ELSE 0 END) incoming,sum(CASE WHEN ml."sourceLocationId"=q."locationId" THEN ml.quantity ELSE 0 END) outgoing FROM "StockMoveLine" ml JOIN "StockMove" m ON m.id=ml."stockMoveId" WHERE ml."productId"=q."productId" AND coalesce(ml."lotId",0)=q."lotId" AND coalesce(ml."packageId",0)=q."packageId" AND ml.owner=q.owner AND m.status NOT IN ('Draft','Done','Cancelled')) pending ON true WHERE l."locationType" IN ('Internal','Transit')`;
const HISTORY_SQL = `SELECT ml.id,m.id AS "moveId",m."referenceNo" AS reference,m."movementType" AS type,m.status,m.origin,m.partner,p."productName" AS product,p."productSku" AS sku,p."categoryId",p.id AS "productId",s."locationName" AS source,d."locationName" AS destination,s."warehouseId",ml.quantity,ml."plannedQuantity",ml."unitCost",lot.number AS "lotSerial",ml.owner,m."scheduledDate",m."completedAt",m."responsibleId",m.remarks FROM "StockMoveLine" ml JOIN "StockMove" m ON m.id=ml."stockMoveId" JOIN "Product" p ON p.id=ml."productId" JOIN "StockLocation" s ON s.id=ml."sourceLocationId" JOIN "StockLocation" d ON d.id=ml."destinationLocationId" LEFT JOIN "InventoryLot" lot ON lot.id=ml."lotId"`;
const VALUATION_SQL = `SELECT p.id,p."productName" AS product,p."productSku" AS sku,c."categoryName" AS category,p."categoryId",c."costingMethod",c."valuationMethod",coalesce(sum(l.remaining),0) AS quantity,coalesce(sum(l.remaining*l."unitCost"),0) AS "totalValue",coalesce(sum(l.remaining*l."unitCost")/nullif(sum(l.remaining),0),0) AS "unitCost" FROM "Product" p LEFT JOIN "ProductCategory" c ON c.id=p."categoryId" LEFT JOIN "InventoryCostLayer" l ON l."productId"=p.id GROUP BY p.id,c.id`;
export const REPORTS: Record<
  string,
  { title: string; sql: string; financial?: boolean }
> = {
  "valuation-history": {
    title: "Valuation history",
    financial: true,
    sql: `SELECT v.*,p."productName" product,p."productSku" sku,p."categoryId",m."referenceNo" reference,m."movementType" type FROM "InventoryValuationEntry" v JOIN "Product" p ON p.id=v."productId" JOIN "StockMoveLine" l ON l.id=v."moveLineId" JOIN "StockMove" m ON m.id=l."stockMoveId"`,
  },
  accuracy: {
    title: "Stock count accuracy",
    sql: `SELECT l.id,p."productName" product,p."categoryId",p.id "productId",m."referenceNo" reference,loc."warehouseId",l."systemQuantity",l."countedQuantity",(l."countedQuantity"-l."systemQuantity") difference,greatest(0,100*(1-abs(l."countedQuantity"-l."systemQuantity")/nullif(l."systemQuantity",0))) AS "accuracyPercent",m."completedAt" FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" JOIN "Product" p ON p.id=l."productId" JOIN "StockLocation" loc ON loc.id=l."sourceLocationId" WHERE m.status='Done' AND l."systemQuantity" IS NOT NULL`,
  },
  "dead-stock": {
    title: "Dead stock (90 days)",
    sql: `SELECT s.* FROM (${STOCK_SQL}) s WHERE "onHand">0 AND NOT EXISTS (SELECT 1 FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" WHERE l."productId"=s."productId" AND l."sourceLocationId"=s."locationId" AND m.status='Done' AND m."movementType" IN ('Delivery','Consumption') AND m."completedAt">now()-interval '90 days')`,
  },
  "slow-moving": {
    title: "Slow moving stock",
    sql: `SELECT s.*,usage.quantity AS "usage90Days" FROM (${STOCK_SQL}) s JOIN LATERAL (SELECT coalesce(sum(l.quantity),0) quantity FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" WHERE l."productId"=s."productId" AND l."sourceLocationId"=s."locationId" AND m.status='Done' AND m."movementType" IN ('Delivery','Consumption') AND m."completedAt">now()-interval '90 days') usage ON true WHERE s."onHand">0 AND usage.quantity>0 AND usage.quantity<s."onHand"*0.1`,
  },
  "scrap-rate": {
    title: "Scrap share of outbound stock",
    sql: `SELECT p.id,p."productName" product,p."categoryId",u."uomCode" uom,sum(l.quantity) AS "outbound90Days",sum(CASE WHEN m."movementType"='Scrap' THEN l.quantity ELSE 0 END) AS "scrapped90Days",100*sum(CASE WHEN m."movementType"='Scrap' THEN l.quantity ELSE 0 END)/nullif(sum(l.quantity),0) AS "scrapPercent" FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" JOIN "Product" p ON p.id=l."productId" JOIN "UnitOfMeasure" u ON u.id=p."uomId" WHERE m.status='Done' AND m."movementType" IN ('Delivery','Consumption','Scrap') AND m."completedAt">now()-interval '90 days' GROUP BY p.id,u.id`,
  },
  turnover: {
    title: "Inventory turnover (90 days)",
    financial: true,
    sql: `SELECT p.id,p."productName" product,p."productSku" sku,p."categoryId",valuation.opening AS "openingValue",valuation.closing AS "closingValue",usage.cogs AS "costOfDeliveries90Days",usage.cogs/nullif((valuation.opening+valuation.closing)/2,0) AS "turnover90Days" FROM "Product" p JOIN LATERAL (SELECT coalesce(sum(CASE WHEN v."createdAt"<now()-interval '90 days' THEN v.value ELSE 0 END),0) opening,coalesce(sum(v.value),0) closing FROM "InventoryValuationEntry" v WHERE v."productId"=p.id) valuation ON true JOIN LATERAL (SELECT coalesce(sum(-v.value),0) cogs FROM "InventoryValuationEntry" v JOIN "StockMoveLine" l ON l.id=v."moveLineId" JOIN "StockMove" m ON m.id=l."stockMoveId" WHERE v."productId"=p.id AND v.quantity<0 AND m."movementType"='Delivery' AND v."createdAt">=now()-interval '90 days') usage ON true`,
  },
  stock: { title: "Stock report", sql: STOCK_SQL },
  forecast: { title: "Forecasted stock", sql: STOCK_SQL },
  warehouse: {
    title: "Stock by warehouse",
    sql: `SELECT "warehouseId",warehouse,company,uom,sum("onHand") AS "onHand",sum(reserved) AS reserved,sum("freeToUse") AS available FROM (${STOCK_SQL}) s GROUP BY "warehouseId",warehouse,company,uom`,
  },
  location: {
    title: "Stock by location",
    sql: `SELECT "warehouseId","locationId",warehouse,location,uom,sum("onHand") AS "onHand",sum(reserved) AS reserved FROM (${STOCK_SQL}) s GROUP BY "warehouseId","locationId",warehouse,location,uom`,
  },
  movements: { title: "Stock movement history", sql: HISTORY_SQL },
  valuation: {
    title: "Inventory valuation",
    sql: VALUATION_SQL,
    financial: true,
  },
  traceability: {
    title: "Lot / serial report",
    sql: `SELECT * FROM (${STOCK_SQL}) s WHERE "lotId">0`,
  },
  adjustments: {
    title: "Inventory adjustments",
    sql: `SELECT * FROM (${HISTORY_SQL}) s WHERE type='Adjustment'`,
  },
  scrap: {
    title: "Scrap report",
    sql: `SELECT * FROM (${HISTORY_SQL}) s WHERE type='Scrap'`,
  },
  consumption: {
    title: "Material consumption",
    sql: `SELECT * FROM (${HISTORY_SQL}) s WHERE type='Consumption'`,
  },
  expiration: {
    title: "Expiration report",
    sql: `SELECT lot.*,p."productName" AS product FROM "InventoryLot" lot JOIN "Product" p ON p.id=lot."productId" WHERE lot."expirationDate" IS NOT NULL`,
  },
  replenishment: {
    title: "Replenishment report",
    sql: `SELECT r.*,p."productName" AS product,l."locationName" AS location FROM "InventoryReorderRule" r JOIN "Product" p ON p.id=r."productId" JOIN "StockLocation" l ON l.id=r."locationId"`,
  },
};
export type Filters = {
  search?: string;
  group?: string;
  company?: string;
  status?: string;
  warehouse?: string;
  category?: string;
  from?: string;
  to?: string;
  page?: string;
  sort?: string;
  direction?: string;
  report?: string;
  product?: string;
};
export function sectionSql(section: string, report?: string) {
  if (section === "locations")
    return `SELECT l.*,(SELECT coalesce(sum(quantity),0) FROM "InventoryQuant" q WHERE q."locationId"=l.id) AS "currentUtilization" FROM "StockLocation" l`;
  if (section === "warehouses")
    return `SELECT w.*,w.id AS "warehouseId",(SELECT count(*) FROM "StockLocation" l WHERE l."warehouseId"=w.id) AS "numberOfLocations" FROM "Warehouse" w`;
  if (section === "products" || section === "variants")
    return `SELECT p.*,(SELECT coalesce(json_agg(pt."taxId"),'[]'::json) FROM "ProductTax" pt WHERE pt."productId"=p.id) AS "taxIds",(p."onHand"-p.reserved) AS "freeToUse",(p."onHand"+coalesce(pending.incoming,0)-coalesce(pending.outgoing,0)) AS forecasted,coalesce(pending.incoming,0) AS incoming,coalesce(pending.outgoing,0) AS outgoing FROM "Product" p LEFT JOIN LATERAL (SELECT sum(CASE WHEN d."locationType" IN ('Internal','Transit') AND s."locationType" NOT IN ('Internal','Transit') THEN l.quantity ELSE 0 END) incoming,sum(CASE WHEN s."locationType" IN ('Internal','Transit') AND d."locationType" NOT IN ('Internal','Transit') THEN l.quantity ELSE 0 END) outgoing FROM "StockMoveLine" l JOIN "StockMove" m ON m.id=l."stockMoveId" JOIN "StockLocation" s ON s.id=l."sourceLocationId" JOIN "StockLocation" d ON d.id=l."destinationLocationId" WHERE l."productId"=p.id AND m.status NOT IN ('Draft','Done','Cancelled')) pending ON true WHERE p."templateId" IS ${section === "variants" ? "NOT " : ""}NULL`;
  if (MASTERS[section])
    return `SELECT * FROM ${quote(MASTERS[section].table)}${section === "variants" ? ' WHERE "templateId" IS NOT NULL' : section === "products" ? ' WHERE "templateId" IS NULL' : ""}`;
  if (OPERATION_SECTIONS[section])
    return `SELECT m.*,coalesce(u.name,u.email) AS responsible,(SELECT string_agg(DISTINCT sl."locationName",', ') FROM "StockMoveLine" ml JOIN "StockLocation" sl ON sl.id=ml."sourceLocationId" WHERE ml."stockMoveId"=m.id) AS source,(SELECT string_agg(DISTINCT sl."locationName",', ') FROM "StockMoveLine" ml JOIN "StockLocation" sl ON sl.id=ml."destinationLocationId" WHERE ml."stockMoveId"=m.id) AS destination,(SELECT json_agg(DISTINCT sl."warehouseId") FROM "StockMoveLine" ml JOIN "StockLocation" sl ON sl.id IN (ml."sourceLocationId",ml."destinationLocationId") WHERE ml."stockMoveId"=m.id) AS "warehouseIds",(SELECT count(*) FROM "StockMoveLine" l WHERE l."stockMoveId"=m.id) AS "lineCount" FROM "StockMove" m LEFT JOIN "User" u ON u.id=m."responsibleId" WHERE m."movementType"='${OPERATION_SECTIONS[section]}'`;
  if (section === "stock" || section === "consignment")
    return (
      STOCK_SQL + (section === "consignment" ? ` AND q.owner<>'Company'` : "")
    );
  if (section === "history") return HISTORY_SQL;
  if (section === "valuation") return VALUATION_SQL;
  if (section === "reservations")
    return `SELECT r.*,p."productName" AS product,l."locationName" AS location,q."productId",q."locationId",l."warehouseId" FROM "InventoryReservation" r JOIN "InventoryQuant" q ON q.id=r."quantId" JOIN "Product" p ON p.id=q."productId" JOIN "StockLocation" l ON l.id=q."locationId"`;
  if (section === "replenishment")
    return `SELECT r.*,p."productName" AS product,rr.route,rr.vendor FROM "InventoryProcurement" r JOIN "InventoryReorderRule" rr ON rr.id=r."ruleId" JOIN "Product" p ON p.id=rr."productId"`;
  if (section === "expiration")
    return `SELECT lot.id,q.id AS "quantId",q."productId",q."lotId",q."packageId",q.owner,lot.number,p."productName" AS product,q.quantity,q."locationId",l."locationName" AS location,l."warehouseId",lot."expirationDate",lot."bestBeforeDate",lot."removalDate",lot."alertDate",CASE WHEN lot."expirationDate"<now() THEN 'Expired' WHEN lot."removalDate"<now() THEN 'Removal required' WHEN lot."alertDate"<now() OR lot."expirationDate"<now()+interval '30 days' THEN 'Expiring soon' ELSE 'Within date' END AS status FROM "InventoryLot" lot JOIN "Product" p ON p.id=lot."productId" JOIN "InventoryQuant" q ON q."lotId"=lot.id JOIN "StockLocation" l ON l.id=q."locationId" WHERE q.quantity>0 AND l."locationType" IN ('Internal','Transit')`;
  if (section === "integrations")
    return `SELECT * FROM "InventoryIntegrationEvent"`;
  if (section === "audit") return `SELECT * FROM "InventoryEvent"`;
  if (section === "reports")
    return (REPORTS[report || "stock"] || REPORTS.stock).sql;
  return null;
}
export function serialize(records: Record<string, unknown>[]): Row[] {
  return records.map(
    (record) =>
      Object.fromEntries(
        Object.entries(record).map(([key, v]) => [
          key,
          v instanceof Date
            ? v.toISOString()
            : v !== null && typeof v === "object"
              ? JSON.stringify(v)
              : v,
        ]),
      ) as Row,
  );
}
export async function loadList(
  section: string,
  filters: Filters = {},
  canValue = false,
  exportAll = false,
) {
  const sql = sectionSql(section, filters.report);
  if (!sql) return { records: [] as Row[], total: 0, page: 1 };
  const params: unknown[] = [];
  const conditions: string[] = [];
  const add = (value: unknown, clause: (n: number) => string) => {
    params.push(value);
    conditions.push(clause(params.length));
  };
  if (filters.search)
    add(
      `%${filters.search.slice(0, 200)}%`,
      (n) =>
        `(to_jsonb(t) - ARRAY['cost','unitCost','totalValue','value','amount','before','after','payload'])::text ILIKE $${n}`,
    );
  if (filters.status) {
    if (filters.status === "Low stock")
      conditions.push(`to_jsonb(t)->>'lowStock'='true'`);
    else if (filters.status === "Negative stock")
      conditions.push(`coalesce((to_jsonb(t)->>'onHand')::numeric,0)<0`);
    else if (
      ["Active", "Archived"].includes(filters.status) &&
      MASTERS[section]?.archive === "active"
    )
      add(
        filters.status === "Active" ? "true" : "false",
        (n) => `to_jsonb(t)->>'active'=$${n}`,
      );
    else add(filters.status, (n) => `to_jsonb(t)->>'status'=$${n}`);
  }
  for (const [filter, key] of [
    [filters.warehouse, "warehouseId"],
    [filters.category, "categoryId"],
    [filters.product, "productId"],
  ])
    if (filter)
      add(filter, (n) =>
        key === "warehouseId"
          ? `(to_jsonb(t)->>'warehouseId'=$${n} OR coalesce((to_jsonb(t)->'warehouseIds') @> jsonb_build_array($${n}::int),false))`
          : `to_jsonb(t)->>'${key}'=$${n}`,
      );
  if (filters.from && Number.isFinite(Date.parse(filters.from)))
    add(
      filters.from,
      (n) =>
        `coalesce(to_jsonb(t)->>'completedAt',to_jsonb(t)->>'createdAt',to_jsonb(t)->>'scheduledDate')::timestamptz >= $${n}::date`,
    );
  if (filters.to && Number.isFinite(Date.parse(filters.to)))
    add(
      filters.to,
      (n) =>
        `coalesce(to_jsonb(t)->>'completedAt',to_jsonb(t)->>'createdAt',to_jsonb(t)->>'scheduledDate')::timestamptz < $${n}::date+interval '1 day'`,
    );
  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  const [count] = await rows(
    `SELECT count(*) total FROM (${sql}) t${where}`,
    params,
  );
  const page = Math.max(
    1,
    Math.min(
      Number.parseInt(filters.page || "1") || 1,
      Math.max(1, Math.ceil(Number(count.total) / 25)),
    ),
  );
  const sort =
    filters.sort && /^[a-zA-Z][a-zA-Z0-9]*$/.test(filters.sort)
      ? filters.sort
      : "id";
  const group =
    filters.group &&
    [
      "status",
      "productType",
      "category",
      "categoryId",
      "warehouse",
      "warehouseId",
      "location",
      "owner",
      "movementType",
      "type",
      "costingMethod",
      "active",
      "company",
    ].includes(filters.group)
      ? filters.group
      : null;
  const result = await rows(
    `SELECT * FROM (${sql}) t${where} ORDER BY ${group ? `(to_jsonb(t)->'${group}') ASC NULLS LAST,` : ""} (to_jsonb(t)->${"$" + (params.length + 1)}) ${filters.direction === "asc" ? "ASC" : "DESC"} NULLS LAST LIMIT $${params.length + 2} OFFSET $${params.length + 3}`,
    [...params, sort, exportAll ? 10000 : 25, exportAll ? 0 : (page - 1) * 25],
  );
  const records = serialize(result);
  if (!canValue)
    for (const record of records)
      if (record.target === "Accounting") delete record.payload;
  if (!canValue)
    for (const record of records)
      for (const key of [
        "cost",
        "unitCost",
        "totalValue",
        "value",
        "amount",
        "allocations",
        "before",
        "after",
      ])
        delete record[key];
  return { records, total: Number(count.total), page };
}
export async function loadLookups() {
  const lookups: Record<string, Option[]> = {};
  const sources: Record<string, string> = {
    taxes: `SELECT id,"taxName" || ' · ' || "taxRate" || '% (' || "taxType" || ')' AS label FROM "Tax"`,
    operationTypes: `SELECT id,name AS label,operation,"sourceId","destinationId" FROM "InventoryOperationType" WHERE active`,
    products: `SELECT id,"productSku" || ' · ' || "productName" AS label FROM "Product" WHERE active`,
    categories: `SELECT id,"categoryName" AS label FROM "ProductCategory" WHERE active`,
    uom: `SELECT id,"uomCode" || ' · ' || "uomName" AS label FROM "UnitOfMeasure" WHERE active`,
    warehouses: `SELECT id,"warehouseCode" || ' · ' || "warehouseName" AS label FROM "Warehouse" WHERE status='Active'`,
    locations: `SELECT id,coalesce(code,'') || ' · ' || "locationName" || ' (' || "locationType" || ')' AS label FROM "StockLocation" WHERE active`,
    lots: `SELECT lot.id,lot.number || ' · ' || p."productSku" AS label FROM "InventoryLot" lot JOIN "Product" p ON p.id=lot."productId" WHERE lot.active`,
    packages: `SELECT id,reference AS label FROM "InventoryPackage" WHERE active`,
    routes: `SELECT id,name AS label FROM "InventoryRoute" WHERE active`,
    batches: `SELECT id,reference AS label FROM "InventoryBatch" WHERE status<>'Done'`,
    users: `SELECT id,coalesce(name,email) AS label FROM "User"`,
    receipts: `SELECT id,"referenceNo" AS label FROM "StockMove" WHERE status='Done' AND "movementType"='Receipt'`,
  };
  await Promise.all(
    Object.entries(sources).map(async ([key, sql]) => {
      lookups[key] = (await rows(`${sql} ORDER BY id LIMIT 2000`)).map((r) => ({
        value: String(r.id),
        label: r.label,
        ...(r.operation
          ? {
              operation: r.operation,
              sourceId: r.sourceId,
              destinationId: r.destinationId,
            }
          : {}),
      }));
    }),
  );
  lookups.companies = (
    await rows(
      `SELECT DISTINCT "companyName" FROM "Warehouse" WHERE status='Active' ORDER BY "companyName"`,
    )
  ).map((c) => ({ value: c.companyName, label: c.companyName }));
  return lookups;
}
export async function loadOverview(canValue: boolean, filters: Filters = {}) {
  const args: unknown[] = [];
  const conditions: string[] = [];
  for (const [value, key] of [
    [filters.warehouse, "warehouseId"],
    [filters.category, "categoryId"],
    [filters.company, "company"],
  ])
    if (value) {
      args.push(value);
      conditions.push(`s."${key}"::text=$${args.length}`);
    }
  const scoped = `SELECT * FROM (${STOCK_SQL}) s${conditions.length ? ` WHERE ${conditions.join(" AND ")}` : ""}`;
  const [stock] = await rows(
    `SELECT coalesce(sum("onHand"),0) "onHand",coalesce(sum(reserved),0) reserved,coalesce(sum("freeToUse"),0) available,coalesce(sum(incoming),0) incoming,coalesce(sum(outgoing),0) outgoing,count(DISTINCT "productId") FILTER (WHERE "lowStock") shortages FROM (${scoped}) s`,
    args,
  );
  const [counts] = conditions.length
    ? await rows(
        `SELECT count(DISTINCT "productId") products,count(DISTINCT "warehouseId") warehouses FROM (${scoped}) s`,
        args,
      )
    : await rows(
        `SELECT (SELECT count(*) FROM "Product" WHERE active) products,(SELECT count(*) FROM "Warehouse" WHERE status='Active') warehouses`,
      );
  const [pending] = await rows(
    `SELECT count(DISTINCT m.id) FILTER (WHERE m."movementType"='Receipt') receipts,count(DISTINCT m.id) FILTER (WHERE m."movementType"='Delivery') deliveries,count(DISTINCT m.id) FILTER (WHERE m."movementType"='Transfer') transfers FROM "StockMove" m JOIN "StockMoveLine" l ON l."stockMoveId"=m.id WHERE m.status NOT IN ('Done','Cancelled') AND l."productId" IN (SELECT "productId" FROM (${scoped}) s) AND (l."sourceLocationId" IN (SELECT "locationId" FROM (${scoped}) s) OR l."destinationLocationId" IN (SELECT "locationId" FROM (${scoped}) s))`,
    args,
  );
  const warehouse = await rows(
    `SELECT warehouse AS label,uom,sum("onHand") AS value FROM (${scoped}) s GROUP BY warehouse,uom ORDER BY value DESC LIMIT 10`,
    args,
  );
  const valueAvailable = canValue && !filters.warehouse && !filters.company;
  const valuationArgs = filters.category ? [filters.category] : [];
  const valueWhere = filters.category ? ' WHERE p."categoryId"=$1::int' : "";
  const [value] = valueAvailable
    ? await rows(
        `SELECT coalesce(sum(l.remaining*l."unitCost"),0) value FROM "InventoryCostLayer" l JOIN "Product" p ON p.id=l."productId"${valueWhere}`,
        valuationArgs,
      )
    : [{ value: null }];
  const categories = valueAvailable
    ? await rows(
        `SELECT coalesce(c."categoryName",'Uncategorized') label,sum(l.remaining*l."unitCost") AS value FROM "InventoryCostLayer" l JOIN "Product" p ON p.id=l."productId" LEFT JOIN "ProductCategory" c ON c.id=p."categoryId"${valueWhere} GROUP BY c.id ORDER BY value DESC LIMIT 10`,
        valuationArgs,
      )
    : [];
  const topProducts = valueAvailable
    ? await rows(
        `SELECT p."productName" label,sum(l.remaining*l."unitCost") value FROM "InventoryCostLayer" l JOIN "Product" p ON p.id=l."productId"${valueWhere} GROUP BY p.id ORDER BY value DESC LIMIT 10`,
        valuationArgs,
      )
    : [];
  const lowStock = await rows(
    `SELECT product,warehouse,location,uom,sum("onHand") AS "onHand",sum(forecasted) forecasted,max("minThreshold") AS minimum FROM (${scoped}) s WHERE "lowStock" GROUP BY product,warehouse,location,uom ORDER BY sum(forecasted)-max("minThreshold") LIMIT 10`,
    args,
  );
  const periodArgs = [
    ...args,
    filters.from && Number.isFinite(Date.parse(filters.from))
      ? filters.from
      : null,
    filters.to && Number.isFinite(Date.parse(filters.to)) ? filters.to : null,
  ];
  const movements = await rows(
    `SELECT to_char(m."completedAt",'YYYY-MM') AS label,m."movementType" AS type,count(DISTINCT m.id) AS value FROM "StockMove" m JOIN "StockMoveLine" l ON l."stockMoveId"=m.id WHERE m.status='Done' AND m."completedAt">=coalesce($${args.length + 1}::date,now()-interval '12 months') AND ($${args.length + 2}::date IS NULL OR m."completedAt"<$${args.length + 2}::date+interval '1 day') AND l."productId" IN (SELECT "productId" FROM (${scoped}) s) AND (l."sourceLocationId" IN (SELECT "locationId" FROM (${scoped}) s) OR l."destinationLocationId" IN (SELECT "locationId" FROM (${scoped}) s)) GROUP BY 1,2 ORDER BY 1`,
    periodArgs,
  );
  return {
    kpis: serialize([{ ...counts, ...stock, ...pending, ...value }])[0],
    valueAvailable,
    warehouse: serialize(warehouse),
    categories: serialize(categories),
    topProducts: serialize(topProducts),
    lowStock: serialize(lowStock),
    movements: serialize(movements),
  };
}
export async function moveDetails(recordId: number, canValue: boolean) {
  const [move] = await rows(`SELECT * FROM "StockMove" WHERE id=$1`, [
    recordId,
  ]);
  if (!move) throw new Error("Operation not found.");
  const lines = await rows(
    `SELECT l.*,p."productName" AS product,p."productSku" AS sku,s."locationName" AS source,d."locationName" AS destination,lot.number AS "lotSerial" FROM "StockMoveLine" l JOIN "Product" p ON p.id=l."productId" JOIN "StockLocation" s ON s.id=l."sourceLocationId" JOIN "StockLocation" d ON d.id=l."destinationLocationId" LEFT JOIN "InventoryLot" lot ON lot.id=l."lotId" WHERE l."stockMoveId"=$1 ORDER BY l.id`,
    [recordId],
  );
  if (!canValue) for (const l of lines) delete l.unitCost;
  const history = await rows(
    `SELECT * FROM "InventoryEvent" WHERE entity='StockMove' AND "entityId"=$1 ORDER BY id`,
    [recordId],
  );
  if (!canValue)
    for (const h of history) {
      delete h.before;
      delete h.after;
    }
  return {
    move: serialize([move])[0],
    lines: serialize(lines),
    history: serialize(history),
  };
}
