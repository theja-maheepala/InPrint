#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/058373e0071a06021d2fabb40f7b0d51679133576df092c5f79b9fdc7556a550/contract';
import startContract from '../../snapshots/058373e0071a06021d2fabb40f7b0d51679133576df092c5f79b9fdc7556a550/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/42a1a5d21584b2958df11c2b920f0091a3beb00a916131fbb8f2092268ee173a/contract';
import endContract from '../../snapshots/42a1a5d21584b2958df11c2b920f0091a3beb00a916131fbb8f2092268ee173a/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'AuditLog',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('changes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('entityId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entityType', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('summary', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userEmail', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('userName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'AuditLog_action_check_e116e77d',
            sql`"action" IN ('USER_LOGIN', 'USER_LOGOUT', 'USER_CREATED', 'USER_UPDATED', 'USER_PASSWORD_CHANGED', 'ADMIN_SETUP', 'MATERIAL_CREATED', 'MATERIAL_UPDATED', 'MATERIAL_STOCK_RECEIVED', 'MATERIAL_CSV_IMPORTED', 'WAREHOUSE_CREATED', 'OPERATING_HOURS_CREATED', 'MANUFACTURING_ORDER_CREATED', 'MANUFACTURING_ORDER_UPDATED', 'MANUFACTURING_ORDER_DELETED')`,
          ),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AuditLog',
        foreignKey: {
          name: 'AuditLog_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
