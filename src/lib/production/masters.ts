import "server-only";
import { randomUUID } from "node:crypto";
import { Temporal } from "temporal-polyfill";
import { rows, transaction, quote, type Tx } from "@/lib/stock/db";
import { event } from "@/lib/stock/ledger";
import { id, convertUom } from "@/lib/stock/domain";
import { PRODUCTION_MASTERS } from "./catalog";
import { companyAccess, configurationAccess } from "./access";
import {
  permit,
  finite,
  array,
  validDate,
  dependencyOrder,
  type ProductionActor,
  type ComponentInput,
  type OperationInput,
} from "./domain";
export async function notify(
  tx: Tx,
  companyId: number,
  reference: string,
  title: string,
  description: string,
  entity: string,
  entityId: number,
  userId?: number,
) {
  await rows(
    `INSERT INTO "ProductionNotification" ("companyId","userId",reference,title,description,entity,"entityId","createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT (reference) DO NOTHING`,
    [
      companyId,
      userId || null,
      reference,
      title,
      description,
      entity,
      entityId,
    ],
    tx,
  );
}
export async function unitQuantity(
  tx: Tx,
  productId: number,
  amount: number,
  uomId: number,
) {
  const [p] = await rows(
    `SELECT * FROM "Product" WHERE id=$1 AND active AND "goodsType"='Goods'`,
    [id(productId)],
    tx,
  );
  if (!p) throw new Error("Select an active goods product.");
  const units = await rows(
    `SELECT * FROM "UnitOfMeasure" WHERE id=ANY($1::int[]) AND active`,
    [[id(uomId), p.uomId]],
    tx,
  );
  const from = units.find((u) => u.id === uomId),
    to = units.find((u) => u.id === p.uomId);
  if (!from || !to) throw new Error("Unit of measure was not found.");
  return convertUom(
    finite(amount, "Quantity"),
    {
      category: from.category,
      conversionFactor: Number(from.conversionFactor),
    },
    { category: to.category, conversionFactor: Number(to.conversionFactor) },
  );
}
export async function editableCompany(
  actor: ProductionActor,
  table: string,
  record: Record<string, unknown>,
  tx: Tx,
) {
  let companyId = record.companyId;
  if (table === "ProductionMaintenance") {
    const [equipment] = await rows(
      `SELECT "companyId" FROM "ProductionEquipment" WHERE id=$1`,
      [record.equipmentId],
      tx,
    );
    companyId = equipment?.companyId;
  }
  if (companyId) await companyAccess(actor, companyId, tx);
  else if (!actor.grants.includes("manufacturing.company_all"))
    throw new Error(
      "Only a company administrator can adopt unassigned legacy records.",
    );
}
async function validateBomChildren(
  tx: Tx,
  bomId: number,
  productId: number,
  lines: ComponentInput[],
  companyId: number,
) {
  const products = new Set<number>();
  for (const line of lines) {
    id(line.productId);
    if (line.productId === productId)
      throw new Error("A product cannot be its own BOM component.");
    if (products.has(line.productId))
      throw new Error("Combine duplicate component lines.");
    products.add(line.productId);
    await unitQuantity(
      tx,
      line.productId,
      finite(line.quantity, "Component quantity"),
      id(line.uomId),
    );
    if (finite(line.scrapPercent ?? 0, "Scrap allowance", true) > 100)
      throw new Error("Scrap allowance cannot exceed 100 percent.");
    if (line.childBomId) {
      const [child] = await rows(
        `SELECT * FROM "BomHeader" WHERE id=$1`,
        [id(line.childBomId)],
        tx,
      );
      if (
        !child ||
        child.companyId !== companyId ||
        child.finishedProductId !== line.productId ||
        !["Approved", "Active"].includes(child.status) ||
        !child.active
      )
        throw new Error(
          "Select an approved child BOM for the component and company.",
        );
      const visited = new Set<number>([bomId]);
      async function walk(key: number) {
        if (visited.has(key))
          throw new Error("Circular BOM dependencies are not permitted.");
        visited.add(key);
        const children = await rows(
          `SELECT "childBomId" FROM "BomLine" WHERE "bomId"=$1 AND "childBomId" IS NOT NULL`,
          [key],
          tx,
        );
        for (const c of children) await walk(c.childBomId);
        visited.delete(key);
      }
      await walk(child.id);
    }
  }
}
export async function saveProductionMaster(
  section: string,
  input: Record<string, unknown>,
  actor: ProductionActor,
) {
  const spec = PRODUCTION_MASTERS[section];
  if (!spec) throw new Error("Unknown production master.");
  if (section === "maintenance") permit(actor, "manufacturing.maintenance");
  else if (section === "ecos") permit(actor, "manufacturing.plm");
  else if (section === "subcontracting")
    permit(actor, "manufacturing.subcontract");
  else if (section === "quality-points") permit(actor, "manufacturing.quality");
  else configurationAccess(actor, section);
  if (
    section === "companies" &&
    !actor.grants.includes("manufacturing.company_all")
  )
    throw new Error("Company administration permission is required.");
  return transaction(async (tx) => {
    const recordId = input.id ? id(input.id) : null;
    const [before] = recordId
      ? await rows(
          `SELECT * FROM ${quote(spec.table)} WHERE id=$1 FOR UPDATE`,
          [recordId],
          tx,
        )
      : [];
    if (recordId && !before) throw new Error("Record not found.");
    if (before) await editableCompany(actor, spec.table, before, tx);
    if (
      before &&
      ["BomHeader", "RoutingHeader"].includes(spec.table) &&
      before.status !== "Draft"
    )
      throw new Error(
        "Approved revisions are immutable. Create a revision instead.",
      );
    if (
      before &&
      [
        "ProductionMaintenance",
        "ProductionChangeOrder",
        "ProductionSubcontract",
      ].includes(spec.table) &&
      !["New", "Draft"].includes(before.status)
    )
      throw new Error("Only draft records can be edited.");
    const data: Record<string, unknown> = {};
    for (const f of spec.fields) {
      const value = input[f.key] ?? before?.[f.key] ?? f.default;
      if (f.required && (value == null || value === ""))
        throw new Error(`${f.label} is required.`);
      if (["checklist", "holidays"].includes(f.key)) {
        data[f.key] = JSON.stringify(array(value || []));
        continue;
      }
      if (f.type === "multiselect") {
        data[f.key] = JSON.stringify(array(value || []).map((v) => id(v)));
        continue;
      }
      if (f.type === "boolean") {
        data[f.key] = value === true || value === "true";
        continue;
      }
      if (f.reference) {
        data[f.key] = value ? id(value, f.label) : null;
        continue;
      }
      if (f.type === "number") {
        data[f.key] =
          value == null || value === ""
            ? null
            : ["minimum", "maximum"].includes(f.key)
              ? Number(value)
              : finite(value, f.label, true);
        if (data[f.key] !== null && !Number.isFinite(Number(data[f.key])))
          throw new Error(`${f.label} must be numeric.`);
        continue;
      }
      if (f.type === "date" || f.type === "datetime") {
        data[f.key] = value ? validDate(value, f.label) : null;
        continue;
      }
      const text = String(value ?? "").trim();
      if (text.length > 20000) throw new Error(`${f.label} is too long.`);
      if (f.options && !f.options.includes(text))
        throw new Error(`Invalid ${f.label}.`);
      data[f.key] = text || null;
    }
    if (data.companyId) await companyAccess(actor, data.companyId, tx);
    if (before?.companyId && data.companyId !== before.companyId)
      throw new Error("A record's company cannot be changed.");
    const refTables: Record<string, string> = {
      companies: "ProductionCompany",
      users: "User",
      products: "Product",
      uom: "UnitOfMeasure",
      locations: "StockLocation",
      categories: "ProductCategory",
      calendars: "ProductionCalendar",
      "work-centers": "WorkCenter",
      teams: "ProductionMaintenanceTeam",
      equipment: "ProductionEquipment",
      boms: "BomHeader",
      routings: "RoutingHeader",
      orders: "ManufacturingOrder",
    };
    for (const f of spec.fields.filter(
      (f) => f.reference && f.type !== "multiselect",
    )) {
      const value = data[f.key];
      if (!value) continue;
      const [target] = await rows(
        `SELECT * FROM ${quote(refTables[f.reference!]!)} WHERE id=$1`,
        [value],
        tx,
      );
      if (!target || target.active === false || target.status === "Inactive")
        throw new Error(`${f.label} must reference an active record.`);
      if (
        target.companyId &&
        data.companyId &&
        target.companyId !== data.companyId
      )
        throw new Error(`${f.label} belongs to a different company.`);
      if (f.reference === "locations") {
        const [warehouse] = await rows(
          `SELECT "companyId" FROM "Warehouse" WHERE id=$1`,
          [target.warehouseId],
          tx,
        );
        if (data.companyId && warehouse?.companyId !== data.companyId)
          throw new Error("Location must belong to the selected company.");
      }
    }
    if (spec.table === "ProductionCalendar") {
      if (
        !Number.isInteger(data.startHour) ||
        !Number.isInteger(data.endHour) ||
        Number(data.startHour) < 0 ||
        Number(data.endHour) > 24 ||
        Number(data.startHour) >= Number(data.endHour)
      )
        throw new Error("Configure a valid daily working window.");
      const days = String(data.weekdays).split(",").map(Number);
      if (
        !days.length ||
        days.some((d) => !Number.isInteger(d) || d < 1 || d > 7)
      )
        throw new Error("Weekdays must be numbers from 1 to 7.");
      Temporal.Now.zonedDateTimeISO(String(data.timezone));
      data.holidays = JSON.stringify(
        array(data.holidays || []).map((v) =>
          validDate(v, "Holiday").toISOString().slice(0, 10),
        ),
      );
    }
    if (spec.table === "WorkCenter") {
      finite(data.capacity, "Capacity");
      finite(data.efficiency, "Efficiency");
      if (!Number.isInteger(data.capacity))
        throw new Error("Parallel capacity must be an integer.");
      for (const key of ["costPerHour", "labourPerHour", "machinePerHour"])
        if (
          !actor.grants.includes("manufacturing.cost") &&
          input[key] !== undefined &&
          Number(input[key]) !== Number(before?.[key] || 0)
        )
          throw new Error(
            "Cost permission is required to change work-center rates.",
          );
      for (const altId of array<number>(data.alternatives)) {
        if (altId === recordId)
          throw new Error("A work center cannot be its own alternative.");
        const [alt] = await rows(
          `SELECT id FROM "WorkCenter" WHERE id=$1 AND "companyId"=$2 AND status='Active'`,
          [altId, data.companyId],
          tx,
        );
        if (!alt)
          throw new Error(
            "Alternative work centers must be active and belong to the company.",
          );
      }
    }
    if (spec.table === "BomHeader") {
      const [product] = await rows(
        `SELECT * FROM "Product" WHERE id=$1 AND active AND ("canManufacture" OR "productType" IN ('Finished Good','Semi-Finished Product'))`,
        [data.finishedProductId],
        tx,
      );
      if (!product)
        throw new Error("Select a product eligible for manufacturing.");
      await unitQuantity(
        tx,
        product.id,
        finite(data.productionQuantity, "Output quantity"),
        Number(data.uomId || product.uomId),
      );
      if (
        data.effectiveFrom &&
        data.effectiveTo &&
        data.effectiveFrom > data.effectiveTo
      )
        throw new Error("BOM effective dates are invalid.");
    }
    if (spec.table === "ProductionQualityPoint") {
      if (Number(data.samplingPercent) > 100)
        throw new Error("Sampling percentage cannot exceed 100.");
      if (
        data.minimum != null &&
        data.maximum != null &&
        Number(data.minimum) > Number(data.maximum)
      )
        throw new Error("Minimum cannot exceed maximum.");
      data.checklist = JSON.stringify(array(data.checklist || []));
    }
    if (spec.table === "ProductionMaintenance") {
      const [eq] = await rows(
        `SELECT * FROM "ProductionEquipment" WHERE id=$1`,
        [data.equipmentId],
        tx,
      );
      await companyAccess(actor, eq.companyId, tx);
      data.workCenterId ||= eq.workCenterId;
      if (data.workCenterId && data.workCenterId !== eq.workCenterId)
        throw new Error("Equipment and work center do not match.");
      if (data.scheduledStart! >= data.scheduledEnd!)
        throw new Error("Maintenance end must follow its start.");
      if (!before) {
        data.requestedId = actor.id;
        data.status = "New";
      }
    }
    if (spec.table === "ProductionDemand") {
      if (data.periodStart! >= data.periodEnd!)
        throw new Error("Planning period end must follow start.");
      if (Number(data.targetStock) < Number(data.minimumStock))
        throw new Error("Target stock cannot be below minimum stock.");
    }
    if (spec.table === "ProductionChangeOrder") {
      if (data.existingBomId === data.proposedBomId)
        throw new Error("An ECO must propose a different BOM revision.");
      const sources = await rows(
        `SELECT * FROM "BomHeader" WHERE id=ANY($1::int[])`,
        [[data.existingBomId, data.proposedBomId]],
        tx,
      );
      if (
        sources.length !== 2 ||
        sources.some(
          (b) =>
            b.finishedProductId !== data.productId ||
            b.companyId !== data.companyId,
        )
      )
        throw new Error(
          "Both BOM revisions must match the ECO product and company.",
        );
      for (const key of ["existingRoutingId", "proposedRoutingId"]) {
        if (data[key]) {
          const [route] = await rows(
            `SELECT id FROM "RoutingHeader" WHERE id=$1 AND "companyId"=$2 AND "finishedProductId"=$3`,
            [data[key], data.companyId, data.productId],
            tx,
          );
          if (!route)
            throw new Error(
              "ECO routing revisions must match the product and company.",
            );
        }
      }
      if (!before) {
        data.requestedId = actor.id;
        data.status = "Draft";
      }
    }
    if (spec.table === "ProductionSubcontract") {
      if (
        !actor.grants.includes("manufacturing.cost") &&
        input.cost !== undefined &&
        Number(input.cost) !== Number(before?.cost || 0)
      )
        throw new Error(
          "Cost permission is required to set subcontract costs.",
        );
      const [mo] = await rows(
        `SELECT * FROM "ManufacturingOrder" WHERE id=$1 AND "managedFlow" AND "companyId"=$2`,
        [data.moId, data.companyId],
        tx,
      );
      if (!mo || ["Done", "Cancelled"].includes(mo.status))
        throw new Error("Select an open manufacturing order in this company.");
      const [location] = await rows(
        `SELECT "locationType" FROM "StockLocation" WHERE id=$1`,
        [data.supplierLocationId],
        tx,
      );
      if (location?.locationType !== "Transit")
        throw new Error(
          "Subcontractor stock must use a dedicated transit location.",
        );
      if (!before) data.status = "Draft";
    }
    if (["BomHeader", "RoutingHeader"].includes(spec.table) && !before)
      data.status = "Draft";
    if (["BomHeader", "RoutingHeader"].includes(spec.table)) {
      const key =
        spec.table === "BomHeader" ? "bomReference" : "routingReference";
      const [duplicate] = await rows(
        `SELECT id FROM ${quote(spec.table)} WHERE "companyId"=$1 AND (${quote(key)}=$2 OR ("finishedProductId"=$3 AND version=$4)) AND id<>$5`,
        [
          data.companyId,
          data[key],
          data.finishedProductId,
          data.version,
          recordId || 0,
        ],
        tx,
      );
      if (duplicate)
        throw new Error(
          "The reference and product revision must be unique within the company.",
        );
    }
    const keys = Object.keys(data),
      values = Object.values(data);
    const [saved] = recordId
      ? await rows(
          `UPDATE ${quote(spec.table)} SET ${keys.map((k, i) => `${quote(k)}=$${i + 1}`).join(",")} WHERE id=$${values.length + 1} RETURNING *`,
          [...values, recordId],
          tx,
        )
      : await rows(
          `INSERT INTO ${quote(spec.table)} (${keys.map(quote).join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
          values,
          tx,
        );
    if (section === "boms" && input.lines !== undefined) {
      const lines = array<ComponentInput>(input.lines, "Components");
      await validateBomChildren(
        tx,
        saved.id,
        saved.finishedProductId,
        lines,
        saved.companyId,
      );
      await rows(`DELETE FROM "BomLine" WHERE "bomId"=$1`, [saved.id], tx);
      for (const l of lines)
        await rows(
          `INSERT INTO "BomLine" ("bomId","componentProductId",quantity,"uomId","childBomId","scrapPercent","operationSequence",notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            saved.id,
            l.productId,
            l.quantity,
            l.uomId,
            l.childBomId || null,
            l.scrapPercent || 0,
            l.operationSequence || null,
            l.notes || null,
          ],
          tx,
        );
    }
    if (section === "boms" && input.byproducts !== undefined) {
      const byproducts = array<{
        productId: number;
        quantity: number;
        uomId: number;
        costPercent: number;
      }>(input.byproducts);
      if (
        byproducts.reduce(
          (s, b) => s + finite(b.costPercent || 0, "Cost percentage", true),
          0,
        ) > 100
      )
        throw new Error(
          "By-product cost allocation cannot exceed 100 percent.",
        );
      await rows(`DELETE FROM "BomByproduct" WHERE "bomId"=$1`, [saved.id], tx);
      for (const b of byproducts) {
        if (b.productId === saved.finishedProductId)
          throw new Error("A by-product cannot be the primary product.");
        await unitQuantity(tx, b.productId, b.quantity, b.uomId);
        await rows(
          `INSERT INTO "BomByproduct" ("bomId","productId",quantity,"uomId","costPercent") VALUES ($1,$2,$3,$4,$5)`,
          [saved.id, b.productId, b.quantity, b.uomId, b.costPercent || 0],
          tx,
        );
      }
    }
    if (section === "routings" && input.operations !== undefined) {
      const operations = array<OperationInput>(input.operations);
      dependencyOrder(operations);
      await rows(
        `DELETE FROM "RoutingOperation" WHERE "routingId"=$1`,
        [saved.id],
        tx,
      );
      for (const op of operations) {
        if (
          !op.name?.trim() ||
          !Number.isInteger(op.sequence) ||
          op.sequence <= 0
        )
          throw new Error("Operations require a name and a positive sequence.");
        const [wc] = await rows(
          `SELECT id FROM "WorkCenter" WHERE id=$1 AND "companyId"=$2 AND status='Active'`,
          [op.workCenterId, saved.companyId],
          tx,
        );
        if (!wc)
          throw new Error(
            "Select an active work center in the routing's company.",
          );
        if (op.worksheetId) {
          const [document] = await rows(
            `SELECT id FROM "ProductionAttachment" WHERE id=$1 AND "companyId"=$2`,
            [id(op.worksheetId), saved.companyId],
            tx,
          );
          if (!document)
            throw new Error(
              "The worksheet must belong to the routing company.",
            );
        }
        await rows(
          `INSERT INTO "RoutingOperation" ("routingId","workCenterId","operationName",sequence,"expectedDuration","setupMinutes","cleanupMinutes",dependencies,instructions,"worksheetId","qualityRequired") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            saved.id,
            op.workCenterId,
            op.name,
            op.sequence,
            finite(op.minutes, "Duration", true),
            finite(op.setupMinutes || 0, "Setup", true),
            finite(op.cleanupMinutes || 0, "Cleanup", true),
            JSON.stringify(op.dependencies),
            op.instructions || null,
            op.worksheetId || null,
            op.qualityRequired === true,
          ],
          tx,
        );
      }
    }
    await event(
      tx,
      actor,
      spec.table,
      saved.id,
      before ? "Updated" : "Created",
      before,
      {
        ...saved,
        lines: input.lines,
        byproducts: input.byproducts,
        operations: input.operations,
      },
    );
    return saved;
  });
}
export async function approveMaster(
  section: string,
  recordId: number,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.approve");
  if (!["boms", "routings"].includes(section))
    throw new Error("Select a BOM or routing.");
  return transaction(async (tx) => {
    const table = PRODUCTION_MASTERS[section].table;
    const [record] = await rows(
      `SELECT * FROM ${quote(table)} WHERE id=$1 FOR UPDATE`,
      [id(recordId)],
      tx,
    );
    if (!record || record.status !== "Draft")
      throw new Error("Only draft revisions can be approved.");
    await companyAccess(actor, record.companyId, tx);
    if (section === "boms") {
      const lines = await rows(
        `SELECT * FROM "BomLine" WHERE "bomId"=$1`,
        [recordId],
        tx,
      );
      if (!lines.length)
        throw new Error(
          "Add at least one positive component quantity before approval.",
        );
      await validateBomChildren(
        tx,
        recordId,
        record.finishedProductId,
        lines.map((l) => ({
          productId: l.componentProductId,
          quantity: Number(l.quantity),
          uomId: l.uomId,
          childBomId: l.childBomId,
          scrapPercent: Number(l.scrapPercent),
        })),
        record.companyId,
      );
    } else {
      const ops = await rows(
        `SELECT * FROM "RoutingOperation" WHERE "routingId"=$1`,
        [recordId],
        tx,
      );
      if (!ops.length)
        throw new Error("Add routing operations before approval.");
      dependencyOrder(
        ops.map((o) => ({
          sequence: o.sequence,
          dependencies: array<number>(o.dependencies),
        })),
      );
    }
    await rows(
      `UPDATE ${quote(table)} SET status='Approved',"approvedById"=$1,"approvedAt"=now() WHERE id=$2`,
      [actor.id, recordId],
      tx,
    );
    await event(tx, actor, table, recordId, "Approved", record, {
      status: "Approved",
    });
    return record;
  });
}
export async function reviseMaster(
  section: string,
  recordId: number,
  companyId: number | undefined,
  actor: ProductionActor,
) {
  permit(actor, "manufacturing.configure");
  if (!["boms", "routings"].includes(section))
    throw new Error("Select a BOM or routing.");
  return transaction(async (tx) => {
    const spec = PRODUCTION_MASTERS[section];
    const [source] = await rows(
      `SELECT * FROM ${quote(spec.table)} WHERE id=$1`,
      [id(recordId)],
      tx,
    );
    if (!source) throw new Error("Revision source not found.");
    if (!source.companyId) permit(actor, "manufacturing.company_all");
    const company = await companyAccess(
      actor,
      companyId || source.companyId,
      tx,
    );
    if (source.companyId && source.companyId !== company.id)
      throw new Error("Revisions must stay in the original company.");
    const data: Record<string, unknown> = Object.fromEntries(
      spec.fields.map((f) => [f.key, source[f.key]]),
    );
    data.companyId = company.id;
    data.previousVersionId = source.id;
    data.active = true;
    data.version = `${source.version}.R-${randomUUID().slice(0, 6)}`;
    const referenceKey =
      section === "boms" ? "bomReference" : "routingReference";
    data[referenceKey] =
      `${source[referenceKey]}-R-${randomUUID().slice(0, 6)}`;
    if (section === "boms") {
      const product = (
        await rows(
          `SELECT "uomId" FROM "Product" WHERE id=$1`,
          [source.finishedProductId],
          tx,
        )
      )[0];
      data.uomId ||= product.uomId;
      const lines = await rows(
        `SELECT * FROM "BomLine" WHERE "bomId"=$1`,
        [recordId],
        tx,
      );
      data.lines = lines.map((l) => ({
        productId: l.componentProductId,
        quantity: Number(l.quantity),
        uomId: l.uomId,
        childBomId: l.childBomId,
        scrapPercent: Number(l.scrapPercent),
        notes: l.notes,
      }));
      data.byproducts = await rows(
        `SELECT * FROM "BomByproduct" WHERE "bomId"=$1`,
        [recordId],
        tx,
      );
    } else {
      const ops = await rows(
        `SELECT * FROM "RoutingOperation" WHERE "routingId"=$1`,
        [recordId],
        tx,
      );
      data.operations = ops.map((o) => ({
        name: o.operationName,
        sequence: o.sequence,
        workCenterId: o.workCenterId,
        minutes: Number(o.expectedDuration) * (source.companyId ? 1 : 60),
        setupMinutes: Number(o.setupMinutes),
        cleanupMinutes: Number(o.cleanupMinutes),
        dependencies: array(o.dependencies),
        instructions: o.instructions,
        worksheetId: o.worksheetId,
        qualityRequired: o.qualityRequired,
      }));
    }
    const saved = await saveProductionMaster(section, data, actor);
    await rows(
      `UPDATE ${quote(spec.table)} SET "previousVersionId"=$1 WHERE id=$2`,
      [recordId, saved.id],
      tx,
    );
    return saved;
  });
}
