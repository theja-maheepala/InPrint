#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/80109e40c003120b7d5d3b860990ed523a5f1419f1b49cb5c832a8a42d889cde/contract';
import endContract from '../../snapshots/80109e40c003120b7d5d3b860990ed523a5f1419f1b49cb5c832a8a42d889cde/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bfd2003d13eadb512ae53f16a067d139fa34471da24e7511b9eff2f4ffacea13/contract';
import startContract from '../../snapshots/bfd2003d13eadb512ae53f16a067d139fa34471da24e7511b9eff2f4ffacea13/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('operatingHours', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('remarks', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('status', 'text', {
          notNull: true,
          default: lit('Active'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('storageCapacity', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'address',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'city',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'companyName',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'contactEmail',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'contactNumber',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'contactPerson',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'district',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'postalCode',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Warehouse',
        column: 'province',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'Warehouse',
        column: 'warehouseCode',
        type: 'text',
      }),
      this.addUnique({
        schema: 'public',
        table: 'Warehouse',
        constraint: 'Warehouse_warehouseCode_key',
        columns: ['warehouseCode'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
