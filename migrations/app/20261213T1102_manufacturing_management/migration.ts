#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0019ffcd61bea68beb040eb3a2a6218294edc4502debf227467a2eb76c4116af/contract';
import endContract from '../../snapshots/0019ffcd61bea68beb040eb3a2a6218294edc4502debf227467a2eb76c4116af/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e154821016ad6ee31089394624cfb67857d2c7a8ade1e368059508533cd3cc71/contract';
import startContract from '../../snapshots/e154821016ad6ee31089394624cfb67857d2c7a8ade1e368059508533cd3cc71/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BomByproduct',
        columns: [
          col('bomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('costPercent', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operationSequence', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('uomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionAttachment',
        columns: [
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('filename', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('mimeType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('moId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('size', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('storageKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('uploadedId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionCalendar',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('endHour', 'int4', {
            notNull: true,
            default: lit(17),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('holidays', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('startHour', 'int4', {
            notNull: true,
            default: lit(9),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('timezone', 'text', {
            notNull: true,
            default: lit('Asia/Colombo'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('weekdays', 'text', {
            notNull: true,
            default: lit('1,2,3,4,5'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionChangeOrder',
        columns: [
          col('approvedId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('effectiveDate', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('existingBomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('existingRoutingId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('proposedBomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('proposedRoutingId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('reason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requestedId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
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
        table: 'ProductionCompany',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('currency', 'text', {
            notNull: true,
            default: lit('LKR'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionConsumption',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moveId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('recordId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('value', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionDemand',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('actualDemand', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('forecastDemand', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('minimumStock', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('periodEnd', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('periodStart', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('plannedProduction', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('plannedReplenishment', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('targetStock', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionEquipment',
        columns: [
          col('category', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('manufacturer', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('model', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nextMaintenance', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('purchaseDate', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('responsibleId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('serialNumber', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Active'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('teamId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('warrantyExpiry', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workCenterId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionMaintenance',
        columns: [
          col('actualStart', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('downtimeSeconds', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('equipmentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('priority', 'text', {
            notNull: true,
            default: lit('Normal'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requestedId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('resolution', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('scheduledEnd', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('scheduledStart', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('New'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('technicianId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('type', 'text', {
            notNull: true,
            default: lit('Corrective Maintenance'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('workCenterId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionMaintenanceTeam',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('managerId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionMembership',
        columns: [
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionNotification',
        columns: [
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('entity', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('entityId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('readAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionOutput',
        columns: [
          col('accepted', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('destinationId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('holdMoveId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', {
            notNull: true,
            default: lit('Finished good'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('lotId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('recordId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('rejected', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('releaseMoveId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('scrapMoveId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('unitCost', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionQualityAlert',
        columns: [
          col('assignedId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('checkId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('resolution', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Open'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionQualityCheck',
        columns: [
          col('actualResult', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('attachmentId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('checklist', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inspectedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('inspectorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('maximum', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('measurement', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('minimum', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pointId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('previousCheckId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('recordId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('required', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('result', 'text', {
            notNull: true,
            default: lit('Pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('workOrderId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionQualityPoint',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('categoryId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('checklist', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('frequency', 'text', {
            notNull: true,
            default: lit('On Manufacturing Order Completion'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('maximum', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('minimum', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('operationSequence', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('productId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('required', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('type', 'text', {
            notNull: true,
            default: lit('Pass/Fail'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('unit', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('workCenterId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionRecord',
        columns: [
          col('accepted', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('centerCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('employeeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('labourCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('machineCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('materialCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('overheadCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rejected', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('releasedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('Pending Quality'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('subcontractCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('totalCost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        columns: [
          col('endAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('startAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workCenterId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('workOrderId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionSubcontract',
        columns: [
          col('companyId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('cost', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('expectedDate', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('receiptLocationId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('supplier', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('supplierLocationId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('transferMoveId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionTimeLog',
        columns: [
          col('employeeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('endedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('seconds', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('startedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workOrderId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProductionWorkOrder',
        columns: [
          col('actualEnd', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('actualStart', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('assignedId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('centerRate', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('dependencies', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('labourRate', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('machineRate', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('moId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('plannedEnd', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('plannedMinutes', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('plannedStart', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('processedQuantity', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('productiveSeconds', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('qualityRequired', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rejectedQuantity', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('runningSince', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('sequence', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('Pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('workCenterId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('worksheetId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('active', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('approvedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('approvedById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('bomType', 'text', {
          notNull: true,
          default: lit('Manufacture This Product'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('changeReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('companyId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('consumptionPolicy', 'text', {
          notNull: true,
          default: lit('Strict'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('effectiveFrom', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('effectiveTo', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('previousVersionId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomHeader',
        column: col('uomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomLine',
        column: col('childBomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomLine',
        column: col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomLine',
        column: col('operationSequence', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'BomLine',
        column: col('scrapPercent', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('approvedSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('companyId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('completedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('consumptionPolicy', 'text', {
          notNull: true,
          default: lit('Strict'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('deadline', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('destinationLocationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('holdLocationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('managedFlow', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('masterBomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('masterRoutingId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('origin', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('overheadBudget', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('overproductionPercent', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('parentOrderId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('priority', 'text', {
          notNull: true,
          default: lit('Normal'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('productionLocationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('responsibleId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('scheduledStart', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('scrapLocationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('sourceLocationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: col('subcontractCost', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('canBeComponent', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('canManufacture', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('canSubcontract', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('purchaseLeadDays', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('supplierReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('active', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('approvedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('approvedById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('companyId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingHeader',
        column: col('previousVersionId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('cleanupMinutes', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('dependencies', 'text', {
          notNull: true,
          default: lit('[]'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('qualityRequired', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('setupMinutes', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoutingOperation',
        column: col('worksheetId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('companyId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('manufacturingFlow', 'text', {
          notNull: true,
          default: lit('One-Step Manufacturing'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Warehouse',
        column: col('warehouseType', 'text', {
          notNull: true,
          default: lit('General'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('alternatives', 'text', {
          notNull: true,
          default: lit('[]'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('calendarId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('capacity', 'int4', {
          notNull: true,
          default: lit(1),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('cleanupMinutes', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('companyId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('efficiency', 'numeric', {
          notNull: true,
          default: lit('100'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('labourPerHour', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('locationId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('machinePerHour', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('managerId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('setupMinutes', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('status', 'text', {
          notNull: true,
          default: lit('Active'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WorkCenter',
        column: col('type', 'text', {
          notNull: true,
          default: lit('Station'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'ManufacturingOrder',
        column: 'createdAt',
        type: 'timestamptz(3)',
        temporaryDefault: sql`'epoch'`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionAttachment',
        constraint: 'ProductionAttachment_storageKey_key',
        columns: ['storageKey'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionChangeOrder',
        constraint: 'ProductionChangeOrder_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionCompany',
        constraint: 'ProductionCompany_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionEquipment',
        constraint: 'ProductionEquipment_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionMaintenance',
        constraint: 'ProductionMaintenance_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionMembership',
        constraint: 'ProductionMembership_companyId_userId_key',
        columns: ['companyId', 'userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionNotification',
        constraint: 'ProductionNotification_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionQualityAlert',
        constraint: 'ProductionQualityAlert_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionQualityCheck',
        constraint: 'ProductionQualityCheck_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionRecord',
        constraint: 'ProductionRecord_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionSubcontract',
        constraint: 'ProductionSubcontract_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionWorkOrder',
        constraint: 'ProductionWorkOrder_moId_sequence_key',
        columns: ['moId', 'sequence'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProductionWorkOrder',
        constraint: 'ProductionWorkOrder_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'WorkCenter',
        constraint: 'WorkCenter_code_key',
        columns: ['code'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomByproduct',
        index: 'BomByproduct_bomId_idx_7a62fe8b',
        columns: ['bomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomByproduct',
        index: 'BomByproduct_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomByproduct',
        index: 'BomByproduct_uomId_idx_46afba66',
        columns: ['uomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomHeader',
        index: 'BomHeader_approvedById_idx_01ef8410',
        columns: ['approvedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomHeader',
        index: 'BomHeader_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomHeader',
        index: 'BomHeader_previousVersionId_idx_cdac8ee5',
        columns: ['previousVersionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomHeader',
        index: 'BomHeader_uomId_idx_46afba66',
        columns: ['uomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BomLine',
        index: 'BomLine_childBomId_idx_84e47a72',
        columns: ['childBomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_destinationLocationId_idx_307b052b',
        columns: ['destinationLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_holdLocationId_idx_33ed6879',
        columns: ['holdLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_masterBomId_idx_43592859',
        columns: ['masterBomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_masterRoutingId_idx_297fc1b7',
        columns: ['masterRoutingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_parentOrderId_idx_b0d8dd71',
        columns: ['parentOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_productionLocationId_idx_b25de8f5',
        columns: ['productionLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_responsibleId_idx_cc071067',
        columns: ['responsibleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_scrapLocationId_idx_80d613ec',
        columns: ['scrapLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ManufacturingOrder',
        index: 'ManufacturingOrder_sourceLocationId_idx_5c142354',
        columns: ['sourceLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionAttachment',
        index: 'ProductionAttachment_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionAttachment',
        index: 'ProductionAttachment_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionAttachment',
        index: 'ProductionAttachment_uploadedId_idx_6644f494',
        columns: ['uploadedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionCalendar',
        index: 'ProductionCalendar_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_approvedId_idx_f42ab633',
        columns: ['approvedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_existingBomId_idx_a1ed4d75',
        columns: ['existingBomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_existingRoutingId_idx_9beb4175',
        columns: ['existingRoutingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_proposedBomId_idx_f1e71583',
        columns: ['proposedBomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_proposedRoutingId_idx_a1501b6a',
        columns: ['proposedRoutingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionChangeOrder',
        index: 'ProductionChangeOrder_requestedId_idx_294b35b8',
        columns: ['requestedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionConsumption',
        index: 'ProductionConsumption_moveId_idx_023a1115',
        columns: ['moveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionConsumption',
        index: 'ProductionConsumption_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionConsumption',
        index: 'ProductionConsumption_recordId_idx_6f7ec67b',
        columns: ['recordId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionDemand',
        index: 'ProductionDemand_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionDemand',
        index: 'ProductionDemand_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionEquipment',
        index: 'ProductionEquipment_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionEquipment',
        index: 'ProductionEquipment_responsibleId_idx_cc071067',
        columns: ['responsibleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionEquipment',
        index: 'ProductionEquipment_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionEquipment',
        index: 'ProductionEquipment_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenance',
        index: 'ProductionMaintenance_equipmentId_idx_e1548594',
        columns: ['equipmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenance',
        index: 'ProductionMaintenance_requestedId_idx_294b35b8',
        columns: ['requestedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenance',
        index: 'ProductionMaintenance_technicianId_idx_06cb099b',
        columns: ['technicianId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenance',
        index: 'ProductionMaintenance_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenanceTeam',
        index: 'ProductionMaintenanceTeam_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMaintenanceTeam',
        index: 'ProductionMaintenanceTeam_managerId_idx_f8369ba6',
        columns: ['managerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMembership',
        index: 'ProductionMembership_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionMembership',
        index: 'ProductionMembership_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionNotification',
        index: 'ProductionNotification_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionNotification',
        index: 'ProductionNotification_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_destinationId_idx_1646ee5c',
        columns: ['destinationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_holdMoveId_idx_a1a58ce2',
        columns: ['holdMoveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_lotId_idx_89e2b884',
        columns: ['lotId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_recordId_idx_6f7ec67b',
        columns: ['recordId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_releaseMoveId_idx_9f978da4',
        columns: ['releaseMoveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionOutput',
        index: 'ProductionOutput_scrapMoveId_idx_2a9f05b6',
        columns: ['scrapMoveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityAlert',
        index: 'ProductionQualityAlert_assignedId_idx_be82ecd9',
        columns: ['assignedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityAlert',
        index: 'ProductionQualityAlert_checkId_idx_8fcd66fb',
        columns: ['checkId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityAlert',
        index: 'ProductionQualityAlert_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_attachmentId_idx_323b8548',
        columns: ['attachmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_inspectorId_idx_4d86e86c',
        columns: ['inspectorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_pointId_idx_e80deeb6',
        columns: ['pointId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_previousCheckId_idx_341a9aac',
        columns: ['previousCheckId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_recordId_idx_6f7ec67b',
        columns: ['recordId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityCheck',
        index: 'ProductionQualityCheck_workOrderId_idx_136dd311',
        columns: ['workOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityPoint',
        index: 'ProductionQualityPoint_categoryId_idx_15c304f2',
        columns: ['categoryId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityPoint',
        index: 'ProductionQualityPoint_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityPoint',
        index: 'ProductionQualityPoint_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionQualityPoint',
        index: 'ProductionQualityPoint_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionRecord',
        index: 'ProductionRecord_employeeId_idx_087dd4a6',
        columns: ['employeeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionRecord',
        index: 'ProductionRecord_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        index: 'ProductionScheduleSlot_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        index: 'ProductionScheduleSlot_workCenterId_startAt_endAt_idx_e6e85e68',
        columns: ['workCenterId', 'startAt', 'endAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        index: 'ProductionScheduleSlot_workOrderId_idx_136dd311',
        columns: ['workOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionSubcontract',
        index: 'ProductionSubcontract_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionSubcontract',
        index: 'ProductionSubcontract_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionSubcontract',
        index: 'ProductionSubcontract_receiptLocationId_idx_97b025fc',
        columns: ['receiptLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionSubcontract',
        index: 'ProductionSubcontract_supplierLocationId_idx_2ddde428',
        columns: ['supplierLocationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionSubcontract',
        index: 'ProductionSubcontract_transferMoveId_idx_5f257868',
        columns: ['transferMoveId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionTimeLog',
        index: 'ProductionTimeLog_employeeId_idx_087dd4a6',
        columns: ['employeeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionTimeLog',
        index: 'ProductionTimeLog_workOrderId_idx_136dd311',
        columns: ['workOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionWorkOrder',
        index: 'ProductionWorkOrder_assignedId_idx_be82ecd9',
        columns: ['assignedId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionWorkOrder',
        index: 'ProductionWorkOrder_moId_idx_e2dbe32c',
        columns: ['moId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionWorkOrder',
        index: 'ProductionWorkOrder_workCenterId_idx_7cbded2d',
        columns: ['workCenterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProductionWorkOrder',
        index: 'ProductionWorkOrder_worksheetId_idx_ab611649',
        columns: ['worksheetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingHeader',
        index: 'RoutingHeader_approvedById_idx_01ef8410',
        columns: ['approvedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingHeader',
        index: 'RoutingHeader_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingHeader',
        index: 'RoutingHeader_previousVersionId_idx_cdac8ee5',
        columns: ['previousVersionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutingOperation',
        index: 'RoutingOperation_worksheetId_idx_ab611649',
        columns: ['worksheetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Warehouse',
        index: 'Warehouse_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkCenter',
        index: 'WorkCenter_calendarId_idx_51abb0b3',
        columns: ['calendarId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkCenter',
        index: 'WorkCenter_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkCenter',
        index: 'WorkCenter_locationId_idx_7aae3038',
        columns: ['locationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkCenter',
        index: 'WorkCenter_managerId_idx_f8369ba6',
        columns: ['managerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomByproduct',
        foreignKey: {
          name: 'BomByproduct_bomId_fkey',
          columns: ['bomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomByproduct',
        foreignKey: {
          name: 'BomByproduct_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomByproduct',
        foreignKey: {
          name: 'BomByproduct_uomId_fkey',
          columns: ['uomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomHeader',
        foreignKey: {
          name: 'BomHeader_approvedById_fkey',
          columns: ['approvedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomHeader',
        foreignKey: {
          name: 'BomHeader_previousVersionId_fkey',
          columns: ['previousVersionId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomHeader',
        foreignKey: {
          name: 'BomHeader_uomId_fkey',
          columns: ['uomId'],
          references: { schema: 'public', table: 'UnitOfMeasure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomLine',
        foreignKey: {
          name: 'BomLine_childBomId_fkey',
          columns: ['childBomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_destinationLocationId_fkey',
          columns: ['destinationLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_holdLocationId_fkey',
          columns: ['holdLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_masterBomId_fkey',
          columns: ['masterBomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_masterRoutingId_fkey',
          columns: ['masterRoutingId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_parentOrderId_fkey',
          columns: ['parentOrderId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_productionLocationId_fkey',
          columns: ['productionLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_responsibleId_fkey',
          columns: ['responsibleId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_scrapLocationId_fkey',
          columns: ['scrapLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_sourceLocationId_fkey',
          columns: ['sourceLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionAttachment',
        foreignKey: {
          name: 'ProductionAttachment_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionAttachment',
        foreignKey: {
          name: 'ProductionAttachment_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionAttachment',
        foreignKey: {
          name: 'ProductionAttachment_uploadedId_fkey',
          columns: ['uploadedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionCalendar',
        foreignKey: {
          name: 'ProductionCalendar_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_approvedId_fkey',
          columns: ['approvedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_existingBomId_fkey',
          columns: ['existingBomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_existingRoutingId_fkey',
          columns: ['existingRoutingId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_proposedBomId_fkey',
          columns: ['proposedBomId'],
          references: { schema: 'public', table: 'BomHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_proposedRoutingId_fkey',
          columns: ['proposedRoutingId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionChangeOrder',
        foreignKey: {
          name: 'ProductionChangeOrder_requestedId_fkey',
          columns: ['requestedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BomHeader',
        foreignKey: {
          name: 'BomHeader_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ManufacturingOrder',
        foreignKey: {
          name: 'ManufacturingOrder_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionConsumption',
        foreignKey: {
          name: 'ProductionConsumption_moveId_fkey',
          columns: ['moveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionConsumption',
        foreignKey: {
          name: 'ProductionConsumption_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionConsumption',
        foreignKey: {
          name: 'ProductionConsumption_recordId_fkey',
          columns: ['recordId'],
          references: { schema: 'public', table: 'ProductionRecord', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionDemand',
        foreignKey: {
          name: 'ProductionDemand_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionDemand',
        foreignKey: {
          name: 'ProductionDemand_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionEquipment',
        foreignKey: {
          name: 'ProductionEquipment_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionEquipment',
        foreignKey: {
          name: 'ProductionEquipment_responsibleId_fkey',
          columns: ['responsibleId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionEquipment',
        foreignKey: {
          name: 'ProductionEquipment_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'ProductionMaintenanceTeam', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionEquipment',
        foreignKey: {
          name: 'ProductionEquipment_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenance',
        foreignKey: {
          name: 'ProductionMaintenance_equipmentId_fkey',
          columns: ['equipmentId'],
          references: { schema: 'public', table: 'ProductionEquipment', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenance',
        foreignKey: {
          name: 'ProductionMaintenance_requestedId_fkey',
          columns: ['requestedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenance',
        foreignKey: {
          name: 'ProductionMaintenance_technicianId_fkey',
          columns: ['technicianId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenance',
        foreignKey: {
          name: 'ProductionMaintenance_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenanceTeam',
        foreignKey: {
          name: 'ProductionMaintenanceTeam_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMaintenanceTeam',
        foreignKey: {
          name: 'ProductionMaintenanceTeam_managerId_fkey',
          columns: ['managerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMembership',
        foreignKey: {
          name: 'ProductionMembership_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionMembership',
        foreignKey: {
          name: 'ProductionMembership_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionNotification',
        foreignKey: {
          name: 'ProductionNotification_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionNotification',
        foreignKey: {
          name: 'ProductionNotification_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_destinationId_fkey',
          columns: ['destinationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_holdMoveId_fkey',
          columns: ['holdMoveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_lotId_fkey',
          columns: ['lotId'],
          references: { schema: 'public', table: 'InventoryLot', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_recordId_fkey',
          columns: ['recordId'],
          references: { schema: 'public', table: 'ProductionRecord', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_releaseMoveId_fkey',
          columns: ['releaseMoveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionOutput',
        foreignKey: {
          name: 'ProductionOutput_scrapMoveId_fkey',
          columns: ['scrapMoveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityAlert',
        foreignKey: {
          name: 'ProductionQualityAlert_assignedId_fkey',
          columns: ['assignedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityAlert',
        foreignKey: {
          name: 'ProductionQualityAlert_checkId_fkey',
          columns: ['checkId'],
          references: { schema: 'public', table: 'ProductionQualityCheck', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityAlert',
        foreignKey: {
          name: 'ProductionQualityAlert_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_attachmentId_fkey',
          columns: ['attachmentId'],
          references: { schema: 'public', table: 'ProductionAttachment', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_inspectorId_fkey',
          columns: ['inspectorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_pointId_fkey',
          columns: ['pointId'],
          references: { schema: 'public', table: 'ProductionQualityPoint', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_previousCheckId_fkey',
          columns: ['previousCheckId'],
          references: { schema: 'public', table: 'ProductionQualityCheck', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_recordId_fkey',
          columns: ['recordId'],
          references: { schema: 'public', table: 'ProductionRecord', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityCheck',
        foreignKey: {
          name: 'ProductionQualityCheck_workOrderId_fkey',
          columns: ['workOrderId'],
          references: { schema: 'public', table: 'ProductionWorkOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityPoint',
        foreignKey: {
          name: 'ProductionQualityPoint_categoryId_fkey',
          columns: ['categoryId'],
          references: { schema: 'public', table: 'ProductCategory', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityPoint',
        foreignKey: {
          name: 'ProductionQualityPoint_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityPoint',
        foreignKey: {
          name: 'ProductionQualityPoint_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionQualityPoint',
        foreignKey: {
          name: 'ProductionQualityPoint_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionRecord',
        foreignKey: {
          name: 'ProductionRecord_employeeId_fkey',
          columns: ['employeeId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionRecord',
        foreignKey: {
          name: 'ProductionRecord_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        foreignKey: {
          name: 'ProductionScheduleSlot_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionScheduleSlot',
        foreignKey: {
          name: 'ProductionScheduleSlot_workOrderId_fkey',
          columns: ['workOrderId'],
          references: { schema: 'public', table: 'ProductionWorkOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionSubcontract',
        foreignKey: {
          name: 'ProductionSubcontract_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionSubcontract',
        foreignKey: {
          name: 'ProductionSubcontract_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionSubcontract',
        foreignKey: {
          name: 'ProductionSubcontract_receiptLocationId_fkey',
          columns: ['receiptLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionSubcontract',
        foreignKey: {
          name: 'ProductionSubcontract_supplierLocationId_fkey',
          columns: ['supplierLocationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionSubcontract',
        foreignKey: {
          name: 'ProductionSubcontract_transferMoveId_fkey',
          columns: ['transferMoveId'],
          references: { schema: 'public', table: 'StockMove', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionTimeLog',
        foreignKey: {
          name: 'ProductionTimeLog_employeeId_fkey',
          columns: ['employeeId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionTimeLog',
        foreignKey: {
          name: 'ProductionTimeLog_workOrderId_fkey',
          columns: ['workOrderId'],
          references: { schema: 'public', table: 'ProductionWorkOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionWorkOrder',
        foreignKey: {
          name: 'ProductionWorkOrder_assignedId_fkey',
          columns: ['assignedId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionWorkOrder',
        foreignKey: {
          name: 'ProductionWorkOrder_moId_fkey',
          columns: ['moId'],
          references: { schema: 'public', table: 'ManufacturingOrder', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionWorkOrder',
        foreignKey: {
          name: 'ProductionWorkOrder_workCenterId_fkey',
          columns: ['workCenterId'],
          references: { schema: 'public', table: 'WorkCenter', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProductionWorkOrder',
        foreignKey: {
          name: 'ProductionWorkOrder_worksheetId_fkey',
          columns: ['worksheetId'],
          references: { schema: 'public', table: 'ProductionAttachment', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingHeader',
        foreignKey: {
          name: 'RoutingHeader_approvedById_fkey',
          columns: ['approvedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingHeader',
        foreignKey: {
          name: 'RoutingHeader_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingHeader',
        foreignKey: {
          name: 'RoutingHeader_previousVersionId_fkey',
          columns: ['previousVersionId'],
          references: { schema: 'public', table: 'RoutingHeader', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoutingOperation',
        foreignKey: {
          name: 'RoutingOperation_worksheetId_fkey',
          columns: ['worksheetId'],
          references: { schema: 'public', table: 'ProductionAttachment', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Warehouse',
        foreignKey: {
          name: 'Warehouse_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkCenter',
        foreignKey: {
          name: 'WorkCenter_calendarId_fkey',
          columns: ['calendarId'],
          references: { schema: 'public', table: 'ProductionCalendar', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkCenter',
        foreignKey: {
          name: 'WorkCenter_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'ProductionCompany', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkCenter',
        foreignKey: {
          name: 'WorkCenter_locationId_fkey',
          columns: ['locationId'],
          references: { schema: 'public', table: 'StockLocation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkCenter',
        foreignKey: {
          name: 'WorkCenter_managerId_fkey',
          columns: ['managerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
