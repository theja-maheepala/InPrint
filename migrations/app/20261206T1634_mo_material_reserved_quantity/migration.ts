#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/058373e0071a06021d2fabb40f7b0d51679133576df092c5f79b9fdc7556a550/contract';
import endContract from '../../snapshots/058373e0071a06021d2fabb40f7b0d51679133576df092c5f79b9fdc7556a550/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/2a2702e0a7cf0b13eed5d568c633c00a8cbe3db6d9a8962e36b8eea976d241fb/contract';
import startContract from '../../snapshots/2a2702e0a7cf0b13eed5d568c633c00a8cbe3db6d9a8962e36b8eea976d241fb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'MoMaterialLine',
        column: col('reservedQuantity', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
