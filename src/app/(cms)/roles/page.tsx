import { connection } from "next/server";

import { RolesClient } from "@/components/auth/roles-client";
import { requirePermission } from "@/lib/auth/dal";
import { listManagedRoles, listPermissions } from "@/lib/rbac-store";

export const instant = false;

export default async function RolesPage() {
  await requirePermission("roles.manage");
  await connection();

  const [roles, permissions] = await Promise.all([
    listManagedRoles(),
    listPermissions(),
  ]);

  return <RolesClient roles={roles} permissions={permissions} />;
}
