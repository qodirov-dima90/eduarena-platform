import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeParseAvatar } from "@/lib/auth";
import type { ClassroomRosterResponse } from "@/types/auth-api";
import type { LeagueTier, Locale } from "@/types/domain";

/**
 * O'quvchi Sinf kodini (masalan: 5A-777) kiritganda, o'z ismini tanlashi uchun xavfsiz ro'yxat qaytaradi.
 * Xavfsizlik: PIN-kodlar va QR-tokenlar bu yerda ASLO yuborilmaydi!
 */
export async function GET(request: NextRequest) {
  try {
    const rawCode = request.nextUrl.searchParams.get("joinCode") || "";
    const joinCode = rawCode.trim().toUpperCase();

    if (!joinCode) {
      return NextResponse.json<ClassroomRosterResponse>(
        { ok: false, error: "Sinf kodini kiriting (masalan: 5A-777)." },
        { status: 400 }
      );
    }

    const classroom = await prisma.classroom.findUnique({
      where: { joinCode },
      include: {
        school: { select: { name: true } },
        members: {
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                username: true,
                leagueTier: true,
                avatarConfigJson: true,
              },
            },
          },
          orderBy: {
            student: { fullName: "asc" },
          },
        },
      },
    });

    if (!classroom) {
      return NextResponse.json<ClassroomRosterResponse>(
        { ok: false, error: "Bunday sinf kodi topilmadi." },
        { status: 404 }
      );
    }

    return NextResponse.json<ClassroomRosterResponse>({
      ok: true,
      classroom: {
        id: classroom.id,
        name: classroom.name,
        gradeLevel: classroom.gradeLevel,
        language: (classroom.language as Locale) || "uz",
        joinCode: classroom.joinCode,
        bannerColor: classroom.bannerColor,
        schoolName: classroom.school.name,
      },
      students: classroom.members.map((m) => ({
        id: m.student.id,
        fullName: m.student.fullName,
        username: m.student.username,
        leagueTier: (m.student.leagueTier as LeagueTier) || "BRONZE",
        avatarConfig: safeParseAvatar(m.student.avatarConfigJson),
      })),
    });
  } catch (error) {
    return NextResponse.json<ClassroomRosterResponse>(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
