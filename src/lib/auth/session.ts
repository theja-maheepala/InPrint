import "server-only";

import { cookies } from "next/headers";

import {
  decrypt,
  encrypt,
  type SessionPayload,
  type UserRole,
} from "./session-crypto";

export type { SessionPayload, UserRole };

const SESSION_COOKIE = "session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export async function createSession(input: {
  userId: number;
  role: UserRole;
  mustChangePassword: boolean;
}) {
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const session = await encrypt({
    userId: input.userId,
    role: input.role,
    mustChangePassword: input.mustChangePassword,
    expiresAt: expiresAt.toISOString(),
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });
}

export async function updateSession(updates: {
  mustChangePassword?: boolean;
  role?: UserRole;
}) {
  const cookieStore = await cookies();
  const current = await decrypt(cookieStore.get(SESSION_COOKIE)?.value);
  if (!current) return null;

  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const next: SessionPayload = {
    userId: current.userId,
    role: updates.role ?? current.role,
    mustChangePassword:
      updates.mustChangePassword ?? current.mustChangePassword,
    expiresAt: expiresAt.toISOString(),
  };

  const session = await encrypt(next);
  cookieStore.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });

  return next;
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getSession() {
  const cookieStore = await cookies();
  return decrypt(cookieStore.get(SESSION_COOKIE)?.value);
}
