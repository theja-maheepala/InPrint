"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth/dal";
import { buildAuditChanges, recordAudit } from "@/lib/audit";
import { slugifyRoleCode } from "@/lib/rbac";
import {
  ensureRbacSeed,
  setRolePermissions,
} from "@/lib/rbac-store";
import { db } from "@/prisma/db";

export type RoleFormState = {
  error?: string;
  success?: boolean;
};

function parsePermissionCodes(formData: FormData) {
  return formData
    .getAll("permissionCodes")
    .map((value) => String(value).trim())
    .filter(Boolean);
}

export async function createRole(
  _prevState: RoleFormState | undefined,
  formData: FormData,
): Promise<RoleFormState> {
  const actor = await requirePermission("roles.manage");
  await ensureRbacSeed();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const codeInput = String(formData.get("code") ?? "").trim();
  const code = slugifyRoleCode(codeInput || name);
  const permissionCodes = parsePermissionCodes(formData);

  if (!name) return { error: "Role name is required." };
  if (!code) return { error: "Role code is required." };
  if (code === "admin" || code === "user") {
    return { error: "That role code is reserved for system roles." };
  }

  const existing = await db.orm.public.Role.where({ code }).first();
  if (existing) {
    return { error: `Role code "${code}" already exists.` };
  }

  const role = await db.orm.public.Role.create({
    code,
    name,
    description: description || null,
    isSystem: false,
  });

  await setRolePermissions(role.id, permissionCodes);

  await recordAudit({
    actor,
    action: "ROLE_CREATED",
    summary: `Created role ${role.name}`,
    entityType: "Role",
    entityId: role.id,
    changes: buildAuditChanges({
      after: {
        code: role.code,
        name: role.name,
        description: role.description,
        permissions: permissionCodes.join(", "),
      },
    }),
  });

  revalidatePath("/roles");
  revalidatePath("/users");
  return { success: true };
}

export async function updateRole(
  _prevState: RoleFormState | undefined,
  formData: FormData,
): Promise<RoleFormState> {
  const actor = await requirePermission("roles.manage");
  await ensureRbacSeed();

  const roleId = Number(formData.get("roleId"));
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const permissionCodes = parsePermissionCodes(formData);

  if (!Number.isInteger(roleId) || roleId <= 0) {
    return { error: "Invalid role." };
  }
  if (!name) return { error: "Role name is required." };

  const role = await db.orm.public.Role.where({ id: roleId }).first();
  if (!role) return { error: "Role was not found." };

  const existingLinks = await db.orm.public.RolePermission.where({
    roleId: role.id,
  })
    .select("permissionId")
    .all();
  const permissions = await db.orm.public.Permission.select("id", "code").all();
  const codeById = new Map(permissions.map((item) => [item.id, item.code]));
  const previousCodes = existingLinks
    .map((link) => codeById.get(link.permissionId))
    .filter(Boolean)
    .sort()
    .join(", ");

  await db.orm.public.Role.where({ id: role.id }).update({
    name,
    description: description || null,
  });
  await setRolePermissions(role.id, permissionCodes);

  await recordAudit({
    actor,
    action: "ROLE_UPDATED",
    summary: `Updated role ${role.code}`,
    entityType: "Role",
    entityId: role.id,
    changes: buildAuditChanges({
      before: {
        name: role.name,
        description: role.description,
        permissions: previousCodes,
      },
      after: {
        name,
        description: description || null,
        permissions: permissionCodes.sort().join(", "),
      },
    }),
  });

  revalidatePath("/roles");
  revalidatePath("/users");
  return { success: true };
}

export async function deleteRole(roleId: number): Promise<RoleFormState> {
  const actor = await requirePermission("roles.manage");
  await ensureRbacSeed();

  if (!Number.isInteger(roleId) || roleId <= 0) {
    return { error: "Invalid role." };
  }

  const role = await db.orm.public.Role.where({ id: roleId }).first();
  if (!role) return { error: "Role was not found." };
  if (role.isSystem) {
    return { error: "System roles cannot be deleted." };
  }

  const assignedUsers = await db.orm.public.User.where({
    role: role.code,
  })
    .select("id")
    .all();
  if (assignedUsers.length > 0) {
    return {
      error: `Reassign ${assignedUsers.length} user(s) before deleting this role.`,
    };
  }

  const links = await db.orm.public.RolePermission.where({ roleId: role.id })
    .select("id")
    .all();
  for (const link of links) {
    await db.orm.public.RolePermission.where({ id: link.id }).delete();
  }
  await db.orm.public.Role.where({ id: role.id }).delete();

  await recordAudit({
    actor,
    action: "ROLE_DELETED",
    summary: `Deleted role ${role.code}`,
    entityType: "Role",
    entityId: role.id,
    changes: buildAuditChanges({
      before: {
        code: role.code,
        name: role.name,
        description: role.description,
      },
    }),
  });

  revalidatePath("/roles");
  revalidatePath("/users");
  return { success: true };
}
