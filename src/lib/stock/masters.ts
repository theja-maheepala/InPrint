import "server-only";
import { MASTERS } from "./catalog";
import { rows, transaction, quote, type Tx } from "./db";
import { id, quantity, type StockActor } from "./domain";
import { defaults, event, revalueStandardCost } from "./ledger";

async function noCycle(
  tx: Tx,
  table: string,
  recordId: number,
  parentId: number | null,
  parentKey = "parentId",
) {
  const visited = new Set<number>([recordId]);
  let cursor = parentId;
  while (cursor) {
    if (visited.has(cursor))
      throw new Error("Circular hierarchies / conversions are not permitted.");
    visited.add(cursor);
    const [parent] = await rows(
      `SELECT ${quote(parentKey)} AS parent FROM ${quote(table)} WHERE id=$1`,
      [cursor],
      tx,
    );
    if (!parent) throw new Error("Parent record was not found.");
    cursor = parent.parent;
  }
}
export async function saveMaster(
  section: string,
  raw: Record<string, unknown>,
  actor: StockActor,
) {
  const spec = MASTERS[section];
  if (!spec) throw new Error("Unknown master data section.");
  return transaction(async (tx) => {
    const recordId = raw.id ? id(raw.id) : null;
    const [before] = recordId
      ? await rows(
          `SELECT * FROM ${quote(spec.table)} WHERE id=$1 FOR UPDATE`,
          [recordId],
          tx,
        )
      : [];
    if (recordId && !before) throw new Error("Record not found.");
    if (before?.status === "Done")
      throw new Error("Completed records cannot be edited.");
    if (["InventoryPackage", "InventoryBatch"].includes(spec.table) && before) {
      const [used] = await rows(
        spec.table === "InventoryPackage"
          ? `SELECT id FROM "InventoryQuant" WHERE "packageId"=$1 AND quantity<>0 LIMIT 1`
          : `SELECT id FROM "StockMove" WHERE "batchId"=$1 AND status='Done' LIMIT 1`,
        [recordId],
        tx,
      );
      if (
        used &&
        ((raw.locationId !== undefined &&
          Number(raw.locationId) !== before.locationId) ||
          raw.type !== before.type)
      )
        throw new Error(
          "Use a stock operation to move occupied packages or batches.",
        );
    }
    const data: Record<string, unknown> = {};
    for (const f of spec.fields) {
      const value = raw[f.key] ?? before?.[f.key] ?? f.default;
      if (f.type === "multiselect") continue;
      if (
        f.required &&
        (value === undefined || value === null || String(value).trim() === "")
      )
        throw new Error(`${f.label} is required.`);
      if (f.type === "boolean")
        data[f.key] = value === true || value === "true" || value === "on";
      else if (f.reference) {
        data[f.key] = value ? id(value, f.label) : null;
        if (data[f.key]) {
          const table =
            f.reference === "users"
              ? "User"
              : f.reference === "receipts"
                ? "StockMove"
                : MASTERS[f.reference]?.table;
          if (!table) throw new Error("Invalid master reference.");
          const [target] = await rows(
            `SELECT * FROM ${quote(table)} WHERE id=$1`,
            [data[f.key]],
            tx,
          );
          if (
            !target ||
            target.active === false ||
            target.status === "Inactive"
          )
            throw new Error(`${f.label} must reference an active record.`);
          if (
            f.reference === "receipts" &&
            (target.status !== "Done" || target.movementType !== "Receipt")
          )
            throw new Error("Select a completed receipt.");
        }
      } else if (f.type === "number")
        data[f.key] = quantity(
          value,
          f.label,
          ![
            "conversionFactor",
            "rounding",
            "multipleQty",
            "quantity",
            "amount",
          ].includes(f.key),
        );
      else if (f.type === "date") {
        if (!value) data[f.key] = null;
        else {
          const date = new Date(String(value));
          if (!Number.isFinite(date.getTime()))
            throw new Error(`${f.label} is invalid.`);
          data[f.key] = date;
        }
      } else {
        const s = String(value ?? "").trim();
        if (s.length > 20000) throw new Error(`${f.label} is too long.`);
        if (f.options && !f.options.includes(s))
          throw new Error(`Select a valid ${f.label.toLowerCase()}.`);
        if (f.type === "email" && s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
          throw new Error("Enter a valid email.");
        data[f.key] = s || null;
      }
    }
    if (spec.table === "Product") {
      if (
        data.imageUrl &&
        !/^\/api\/inventory\/images\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(
          String(data.imageUrl),
        )
      )
        throw new Error("Upload an image using the product image field.");
      if (data.barcode) {
        const [duplicate] = await rows(
          `SELECT id FROM "Product" WHERE barcode=$1 AND id<>$2`,
          [data.barcode, recordId || 0],
          tx,
        );
        if (duplicate)
          throw new Error("Barcode is already assigned to another product.");
        const [pattern] = await rows(
          `SELECT value FROM "InventorySetting" WHERE key='barcodePattern'`,
          [],
          tx,
        );
        if (pattern && !new RegExp(pattern.value).test(String(data.barcode)))
          throw new Error("Barcode does not match the configured format.");
      }
      if (data.templateId && Number(data.templateId) === recordId)
        throw new Error("A product cannot be its own variant template.");
      if (data.templateId)
        await noCycle(
          tx,
          "Product",
          recordId || -1,
          Number(data.templateId),
          "templateId",
        );
      const units = await rows(
        `SELECT id,category FROM "UnitOfMeasure" WHERE id=ANY($1::int[])`,
        [[data.uomId, data.purchaseUomId].filter(Boolean)],
        tx,
      );
      if (units.length === 2 && units[0].category !== units[1].category)
        throw new Error(
          "Purchase and inventory units must have compatible categories.",
        );
      if (
        before &&
        (before.uomId !== data.uomId ||
          before.tracking !== data.tracking ||
          before.categoryId !== data.categoryId ||
          before.goodsType !== data.goodsType)
      ) {
        const [used] = await rows(
          `SELECT id FROM "StockMoveLine" WHERE "productId"=$1 LIMIT 1`,
          [recordId],
          tx,
        );
        if (used)
          throw new Error(
            "Unit, tracking, category and goods type cannot change after stock movements exist. Create a new product instead.",
          );
      }
    }
    if (spec.table === "ProductCategory") {
      await noCycle(
        tx,
        spec.table,
        recordId || -1,
        Number(data.parentId) || null,
      );
      const [duplicate] = await rows(
        `SELECT id FROM "ProductCategory" WHERE lower("categoryName")=lower($1) AND "parentId" IS NOT DISTINCT FROM $2 AND id<>$3`,
        [data.categoryName, data.parentId, recordId || 0],
        tx,
      );
      if (duplicate)
        throw new Error("Category name must be unique within its parent.");
      if (before && before.costingMethod !== data.costingMethod) {
        const [used] = await rows(
          `SELECT l.id FROM "InventoryCostLayer" l JOIN "Product" p ON p.id=l."productId" WHERE p."categoryId"=$1 LIMIT 1`,
          [recordId],
          tx,
        );
        if (used)
          throw new Error(
            "Costing method cannot change after valuation layers exist.",
          );
      }
    }
    if (spec.table === "UnitOfMeasure") {
      const [duplicate] = await rows(
        `SELECT id FROM "UnitOfMeasure" WHERE lower("uomCode")=lower($1) AND id<>$2`,
        [data.uomCode, recordId || 0],
        tx,
      );
      if (duplicate) throw new Error("Unit code must be unique.");
      await noCycle(
        tx,
        spec.table,
        recordId || -1,
        Number(data.referenceId) || null,
        "referenceId",
      );
      if (data.referenceId) {
        const [reference] = await rows(
          `SELECT * FROM "UnitOfMeasure" WHERE id=$1`,
          [data.referenceId],
          tx,
        );
        if (reference.category !== data.category || reference.referenceId)
          throw new Error(
            "Reference must be a base unit in the same category.",
          );
      } else if (Number(data.conversionFactor) !== 1)
        throw new Error("Base units must have a conversion factor of 1.");
      if (
        before &&
        (before.category !== data.category ||
          Number(before.conversionFactor) !== Number(data.conversionFactor))
      ) {
        const [used] = await rows(
          `SELECT id FROM "Product" WHERE "uomId"=$1 LIMIT 1`,
          [recordId],
          tx,
        );
        if (used)
          throw new Error(
            "Cannot change measurement category or conversion of a unit already used by products.",
          );
      }
    }
    if (spec.table === "StockLocation") {
      await noCycle(
        tx,
        spec.table,
        recordId || -1,
        Number(data.parentId) || null,
      );
      if (data.parentId) {
        const [parent] = await rows(
          `SELECT * FROM "StockLocation" WHERE id=$1`,
          [data.parentId],
          tx,
        );
        if (parent.warehouseId !== data.warehouseId)
          throw new Error("Parent must belong to the same warehouse.");
      }
      if (
        before &&
        (before.warehouseId !== data.warehouseId ||
          before.locationType !== data.locationType ||
          data.active === false)
      ) {
        const [stock] = await rows(
          `SELECT id FROM "InventoryQuant" WHERE "locationId"=$1 AND (quantity<>0 OR reserved<>0) LIMIT 1`,
          [recordId],
          tx,
        );
        if (stock)
          throw new Error(
            "Move stock out before changing or archiving this location.",
          );
      }
    }
    if (spec.table === "InventoryReorderRule") {
      if (Number(data.maxQty) < Number(data.minQty))
        throw new Error("Maximum must be greater than or equal to minimum.");
      if (data.route === "Buy" && !data.vendor)
        throw new Error("Preferred vendor is required for buying.");
      if (!Number.isInteger(data.leadDays))
        throw new Error("Lead time must be an integer.");
      const [location] = await rows(
        `SELECT * FROM "StockLocation" WHERE id=$1 AND "locationType"='Internal'`,
        [data.locationId],
        tx,
      );
      if (!location)
        throw new Error("Reordering requires an internal stock location.");
      if (data.route === "Manufacture") {
        const [bom] = await rows(
          `SELECT id FROM "BomHeader" WHERE "finishedProductId"=$1 AND status='Active'`,
          [data.productId],
          tx,
        );
        if (!bom)
          throw new Error(
            "Manufacturing requires an active bill of materials.",
          );
      }
    }
    if (spec.table === "InventoryLot") {
      if (
        data.expirationDate &&
        data.manufacturingDate &&
        data.expirationDate < data.manufacturingDate
      )
        throw new Error("Expiration cannot precede manufacture.");
      for (const key of ["alertDate", "removalDate", "bestBeforeDate"])
        if (data[key] && data.expirationDate && data[key] > data.expirationDate)
          throw new Error(
            "Alert, removal and best-before dates cannot follow expiration.",
          );
      if (
        before &&
        (before.productId !== data.productId ||
          before.kind !== data.kind ||
          before.number !== data.number)
      ) {
        const [used] = await rows(
          `SELECT id FROM "StockMoveLine" WHERE "lotId"=$1 LIMIT 1`,
          [recordId],
          tx,
        );
        if (used)
          throw new Error("A used lot / serial identity cannot be changed.");
      }
    }
    if (spec.table === "InventoryRouteRule") {
      if (data.sourceId === data.destinationId)
        throw new Error("Route source and destination must differ.");
      const edges = await rows(
        `SELECT "sourceId","destinationId" FROM "InventoryRouteRule" WHERE "routeId"=$1 AND id<>$2`,
        [data.routeId, recordId || 0],
        tx,
      );
      const visit = (node: number, seen: Set<number>): boolean => {
        if (node === data.sourceId) return true;
        if (seen.has(node)) return false;
        seen.add(node);
        return edges
          .filter((e) => e.sourceId === node)
          .some((e) => visit(e.destinationId, seen));
      };
      if (visit(Number(data.destinationId), new Set()))
        throw new Error("Route would create a circular stock movement.");
    }
    if (spec.table === "Tax" && Number(data.taxRate) > 100)
      throw new Error("Tax rate must be between 0 and 100 percent.");
    if (spec.table === "InventorySetting") {
      if (
        ["receiptTolerancePercent", "deliveryTolerancePercent"].includes(
          String(data.key),
        )
      )
        quantity(data.value, "Tolerance", true);
      if (
        data.key === "removalStrategy" &&
        !["FIFO", "FEFO"].includes(String(data.value))
      )
        throw new Error("Removal strategy must be FIFO or FEFO.");
      if (
        data.key === "expirationPolicy" &&
        !["Restrict", "Allow"].includes(String(data.value))
      )
        throw new Error("Expiration policy must be Restrict or Allow.");
      if (data.key === "currency" && before && before.value !== data.value) {
        const [used] = await rows(
          `SELECT id FROM "InventoryCostLayer" LIMIT 1`,
          [],
          tx,
        );
        if (used)
          throw new Error(
            "Currency cannot change after valuation layers exist.",
          );
      }
      if (data.key === "barcodePattern") {
        if (String(data.value).length > 200)
          throw new Error("Barcode pattern is too long.");
        new RegExp(String(data.value));
      }
    }
    if (
      before &&
      ((spec.table === "Warehouse" && data.status === "Inactive") ||
        (["Product", "InventoryPackage"].includes(spec.table) &&
          data.active === false))
    ) {
      if (spec.table === "Warehouse" || spec.table === "InventoryPackage") {
        const where =
          spec.table === "Warehouse"
            ? `"locationId" IN (SELECT id FROM "StockLocation" WHERE "warehouseId"=$1)`
            : `"packageId"=$1`;
        const [used] = await rows(
          `SELECT id FROM "InventoryQuant" WHERE ${where} AND (quantity<>0 OR reserved<>0) LIMIT 1`,
          [recordId],
          tx,
        );
        if (used)
          throw new Error("Move stock out before archiving this record.");
      } else {
        const [pending] = await rows(
          `SELECT m.id FROM "StockMove" m JOIN "StockMoveLine" l ON l."stockMoveId"=m.id WHERE l."productId"=$1 AND m.status NOT IN ('Done','Cancelled') LIMIT 1`,
          [recordId],
          tx,
        );
        if (pending)
          throw new Error(
            "Complete or cancel pending operations before archiving this product.",
          );
      }
    }
    // Existing warehouse columns are required at the database level.
    if (spec.table === "Warehouse")
      for (const k of ["contactPerson", "contactNumber", "contactEmail"])
        data[k] ??= "";
    if (["InventoryBatch"].includes(spec.table) && !recordId)
      data.status = "Draft";
    if (spec.table === "InventoryLandedCost" && !recordId)
      data.status = "Draft";
    if (!recordId && ["InventoryBatch"].includes(spec.table))
      data.scheduledDate ??= new Date();
    const columns = Object.keys(data),
      values = Object.values(data);
    const [saved] = recordId
      ? await rows(
          `UPDATE ${quote(spec.table)} SET ${columns.map((c, i) => `${quote(c)}=$${i + 1}`).join(",")} WHERE id=$${values.length + 1} RETURNING *`,
          [...values, recordId],
          tx,
        )
      : await rows(
          `INSERT INTO ${quote(spec.table)} (${columns.map(quote).join(",")}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
          values,
          tx,
        );
    if (
      spec.table === "Product" &&
      before &&
      Number(before.cost) !== Number(saved.cost)
    )
      await revalueStandardCost(tx, saved.id, Number(saved.cost));
    if (spec.table === "Product" && raw.taxIds !== undefined) {
      let values: unknown = raw.taxIds;
      if (typeof values === "string") values = JSON.parse(values);
      if (!Array.isArray(values))
        throw new Error("Select valid product taxes.");
      const taxIds = [...new Set(values.map((v) => id(v, "tax")))];
      const taxes = taxIds.length
        ? await rows(
            `SELECT id FROM "Tax" WHERE id=ANY($1::int[])`,
            [taxIds],
            tx,
          )
        : [];
      if (taxes.length !== taxIds.length)
        throw new Error("One or more taxes were not found.");
      await rows(
        `DELETE FROM "ProductTax" WHERE "productId"=$1`,
        [saved.id],
        tx,
      );
      for (const taxId of taxIds)
        await rows(
          `INSERT INTO "ProductTax" ("productId","taxId") VALUES ($1,$2)`,
          [saved.id, taxId],
          tx,
        );
    }
    if (spec.table === "Warehouse") await defaults(tx, saved.id);
    await event(
      tx,
      actor,
      spec.table,
      saved.id,
      recordId ? "Updated" : "Created",
      before,
      saved,
    );
    return saved;
  });
}
export async function archiveMaster(
  section: string,
  recordId: number,
  actor: StockActor,
) {
  const spec = MASTERS[section];
  if (!spec?.archive) throw new Error("This record cannot be archived.");
  return transaction(async (tx) => {
    const [before] = await rows(
      `SELECT * FROM ${quote(spec.table)} WHERE id=$1 FOR UPDATE`,
      [id(recordId)],
      tx,
    );
    if (!before) throw new Error("Record not found.");
    if (
      ["Warehouse", "StockLocation", "InventoryPackage"].includes(spec.table)
    ) {
      const filter =
        spec.table === "Warehouse"
          ? `"locationId" IN (SELECT id FROM "StockLocation" WHERE "warehouseId"=$1)`
          : spec.table === "StockLocation"
            ? `"locationId"=$1`
            : `"packageId"=$1`;
      const [stock] = await rows(
        `SELECT id FROM "InventoryQuant" WHERE ${filter} AND (quantity<>0 OR reserved<>0) LIMIT 1`,
        [recordId],
        tx,
      );
      if (stock) throw new Error("Move all stock out before archiving.");
    }
    if (spec.table === "Product") {
      const [pending] = await rows(
        `SELECT m.id FROM "StockMove" m JOIN "StockMoveLine" l ON l."stockMoveId"=m.id WHERE l."productId"=$1 AND m.status NOT IN ('Done','Cancelled') LIMIT 1`,
        [recordId],
        tx,
      );
      if (pending)
        throw new Error(
          "Complete or cancel pending operations before archiving this product.",
        );
    }
    const archiveKey = spec.archive!;
    const value = archiveKey === "status" ? "Inactive" : false;
    await rows(
      `UPDATE ${quote(spec.table)} SET ${quote(archiveKey)}=$1 WHERE id=$2`,
      [value, recordId],
      tx,
    );
    await event(tx, actor, spec.table, recordId, "Archived", before, {
      [archiveKey]: value,
    });
  });
}
