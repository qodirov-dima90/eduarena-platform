import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { calculateRecommendedGrade } from "@/lib/utils";

export async function GET() {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const classrooms = await prisma.classroom.findMany({
      where: {
        schoolId: session.schoolId,
        ...(session.role === "TEACHER" ? { homeroomTeacherId: session.userId } : {}),
      },
      include: {
        members: {
          include: {
            student: {
              include: {
                lessonProgress: {
                  select: {
                    theoryCompleted: true,
                    bestScorePercent: true,
                    recommendedGrade: true,
                  },
                },
                gameParticipations: {
                  select: {
                    accuracyPercent: true,
                    score: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
    });

    const studentRows = [];
    const classroomStats = [];

    for (const cls of classrooms) {
      let classTotalAcc = 0;
      let classAccCount = 0;

      for (const m of cls.members) {
        const s = m.student;
        const completedLessons = s.lessonProgress.filter((p) => p.theoryCompleted).length;
        const scores = s.lessonProgress
          .map((p) => p.bestScorePercent)
          .filter((v) => v > 0);
        const avgPercent =
          scores.length > 0
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            : 0;

        if (avgPercent > 0) {
          classTotalAcc += avgPercent;
          classAccCount += 1;
        }

        studentRows.push({
          id: s.id,
          fullName: s.fullName,
          classroomName: cls.name,
          xp: s.xp,
          coins: s.coins,
          trophies: s.trophies,
          streakDays: s.streakDays,
          completedLessons,
          gamesPlayed: s.gameParticipations.length,
          avgPercent,
          recommendedGrade: avgPercent > 0 ? calculateRecommendedGrade(avgPercent) : null,
        });
      }

      classroomStats.push({
        id: cls.id,
        name: cls.name,
        studentCount: cls.members.length,
        clanTrophies: cls.clanTrophies,
        bannerColor: cls.bannerColor,
        avgPercent: classAccCount > 0 ? Math.round(classTotalAcc / classAccCount) : 0,
      });
    }

    return NextResponse.json({
      ok: true,
      classroomStats,
      studentRows,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
