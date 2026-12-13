#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0019ffcd61bea68beb040eb3a2a6218294edc4502debf227467a2eb76c4116af/contract';
import startContract from '../../snapshots/0019ffcd61bea68beb040eb3a2a6218294edc4502debf227467a2eb76c4116af/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/3f854e82683a9870acd4b3209176462b6653acfc12fc22a7472e1ffd182b23ba/contract';
import endContract from '../../snapshots/3f854e82683a9870acd4b3209176462b6653acfc12fc22a7472e1ffd182b23ba/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'ProductionQualityPoint',
        column: col('samplingPercent', 'numeric', {
          notNull: true,
          default: lit('10'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
