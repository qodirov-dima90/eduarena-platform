import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { getOpenSchoolDuelInvites } from "@/server/socket-handlers";
import type { GameHubLessonItem } from "@/types/game-api";

export async function GET() {
  try {
    const session = await requireServerRole(["STUDENT", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const student = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        classroomLinks: { select: { classroomId: true } },
      },
    });

    const myClassroomIds = student?.classroomLinks.map((c) => c.classroomId) || [];

    const lessons = await prisma.lesson.findMany({
      where: {
        schoolId: session.schoolId,
        isPublished: true,
        ...(session.role === "STUDENT" && myClassroomIds.length > 0
          ? {
              OR: [{ classroomId: { in: myClassroomIds } }, { classroomId: null }],
            }
          : {}),
      },
      include: {
        subject: true,
        _count: { select: { questions: true } },
        progress: {
          where: { studentId: session.userId },
          take: 1,
        },
      },
      orderBy: [{ gradeLevel: "asc" }, { updatedAt: "desc" }],
    });

    const hubLessons: GameHubLessonItem[] = lessons.map((l) => {
      const prog = l.progress[0];
      const unlocked =
        session.role !== "STUDENT" ? true : Boolean(prog?.soloGamesUnlocked);
      return {
        id: l.id,
        title: l.title,
        subjectCode: l.subject.code,
        subjectTitleUz: l.subject.titleUz,
        subjectTitleRu: l.subject.titleRu,
        subjectTitleEn: l.subject.titleEn,
        colorHex: l.subject.colorHex,
        gradeLevel: l.gradeLevel,
        questionCount: l._count.questions,
        soloGamesUnlocked: unlocked,
        arenaUnlocked: session.role !== "STUDENT" ? true : Boolean(prog?.arenaUnlocked),
        bestScorePercent: prog?.bestScorePercent ?? 0,
        recommendedGrade: prog?.recommendedGrade ?? null,
      };
    });

    const recentParticipations = await prisma.gameParticipant.findMany({
      where: { studentId: session.userId },
      include: {
        session: {
          include: {
            lesson: { select: { title: true } },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
      take: 6,
    });

    return NextResponse.json({
      ok: true,
      lessons: hubLessons,
      openDuelInvites: getOpenSchoolDuelInvites(session.schoolId),
      recentGames: recentParticipations.map((p) => ({
        id: p.id,
        mode: p.session.mode,
        lessonTitle: p.session.lesson.title,
        score: p.score,
        accuracyPercent: p.accuracyPercent,
        suggestedGrade: p.suggestedGrade,
        playedAt: p.joinedAt.toISOString(),
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
