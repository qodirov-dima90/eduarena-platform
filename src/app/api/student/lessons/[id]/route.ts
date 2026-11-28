import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { dbQuestionToGameQuestion, parseLessonBlocks } from "@/lib/lessons";
import type { Locale } from "@/types/domain";
import type { StudentLessonDetail } from "@/types/lesson-api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerRole(["STUDENT", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id } = await context.params;
    const includeQuestions = request.nextUrl.searchParams.get("includeQuestions") === "1";

    const lesson = await prisma.lesson.findFirst({
      where: {
        id,
        schoolId: session.schoolId,
        ...(session.role === "STUDENT" ? { isPublished: true } : {}),
      },
      include: {
        subject: true,
        teacher: { select: { fullName: true } },
        questions: { orderBy: { sortOrder: "asc" } },
        progress: {
          where: { studentId: session.userId },
          take: 1,
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const blocks = parseLessonBlocks(lesson.blocksJson);
    const prog = lesson.progress[0];

    const progressState = {
      theoryCompleted: prog?.theoryCompleted ?? false,
      soloGamesUnlocked: prog?.soloGamesUnlocked ?? false,
      arenaUnlocked: prog?.arenaUnlocked ?? false,
      bestScorePercent: prog?.bestScorePercent ?? 0,
      recommendedGrade: prog?.recommendedGrade ?? null,
    };

    const stats = {
      total: lesson.questions.length,
      multipleChoice: lesson.questions.filter((q) => q.questionType === "MULTIPLE_CHOICE").length,
      trueFalse: lesson.questions.filter((q) => q.questionType === "TRUE_FALSE").length,
      matchPairs: lesson.questions.filter((q) => q.questionType === "MATCH_PAIRS").length,
      speedBuilder: lesson.questions.filter((q) => q.questionType === "SPEED_BUILDER").length,
    };

    const detail: StudentLessonDetail = {
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      gradeLevel: lesson.gradeLevel,
      language: (lesson.language as Locale) || "uz",
      xpReward: lesson.xpReward,
      coinReward: lesson.coinReward,
      teacherName: lesson.teacher.fullName,
      subject: {
        id: lesson.subject.id,
        code: lesson.subject.code,
        titleUz: lesson.subject.titleUz,
        titleRu: lesson.subject.titleRu,
        titleEn: lesson.subject.titleEn,
        iconName: lesson.subject.iconName,
        colorHex: lesson.subject.colorHex,
      },
      blocks,
      questionStats: stats,
      progress: progressState,
    };

    const canReadQuestions =
      includeQuestions && (progressState.soloGamesUnlocked || session.role !== "STUDENT");

    return NextResponse.json({
      ok: true,
      lesson: detail,
      ...(canReadQuestions
        ? { questions: lesson.questions.map(dbQuestionToGameQuestion) }
        : {}),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
