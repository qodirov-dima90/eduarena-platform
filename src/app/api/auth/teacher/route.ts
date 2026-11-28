import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  hashSecret,
  verifySecret,
} from "@/lib/auth";
import type { Locale, UserRole } from "@/types/domain";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode: "login" | "register" = body.mode === "register" ? "register" : "login";

    if (mode === "login") {
      const identifier = String(body.identifier || body.username || body.email || "").trim();
      const password = String(body.password || "");

      if (!identifier || !password) {
        return NextResponse.json(
          { ok: false, error: "Login (yoki email) va parolni kiriting." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findFirst({
        where: {
          OR: [{ username: identifier }, { email: identifier }],
          role: { in: ["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"] },
        },
        include: { school: true },
      });

      if (!user || !user.passwordHash) {
        return NextResponse.json(
          { ok: false, error: "Ustoz topilmadi yoki parol noto'g'ri." },
          { status: 401 }
        );
      }

      const valid = await verifySecret(password, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { ok: false, error: "Ustoz topilmadi yoki parol noto'g'ri." },
          { status: 401 }
        );
      }

      const sessionToken = await createSessionToken({
        userId: user.id,
        schoolId: user.schoolId,
        role: user.role as UserRole,
        fullName: user.fullName,
        locale: (user.preferredLocale as Locale) || "uz",
      });

      const response = NextResponse.json({
        ok: true,
        redirectTo: "/teacher",
        user: {
          id: user.id,
          fullName: user.fullName,
          username: user.username,
          role: user.role,
          schoolId: user.schoolId,
          schoolName: user.school.name,
          schoolCode: user.school.schoolCode,
          preferredLocale: user.preferredLocale,
        },
      });

      response.cookies.set(SESSION_COOKIE_NAME, sessionToken, getSessionCookieOptions());
      return response;
    }

    // mode === "register" (Yangi ustoz yoki maktab ro'yxatdan o'tishi)
    const fullName = String(body.fullName || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    const password = String(body.password || "");
    const preferredLocale: Locale =
      body.locale === "ru" || body.locale === "en" ? body.locale : "uz";
    const schoolCodeInput = String(body.schoolCode || "").trim().toUpperCase();
    const newSchoolName = String(body.newSchoolName || "").trim();

    if (!fullName || !username || password.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          error: "Ism-familiya, login va kamida 6 belgili parol kiritilishi shart.",
        },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ username }, ...(email ? [{ email }] : [])],
      },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { ok: false, error: "Ushbu login yoki email allaqachon band." },
        { status: 409 }
      );
    }

    let school = schoolCodeInput
      ? await prisma.school.findUnique({ where: { schoolCode: schoolCodeInput } })
      : null;

    if (!school) {
      if (!newSchoolName) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Mavjud maktab kodini kiriting (masalan: NURMKT) yoki yangi maktab nomini yozing.",
          },
          { status: 400 }
        );
      }

      const generatedCode =
        schoolCodeInput ||
        newSchoolName
          .replace(/[^a-zA-Z0-9]/g, "")
          .toUpperCase()
          .slice(0, 6) + Math.floor(10 + Math.random() * 90);

      school = await prisma.school.create({
        data: {
          name: newSchoolName,
          slug: `${generatedCode.toLowerCase()}-${Date.now().toString().slice(-4)}`,
          schoolCode: generatedCode,
          defaultLocale: preferredLocale,
        },
      });
    }

    const passwordHash = await hashSecret(password);
    const createdTeacher = await prisma.user.create({
      data: {
        schoolId: school.id,
        role: "TEACHER",
        fullName,
        username,
        email,
        passwordHash,
        preferredLocale,
      },
    });

    const sessionToken = await createSessionToken({
      userId: createdTeacher.id,
      schoolId: school.id,
      role: "TEACHER",
      fullName: createdTeacher.fullName,
      locale: preferredLocale,
    });

    const response = NextResponse.json({
      ok: true,
      redirectTo: "/teacher",
      user: {
        id: createdTeacher.id,
        fullName: createdTeacher.fullName,
        username: createdTeacher.username,
        role: createdTeacher.role,
        schoolId: school.id,
        schoolName: school.name,
        schoolCode: school.schoolCode,
        preferredLocale,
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
