import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rows, transaction, pool } from "../../src/lib/stock/db";
import { saveMaster } from "../../src/lib/stock/masters";
import { createMove, postMove } from "../../src/lib/stock/ledger";
import {
  saveProductionMaster,
  approveMaster,
  reviseMaster,
} from "../../src/lib/production/masters";
import {
  createOrder,
  orderAction,
  qualityPassed,
  backorderFromSnapshot,
  editDraftOrder,
} from "../../src/lib/production/orders";
import { workAction } from "../../src/lib/production/work";
import {
  recordProduction,
  releaseProduction,
  closeOrder,
} from "../../src/lib/production/execution";
import { inspect } from "../../src/lib/production/quality";
import {
  planOrder,
  demandSuggestion,
  generateDemand,
} from "../../src/lib/production/planning";
import {
  maintenanceAction,
  ecoAction,
  sendSubcontract,
} from "../../src/lib/production/lifecycle";
import {
  listProduction,
  productionLookups,
  productionDetail,
  productionOverview,
} from "../../src/lib/production/queries";
import {
  PRODUCTION_SECTIONS,
  MANUFACTURING_REPORTS,
} from "../../src/lib/production/catalog";
import {
  GRANTS,
  dependencyOrder,
  financialSafe,
  type ProductionActor,
} from "../../src/lib/production/domain";
import { deleteManufacturing } from "../../src/lib/stock/manufacturing";
let passed = 0;
const tag = randomUUID().slice(0, 8),
  rollback = new Error("ROLLBACK_PRODUCTION_TEST");
try {
  await transaction(async (tx) => {
    const [user] = await rows(
      `SELECT id,name,email FROM "User" WHERE role='admin' ORDER BY id LIMIT 1`,
      [],
      tx,
    );
    assert.ok(user);
    const actor: ProductionActor = {
      id: user.id,
      name: user.name,
      email: user.email,
      grants: [...GRANTS, "users.manage"],
    };
    async function check(name: string, fn: () => Promise<unknown> | unknown) {
      await fn();
      console.log(`PASS ${++passed}: ${name}`);
    }
    let savepoint = 0;
    async function rejects(fn: () => Promise<unknown>, pattern: RegExp) {
      const key = `prod_reject_${++savepoint}`;
      await tx.query(`SAVEPOINT ${key}`);
      await assert.rejects(fn, pattern);
      await tx.query(`ROLLBACK TO SAVEPOINT ${key}`);
      await tx.query(`RELEASE SAVEPOINT ${key}`);
    }
    const company = await saveProductionMaster(
      "companies",
      { name: `Test production ${tag}` },
      actor,
    );
    const wh = await saveMaster(
      "warehouses",
      {
        warehouseName: `Production ${tag}`,
        warehouseCode: `P-${tag}`,
        companyName: company.name,
        address: "Test",
        city: "Test",
        province: "Test",
        district: "Test",
        postalCode: "0",
        status: "Active",
      },
      actor,
    );
    await rows(
      `UPDATE "Warehouse" SET "companyId"=$1 WHERE id=$2`,
      [company.id, wh.id],
      tx,
    );
    const locations = await rows(
      `SELECT * FROM "StockLocation" WHERE "warehouseId"=$1`,
      [wh.id],
      tx,
    );
    const loc = (type: string) =>
      locations.find((l) => l.locationType === type)!.id;
    const stock = loc("Internal"),
      vendor = loc("Vendor"),
      production = loc("Production"),
      scrap = loc("Inventory Loss"),
      transit = loc("Transit");
    const unit = await saveMaster(
      "uom",
      {
        uomName: `Production unit ${tag}`,
        uomCode: `PU-${tag}`,
        category: "Units",
        conversionFactor: 1,
        rounding: 0.001,
      },
      actor,
    );
    const category = await saveMaster(
      "categories",
      {
        categoryName: `Production ${tag}`,
        code: `PC-${tag}`,
        costingMethod: "FIFO",
        valuationMethod: "Manual",
      },
      actor,
    );
    async function product(
      name: string,
      type = "Raw Material",
      tracking = "None",
    ) {
      return saveMaster(
        "products",
        {
          productName: name,
          productSku: `${tag}-${name}`,
          goodsType: "Goods",
          productType: type,
          categoryId: category.id,
          uomId: unit.id,
          cost: 2,
          salesPrice: 10,
          tracking,
        },
        actor,
      );
    }
    const raw = await product("Input"),
      finished = await product("Output", "Finished Good"),
      byproduct = await product("Secondary");
    await rows(
      `UPDATE "Product" SET "canManufacture"=true,"canSubcontract"=true WHERE id=$1`,
      [finished.id],
      tx,
    );
    const receipt = await createMove(
      tx,
      {
        type: "Receipt",
        partner: "Test supplier",
        lines: [
          {
            productId: raw.id,
            sourceId: vendor,
            destinationId: stock,
            quantity: 100,
            unitCost: 3,
          },
        ],
      },
      actor,
    );
    await rows(
      `UPDATE "StockMove" SET status='Confirmed' WHERE id=$1`,
      [receipt.id],
      tx,
    );
    await postMove(tx, receipt.id, actor);
    const calendar = await saveProductionMaster(
      "calendars",
      { companyId: company.id, name: `Test calendar ${tag}` },
      actor,
    );
    const center = await saveProductionMaster(
      "work-centers",
      {
        companyId: company.id,
        workCenterName: `Test center ${tag}`,
        code: `WC-${tag}`,
        calendarId: calendar.id,
        costPerHour: 10,
        labourPerHour: 5,
        capacity: 1,
      },
      actor,
    );
    const bom = await saveProductionMaster(
      "boms",
      {
        companyId: company.id,
        bomReference: `B-${tag}`,
        finishedProductId: finished.id,
        productionQuantity: 1,
        uomId: unit.id,
        lines: [{ productId: raw.id, quantity: 2, uomId: unit.id }],
        byproducts: [
          {
            productId: byproduct.id,
            quantity: 0.5,
            uomId: unit.id,
            costPercent: 10,
          },
        ],
      },
      actor,
    );
    const route = await saveProductionMaster(
      "routings",
      {
        companyId: company.id,
        routingReference: `R-${tag}`,
        name: "Assembly",
        finishedProductId: finished.id,
        operations: [
          {
            name: "Prepare",
            sequence: 10,
            workCenterId: center.id,
            minutes: 5,
            dependencies: [],
          },
          {
            name: "Assemble",
            sequence: 20,
            workCenterId: center.id,
            minutes: 10,
            dependencies: [10],
          },
        ],
      },
      actor,
    );
    const input = {
      companyId: company.id,
      bomId: bom.id,
      routingId: route.id,
      quantity: 4,
      sourceLocationId: stock,
      productionLocationId: production,
      destinationLocationId: stock,
      scrapLocationId: scrap,
      responsibleId: actor.id,
      scheduledStart: "2026-12-14T09:00:00+05:30",
      overheadBudget: 8,
    };
    await check("Draft masters cannot authorize manufacturing", () =>
      rejects(() => createOrder(input, actor), /approved/),
    );
    await check("Approval requires its own permission", () =>
      rejects(
        () =>
          approveMaster("boms", bom.id, {
            ...actor,
            grants: ["manufacturing.configure"],
          }),
        /Permission denied/,
      ),
    );
    await approveMaster("boms", bom.id, actor);
    await approveMaster("routings", route.id, actor);
    await check("Approved revisions are immutable", () =>
      rejects(
        () =>
          saveProductionMaster(
            "boms",
            { id: bom.id, companyId: company.id },
            actor,
          ),
        /immutable/,
      ),
    );
    await check("Circular routing dependencies rejected", () =>
      assert.throws(
        () =>
          dependencyOrder([
            { sequence: 10, dependencies: [20] },
            { sequence: 20, dependencies: [10] },
          ]),
        /Circular/,
      ),
    );
    const order = await createOrder(input, actor);
    await check("MO stores immutable BOM and routing snapshots", async () => {
      assert.notEqual(order.bomId, bom.id);
      assert.notEqual(order.routingId, route.id);
      assert.equal(JSON.parse(order.approvedSnapshot).bom.bom.id, bom.id);
    });
    await check("Company membership is enforced in the service", () =>
      rejects(
        () =>
          orderAction(order.id, "confirm", {
            ...actor,
            grants: ["manufacturing.confirm"],
          }),
        /company/,
      ),
    );
    await check("Legacy deletion cannot bypass managed-order controls", () =>
      rejects(() => deleteManufacturing(order.id, actor), /workspace/),
    );
    await check("Draft quantity edits rescale snapshot materials", async () => {
      await editDraftOrder(
        order.id,
        {
          quantity: 5,
          responsibleId: actor.id,
          scheduledStart: input.scheduledStart,
        },
        actor,
      );
      const [line] = await rows(
        `SELECT "requiredQuantity" FROM "MoMaterialLine" WHERE "moId"=$1`,
        [order.id],
        tx,
      );
      assert.equal(Number(line.requiredQuantity), 10);
      await editDraftOrder(
        order.id,
        {
          quantity: 4,
          responsibleId: actor.id,
          scheduledStart: input.scheduledStart,
        },
        actor,
      );
    });
    await orderAction(order.id, "confirm", actor);
    await check(
      "Confirmation creates work orders and reserves the exploded BOM",
      async () => {
        const [r] = await rows(
          `SELECT sum("reservedQuantity") q FROM "MoMaterialLine" WHERE "moId"=$1`,
          [order.id],
          tx,
        );
        assert.equal(Number(r.q), 8);
        assert.equal(
          (
            await rows(
              `SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1`,
              [order.id],
              tx,
            )
          ).length,
          2,
        );
      },
    );
    await planOrder(order.id, input.scheduledStart, actor);
    await check(
      "Capacity scheduling respects operation dependencies",
      async () => {
        const slots = await rows(
          `SELECT * FROM "ProductionWorkOrder" WHERE "moId"=$1 ORDER BY sequence`,
          [order.id],
          tx,
        );
        assert.ok(
          new Date(slots[1].plannedStart) >= new Date(slots[0].plannedEnd),
        );
      },
    );
    await orderAction(order.id, "start", actor);
    const work = await rows(
      `SELECT * FROM "ProductionWorkOrder" WHERE "moId"=$1 ORDER BY sequence`,
      [order.id],
      tx,
    );
    await check("Dependent work cannot start early", () =>
      rejects(() => workAction(work[1].id, "start", {}, actor), /preceding/),
    );
    await check("Only assigned operators execute work", () =>
      rejects(
        () =>
          workAction(
            work[0].id,
            "start",
            {},
            {
              ...actor,
              id: actor.id + 100000,
              grants: ["manufacturing.execute", "manufacturing.company_all"],
            },
          ),
        /assigned/,
      ),
    );
    await workAction(work[0].id, "start", {}, actor);
    await rows(
      `UPDATE "ProductionTimeLog" SET "startedAt"=now()-interval '60 seconds' WHERE "workOrderId"=$1`,
      [work[0].id],
      tx,
    );
    await workAction(work[0].id, "pause", {}, actor);
    await check(
      "Paused time is excluded and productive time is retained",
      async () => {
        const [w] = await rows(
          `SELECT * FROM "ProductionWorkOrder" WHERE id=$1`,
          [work[0].id],
          tx,
        );
        assert.equal(Number(w.productiveSeconds), 60);
        assert.equal(w.runningSince, null);
      },
    );
    await workAction(work[0].id, "resume", {}, actor);
    await workAction(
      work[0].id,
      "complete",
      { processedQuantity: 4, rejectedQuantity: 0 },
      actor,
    );
    await workAction(work[1].id, "start", {}, actor);
    await workAction(
      work[1].id,
      "complete",
      { processedQuantity: 4, rejectedQuantity: 0 },
      actor,
    );
    const point = await saveProductionMaster(
      "quality-points",
      {
        companyId: company.id,
        name: "Dimensions",
        productId: finished.id,
        type: "Measurement",
        minimum: 9,
        maximum: 11,
      },
      actor,
    );
    // Existing orders keep their assigned controls; explicitly generate a new completion control for this test.
    const { generateChecks } = await import("../../src/lib/production/orders");
    await generateChecks(tx, order.id);
    const [qc] = await rows(
      `SELECT * FROM "ProductionQualityCheck" WHERE "moId"=$1 AND "pointId"=$2`,
      [order.id, point.id],
      tx,
    );
    const batch = {
      moId: order.id,
      key: `BATCH-${tag}`,
      quantity: 2,
      accepted: 2,
      rejected: 0,
      consumptions: [{ productId: raw.id, quantity: 4 }],
      outputs: [
        {
          productId: finished.id,
          quantity: 2,
          accepted: 2,
          rejected: 0,
          destinationId: stock,
        },
        {
          productId: byproduct.id,
          quantity: 1,
          accepted: 1,
          rejected: 0,
          destinationId: stock,
        },
      ],
    };
    await check("Strict BOM quantities are enforced atomically", () =>
      rejects(
        () =>
          recordProduction(
            { ...batch, consumptions: [{ productId: raw.id, quantity: 5 }] },
            actor,
          ),
        /Strict/,
      ),
    );
    const record = await recordProduction(batch, actor);
    await check(
      "Quality-held output is excluded from available finished stock",
      async () => {
        const [p] = await rows(
          `SELECT "onHand" FROM "Product" WHERE id=$1`,
          [finished.id],
          tx,
        );
        assert.equal(Number(p.onHand), 0);
        const [r] = await rows(
          `SELECT "materialCost","totalCost" FROM "ProductionRecord" WHERE id=$1`,
          [record.id],
          tx,
        );
        assert.equal(Number(r.materialCost), 12);
        assert.ok(Number(r.totalCost) >= 16);
      },
    );
    await check(
      "Generic inventory operations cannot bypass manufacturing quality holds",
      () =>
        rejects(
          () =>
            createMove(
              tx,
              {
                type: "Production",
                lines: [
                  {
                    productId: finished.id,
                    sourceId: order.holdLocationId,
                    destinationId: stock,
                    quantity: 1,
                  },
                ],
              },
              actor,
            ),
          /controlled manufacturing/,
        ),
    );
    await check("Production reference is idempotent", async () =>
      assert.equal((await recordProduction(batch, actor)).id, record.id),
    );
    await check("Mandatory pending inspection blocks output release", () =>
      rejects(() => releaseProduction(record.id, actor), /inspections/),
    );
    await inspect(qc.id, { measurement: 12 }, actor);
    await check(
      "Failed measurement creates an alert and blocks quality gate",
      async () => {
        assert.equal(await qualityPassed(tx, order.id), false);
        assert.equal(
          (
            await rows(
              `SELECT id FROM "ProductionQualityAlert" WHERE "checkId"=$1`,
              [qc.id],
              tx,
            )
          ).length,
          1,
        );
      },
    );
    await check("Inspection history cannot be overwritten", () =>
      rejects(() => inspect(qc.id, { measurement: 10 }, actor), /immutable/),
    );
    const reinspection = await inspect(
      qc.id,
      { reinspect: true, measurement: 10 },
      actor,
    );
    await check("Passing reinspection preserves failure history", async () => {
      assert.notEqual(reinspection.id, qc.id);
      assert.equal(
        (
          await rows(
            `SELECT result FROM "ProductionQualityCheck" WHERE id=$1`,
            [qc.id],
            tx,
          )
        )[0].result,
        "Fail",
      );
      assert.equal(await qualityPassed(tx, order.id), true);
    });
    await releaseProduction(record.id, actor);
    await check(
      "Released goods and by-products reconcile with the stock ledger",
      async () => {
        const products = await rows(
          `SELECT id,"onHand" FROM "Product" WHERE id=ANY($1::int[])`,
          [[finished.id, byproduct.id, raw.id]],
          tx,
        );
        assert.equal(
          Number(products.find((p) => p.id === finished.id)!.onHand),
          2,
        );
        assert.equal(
          Number(products.find((p) => p.id === byproduct.id)!.onHand),
          1,
        );
        assert.equal(Number(products.find((p) => p.id === raw.id)!.onHand), 96);
      },
    );
    await check("Duplicate output release is rejected", () =>
      rejects(() => releaseProduction(record.id, actor), /cannot be released/),
    );
    await check("Partial orders require an explicit backorder", () =>
      rejects(() => closeOrder(order.id, false, actor), /backorder/),
    );
    const backorder = await closeOrder(order.id, true, actor);
    await check("Backorder retains the parent and remaining quantity", () => {
      assert.equal(backorder.parentOrderId, order.id);
      assert.equal(Number(backorder.plannedQuantity), 2);
    });
    const equipment = await saveProductionMaster(
      "equipment",
      {
        companyId: company.id,
        name: "Press",
        code: `EQ-${tag}`,
        workCenterId: center.id,
      },
      actor,
    );
    const maintenance = await saveProductionMaster(
      "maintenance",
      {
        reference: `MT-${tag}`,
        equipmentId: equipment.id,
        workCenterId: center.id,
        description: "Service press",
        technicianId: actor.id,
        scheduledStart: "2026-12-15",
        scheduledEnd: "2026-12-16",
      },
      actor,
    );
    await maintenanceAction(maintenance.id, "start", {}, actor);
    await check("Maintenance blocks the work center", async () =>
      assert.equal(
        (
          await rows(
            `SELECT status FROM "WorkCenter" WHERE id=$1`,
            [center.id],
            tx,
          )
        )[0].status,
        "Maintenance",
      ),
    );
    await maintenanceAction(
      maintenance.id,
      "repair",
      { resolution: "Replaced bearing" },
      actor,
    );
    await check(
      "Repair restores availability and retains downtime",
      async () => {
        assert.equal(
          (
            await rows(
              `SELECT status FROM "WorkCenter" WHERE id=$1`,
              [center.id],
              tx,
            )
          )[0].status,
          "Active",
        );
        assert.equal(
          (
            await rows(
              `SELECT status FROM "ProductionMaintenance" WHERE id=$1`,
              [maintenance.id],
              tx,
            )
          )[0].status,
          "Repaired",
        );
      },
    );
    const revision = await reviseMaster("boms", bom.id, company.id, actor);
    await approveMaster("boms", revision.id, actor);
    const eco = await saveProductionMaster(
      "ecos",
      {
        reference: `ECO-${tag}`,
        companyId: company.id,
        productId: finished.id,
        existingBomId: bom.id,
        proposedBomId: revision.id,
        reason: "Improve specification",
        effectiveDate: "2026-01-01",
      },
      actor,
    );
    for (const action of ["submit", "review", "approve", "implement"])
      await ecoAction(eco.id, action, actor);
    await check(
      "ECO supersedes the old master without changing existing snapshots",
      async () => {
        assert.equal(
          (
            await rows(
              `SELECT status FROM "BomHeader" WHERE id=$1`,
              [bom.id],
              tx,
            )
          )[0].status,
          "Superseded",
        );
        assert.equal(
          (
            await rows(
              `SELECT "bomId" FROM "ManufacturingOrder" WHERE id=$1`,
              [order.id],
              tx,
            )
          )[0].bomId,
          order.bomId,
        );
      },
    );
    await check("Backorders preserve superseded revisions", async () => {
      const frozen = await backorderFromSnapshot(tx, order, 1, actor);
      assert.equal(frozen.masterBomId, bom.id);
      assert.equal(frozen.status, "Draft");
      assert.notEqual(frozen.bomId, bom.id);
    });
    await check("Financial fields are removed on the server", () =>
      assert.deepEqual(
        financialSafe(
          [
            {
              totalCost: 12,
              centerRate: 5,
              approvedSnapshot: "secret",
              name: "Visible",
            },
          ],
          false,
        ),
        [{ name: "Visible" }],
      ),
    );
    await check(
      "All manufacturing lists and report queries execute",
      async () => {
        for (const [section] of PRODUCTION_SECTIONS)
          await listProduction(section, {}, actor);
        for (const [report] of MANUFACTURING_REPORTS)
          await listProduction("reports", { report }, actor);
        assert.ok((await productionLookups(actor)).products.length);
        assert.ok(
          (await productionDetail("orders", order.id, actor)).related.materials
            .length,
        );
        assert.equal((await productionOverview(actor)).length, 4);
      },
    );
    const demand = await saveProductionMaster(
      "demand",
      {
        companyId: company.id,
        productId: finished.id,
        periodStart: "2026-12-14",
        periodEnd: "2026-12-31",
        forecastDemand: 10,
        targetStock: 5,
      },
      actor,
    );
    await check(
      "MPS suggestions include available stock and open production",
      async () => {
        const suggestion = await demandSuggestion(demand.id, actor, tx);
        assert.ok(suggestion.suggestedProduction > 0);
        const generated = await generateDemand(
          demand.id,
          { ...input, bomId: revision.id },
          actor,
        );
        assert.ok(generated.id);
        await rejects(
          () =>
            generateDemand(demand.id, { ...input, bomId: revision.id }, actor),
          /already exists/,
        );
      },
    );
    const outsourced = await createOrder(
      { ...input, bomId: revision.id, quantity: 1 },
      actor,
    );
    await orderAction(outsourced.id, "confirm", actor);
    const sub = await saveProductionMaster(
      "subcontracting",
      {
        reference: `SUB-${tag}`,
        companyId: company.id,
        supplier: "Test supplier",
        moId: outsourced.id,
        supplierLocationId: transit,
        receiptLocationId: stock,
        expectedDate: "2026-12-20",
        cost: 5,
      },
      actor,
    );
    await sendSubcontract(sub.id, actor);
    await check(
      "Subcontract transfer retains company stock and reserves at supplier",
      async () => {
        const [m] = await rows(
          `SELECT "sourceLocationId","subcontractCost" FROM "ManufacturingOrder" WHERE id=$1`,
          [outsourced.id],
          tx,
        );
        assert.equal(m.sourceLocationId, transit);
        assert.equal(Number(m.subcontractCost), 5);
        const [q] = await rows(
          `SELECT quantity,reserved FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2`,
          [raw.id, transit],
          tx,
        );
        assert.equal(Number(q.quantity), 2);
        assert.equal(Number(q.reserved), 2);
      },
    );
    await check(
      "Serial output, rejected units and partial close reconcile",
      async () => {
        const serialized = await product(
          "Serialized",
          "Finished Good",
          "Serial",
        );
        const b = await saveProductionMaster(
          "boms",
          {
            companyId: company.id,
            bomReference: `SER-B-${tag}`,
            finishedProductId: serialized.id,
            productionQuantity: 1,
            uomId: unit.id,
            lines: [{ productId: raw.id, quantity: 1, uomId: unit.id }],
          },
          actor,
        );
        const r = await saveProductionMaster(
          "routings",
          {
            companyId: company.id,
            routingReference: `SER-R-${tag}`,
            name: "Serial assembly",
            finishedProductId: serialized.id,
            operations: [
              {
                name: "Assemble",
                sequence: 10,
                workCenterId: center.id,
                minutes: 1,
                dependencies: [],
              },
            ],
          },
          actor,
        );
        await approveMaster("boms", b.id, actor);
        await approveMaster("routings", r.id, actor);
        const m = await createOrder(
          { ...input, bomId: b.id, routingId: r.id, quantity: 2 },
          actor,
        );
        await orderAction(m.id, "confirm", actor);
        await orderAction(m.id, "start", actor);
        const [w] = await rows(
          `SELECT id FROM "ProductionWorkOrder" WHERE "moId"=$1`,
          [m.id],
          tx,
        );
        await workAction(w.id, "start", {}, actor);
        await workAction(
          w.id,
          "complete",
          { processedQuantity: 2, rejectedQuantity: 1 },
          actor,
        );
        const lots = await rows(
          `INSERT INTO "InventoryLot" ("productId",number,kind) VALUES ($1,$2,'Serial'),($1,$3,'Serial') RETURNING id`,
          [serialized.id, `S1-${tag}`, `S2-${tag}`],
          tx,
        );
        const output = {
          moId: m.id,
          key: `SER-${tag}`,
          quantity: 2,
          accepted: 1,
          rejected: 1,
          consumptions: [{ productId: raw.id, quantity: 2 }],
          outputs: [
            {
              productId: serialized.id,
              quantity: 1,
              accepted: 1,
              rejected: 0,
              lotId: lots[0].id,
              destinationId: stock,
            },
            {
              productId: serialized.id,
              quantity: 1,
              accepted: 0,
              rejected: 1,
              lotId: lots[1].id,
              destinationId: stock,
            },
          ],
        };
        const receiptPoint = await saveProductionMaster(
          "quality-points",
          {
            companyId: company.id,
            name: "Receipt inspection",
            productId: serialized.id,
            frequency: "On Receipt",
            type: "Pass/Fail",
          },
          actor,
        );
        const samplePoint = await saveProductionMaster(
          "quality-points",
          {
            companyId: company.id,
            name: "Sample inspection",
            productId: serialized.id,
            frequency: "Random Sampling",
            samplingPercent: 100,
            type: "Checklist",
            checklist: ["Label present"],
          },
          actor,
        );
        const skippedPoint = await saveProductionMaster(
          "quality-points",
          {
            companyId: company.id,
            name: "Zero sample",
            productId: serialized.id,
            frequency: "Random Sampling",
            samplingPercent: 0,
            type: "Pass/Fail",
          },
          actor,
        );
        const produced = await recordProduction(output, actor);
        await check(
          "Receipt and sampling controls are generated per finished-goods batch",
          async () => {
            const checks = await rows(
              `SELECT * FROM "ProductionQualityCheck" WHERE "recordId"=$1`,
              [produced.id],
              tx,
            );
            assert.equal(checks.length, 2);
            assert.ok(checks.some((c) => c.pointId === receiptPoint.id));
            assert.ok(checks.some((c) => c.pointId === samplePoint.id));
            assert.ok(!checks.some((c) => c.pointId === skippedPoint.id));
            await rejects(
              () => releaseProduction(produced.id, actor),
              /inspections/,
            );
            for (const c of checks)
              await inspect(
                c.id,
                { result: "Pass", checked: ["Label present"] },
                actor,
              );
          },
        );
        await releaseProduction(produced.id, actor);
        assert.equal(
          (
            await rows(
              `SELECT status FROM "ManufacturingOrder" WHERE id=$1`,
              [m.id],
              tx,
            )
          )[0].status,
          "To Close",
        );
        assert.equal(
          Number(
            (
              await rows(
                `SELECT "onHand" FROM "Product" WHERE id=$1`,
                [serialized.id],
                tx,
              )
            )[0].onHand,
          ),
          1,
        );
        const [loss] = await rows(
          `SELECT quantity FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2 AND "lotId"=$3`,
          [serialized.id, scrap, lots[1].id],
          tx,
        );
        assert.equal(Number(loss.quantity), 1);
        const child = await closeOrder(m.id, true, actor);
        assert.equal(Number(child.plannedQuantity), 1);
      },
    );
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) {
    console.error(error);
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
console.log(`${passed} manufacturing checks passed; fixtures rolled back.`);
