#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5c842c67a7d60d221107d22f3b286a5fbc8231cfc8f22fba8f42b689f2892e74/contract';
import startContract from '../../snapshots/5c842c67a7d60d221107d22f3b286a5fbc8231cfc8f22fba8f42b689f2892e74/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bfd2003d13eadb512ae53f16a067d139fa34471da24e7511b9eff2f4ffacea13/contract';
import endContract from '../../snapshots/bfd2003d13eadb512ae53f16a067d139fa34471da24e7511b9eff2f4ffacea13/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('binLocation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('minThreshold', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('onHand', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('owner', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('reserved', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('supplier', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('warehouseName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
