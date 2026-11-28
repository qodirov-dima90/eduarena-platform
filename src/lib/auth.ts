import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/session";
import type { AvatarConfig, UserRole } from "@/types/domain";

export {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifySessionToken,
  getSessionCookieOptions,
  type SessionPayload,
} from "@/lib/session";

export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** O'quvchi beyjigi uchun QR-kod DataURL (A4 chop etish uchun) */
export async function createStudentQrDataUrl(
  qrLoginToken: string,
  baseUrl: string
): Promise<string> {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const loginUrl = `${cleanBase}/api/auth/student-qr?token=${encodeURIComponent(qrLoginToken)}`;
  return QRCode.toDataURL(loginUrl, {
    width: 240,
    margin: 2,
    color: {
      dark: "#0B1020",
      light: "#FFFFFF",
    },
  });
}

/** Server Component va Route Handler ichida joriy foydalanuvchi sessiyasini olish */
export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Ruxsat etilgan rollarni tekshirish */
export async function requireServerRole(
  allowedRoles: UserRole[]
): Promise<SessionPayload | null> {
  const session = await getServerSession();
  if (!session || !allowedRoles.includes(session.role)) {
    return null;
  }
  return session;
}

export function safeParseAvatar(jsonStr: string | null | undefined): AvatarConfig {
  try {
    const parsed = JSON.parse(jsonStr || "{}");
    return {
      character: parsed.character || "cyber_fox",
      frame: parsed.frame || "starter",
      title: parsed.title || "Yangi Ishtirokchi",
    };
  } catch {
    return {
      character: "cyber_fox",
      frame: "starter",
      title: "Yangi Ishtirokchi",
    };
  }
}

/** Kunlik Streak (faollik zanjiri) hisoblash */
export function computeUpdatedStreak(
  lastActiveAt: Date | null,
  currentStreak: number
): { streakDays: number; now: Date } {
  const now = new Date();
  if (!lastActiveAt) {
    return { streakDays: Math.max(1, currentStreak), now };
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfLast = new Date(
    lastActiveAt.getFullYear(),
    lastActiveAt.getMonth(),
    lastActiveAt.getDate()
  ).getTime();

  const diffDays = Math.round((startOfToday - startOfLast) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return { streakDays: Math.max(1, currentStreak), now };
  }
  if (diffDays === 1) {
    return { streakDays: currentStreak + 1, now };
  }
  return { streakDays: 1, now };
}

/** O'quvchi ism-familiyasidan takrorlanmas qisqa login yasash */
export async function generateUniqueStudentUsername(
  fullName: string,
  gradeLevel?: number | null
): Promise<string> {
  const normalized = fullName
    .toLowerCase()
    .replace(/['ʻʼ`']/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(".");

  const base = normalized || "student";
  const suffixGrade = gradeLevel ? `${gradeLevel}` : "";

  for (let attempt = 0; attempt < 10; attempt++) {
    const rand = attempt === 0 ? suffixGrade : `${Math.floor(100 + Math.random() * 900)}`;
    const candidate = rand ? `${base}.${rand}` : base;
    const exists = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return `${base}.${Date.now().toString().slice(-5)}`;
}
