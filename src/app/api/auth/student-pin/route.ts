import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  computeUpdatedStreak,
  createSessionToken,
  getSessionCookieOptions,
  verifySecret,
} from "@/lib/auth";
import type { Locale } from "@/types/domain";

/**
 * O'quvchining 2 xil oson kirish usulini qo'llab-quvvatlaydi:
 * 1) Sinf kodi orqali o'z ismini tanlab (`studentId`) + 4 xonali `pin` kiritish (1–6 sinflar uchun eng qulay!)
 * 2) `username` (masalan: `jasur.5a`) + `pin` yoki `password` kiritish (5–11 sinflar uchun)
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const studentId = body.studentId ? String(body.studentId).trim() : "";
    const username = body.username ? String(body.username).trim().toLowerCase() : "";
    const secretInput = String(body.pin || body.password || "").trim();

    if ((!studentId && !username) || !secretInput) {
      return NextResponse.json(
        { ok: false, error: "O'quvchini tanlang va PIN-kodni kiriting." },
        { status: 400 }
      );
    }

    const student = await prisma.user.findFirst({
      where: {
        role: "STUDENT",
        ...(studentId ? { id: studentId } : { username }),
      },
      include: { school: true },
    });

    if (!student) {
      return NextResponse.json(
        { ok: false, error: "O'quvchi topilmadi." },
        { status: 404 }
      );
    }

    let isValid = false;
    if (student.pinHash) {
      isValid = await verifySecret(secretInput, student.pinHash);
    }
    if (!isValid && student.passwordHash) {
      isValid = await verifySecret(secretInput, student.passwordHash);
    }

    if (!isValid) {
      return NextResponse.json(
        { ok: false, error: "PIN-kod noto'g'ri! Qaytadan urinib ko'ring." },
        { status: 401 }
      );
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

    const response = NextResponse.json({
      ok: true,
      redirectTo: "/student",
      student: {
        id: student.id,
        fullName: student.fullName,
        username: student.username,
        gradeLevel: student.gradeLevel,
        schoolName: student.school.name,
        xp: student.xp,
        coins: student.coins,
        trophies: student.trophies,
        streakDays,
        preferredLocale: locale,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, getSessionCookieOptions());
    return response;
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
