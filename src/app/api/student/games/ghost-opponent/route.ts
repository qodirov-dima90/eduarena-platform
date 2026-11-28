import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { buildLessonPlayPack, findOrBuildGhostOpponent } from "@/lib/game-engine";
import type { Locale } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerRole(["STUDENT", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const lessonId = request.nextUrl.searchParams.get("lessonId") || "";
    if (!lessonId) {
      return NextResponse.json(
        { ok: false, error: "lessonId ko'rsatilishi kerak." },
        { status: 400 }
      );
    }

    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        schoolId: session.schoolId,
        ...(session.role === "STUDENT" ? { isPublished: true } : {}),
      },
      include: {
        subject: true,
        questions: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const pack = buildLessonPlayPack({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      subjectCode: lesson.subject.code,
      gradeLevel: lesson.gradeLevel,
      language: (lesson.language as Locale) || "uz",
      dbQuestions: lesson.questions,
    });

    const opponent = await findOrBuildGhostOpponent({
      schoolId: session.schoolId,
      currentStudentId: session.userId,
      lessonId: lesson.id,
      questions: pack.quizQuestions,
    });

    return NextResponse.json({ ok: true, opponent, pack });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
