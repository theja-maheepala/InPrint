#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/b2e61859f757c69c43f133efd50a34e5e6f1aed1c36554940488e226e272ae76/contract';
import startContract from '../../snapshots/b2e61859f757c69c43f133efd50a34e5e6f1aed1c36554940488e226e272ae76/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e154821016ad6ee31089394624cfb67857d2c7a8ade1e368059508533cd3cc71/contract';
import endContract from '../../snapshots/e154821016ad6ee31089394624cfb67857d2c7a8ade1e368059508533cd3cc71/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addUnique({
        schema: 'public',
        table: 'Product',
        constraint: 'Product_barcode_key',
        columns: ['barcode'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'StockMove',
        constraint: 'StockMove_referenceNo_key',
        columns: ['referenceNo'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'UnitOfMeasure',
        constraint: 'UnitOfMeasure_uomCode_key',
        columns: ['uomCode'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryCostLayer',
        index: 'InventoryCostLayer_productId_createdAt_idx_58d1a09b',
        columns: ['productId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryEvent',
        index: 'InventoryEvent_entity_entityId_idx_efadd7fc',
        columns: ['entity', 'entityId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryOperationType',
        index: 'InventoryOperationType_destinationId_idx_1646ee5c',
        columns: ['destinationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryOperationType',
        index: 'InventoryOperationType_sourceId_idx_d92a2571',
        columns: ['sourceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryReservation',
        index: 'InventoryReservation_reference_status_idx_b76a9833',
        columns: ['reference', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_scheduledDate_idx_aabaf1e2',
        columns: ['scheduledDate'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_status_movementType_idx_c41342ba',
        columns: ['status', 'movementType'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryOperationType',
        foreignKey: {
          name: 'InventoryOperationType_destinationId_fkey',
          columns: ['destinationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryOperationType',
        foreignKey: {
          name: 'InventoryOperationType_sourceId_fkey',
          columns: ['sourceId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
