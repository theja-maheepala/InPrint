#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/80109e40c003120b7d5d3b860990ed523a5f1419f1b49cb5c832a8a42d889cde/contract';
import startContract from '../../snapshots/80109e40c003120b7d5d3b860990ed523a5f1419f1b49cb5c832a8a42d889cde/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cbe1aae46afeb36514a307cfdb0e51c301d3050154bc4e89188ddaf4bc32dcc7/contract';
import endContract from '../../snapshots/cbe1aae46afeb36514a307cfdb0e51c301d3050154bc4e89188ddaf4bc32dcc7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'Warehouse', column: 'operatingHours' }),
      this.createTable({
        schema: 'public',
        table: 'OperatingHours',
        columns: [
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('schedule', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('operatingHoursId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'Warehouse',
        index: 'Warehouse_operatingHoursId_idx_61da585f',
        columns: ['operatingHoursId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Warehouse',
        foreignKey: {
          name: 'Warehouse_operatingHoursId_fkey',
          columns: ['operatingHoursId'],
          references: { schema: 'public', table: 'OperatingHours', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
