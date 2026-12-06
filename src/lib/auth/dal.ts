import "server-only";

import { connection } from "next/server";
import { redirect } from "next/navigation";

import type { PermissionCode } from "@/lib/rbac";
import { getPermissionCodesForRole } from "@/lib/rbac-store";
import { db } from "@/prisma/db";

import { getSession, type UserRole } from "./session";

export type AuthUser = {
  id: number;
  email: string;
  name: string | null;
  role: UserRole;
  mustChangePassword: boolean;
};

export async function getCurrentUser(): Promise<AuthUser | null> {
  "use cache: private";

  const session = await getSession();
  if (!session?.userId) return null;

  const user = await db.orm.public.User.where({ id: session.userId })
    .select("id", "email", "name", "role", "mustChangePassword")
    .first();

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.mustChangePassword) {
    redirect("/change-password");
  }
  return user;
}

export async function userHasPermission(
  user: AuthUser,
  permission: PermissionCode,
) {
  if (user.role === "admin") return true;
  const codes = await getPermissionCodesForRole(user.role);
  return codes.has(permission);
}

export async function requirePermission(permission: PermissionCode) {
  const user = await requireUser();
  if (!(await userHasPermission(user, permission))) {
    redirect("/");
  }
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") {
    redirect("/");
  }
  return user;
}

export async function countUsers() {
  await connection();
  const result = await db.orm.public.User.aggregate((aggregate) => ({
    totalUsers: aggregate.count(),
  }));
  return Number(result.totalUsers ?? 0);
}
