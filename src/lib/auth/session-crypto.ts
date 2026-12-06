import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export type UserRole = string;

export type SessionPayload = {
  userId: number;
  role: UserRole;
  mustChangePassword: boolean;
  expiresAt: string;
};

function getEncodedSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not set");
  }
  return new TextEncoder().encode(secret);
}

export async function encrypt(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload as unknown as JWTPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getEncodedSecret());
}

export async function decrypt(
  session: string | undefined = "",
): Promise<SessionPayload | undefined> {
  if (!session) return undefined;

  try {
    const { payload } = await jwtVerify(session, getEncodedSecret(), {
      algorithms: ["HS256"],
    });

    return {
      userId: Number(payload.userId),
      role: payload.role as UserRole,
      mustChangePassword: Boolean(payload.mustChangePassword),
      expiresAt: String(payload.expiresAt),
    };
  } catch {
    return undefined;
  }
}
