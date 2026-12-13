import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rows, transaction, pool } from "../../src/lib/stock/db";
import { saveMaster, archiveMaster } from "../../src/lib/stock/masters";
import {
  createMove,
  postMove,
  transitionMove,
  defaults,
} from "../../src/lib/stock/ledger";
import {
  reserveStock,
  releaseReservation,
  countStock,
  generateProcurement,
  scanBarcode,
  landedCost,
  packageStock,
  procurementAction,
} from "../../src/lib/stock/workflows";
import { saveManufacturing } from "../../src/lib/stock/manufacturing";
import {
  loadList,
  loadOverview,
  loadLookups,
  moveDetails,
  REPORTS,
} from "../../src/lib/stock/queries";
import {
  quantity,
  convertUom,
  allocateCost,
  replenishment,
  csv,
  parseGs1,
  excelXml,
} from "../../src/lib/stock/domain";
import { SYSTEM_ROLES } from "../../src/lib/rbac";

let passed = 0;
const tag = randomUUID().slice(0, 8);
const rollback = new Error("ROLLBACK_TEST_FIXTURES");
try {
  await transaction(async (tx) => {
    const [actor] = await rows(
      `SELECT id,name,email FROM "User" WHERE role='admin' ORDER BY id LIMIT 1`,
      [],
      tx,
    );
    assert.ok(actor, "Seed an administrator before testing.");
    const asActor = { id: actor.id, name: actor.name, email: actor.email };
    async function check(name: string, fn: () => Promise<void> | void) {
      await fn();
      console.log(`PASS ${++passed}: ${name}`);
    }
    let savepoint = 0;
    async function rejects(fn: () => Promise<unknown>, pattern?: RegExp) {
      const name = `expected_${++savepoint}`;
      await tx.query(`SAVEPOINT ${name}`);
      await assert.rejects(fn, pattern);
      await tx.query(`ROLLBACK TO SAVEPOINT ${name}`);
      await tx.query(`RELEASE SAVEPOINT ${name}`);
    }
    const wh = await saveMaster(
      "warehouses",
      {
        warehouseName: `Acceptance ${tag}`,
        warehouseCode: `TEST-${tag}`,
        companyName: "Test fixture",
        address: "Test",
        city: "Test",
        province: "Test",
        district: "Test",
        postalCode: "0",
        status: "Active",
      },
      asActor,
    );
    const locs = await rows(
      `SELECT * FROM "StockLocation" WHERE "warehouseId"=$1`,
      [wh.id],
      tx,
    );
    const stock = locs.find((l) => l.locationType === "Internal")!.id,
      vendor = locs.find((l) => l.locationType === "Vendor")!.id,
      customer = locs.find((l) => l.locationType === "Customer")!.id,
      loss = locs.find((l) => l.locationType === "Inventory Loss")!.id;
    const category = await saveMaster(
      "categories",
      {
        categoryName: `Test ${tag}`,
        code: `CAT-${tag}`,
        costingMethod: "Standard Cost",
        valuationMethod: "Manual",
      },
      asActor,
    );
    const unit = await saveMaster(
      "uom",
      {
        uomName: `Test unit ${tag}`,
        uomCode: `U-${tag}`,
        category: "Units",
        conversionFactor: 1,
        rounding: 0.001,
      },
      asActor,
    );
    const product = async (
      name: string,
      categoryId = category.id,
      tracking = "None",
      productType = "Raw Material",
    ) =>
      saveMaster(
        "products",
        {
          productName: name,
          productSku: `${tag}-${name}`,
          goodsType: "Goods",
          productType,
          categoryId,
          uomId: unit.id,
          cost: 2,
          salesPrice: 5,
          tracking,
        },
        asActor,
      );
    const p = await product("Primary");
    const qty = async (productId: number, locationId?: number) =>
      Number(
        (
          await rows(
            `SELECT coalesce(sum(q.quantity),0) qty FROM "InventoryQuant" q JOIN "StockLocation" l ON l.id=q."locationId" WHERE q."productId"=$1 AND l."locationType" IN ('Internal','Transit') AND ($2::int IS NULL OR q."locationId"=$2)`,
            [productId, locationId ?? null],
            tx,
          )
        )[0].qty,
      );
    async function receipt(
      productId: number,
      amount: number,
      cost = 2,
      lotId?: number,
    ) {
      const m = await createMove(
        tx,
        {
          type: "Receipt",
          partner: "Acceptance supplier",
          lines: [
            {
              productId,
              sourceId: vendor,
              destinationId: stock,
              quantity: amount,
              unitCost: cost,
              lotId,
            },
          ],
        },
        asActor,
      );
      await transitionMove(m.id, "confirm", asActor);
      await postMove(tx, m.id, asActor);
      return m;
    }
    await check(
      "TC-001 product creation persists a unique inventory identity",
      () => assert.ok(p.id),
    );
    await check("TC-002 duplicate SKU rejected", () =>
      rejects(() => product("Primary"), /duplicate key/),
    );
    await check(
      "TC-003 warehouses create default process locations",
      async () => {
        assert.equal(locs.length, 9);
        await defaults(tx, wh.id);
        assert.equal(
          (
            await rows(
              `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1`,
              [wh.id],
              tx,
            )
          ).length,
          9,
        );
      },
    );
    const dest = await saveMaster(
      "locations",
      {
        locationName: "Destination",
        code: `DEST-${tag}`,
        warehouseId: wh.id,
        locationType: "Internal",
        capacity: 1000,
      },
      asActor,
    );
    await check("TC-004 storage location saved under selected warehouse", () =>
      assert.equal(dest.warehouseId, wh.id),
    );
    let initialReceipt: number;
    await check(
      "TC-005 receiving 100 units increases usable stock by 100",
      async () => {
        initialReceipt = (await receipt(p.id, 100)).id;
        assert.equal(await qty(p.id), 100);
      },
    );
    await check(
      "Draft and confirmed operations do not change on hand",
      async () => {
        const move = await createMove(
          tx,
          {
            type: "Delivery",
            partner: "Test customer",
            lines: [
              {
                productId: p.id,
                sourceId: stock,
                destinationId: customer,
                quantity: 1,
              },
            ],
          },
          asActor,
        );
        assert.equal(await qty(p.id), 100);
        await transitionMove(move.id, "confirm", asActor);
        assert.equal(await qty(p.id), 100);
        await transitionMove(move.id, "cancel", asActor);
      },
    );
    await check(
      "TC-006 transferring 20 preserves total and updates both locations",
      async () => {
        const m = await createMove(
          tx,
          {
            type: "Transfer",
            lines: [
              {
                productId: p.id,
                sourceId: stock,
                destinationId: dest.id,
                quantity: 20,
              },
            ],
          },
          asActor,
        );
        await transitionMove(m.id, "confirm", asActor);
        await transitionMove(m.id, "reserve", asActor);
        await postMove(tx, m.id, asActor);
        assert.equal(await qty(p.id, stock), 80);
        assert.equal(await qty(p.id, dest.id), 20);
        assert.equal(await qty(p.id), 100);
      },
    );
    await check("TC-007 delivery reduces source stock by 10", async () => {
      const m = await createMove(
        tx,
        {
          type: "Delivery",
          partner: "Test customer",
          lines: [
            {
              productId: p.id,
              sourceId: stock,
              destinationId: customer,
              quantity: 10,
            },
          ],
        },
        asActor,
      );
      await transitionMove(m.id, "confirm", asActor);
      await postMove(tx, m.id, asActor);
      assert.equal(await qty(p.id, stock), 70);
      assert.equal(await qty(p.id), 90);
    });
    const q = (
      await rows(
        `SELECT * FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2`,
        [p.id, stock],
        tx,
      )
    )[0];
    let reservationId: number;
    await check(
      "TC-008 reservations reduce free stock without changing on hand",
      async () => {
        reservationId = (
          await reserveStock(q.id, 30, "Acceptance order", asActor)
        ).id;
        const [balance] = await rows(
          `SELECT * FROM "InventoryQuant" WHERE id=$1`,
          [q.id],
          tx,
        );
        assert.equal(Number(balance.quantity), 70);
        assert.equal(Number(balance.reserved), 30);
      },
    );
    await check("Double allocation rejected with no balance changes", () =>
      rejects(
        () => reserveStock(q.id, 41, "Overbooking", asActor),
        /Insufficient/,
      ),
    );
    await check("TC-009 releasing restores availability", async () => {
      await releaseReservation(reservationId!, asActor);
      assert.equal(
        Number(
          (
            await rows(
              `SELECT reserved FROM "InventoryQuant" WHERE id=$1`,
              [q.id],
              tx,
            )
          )[0].reserved,
        ),
        0,
      );
    });
    await check(
      "TC-010 counted adjustment requires approval and posts the difference",
      async () => {
        const m = await countStock(
          { quantId: q.id, counted: 65, reason: "Physical stock count" },
          asActor,
        );
        await transitionMove(m.id, "confirm", asActor);
        await rejects(() => postMove(tx, m.id, asActor), /approve/);
        await transitionMove(m.id, "approve", asActor);
        await postMove(tx, m.id, asActor);
        assert.equal(await qty(p.id, stock), 65);
      },
    );
    await check("TC-011 scrap removes 5 from usable inventory", async () => {
      const m = await createMove(
        tx,
        {
          type: "Scrap",
          remarks: "Damaged",
          lines: [
            {
              productId: p.id,
              sourceId: stock,
              destinationId: loss,
              quantity: 5,
            },
          ],
        },
        asActor,
      );
      await transitionMove(m.id, "confirm", asActor);
      await postMove(tx, m.id, asActor);
      assert.equal(await qty(p.id, stock), 60);
    });
    await check(
      "TC-012 replenishment respects minimum, maximum and multiples",
      async () => {
        const rule = await saveMaster(
          "reordering-rules",
          {
            productId: p.id,
            locationId: stock,
            minQty: 100,
            maxQty: 200,
            multipleQty: 12,
            vendor: "Supplier",
            route: "Buy",
            leadDays: 1,
          },
          asActor,
        );
        const r = await generateProcurement(rule.id, asActor);
        assert.equal(Number(r.quantity), 144);
        await rejects(
          () => generateProcurement(rule.id, asActor),
          /already exists/,
        );
      },
    );
    await check("TC-013 lot identity follows receipt movements", async () => {
      const tracked = await product("Tracked", category.id, "Lot");
      const lot = await saveMaster(
        "lots",
        {
          number: `LOT-${tag}`,
          productId: tracked.id,
          kind: "Lot",
          manufacturingDate: "2026-01-01",
          expirationDate: "2099-01-01",
        },
        asActor,
      );
      await receipt(tracked.id, 10, 2, lot.id);
      assert.equal(
        (
          await rows(
            `SELECT quantity FROM "InventoryQuant" WHERE "lotId"=$1 AND "locationId"=$2`,
            [lot.id, stock],
            tx,
          )
        )[0].quantity,
        "10",
      );
    });
    await check("TC-014 invalid barcode is rejected", () =>
      rejects(() => scanBarcode(`missing-${tag}`), /not found/),
    );
    await check(
      "TC-015 and TC-016 manufacturing atomically consumes components and receives finished goods",
      async () => {
        const finished = await product(
          "Finished",
          category.id,
          "None",
          "Finished Good",
        );
        const input = {
          finishedProductId: finished.id,
          plannedQuantity: 2,
          status: "Planned",
          bomReference: "Acceptance BOM",
          routingReference: "Acceptance route",
          materials: [{ productId: p.id, requiredQty: 4, reservedQty: 4 }],
          operations: [
            {
              sequence: 10,
              operationName: "Assemble",
              workCenter: `Test ${tag}`,
              plannedDuration: 1,
            },
          ],
        };
        const mo = await saveManufacturing(input, asActor);
        const before = await qty(p.id);
        await saveManufacturing(
          { ...input, id: mo.id, status: "Completed", destinationId: stock },
          asActor,
        );
        assert.equal(await qty(p.id), before - 4);
        assert.equal(await qty(finished.id), 2);
        assert.ok(
          (
            await rows(
              `SELECT status FROM "MoOperationLine" WHERE "moId"=$1`,
              [mo.id],
              tx,
            )
          ).every((o) => o.status === "Completed"),
        );
        await rejects(
          () => saveManufacturing({ ...input, id: mo.id }, asActor),
          /cannot be edited/,
        );
      },
    );
    for (const method of ["FIFO", "AVCO"])
      await check(
        `${method === "FIFO" ? "TC-017" : "TC-018"} ${method} cost layers produce correct remaining valuation`,
        async () => {
          const cat = await saveMaster(
            "categories",
            {
              categoryName: `${method} ${tag}`,
              code: `${method}-${tag}`,
              costingMethod: method,
              valuationMethod: "Manual",
            },
            asActor,
          );
          const item = await product(method, cat.id);
          await receipt(item.id, 10, 2);
          await receipt(item.id, 10, 4);
          const m = await createMove(
            tx,
            {
              type: "Delivery",
              partner: "Customer",
              lines: [
                {
                  productId: item.id,
                  sourceId: stock,
                  destinationId: customer,
                  quantity: 15,
                },
              ],
            },
            asActor,
          );
          await transitionMove(m.id, "confirm", asActor);
          await postMove(tx, m.id, asActor);
          const [v] = await rows(
            `SELECT sum(remaining*"unitCost") value FROM "InventoryCostLayer" WHERE "productId"=$1`,
            [item.id],
            tx,
          );
          assert.equal(Number(v.value), method === "FIFO" ? 20 : 15);
        },
      );
    await check(
      "TC-019 archived products unavailable for new movements",
      async () => {
        const item = await product("Archived");
        await archiveMaster("products", item.id, asActor);
        await rejects(() => receipt(item.id, 1), /active goods/);
      },
    );
    await check(
      "TC-020 roles separate adjustment approval, valuation and warehouse execution",
      () => {
        const operator = SYSTEM_ROLES.find(
          (r) => r.code === "warehouse-operator",
        )!;
        assert.ok(operator.permissions.includes("inventory.validate" as never));
        assert.ok(!operator.permissions.includes("inventory.approve" as never));
        assert.ok(
          !operator.permissions.includes("inventory.valuation" as never),
        );
      },
    );
    await check(
      "Serial duplication rolls back the complete operation",
      async () => {
        const item = await product("Serial", category.id, "Serial");
        const lot = await saveMaster(
          "lots",
          { number: `SERIAL-${tag}`, kind: "Serial", productId: item.id },
          asActor,
        );
        await receipt(item.id, 1, 2, lot.id);
        await rejects(() => receipt(item.id, 1, 2, lot.id), /Duplicate serial/);
        assert.equal(await qty(item.id), 1);
      },
    );
    await check("Completed operation cannot be validated twice", () =>
      rejects(
        () => postMove(tx, initialReceipt!, asActor),
        /already completed/,
      ),
    );
    await check(
      "Return creates a linked draft and posts a reversal",
      async () => {
        const item = await product("Return");
        const original = await receipt(item.id, 7);
        const returned = await transitionMove(original.id, "return", asActor);
        assert.ok(returned);
        assert.equal(returned!.returnOfId, original.id);
        await transitionMove(returned!.id, "confirm", asActor);
        await postMove(tx, returned!.id, asActor);
        assert.equal(await qty(item.id), 0);
      },
    );
    await check(
      "Partial receipt creates an immutable completion and a draft backorder",
      async () => {
        const item = await product("Partial");
        const m = await createMove(
          tx,
          {
            type: "Receipt",
            partner: "Supplier",
            lines: [
              {
                productId: item.id,
                sourceId: vendor,
                destinationId: stock,
                quantity: 6,
                plannedQuantity: 10,
              },
            ],
          },
          asActor,
        );
        await transitionMove(m.id, "confirm", asActor);
        await postMove(tx, m.id, asActor);
        assert.equal(await qty(item.id), 6);
        const [backorder] = await rows(
          `SELECT l.quantity FROM "StockMove" m JOIN "StockMoveLine" l ON l."stockMoveId"=m.id WHERE m.origin=$1`,
          [`Backorder of ${m.referenceNo}`],
          tx,
        );
        assert.equal(Number(backorder.quantity), 4);
      },
    );
    await check(
      "Landed costs reconcile allocations and update remaining cost layers",
      async () => {
        const item = await product("Landed");
        const m = await receipt(item.id, 10);
        const cost = await saveMaster(
          "landed-costs",
          {
            reference: `LC-${tag}`,
            receiptId: m.id,
            expenseType: "Freight",
            amount: 5,
            currency: "LKR",
            method: "By Quantity",
          },
          asActor,
        );
        await landedCost(cost.id, asActor);
        const [v] = await rows(
          `SELECT sum(remaining*"unitCost") value FROM "InventoryCostLayer" WHERE "productId"=$1`,
          [item.id],
          tx,
        );
        assert.equal(Number(v.value), 25);
      },
    );
    await check(
      "Categories and locations reject circular parents",
      async () => {
        await rejects(
          () =>
            saveMaster(
              "categories",
              { ...category, parentId: category.id },
              asActor,
            ),
          /Circular/,
        );
        await rejects(
          () =>
            saveMaster("locations", { ...dest, parentId: dest.id }, asActor),
          /Circular/,
        );
      },
    );
    await check(
      "All report queries, dashboard and lookup queries execute",
      async () => {
        for (const section of [
          "products",
          "variants",
          "categories",
          "uom",
          "warehouses",
          "locations",
          "receipts",
          "stock",
          "reservations",
          "history",
          "replenishment",
          "lots",
          "expiration",
          "consignment",
          "valuation",
          "audit",
        ])
          assert.ok(await loadList(section, {}, true));
        for (const report of Object.keys(REPORTS))
          await loadList("reports", { report }, true);
        assert.ok(
          (
            await loadOverview(true, {
              warehouse: String(wh.id),
              category: String(category.id),
              from: "2020-01-01",
              to: "2099-01-01",
            })
          ).kpis,
        );
        assert.ok((await loadOverview(true)).kpis);
        assert.ok((await loadLookups()).products.length);
        assert.ok(
          (await moveDetails(initialReceipt!, false)).history.every(
            (h) => !h.after,
          ),
        );
      },
    );
    await check(
      "Quantity precision, UoM compatibility, replenishment and export safety",
      () => {
        assert.throws(() => quantity("NaN"));
        assert.throws(() => quantity(""));
        assert.throws(() => quantity(-1));
        assert.equal(
          convertUom(
            1000,
            { category: "Weight", conversionFactor: 0.001 },
            { category: "Weight", conversionFactor: 1 },
          ),
          1,
        );
        assert.throws(() =>
          convertUom(
            1,
            { category: "Weight", conversionFactor: 1 },
            { category: "Units", conversionFactor: 1 },
          ),
        );
        assert.equal(
          allocateCost(1, [1, 1, 1]).reduce((a, b) => a + b),
          1,
        );
        assert.equal(replenishment(9, 10, 20, 6), 12);
        assert.match(csv([{ name: '=IMPORTDATA("x")' }]), /'=IMPORTDATA/);
      },
    );
    await check(
      "Packing and unpacking record movements without changing total stock",
      async () => {
        const item = await product("Packed");
        await receipt(item.id, 10);
        const [quant] = await rows(
          `SELECT id FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2 AND "packageId"=0`,
          [item.id, stock],
          tx,
        );
        const pack = await saveMaster(
          "packages",
          { reference: `PACK-${tag}`, type: "Box", locationId: stock },
          asActor,
        );
        await packageStock(quant.id, 4, pack.id, asActor);
        assert.equal(await qty(item.id), 10);
        const [packed] = await rows(
          `SELECT * FROM "InventoryQuant" WHERE "productId"=$1 AND "packageId"=$2`,
          [item.id, pack.id],
          tx,
        );
        assert.equal(Number(packed.quantity), 4);
        await packageStock(packed.id, 4, 0, asActor);
        assert.equal(await qty(item.id), 10);
      },
    );
    await check(
      "Changed stock invalidates a stale counted adjustment",
      async () => {
        const item = await product("StaleCount");
        await receipt(item.id, 10);
        const [quant] = await rows(
          `SELECT id FROM "InventoryQuant" WHERE "productId"=$1 AND "locationId"=$2`,
          [item.id, stock],
          tx,
        );
        const count = await countStock(
          { quantId: quant.id, counted: 9, reason: "Cycle count" },
          asActor,
        );
        await transitionMove(count.id, "confirm", asActor);
        await transitionMove(count.id, "approve", asActor);
        await receipt(item.id, 1);
        await rejects(() => postMove(tx, count.id, asActor), /Stock changed/);
        assert.equal(await qty(item.id), 11);
      },
    );
    await check(
      "Push routes generate the next confirmed warehouse operation",
      async () => {
        const item = await product("Routed");
        const route = await saveMaster(
          "routes",
          {
            name: "Two-step receipt",
            code: `ROUTE-${tag}`,
            productId: item.id,
          },
          asActor,
        );
        await saveMaster(
          "route-rules",
          {
            routeId: route.id,
            name: "Input to stock",
            action: "Push To",
            sourceId: stock,
            destinationId: dest.id,
            procurementMethod: "Stock",
            sequence: 10,
            operationType: "Transfer",
          },
          asActor,
        );
        const received = await receipt(item.id, 3);
        const [next] = await rows(
          `SELECT * FROM "StockMove" WHERE origin LIKE $1`,
          [`${received.referenceNo} / %`],
          tx,
        );
        assert.equal(next.status, "Confirmed");
        assert.equal(next.movementType, "Transfer");
        await postMove(tx, next.id, asActor);
        assert.equal(await qty(item.id, dest.id), 3);
      },
    );
    await check(
      "Inter-warehouse replenishment generates a referenced transfer",
      async () => {
        const item = await product("ReplenishTransfer");
        await receipt(item.id, 30);
        const wh2 = await saveMaster(
          "warehouses",
          {
            warehouseName: `Second ${tag}`,
            warehouseCode: `TEST2-${tag}`,
            companyName: "Test fixture",
            address: "Test",
            city: "Test",
            province: "Test",
            district: "Test",
            postalCode: "0",
            status: "Active",
          },
          asActor,
        );
        const [location] = await rows(
          `SELECT id FROM "StockLocation" WHERE "warehouseId"=$1 AND "locationType"='Internal' ORDER BY id LIMIT 1`,
          [wh2.id],
          tx,
        );
        const rule = await saveMaster(
          "reordering-rules",
          {
            productId: item.id,
            locationId: location.id,
            minQty: 5,
            maxQty: 20,
            multipleQty: 1,
            route: "Replenish from Another Warehouse",
            leadDays: 0,
          },
          asActor,
        );
        const request = await generateProcurement(rule.id, asActor);
        await procurementAction(request.id, "confirm", asActor);
        const [transfer] = await rows(
          `SELECT * FROM "StockMove" WHERE origin=$1`,
          [request.reference],
          tx,
        );
        assert.equal(transfer.movementType, "Transfer");
        assert.equal(transfer.status, "Confirmed");
      },
    );
    await check(
      "Draft edits preserve the operation reference and keep stock unchanged",
      async () => {
        const item = await product("EditedDraft");
        const input = {
          type: "Receipt" as const,
          partner: "Supplier",
          lines: [
            {
              productId: item.id,
              sourceId: vendor,
              destinationId: stock,
              quantity: 2,
            },
          ],
        };
        const first = await createMove(tx, input, asActor);
        const edited = await createMove(
          tx,
          {
            ...input,
            id: first.id,
            lines: [{ ...input.lines[0], quantity: 5 }],
          },
          asActor,
        );
        assert.equal(edited.referenceNo, first.referenceNo);
        assert.equal(await qty(item.id), 0);
        await transitionMove(first.id, "confirm", asActor);
        await rejects(
          () => createMove(tx, { ...input, id: first.id }, asActor),
          /Only draft/,
        );
      },
    );
    await check(
      "Automated valuation stages idempotent accounting integration events",
      async () => {
        const cat = await saveMaster(
          "categories",
          {
            categoryName: `Auto ${tag}`,
            code: `AUTO-${tag}`,
            costingMethod: "FIFO",
            valuationMethod: "Automated",
          },
          asActor,
        );
        const item = await product("Accounting", cat.id);
        const m = await receipt(item.id, 2);
        const [outbox] = await rows(
          `SELECT * FROM "InventoryIntegrationEvent" WHERE reference=$1`,
          [`${m.referenceNo}:Accounting`],
          tx,
        );
        assert.equal(outbox.status, "Pending");
        assert.match(outbox.payload, /unitCost/);
      },
    );
    await check(
      "The inventory writer lock excludes a concurrent PostgreSQL connection",
      async () => {
        const other = await pool.connect();
        try {
          const result = await other.query(
            `SELECT pg_try_advisory_xact_lock(724911,1) AS acquired`,
          );
          assert.equal(result.rows[0].acquired, false);
        } finally {
          other.release();
        }
      },
    );
    await check(
      "GS1 parsing and Excel XML preserve identifiers and escape content",
      () => {
        assert.deepEqual(parseGs1("]C101012345678901281725123110LOT-A"), {
          barcode: "01234567890128",
          expiration: "2025-12-31",
          lot: "LOT-A",
        });
        assert.match(excelXml([{ sku: "0012", name: "A&B" }]), /A&amp;B/);
      },
    );
    await check(
      "Ledger balances reconcile to all completed stock movements",
      async () => {
        const mismatches = await rows(
          `SELECT q.id FROM "InventoryQuant" q WHERE q."productId" IN (SELECT id FROM "Product" WHERE "productSku" LIKE $1) AND q.quantity <> coalesce((SELECT sum(CASE WHEN ml."destinationLocationId"=q."locationId" AND coalesce(ml."destinationPackageId",ml."packageId",0)=q."packageId" THEN ml.quantity ELSE 0 END)-sum(CASE WHEN ml."sourceLocationId"=q."locationId" AND coalesce(ml."packageId",0)=q."packageId" THEN ml.quantity ELSE 0 END) FROM "StockMoveLine" ml JOIN "StockMove" m ON m.id=ml."stockMoveId" WHERE m.status='Done' AND ml."productId"=q."productId" AND coalesce(ml."lotId",0)=q."lotId" AND ml.owner=q.owner),0)`,
          [`${tag}-%`],
          tx,
        );
        assert.equal(mismatches.length, 0);
      },
    );
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) {
    console.error(error);
    process.exitCode = 1;
  } else
    console.log(
      `\n${passed} inventory acceptance checks passed. All test fixtures rolled back.`,
    );
} finally {
  await pool.end();
}
