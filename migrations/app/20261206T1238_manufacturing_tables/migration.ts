#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/168a768c07cbde7a2dad9eb8796409f1d7caedd2798eb9cc29e1f3ec23e27336/contract';
import endContract from '../../snapshots/168a768c07cbde7a2dad9eb8796409f1d7caedd2798eb9cc29e1f3ec23e27336/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/de0326a8209b6a1a2663b6c532079b8e86f21dae6728979fa9cb63826a867b5e/contract';
import startContract from '../../snapshots/de0326a8209b6a1a2663b6c532079b8e86f21dae6728979fa9cb63826a867b5e/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropTable({ schema: 'public', table: 'Post' }),
      this.dropTable({ schema: 'public', table: 'User' }),
      this.createTable({
        schema: 'public',
        table: 'BomHeader',
        columns: [
          col('bomReference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('finishedProductId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productionQuantity', 'numeric', {
            notNull: true,
            default: lit('1'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('Draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('version', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'BomLine',
        columns: [
          col('bomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('componentProductId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('uomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ManufacturingOrder',
        columns: [
          col('bomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('finishedProductId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('plannedQuantity', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('routingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MoMaterialLine',
        columns: [
          col('bomLineId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('consumedQuantity', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('requiredQuantity', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MoOperationLine',
        columns: [
          col('actualDuration', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operationId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('plannedDuration', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('Pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('workCenterId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MoProduction',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantityProduced', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('quantityRejected', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Product',
        columns: [
          col('barcode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('categoryId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('cost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('productSku', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('productType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('salesPrice', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('uomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductCategory',
        columns: [
          col('categoryName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductTax',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('taxId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RoutingHeader',
        columns: [
          col('finishedProductId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('routingReference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('version', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RoutingOperation',
        columns: [
          col('expectedDuration', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operationName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('routingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sequence', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('workCenterId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'StockLocation',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('locationName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('warehouseId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'StockMove',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('movementType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('referenceNo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'StockMoveLine',
        columns: [
          col('destinationLocationId', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('sourceLocationId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('stockMoveId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Tax',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('taxName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('taxRate', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('taxType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'UnitOfMeasure',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('uomCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('uomName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Warehouse',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('warehouseName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'WorkCenter',
        columns: [
          col('costPerHour', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('workCenterName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ManufacturingOrder',
        constraint: 'ManufacturingOrder_moNumber_key',
        columns: ['moNumber'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Product',
        constraint: 'Product_productSku_key',
        columns: ['productSku'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomHeader',
        index: 'BomHeader_finishedProductId_idx_7c3c7266',
        columns: ['finishedProductId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomLine',
        index: 'BomLine_bomId_idx_7a62fe8b',
        columns: ['bomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomLine',
        index: 'BomLine_componentProductId_idx_fae5b33f',
        columns: ['componentProductId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomLine',
        index: 'BomLine_uomId_idx_46afba66',
        columns: ['uomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_bomId_idx_7a62fe8b',
        columns: ['bomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_finishedProductId_idx_7c3c7266',
        columns: ['finishedProductId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_routingId_idx_6f315794',
        columns: ['routingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoMaterialLine',
        index: 'MoMaterialLine_bomLineId_idx_d61be5f6',
        columns: ['bomLineId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoMaterialLine',
        index: 'MoMaterialLine_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoMaterialLine',
        index: 'MoMaterialLine_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoOperationLine',
        index: 'MoOperationLine_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoOperationLine',
        index: 'MoOperationLine_operationId_idx_b7fd3ea8',
        columns: ['operationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoOperationLine',
        index: 'MoOperationLine_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MoProduction',
        index: 'MoProduction_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Product',
        index: 'Product_categoryId_idx_15c304f2',
        columns: ['categoryId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Product',
        index: 'Product_uomId_idx_46afba66',
        columns: ['uomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductTax',
        index: 'ProductTax_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductTax',
        index: 'ProductTax_taxId_idx_c4d51a67',
        columns: ['taxId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingHeader',
        index: 'RoutingHeader_finishedProductId_idx_7c3c7266',
        columns: ['finishedProductId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingOperation',
        index: 'RoutingOperation_routingId_idx_6f315794',
        columns: ['routingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingOperation',
        index: 'RoutingOperation_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockLocation',
        index: 'StockLocation_warehouseId_idx_8ff93e70',
        columns: ['warehouseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_destinationLocationId_idx_307b052b',
        columns: ['destinationLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_sourceLocationId_idx_5c142354',
        columns: ['sourceLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMoveLine',
        index: 'StockMoveLine_stockMoveId_idx_018ae9a9',
        columns: ['stockMoveId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomHeader',
        foreignKey: {
          name: 'BomHeader_finishedProductId_fkey',
          columns: ['finishedProductId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomLine',
        foreignKey: {
          name: 'BomLine_bomId_fkey',
          columns: ['bomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomLine',
        foreignKey: {
          name: 'BomLine_componentProductId_fkey',
          columns: ['componentProductId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomLine',
        foreignKey: {
          name: 'BomLine_uomId_fkey',
          columns: ['uomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_bomId_fkey',
          columns: ['bomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_finishedProductId_fkey',
          columns: ['finishedProductId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_routingId_fkey',
          columns: ['routingId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoMaterialLine',
        foreignKey: {
          name: 'MoMaterialLine_bomLineId_fkey',
          columns: ['bomLineId'],
          references: { schema: 'public', table: 'BomLine', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoMaterialLine',
        foreignKey: {
          name: 'MoMaterialLine_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoMaterialLine',
        foreignKey: {
          name: 'MoMaterialLine_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoOperationLine',
        foreignKey: {
          name: 'MoOperationLine_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoOperationLine',
        foreignKey: {
          name: 'MoOperationLine_operationId_fkey',
          columns: ['operationId'],
          references: { schema: 'public', table: 'RoutingOperation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoOperationLine',
        foreignKey: {
          name: 'MoOperationLine_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MoProduction',
        foreignKey: {
          name: 'MoProduction_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Product',
        foreignKey: {
          name: 'Product_categoryId_fkey',
          columns: ['categoryId'],
          references: { schema: 'public', table: 'ProductCategory', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Product',
        foreignKey: {
          name: 'Product_uomId_fkey',
          columns: ['uomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductTax',
        foreignKey: {
          name: 'ProductTax_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductTax',
        foreignKey: {
          name: 'ProductTax_taxId_fkey',
          columns: ['taxId'],
          references: { schema: 'public', table: 'Tax', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingHeader',
        foreignKey: {
          name: 'RoutingHeader_finishedProductId_fkey',
          columns: ['finishedProductId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingOperation',
        foreignKey: {
          name: 'RoutingOperation_routingId_fkey',
          columns: ['routingId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingOperation',
        foreignKey: {
          name: 'RoutingOperation_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockLocation',
        foreignKey: {
          name: 'StockLocation_warehouseId_fkey',
          columns: ['warehouseId'],
          references: { schema: 'public', table: 'Warehouse', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_destinationLocationId_fkey',
          columns: ['destinationLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_sourceLocationId_fkey',
          columns: ['sourceLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StockMoveLine',
        foreignKey: {
          name: 'StockMoveLine_stockMoveId_fkey',
          columns: ['stockMoveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
