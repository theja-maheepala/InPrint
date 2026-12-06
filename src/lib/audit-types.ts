import type { AuditAction } from "@/lib/audit-actions";

export type AuditChangeValue = string | number | boolean | null;

export type AuditChanges = {
  before?: Record<string, AuditChangeValue> | null;
  after?: Record<string, AuditChangeValue> | null;
  changed?: string[];
  meta?: Record<string, AuditChangeValue | AuditChangeValue[] | string[]>;
};

export type AuditLogItem = {
  id: number;
  userEmail: string;
  userName: string;
  action: AuditAction;
  actionLabel: string;
  entityType: string;
  entityId: string;
  summary: string;
  changes: AuditChanges | null;
  createdAt: string;
};
