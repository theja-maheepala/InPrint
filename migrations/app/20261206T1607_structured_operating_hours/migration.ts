#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2a2702e0a7cf0b13eed5d568c633c00a8cbe3db6d9a8962e36b8eea976d241fb/contract';
import endContract from '../../snapshots/2a2702e0a7cf0b13eed5d568c633c00a8cbe3db6d9a8962e36b8eea976d241fb/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/cbe1aae46afeb36514a307cfdb0e51c301d3050154bc4e89188ddaf4bc32dcc7/contract';
import startContract from '../../snapshots/cbe1aae46afeb36514a307cfdb0e51c301d3050154bc4e89188ddaf4bc32dcc7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'dayFrom',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'dayTo',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'fromHour',
        type: 'int4',
        temporaryDefault: sql`0`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'fromPeriod',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'toHour',
        type: 'int4',
        temporaryDefault: sql`0`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'OperatingHours',
        column: 'toPeriod',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
