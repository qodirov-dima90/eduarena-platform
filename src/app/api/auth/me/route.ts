import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession, safeParseAvatar } from "@/lib/auth";
import type { AuthUserSummary } from "@/types/auth-api";
import type { LeagueTier, Locale, UserRole } from "@/types/domain";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ ok: true, authenticated: false, user: null });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        school: true,
        classroomLinks: {
          include: {
            classroom: {
              select: {
                id: true,
                name: true,
                gradeLevel: true,
                joinCode: true,
                clanTrophies: true,
                bannerColor: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ ok: true, authenticated: false, user: null });
    }

    const summary: AuthUserSummary = {
      id: user.id,
      schoolId: user.schoolId,
      schoolName: user.school.name,
      schoolCode: user.school.schoolCode,
      role: user.role as UserRole,
      fullName: user.fullName,
      username: user.username,
      gradeLevel: user.gradeLevel,
      preferredLocale: (user.preferredLocale as Locale) || "uz",
      xp: user.xp,
      coins: user.coins,
      trophies: user.trophies,
      leagueTier: (user.leagueTier as LeagueTier) || "BRONZE",
      streakDays: user.streakDays,
      avatarConfig: safeParseAvatar(user.avatarConfigJson),
    };

    return NextResponse.json({
      ok: true,
      authenticated: true,
      user: summary,
      classrooms: user.classroomLinks.map((link) => link.classroom),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
