import { connection } from "next/server";

import { UsersClient } from "@/components/auth/users-client";
import { requirePermission } from "@/lib/auth/dal";
import type { ManagedUser } from "@/lib/auth/definitions";
import { listRoleOptions } from "@/lib/rbac-store";
import { db } from "@/prisma/db";

export const instant = false;

export default async function UsersPage() {
  await requirePermission("users.manage");
  await connection();

  const [users, roles] = await Promise.all([
    db.orm.public.User.select(
      "id",
      "email",
      "name",
      "role",
      "mustChangePassword",
      "createdAt",
    )
      .orderBy((u) => u.createdAt.desc())
      .all(),
    listRoleOptions(),
  ]);

  return (
    <UsersClient users={users as ManagedUser[]} roles={roles} />
  );
}
