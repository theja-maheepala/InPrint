export const PERMISSIONS = [
  {
    code: "dashboard.view",
    name: "View dashboard",
    description: "Access the main dashboard.",
    module: "Dashboard",
  },
  {
    code: "inventory.view",
    name: "View inventory",
    description: "Browse materials, warehouses, and stock levels.",
    module: "Inventory",
  },
  {
    code: "inventory.manage",
    name: "Manage inventory",
    description: "Create and update materials, warehouses, and stock.",
    module: "Inventory",
  },
  {
    code: "manufacturing.view",
    name: "View manufacturing",
    description: "Browse manufacturing orders, BOM, and routing.",
    module: "Manufacturing",
  },
  {
    code: "manufacturing.manage",
    name: "Manage manufacturing",
    description: "Create, update, and delete manufacturing orders.",
    module: "Manufacturing",
  },
  {
    code: "users.view",
    name: "View users",
    description: "Browse the user directory.",
    module: "Users",
  },
  {
    code: "users.manage",
    name: "Manage users",
    description: "Create and update user accounts.",
    module: "Users",
  },
  {
    code: "roles.manage",
    name: "Manage roles",
    description: "Create roles and assign permissions.",
    module: "Roles",
  },
  {
    code: "audit.view",
    name: "View own audit log",
    description: "Browse only your own recorded actions.",
    module: "Audit",
  },
  {
    code: "audit.view_all",
    name: "View all audit logs",
    description: "Browse every user's recorded actions across the system.",
    module: "Audit",
  },
] as const;

export type PermissionCode = (typeof PERMISSIONS)[number]["code"];

export const SYSTEM_ROLES = [
  {
    code: "admin",
    name: "Admin",
    description: "Full access to every module and setting.",
    permissions: PERMISSIONS.map((permission) => permission.code),
  },
  {
    code: "user",
    name: "User",
    description: "Standard access to inventory and manufacturing work.",
    permissions: [
      "dashboard.view",
      "inventory.view",
      "inventory.manage",
      "manufacturing.view",
      "manufacturing.manage",
      "audit.view",
    ] satisfies PermissionCode[],
  },
] as const;

export function slugifyRoleCode(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
