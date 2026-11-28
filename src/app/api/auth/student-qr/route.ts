import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  computeUpdatedStreak,
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/auth";
import type { Locale } from "@/types/domain";

function extractCleanQrToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      return (parsed.searchParams.get("token") || "").trim();
    }
  } catch {
    // Oddiy token bo'lsa o'zini qaytaramiz
  }
  return trimmed;
}

async function authenticateByQrToken(rawToken: string) {
  const qrToken = extractCleanQrToken(rawToken);
  if (!qrToken) return null;

  const student = await prisma.user.findUnique({
    where: { qrLoginToken: qrToken },
    include: { school: true },
  });

  if (!student || student.role !== "STUDENT") {
    return null;
  }

  const { streakDays, now } = computeUpdatedStreak(student.lastActiveAt, student.streakDays);

  await prisma.user.update({
    where: { id: student.id },
    data: {
      streakDays,
      lastActiveAt: now,
    },
  });

  const locale: Locale =
    student.preferredLocale === "ru" || student.preferredLocale === "en"
      ? student.preferredLocale
      : "uz";

  const sessionToken = await createSessionToken({
    userId: student.id,
    schoolId: student.schoolId,
    role: "STUDENT",
    fullName: student.fullName,
    locale,
  });

  return { student, streakDays, locale, sessionToken };
}

/** Telefon kamerasi orqali beyjik to'g'ridan-to'g'ri skanerlanganda 1 soniyada profilga yo'naltiradi */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  const result = await authenticateByQrToken(token);

  if (!result) {
    const failUrl = new URL("/login/student?error=invalid_qr", request.url);
    return NextResponse.redirect(failUrl);
  }

  const successUrl = new URL("/student", request.url);
  const response = NextResponse.redirect(successUrl);
  response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, getSessionCookieOptions());
  return response;
}

/** Platforma ichidagi kamera skaneri orqali yuborilganda JSON javob qaytaradi */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawToken = String(body.qrToken || body.token || "");
    const result = await authenticateByQrToken(rawToken);

    if (!result) {
      return NextResponse.json(
        { ok: false, error: "QR-kartochka yaroqsiz yoki yangilangan." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      redirectTo: "/student",
      student: {
        id: result.student.id,
        fullName: result.student.fullName,
        username: result.student.username,
        gradeLevel: result.student.gradeLevel,
        schoolName: result.student.school.name,
        xp: result.student.xp,
        coins: result.student.coins,
        trophies: result.student.trophies,
        streakDays: result.streakDays,
        preferredLocale: result.locale,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, getSessionCookieOptions());
    return response;
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
