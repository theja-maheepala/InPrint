import "server-only";

import {
  AUDIT_ACTION_LABELS,
  type AuditAction,
} from "@/lib/audit-actions";
import type { AuditChanges, AuditLogItem } from "@/lib/audit-types";
import { db } from "@/prisma/db";

export type { AuditLogItem } from "@/lib/audit-types";

function parseChanges(raw: string | null): AuditChanges | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuditChanges;
  } catch {
    return null;
  }
}

export async function listAuditLogs(options?: {
  userId?: number;
  limit?: number;
}): Promise<AuditLogItem[]> {
  const limit = options?.limit ?? 200;
  const query = db.orm.public.AuditLog.select(
    "id",
    "userEmail",
    "userName",
    "action",
    "entityType",
    "entityId",
    "summary",
    "changes",
    "createdAt",
  );

  const filtered =
    typeof options?.userId === "number"
      ? query.where({ userId: options.userId })
      : query;

  const rows = await filtered
    .orderBy((row) => row.createdAt.desc())
    .limit(limit)
    .all();

  return rows.map((row) => {
    const action = row.action as AuditAction;
    return {
      id: row.id,
      userEmail: row.userEmail,
      userName: row.userName ?? "",
      action,
      actionLabel: AUDIT_ACTION_LABELS[action] ?? action,
      entityType: row.entityType ?? "",
      entityId: row.entityId ?? "",
      summary: row.summary,
      changes: parseChanges(row.changes),
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
    };
  });
}
