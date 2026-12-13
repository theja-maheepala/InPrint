#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/518a4b297c6c8c6811256c919517b79bada893c96e3fb8004a25d02b45438536/contract';
import endContract from '../../snapshots/518a4b297c6c8c6811256c919517b79bada893c96e3fb8004a25d02b45438536/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a88a0c005e5628894353e855b05e3fbeca917b86fe896ca8107c3bcae87a67ea/contract';
import startContract from '../../snapshots/a88a0c005e5628894353e855b05e3fbeca917b86fe896ca8107c3bcae87a67ea/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'InventoryBatch',
        index: 'InventoryBatch_responsibleId_idx_cc071067',
        columns: ['responsibleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryCostLayer',
        index: 'InventoryCostLayer_moveLineId_idx_3f8f3c73',
        columns: ['moveLineId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryCostLayer',
        index: 'InventoryCostLayer_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryEvent',
        index: 'InventoryEvent_actorId_idx_a58f6b4b',
        columns: ['actorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryLandedCost',
        index: 'InventoryLandedCost_receiptId_idx_9b8e07be',
        columns: ['receiptId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryLot',
        index: 'InventoryLot_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryPackage',
        index: 'InventoryPackage_locationId_idx_7aae3038',
        columns: ['locationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryPackaging',
        index: 'InventoryPackaging_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryProcurement',
        index: 'InventoryProcurement_ruleId_idx_05e770f7',
        columns: ['ruleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryQuant',
        index: 'InventoryQuant_locationId_idx_7aae3038',
        columns: ['locationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryQuant',
        index: 'InventoryQuant_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryReorderRule',
        index: 'InventoryReorderRule_locationId_idx_7aae3038',
        columns: ['locationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryReorderRule',
        index: 'InventoryReorderRule_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryReservation',
        index: 'InventoryReservation_moveId_idx_023a1115',
        columns: ['moveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryReservation',
        index: 'InventoryReservation_quantId_idx_8d5002e0',
        columns: ['quantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRoute',
        index: 'InventoryRoute_categoryId_idx_15c304f2',
        columns: ['categoryId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRoute',
        index: 'InventoryRoute_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRoute',
        index: 'InventoryRoute_warehouseId_idx_8ff93e70',
        columns: ['warehouseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRouteRule',
        index: 'InventoryRouteRule_destinationId_idx_1646ee5c',
        columns: ['destinationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRouteRule',
        index: 'InventoryRouteRule_routeId_idx_91ae2fd6',
        columns: ['routeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryRouteRule',
        index: 'InventoryRouteRule_sourceId_idx_d92a2571',
        columns: ['sourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryValuationEntry',
        index: 'InventoryValuationEntry_moveLineId_idx_3f8f3c73',
        columns: ['moveLineId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryValuationEntry',
        index: 'InventoryValuationEntry_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Product',
        index: 'Product_purchaseUomId_idx_66db3c5c',
        columns: ['purchaseUomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Product',
        index: 'Product_templateId_idx_19e0d972',
        columns: ['templateId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductCategory',
        index: 'ProductCategory_parentId_idx_6a68f597',
        columns: ['parentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockLocation',
        index: 'StockLocation_capacityUomId_idx_bbf9539e',
        columns: ['capacityUomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockLocation',
        index: 'StockLocation_parentId_idx_6a68f597',
        columns: ['parentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_batchId_idx_84d4b0b9',
        columns: ['batchId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_responsibleId_idx_cc071067',
        columns: ['responsibleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_returnOfId_idx_6d58ce9e',
        columns: ['returnOfId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_lotId_idx_89e2b884',
        columns: ['lotId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_packageId_idx_51f866f4',
        columns: ['packageId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UnitOfMeasure',
        index: 'UnitOfMeasure_referenceId_idx_81b18e2c',
        columns: ['referenceId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryBatch',
        foreignKey: {
          name: 'InventoryBatch_responsibleId_fkey',
          columns: ['responsibleId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryCostLayer',
        foreignKey: {
          name: 'InventoryCostLayer_moveLineId_fkey',
          columns: ['moveLineId'],
          references: { schema: 'public', table: 'StockMoveLine', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryCostLayer',
        foreignKey: {
          name: 'InventoryCostLayer_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryEvent',
        foreignKey: {
          name: 'InventoryEvent_actorId_fkey',
          columns: ['actorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryLandedCost',
        foreignKey: {
          name: 'InventoryLandedCost_receiptId_fkey',
          columns: ['receiptId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryLot',
        foreignKey: {
          name: 'InventoryLot_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryPackage',
        foreignKey: {
          name: 'InventoryPackage_locationId_fkey',
          columns: ['locationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryPackaging',
        foreignKey: {
          name: 'InventoryPackaging_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryProcurement',
        foreignKey: {
          name: 'InventoryProcurement_ruleId_fkey',
          columns: ['ruleId'],
          references: { schema: 'public', table: 'InventoryReorderRule', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryQuant',
        foreignKey: {
          name: 'InventoryQuant_locationId_fkey',
          columns: ['locationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryQuant',
        foreignKey: {
          name: 'InventoryQuant_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryReorderRule',
        foreignKey: {
          name: 'InventoryReorderRule_locationId_fkey',
          columns: ['locationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryReorderRule',
        foreignKey: {
          name: 'InventoryReorderRule_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryReservation',
        foreignKey: {
          name: 'InventoryReservation_moveId_fkey',
          columns: ['moveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryReservation',
        foreignKey: {
          name: 'InventoryReservation_quantId_fkey',
          columns: ['quantId'],
          references: { schema: 'public', table: 'InventoryQuant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRoute',
        foreignKey: {
          name: 'InventoryRoute_categoryId_fkey',
          columns: ['categoryId'],
          references: { schema: 'public', table: 'ProductCategory', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRoute',
        foreignKey: {
          name: 'InventoryRoute_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRoute',
        foreignKey: {
          name: 'InventoryRoute_warehouseId_fkey',
          columns: ['warehouseId'],
          references: { schema: 'public', table: 'Warehouse', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRouteRule',
        foreignKey: {
          name: 'InventoryRouteRule_destinationId_fkey',
          columns: ['destinationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRouteRule',
        foreignKey: {
          name: 'InventoryRouteRule_routeId_fkey',
          columns: ['routeId'],
          references: { schema: 'public', table: 'InventoryRoute', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryRouteRule',
        foreignKey: {
          name: 'InventoryRouteRule_sourceId_fkey',
          columns: ['sourceId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryValuationEntry',
        foreignKey: {
          name: 'InventoryValuationEntry_moveLineId_fkey',
          columns: ['moveLineId'],
          references: { schema: 'public', table: 'StockMoveLine', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryValuationEntry',
        foreignKey: {
          name: 'InventoryValuationEntry_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Product',
        foreignKey: {
          name: 'Product_purchaseUomId_fkey',
          columns: ['purchaseUomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Product',
        foreignKey: {
          name: 'Product_templateId_fkey',
          columns: ['templateId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductCategory',
        foreignKey: {
          name: 'ProductCategory_parentId_fkey',
          columns: ['parentId'],
          references: { schema: 'public', table: 'ProductCategory', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockLocation',
        foreignKey: {
          name: 'StockLocation_capacityUomId_fkey',
          columns: ['capacityUomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockLocation',
        foreignKey: {
          name: 'StockLocation_parentId_fkey',
          columns: ['parentId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMove',
        foreignKey: {
          name: 'StockMove_batchId_fkey',
          columns: ['batchId'],
          references: { schema: 'public', table: 'InventoryBatch', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMove',
        foreignKey: {
          name: 'StockMove_responsibleId_fkey',
          columns: ['responsibleId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMove',
        foreignKey: {
          name: 'StockMove_returnOfId_fkey',
          columns: ['returnOfId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_lotId_fkey',
          columns: ['lotId'],
          references: { schema: 'public', table: 'InventoryLot', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_packageId_fkey',
          columns: ['packageId'],
          references: { schema: 'public', table: 'InventoryPackage', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UnitOfMeasure',
        foreignKey: {
          name: 'UnitOfMeasure_referenceId_fkey',
          columns: ['referenceId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
