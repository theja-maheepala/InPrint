#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/42a1a5d21584b2958df11c2b920f0091a3beb00a916131fbb8f2092268ee173a/contract';
import startContract from '../../snapshots/42a1a5d21584b2958df11c2b920f0091a3beb00a916131fbb8f2092268ee173a/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7030a79cac58d2614b5f5b18b2110d5b22d9a7518e14b75b695221ea35d1f910/contract';
import endContract from '../../snapshots/7030a79cac58d2614b5f5b18b2110d5b22d9a7518e14b75b695221ea35d1f910/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'AuditLog',
        constraint: 'AuditLog_action_check_e116e77d',
      }),
      this.createTable({
        schema: 'public',
        table: 'Permission',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('module', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Role',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('isSystem', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RolePermission',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('permissionId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('roleId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'AuditLog',
        constraint: 'AuditLog_action_check_a3203815',
        expression: sql`"action" IN ('USER_LOGIN', 'USER_LOGOUT', 'USER_CREATED', 'USER_UPDATED', 'USER_PASSWORD_CHANGED', 'ADMIN_SETUP', 'MATERIAL_CREATED', 'MATERIAL_UPDATED', 'MATERIAL_STOCK_RECEIVED', 'MATERIAL_CSV_IMPORTED', 'WAREHOUSE_CREATED', 'OPERATING_HOURS_CREATED', 'MANUFACTURING_ORDER_CREATED', 'MANUFACTURING_ORDER_UPDATED', 'MANUFACTURING_ORDER_DELETED', 'ROLE_CREATED', 'ROLE_UPDATED', 'ROLE_DELETED')`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Permission',
        constraint: 'Permission_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Role',
        constraint: 'Role_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'RolePermission',
        constraint: 'RolePermission_roleId_permissionId_key',
        columns: ['roleId', 'permissionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RolePermission',
        index: 'RolePermission_permissionId_idx_f46fcdf5',
        columns: ['permissionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RolePermission',
        index: 'RolePermission_roleId_idx_ffccc9a4',
        columns: ['roleId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RolePermission',
        foreignKey: {
          name: 'RolePermission_permissionId_fkey',
          columns: ['permissionId'],
          references: { schema: 'public', table: 'Permission', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RolePermission',
        foreignKey: {
          name: 'RolePermission_roleId_fkey',
          columns: ['roleId'],
          references: { schema: 'public', table: 'Role', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
