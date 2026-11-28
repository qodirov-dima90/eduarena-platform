import { SignJWT, jwtVerify } from "jose";
import type { Locale, UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "eduarena_session";

const getJwtSecret = () => {
  const secret =
    process.env.JWT_SECRET || "eduquest-dev-super-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
};

export interface SessionPayload {
  userId: string;
  schoolId: string;
  role: UserRole;
  fullName: string;
  locale: Locale;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.userId || !payload.schoolId || !payload.role) {
      return null;
    }
    return {
      userId: String(payload.userId),
      schoolId: String(payload.schoolId),
      role: payload.role as UserRole,
      fullName: String(payload.fullName || ""),
      locale: (payload.locale as Locale) || "uz",
    };
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 kun
  };
}
