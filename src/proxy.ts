import { NextRequest, NextResponse } from "next/server";

import { decrypt } from "@/lib/auth/session-crypto";

const publicRoutes = new Set(["/login", "/setup"]);

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isPublicRoute = publicRoutes.has(path);
  const isChangePassword = path === "/change-password";

  const cookie = req.cookies.get("session")?.value;
  const session = await decrypt(cookie);
  const isAuthenticated = Boolean(session?.userId);

  if (!isAuthenticated && !isPublicRoute) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (isAuthenticated && session?.mustChangePassword && !isChangePassword) {
    return NextResponse.redirect(new URL("/change-password", req.nextUrl));
  }

  if (
    isAuthenticated &&
    !session?.mustChangePassword &&
    (isPublicRoute || isChangePassword)
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
