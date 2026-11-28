import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createStudentQrDataUrl,
  generateUniqueStudentUsername,
  hashSecret,
  requireServerRole,
} from "@/lib/auth";
import { generateFourDigitPin, generateQrToken } from "@/lib/utils";
import type { TeacherStudentBadgeItem } from "@/types/auth-api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function verifyClassroomOwnership(
  classroomId: string,
  schoolId: string,
  userId: string,
  role: string
) {
  const classroom = await prisma.classroom.findFirst({
    where: {
      id: classroomId,
      schoolId,
      ...(role === "TEACHER" ? { homeroomTeacherId: userId } : {}),
    },
    include: {
      school: { select: { name: true, schoolCode: true } },
    },
  });
  return classroom;
}

/**
 * Sinf o'quvchilari ro'yxatini (PIN + QR-beyjik ma'lumotlari bilan) oladi.
 * `?includeQr=1` berilsa, A4 chop etish uchun tayyor `qrDataUrl` rasmlarini ham qaytaradi.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id: classroomId } = await context.params;
    const classroom = await verifyClassroomOwnership(
      classroomId,
      session.schoolId,
      session.userId,
      session.role
    );

    if (!classroom) {
      return NextResponse.json({ ok: false, error: "Sinf topilmadi." }, { status: 404 });
    }

    const includeQr = request.nextUrl.searchParams.get("includeQr") === "1";
    const origin = request.nextUrl.origin;

    const members = await prisma.classroomMember.findMany({
      where: { classroomId: classroom.id },
      include: {
        student: true,
      },
      orderBy: {
        student: { fullName: "asc" },
      },
    });

    const students: TeacherStudentBadgeItem[] = await Promise.all(
      members.map(async (m) => {
        const s = m.student;
        const qrDataUrl =
          includeQr && s.qrLoginToken
            ? await createStudentQrDataUrl(s.qrLoginToken, origin)
            : undefined;

        return {
          id: s.id,
          fullName: s.fullName,
          username: s.username,
          gradeLevel: s.gradeLevel,
          pinDisplay: s.pinDisplay,
          qrLoginToken: s.qrLoginToken,
          qrDataUrl,
          xp: s.xp,
          coins: s.coins,
          trophies: s.trophies,
          streakDays: s.streakDays,
        };
      })
    );

    return NextResponse.json({
      ok: true,
      classroom: {
        id: classroom.id,
        name: classroom.name,
        gradeLevel: classroom.gradeLevel,
        language: classroom.language,
        joinCode: classroom.joinCode,
        bannerColor: classroom.bannerColor,
        schoolName: classroom.school.name,
      },
      students,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

/**
 * Bitta yoki bir nechta o'quvchini (ism-familiyalar ro'yxati orqali) sinfga qo'shadi.
 * Har bir o'quvchiga avtomatik: Login + 4 xonali PIN + QR-beyjik tokeni yaratiladi!
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id: classroomId } = await context.params;
    const classroom = await verifyClassroomOwnership(
      classroomId,
      session.schoolId,
      session.userId,
      session.role
    );

    if (!classroom) {
      return NextResponse.json({ ok: false, error: "Sinf topilmadi." }, { status: 404 });
    }

    const body = await request.json();
    const rawList: string[] = Array.isArray(body.names)
      ? body.names.map((n: unknown) => String(n))
      : body.fullName
      ? [String(body.fullName)]
      : [];

    const cleanNames = rawList
      .map((line) => line.trim())
      .filter((line) => line.length >= 2)
      .slice(0, 60); // Bir urishda 60 tagacha o'quvchi

    if (cleanNames.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Kamida bitta o'quvchi ism-familiyasini kiriting." },
        { status: 400 }
      );
    }

    const createdStudents: TeacherStudentBadgeItem[] = [];

    for (const fullName of cleanNames) {
      const username = await generateUniqueStudentUsername(fullName, classroom.gradeLevel);
      const pinDisplay = generateFourDigitPin();
      const pinHash = await hashSecret(pinDisplay);
      const qrLoginToken = generateQrToken();

      const student = await prisma.user.create({
        data: {
          schoolId: session.schoolId,
          role: "STUDENT",
          fullName,
          username,
          pinHash,
          pinDisplay,
          qrLoginToken,
          gradeLevel: classroom.gradeLevel,
          preferredLocale: classroom.language,
        },
      });

      await prisma.classroomMember.create({
        data: {
          classroomId: classroom.id,
          studentId: student.id,
        },
      });

      createdStudents.push({
        id: student.id,
        fullName: student.fullName,
        username: student.username,
        gradeLevel: student.gradeLevel,
        pinDisplay: student.pinDisplay,
        qrLoginToken: student.qrLoginToken,
        xp: student.xp,
        coins: student.coins,
        trophies: student.trophies,
        streakDays: student.streakDays,
      });
    }

    return NextResponse.json({
      ok: true,
      addedCount: createdStudents.length,
      students: createdStudents,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
