"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  countUsers,
  getCurrentUser,
  requirePermission,
} from "@/lib/auth/dal";
import { isValidEmail, type AuthFormState } from "@/lib/auth/definitions";
import {
  generateTemporaryPassword,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";
import {
  createSession,
  deleteSession,
  updateSession,
  type UserRole,
} from "@/lib/auth/session";
import { buildAuditChanges, recordAudit } from "@/lib/audit";
import { ensureRbacSeed } from "@/lib/rbac-store";
import { db } from "@/prisma/db";

async function resolveRoleCode(
  value: FormDataEntryValue | null,
): Promise<UserRole | null> {
  const code = String(value ?? "").trim();
  if (!code) return null;
  await ensureRbacSeed();
  const role = await db.orm.public.Role.where({ code }).first();
  return role ? role.code : null;
}

export async function login(
  _prevState: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  const errors: AuthFormState["errors"] = {};
  if (!isValidEmail(email)) {
    errors.email = ["Enter a valid email address."];
  }
  if (!password) {
    errors.password = ["Password is required."];
  }
  if (errors.email || errors.password) {
    return { errors };
  }

  const user = await db.orm.public.User.where({ email }).first();
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { message: "Invalid email or password." };
  }

  await createSession({
    userId: user.id,
    role: user.role as UserRole,
    mustChangePassword: user.mustChangePassword,
  });

  await recordAudit({
    actor: { id: user.id, email: user.email, name: user.name },
    action: "USER_LOGIN",
    summary: `Signed in as ${user.email}`,
    entityType: "User",
    entityId: user.id,
    changes: buildAuditChanges({
      after: { email: user.email, role: user.role },
    }),
  });

  redirect(user.mustChangePassword ? "/change-password" : "/");
}

export async function logout() {
  const user = await getCurrentUser();
  if (user) {
    await recordAudit({
      actor: { id: user.id, email: user.email, name: user.name },
      action: "USER_LOGOUT",
      summary: `Signed out ${user.email}`,
      entityType: "User",
      entityId: user.id,
    });
  }
  await deleteSession();
  redirect("/login");
}

export async function setupAdmin(
  _prevState: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const existingCount = await countUsers();
  if (existingCount > 0) {
    return { message: "Setup is no longer available." };
  }

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const name = String(formData.get("name") ?? "").trim() || null;

  if (!isValidEmail(email)) {
    return { errors: { email: ["Enter a valid email address."] } };
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const user = await db.orm.public.User.create({
    email,
    name,
    passwordHash,
    role: "admin",
    mustChangePassword: true,
  });

  await ensureRbacSeed();

  await recordAudit({
    actor: { id: user.id, email: user.email, name: user.name },
    action: "ADMIN_SETUP",
    summary: `Created first admin account ${user.email}`,
    entityType: "User",
    entityId: user.id,
    changes: buildAuditChanges({
      after: { email: user.email, name: user.name, role: "admin" },
    }),
  });

  return {
    message: "Admin account created. Save this password — it is shown once.",
    temporaryPassword,
    createdEmail: user.email,
  };
}

export async function createUser(
  _prevState: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const admin = await requirePermission("users.manage");

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const name = String(formData.get("name") ?? "").trim() || null;
  const role = await resolveRoleCode(formData.get("role"));

  const errors: AuthFormState["errors"] = {};
  if (!isValidEmail(email)) {
    errors.email = ["Enter a valid email address."];
  }
  if (!role) {
    errors.role = ["Select a valid role."];
  }
  if (errors.email || errors.role || !role) {
    return { errors };
  }

  const existing = await db.orm.public.User.where({ email }).first();
  if (existing) {
    return { errors: { email: ["A user with this email already exists."] } };
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const user = await db.orm.public.User.create({
    email,
    name,
    passwordHash,
    role,
    mustChangePassword: true,
  });

  await recordAudit({
    actor: { id: admin.id, email: admin.email, name: admin.name },
    action: "USER_CREATED",
    summary: `Created user ${user.email}`,
    entityType: "User",
    entityId: user.id,
    changes: buildAuditChanges({
      after: { email: user.email, name: user.name, role: user.role },
    }),
  });

  revalidatePath("/users");

  return {
    message: "User created. Share this first-time password securely.",
    temporaryPassword,
    createdEmail: user.email,
    success: true,
  };
}

export async function updateUser(
  _prevState: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const admin = await requirePermission("users.manage");

  const userId = Number(formData.get("userId"));
  const name = String(formData.get("name") ?? "").trim() || null;
  const role = await resolveRoleCode(formData.get("role"));
  const resetPassword = String(formData.get("resetPassword") ?? "") === "on";

  if (!Number.isInteger(userId) || userId <= 0) {
    return { message: "Invalid user." };
  }
  if (!role) {
    return { errors: { role: ["Select a valid role."] } };
  }

  const existing = await db.orm.public.User.where({ id: userId }).first();
  if (!existing) {
    return { message: "User not found." };
  }

  if (existing.id === admin.id && existing.role === "admin" && role !== "admin") {
    return {
      message: "You cannot remove your own admin role.",
    };
  }

  let temporaryPassword: string | undefined;
  const updates: {
    name: string | null;
    role: UserRole;
    passwordHash?: string;
    mustChangePassword?: boolean;
  } = { name, role };

  if (resetPassword) {
    temporaryPassword = generateTemporaryPassword();
    updates.passwordHash = await hashPassword(temporaryPassword);
    updates.mustChangePassword = true;
  }

  await db.orm.public.User.where({ id: userId }).update(updates);

  await recordAudit({
    actor: { id: admin.id, email: admin.email, name: admin.name },
    action: "USER_UPDATED",
    summary: resetPassword
      ? `Updated user ${existing.email} and reset password`
      : `Updated user ${existing.email}`,
    entityType: "User",
    entityId: existing.id,
    changes: buildAuditChanges({
      before: {
        email: existing.email,
        name: existing.name,
        role: existing.role,
        mustChangePassword: existing.mustChangePassword,
      },
      after: {
        email: existing.email,
        name,
        role,
        mustChangePassword: resetPassword
          ? true
          : existing.mustChangePassword,
        passwordReset: resetPassword,
      },
    }),
  });

  revalidatePath("/users");

  return {
    message: resetPassword
      ? "User updated. Share the new first-time password securely."
      : "User updated.",
    temporaryPassword,
    createdEmail: existing.email,
    success: true,
  };
}

export async function changePassword(
  _prevState: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const intent = String(formData.get("intent") ?? "change");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (intent === "keep") {
    await db.orm.public.User.where({ id: user.id }).update({
      mustChangePassword: false,
    });
    await updateSession({ mustChangePassword: false });
    await recordAudit({
      actor: { id: user.id, email: user.email, name: user.name },
      action: "USER_PASSWORD_CHANGED",
      summary: `Kept temporary password for ${user.email}`,
      entityType: "User",
      entityId: user.id,
      changes: buildAuditChanges({
        before: { mustChangePassword: true },
        after: { mustChangePassword: false, keptTemporaryPassword: true },
      }),
    });
    redirect("/");
  }

  const errors: AuthFormState["errors"] = {};
  if (newPassword.length < 8) {
    errors.newPassword = ["Password must be at least 8 characters."];
  }
  if (newPassword !== confirmPassword) {
    errors.confirmPassword = ["Passwords do not match."];
  }
  if (errors.newPassword || errors.confirmPassword) {
    return { errors };
  }

  const passwordHash = await hashPassword(newPassword);
  await db.orm.public.User.where({ id: user.id }).update({
    passwordHash,
    mustChangePassword: false,
  });
  await updateSession({ mustChangePassword: false });
  await recordAudit({
    actor: { id: user.id, email: user.email, name: user.name },
    action: "USER_PASSWORD_CHANGED",
    summary: `Changed password for ${user.email}`,
    entityType: "User",
    entityId: user.id,
    changes: buildAuditChanges({
      before: { mustChangePassword: true },
      after: { mustChangePassword: false, passwordChanged: true },
    }),
  });
  redirect("/");
}
