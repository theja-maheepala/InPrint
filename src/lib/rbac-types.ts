import type { PermissionCode } from "@/lib/rbac";

export type RoleOption = {
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
};

export type ManagedRole = RoleOption & {
  id: number;
  permissionCodes: PermissionCode[];
  userCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ManagedPermission = {
  id: number;
  code: PermissionCode;
  name: string;
  description: string;
  module: string;
};
