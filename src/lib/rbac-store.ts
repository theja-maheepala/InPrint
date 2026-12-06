import "server-only";

import { PERMISSIONS, SYSTEM_ROLES, type PermissionCode } from "@/lib/rbac";
import type {
  ManagedPermission,
  ManagedRole,
  RoleOption,
} from "@/lib/rbac-types";
import { db } from "@/prisma/db";

export type { ManagedPermission, ManagedRole, RoleOption } from "@/lib/rbac-types";

let seedPromise: Promise<void> | null = null;

async function createRolePermissionSafe(roleId: number, permissionId: number) {
  const existing = await db.orm.public.RolePermission.where({
    roleId,
    permissionId,
  }).first();
  if (existing) return;

  try {
    await db.orm.public.RolePermission.create({
      roleId,
      permissionId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.includes("RolePermission_roleId_permissionId_key") ||
      message.includes("duplicate key")
    ) {
      return;
    }
    throw error;
  }
}

async function seedRbac() {
  for (const permission of PERMISSIONS) {
    const existing = await db.orm.public.Permission.where({
      code: permission.code,
    }).first();
    if (existing) {
      await db.orm.public.Permission.where({ id: existing.id }).update({
        name: permission.name,
        description: permission.description,
        module: permission.module,
      });
      continue;
    }

    try {
      await db.orm.public.Permission.create({
        code: permission.code,
        name: permission.name,
        description: permission.description,
        module: permission.module,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (
        message.includes("Permission_code_key") ||
        message.includes("duplicate key")
      ) {
        continue;
      }
      throw error;
    }
  }

  const permissions = await db.orm.public.Permission.select("id", "code").all();
  const permissionIdByCode = new Map(
    permissions.map((permission) => [permission.code, permission.id]),
  );

  for (const role of SYSTEM_ROLES) {
    let row = await db.orm.public.Role.where({ code: role.code }).first();
    if (!row) {
      try {
        row = await db.orm.public.Role.create({
          code: role.code,
          name: role.name,
          description: role.description,
          isSystem: true,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (
          message.includes("Role_code_key") ||
          message.includes("duplicate key")
        ) {
          row = await db.orm.public.Role.where({ code: role.code }).first();
        } else {
          throw error;
        }
      }
    } else {
      await db.orm.public.Role.where({ id: row.id }).update({
        name: role.name,
        description: role.description,
        isSystem: true,
      });
    }

    if (!row) continue;

    const existingLinks = await db.orm.public.RolePermission.where({
      roleId: row.id,
    })
      .select("id", "permissionId")
      .all();
    const existingPermissionIds = new Set(
      existingLinks.map((link) => link.permissionId),
    );

    for (const permissionCode of role.permissions) {
      const permissionId = permissionIdByCode.get(permissionCode);
      if (!permissionId || existingPermissionIds.has(permissionId)) continue;
      await createRolePermissionSafe(row.id, permissionId);
      existingPermissionIds.add(permissionId);
    }
  }
}

export async function ensureRbacSeed() {
  if (!seedPromise) {
    seedPromise = seedRbac().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

export async function listPermissions(): Promise<ManagedPermission[]> {
  await ensureRbacSeed();
  const rows = await db.orm.public.Permission.select(
    "id",
    "code",
    "name",
    "description",
    "module",
  )
    .orderBy((permission) => permission.module.asc())
    .all();

  return rows.map((row) => ({
    id: row.id,
    code: row.code as PermissionCode,
    name: row.name,
    description: row.description ?? "",
    module: row.module,
  }));
}

export async function listRoleOptions(): Promise<RoleOption[]> {
  await ensureRbacSeed();
  const rows = await db.orm.public.Role.select(
    "code",
    "name",
    "description",
    "isSystem",
  )
    .orderBy((role) => role.name.asc())
    .all();

  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    isSystem: row.isSystem,
  }));
}

export async function listManagedRoles(): Promise<ManagedRole[]> {
  await ensureRbacSeed();

  const [roles, links, users] = await Promise.all([
    db.orm.public.Role.select(
      "id",
      "code",
      "name",
      "description",
      "isSystem",
      "createdAt",
      "updatedAt",
    )
      .orderBy((role) => role.name.asc())
      .all(),
    db.orm.public.RolePermission.select("roleId", "permissionId").all(),
    db.orm.public.User.select("role").all(),
  ]);

  const permissions = await db.orm.public.Permission.select("id", "code").all();
  const permissionCodeById = new Map(
    permissions.map((permission) => [permission.id, permission.code]),
  );

  const permissionCodesByRoleId = new Map<number, PermissionCode[]>();
  for (const link of links) {
    const code = permissionCodeById.get(link.permissionId);
    if (!code) continue;
    const list = permissionCodesByRoleId.get(link.roleId) ?? [];
    list.push(code as PermissionCode);
    permissionCodesByRoleId.set(link.roleId, list);
  }

  const userCountByRole = new Map<string, number>();
  for (const user of users) {
    userCountByRole.set(user.role, (userCountByRole.get(user.role) ?? 0) + 1);
  }

  return roles.map((role) => ({
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description ?? "",
    isSystem: role.isSystem,
    permissionCodes: (permissionCodesByRoleId.get(role.id) ?? []).sort(),
    userCount: userCountByRole.get(role.code) ?? 0,
    createdAt:
      role.createdAt instanceof Date
        ? role.createdAt.toISOString()
        : String(role.createdAt),
    updatedAt:
      role.updatedAt instanceof Date
        ? role.updatedAt.toISOString()
        : String(role.updatedAt),
  }));
}

export async function getPermissionCodesForRole(
  roleCode: string,
): Promise<Set<PermissionCode>> {
  await ensureRbacSeed();
  const role = await db.orm.public.Role.where({ code: roleCode }).first();
  if (!role) return new Set();

  const links = await db.orm.public.RolePermission.where({ roleId: role.id })
    .select("permissionId")
    .all();
  if (links.length === 0) return new Set();

  const permissions = await db.orm.public.Permission.select("id", "code").all();
  const codeById = new Map(
    permissions.map((permission) => [permission.id, permission.code]),
  );

  return new Set(
    links
      .map((link) => codeById.get(link.permissionId))
      .filter(Boolean) as PermissionCode[],
  );
}

export async function setRolePermissions(
  roleId: number,
  permissionCodes: string[],
) {
  const uniqueCodes = [...new Set(permissionCodes.map((code) => code.trim()).filter(Boolean))];
  const permissions = await db.orm.public.Permission.select("id", "code").all();
  const permissionIdByCode = new Map(
    permissions.map((permission) => [permission.code, permission.id]),
  );
  const desiredIds = new Set(
    uniqueCodes
      .map((code) => permissionIdByCode.get(code))
      .filter((id): id is number => typeof id === "number"),
  );

  const existing = await db.orm.public.RolePermission.where({ roleId })
    .select("id", "permissionId")
    .all();
  const existingIds = new Set(existing.map((link) => link.permissionId));

  for (const link of existing) {
    if (!desiredIds.has(link.permissionId)) {
      await db.orm.public.RolePermission.where({ id: link.id }).delete();
    }
  }

  for (const permissionId of desiredIds) {
    if (existingIds.has(permissionId)) continue;
    await createRolePermissionSafe(roleId, permissionId);
  }
}
