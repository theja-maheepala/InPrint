import "server-only";

import type { AuditAction } from "@/lib/audit-actions";
import type { AuditChangeValue, AuditChanges } from "@/lib/audit-types";
import { db } from "@/prisma/db";

export type { AuditAction } from "@/lib/audit-actions";
export { AUDIT_ACTION_LABELS, AUDIT_ACTIONS } from "@/lib/audit-actions";
export type { AuditChangeValue, AuditChanges } from "@/lib/audit-types";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "temporaryPassword",
  "newPassword",
  "confirmPassword",
]);

export type AuditActor = {
  id?: number | null;
  email: string;
  name?: string | null;
};

function scrub(
  value: Record<string, unknown> | null | undefined,
): Record<string, AuditChangeValue> | null {
  if (!value) return null;
  const next: Record<string, AuditChangeValue> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    if (
      raw === null ||
      typeof raw === "string" ||
      typeof raw === "number" ||
      typeof raw === "boolean"
    ) {
      next[key] = raw;
      continue;
    }
    next[key] = String(raw);
  }
  return next;
}

export function buildAuditChanges(input: {
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  meta?: Record<string, AuditChangeValue | AuditChangeValue[] | string[]>;
}): AuditChanges {
  const before = scrub(input.before);
  const after = scrub(input.after);
  const keys = new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);
  const changed = [...keys].filter((key) => {
    const left = before?.[key] ?? null;
    const right = after?.[key] ?? null;
    return left !== right;
  });

  return {
    before,
    after,
    changed,
    meta: input.meta,
  };
}

export async function recordAudit(input: {
  actor: AuditActor;
  action: AuditAction;
  summary: string;
  entityType?: string | null;
  entityId?: string | number | null;
  changes?: AuditChanges | null;
}) {
  try {
    await db.orm.public.AuditLog.create({
      userId: input.actor.id ?? null,
      userEmail: input.actor.email,
      userName: input.actor.name ?? null,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId:
        input.entityId === null || input.entityId === undefined
          ? null
          : String(input.entityId),
      summary: input.summary,
      changes: input.changes ? JSON.stringify(input.changes) : null,
    });
  } catch (error) {
    console.error("Failed to record audit log", error);
  }
}
