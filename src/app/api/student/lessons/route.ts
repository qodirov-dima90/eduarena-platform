import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { parseLessonBlocks } from "@/lib/lessons";
import type { Locale } from "@/types/domain";
import type { StudentLessonCardItem } from "@/types/lesson-api";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerRole(["STUDENT", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const subjectCode = request.nextUrl.searchParams.get("subjectCode") || undefined;
    const subjectId = request.nextUrl.searchParams.get("subjectId") || undefined;

    const studentRecord = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        classroomLinks: { select: { classroomId: true } },
      },
    });

    const myClassroomIds = studentRecord?.classroomLinks.map((c) => c.classroomId) || [];

    const lessons = await prisma.lesson.findMany({
      where: {
        schoolId: session.schoolId,
        isPublished: true,
        ...(subjectId ? { subjectId } : {}),
        ...(subjectCode ? { subject: { code: subjectCode } } : {}),
        ...(session.role === "STUDENT" && myClassroomIds.length > 0
          ? {
              OR: [
                { classroomId: { in: myClassroomIds } },
                { classroomId: null },
              ],
            }
          : {}),
      },
      include: {
        subject: true,
        teacher: { select: { fullName: true } },
        classroom: { select: { name: true } },
        _count: { select: { questions: true } },
        progress: {
          where: { studentId: session.userId },
          take: 1,
        },
      },
      orderBy: [{ gradeLevel: "asc" }, { createdAt: "desc" }],
    });

    const items: StudentLessonCardItem[] = lessons.map((l) => {
      const blocks = parseLessonBlocks(l.blocksJson);
      const prog = l.progress[0];
      return {
        id: l.id,
        title: l.title,
        summary: l.summary,
        gradeLevel: l.gradeLevel,
        language: (l.language as Locale) || "uz",
        xpReward: l.xpReward,
        coinReward: l.coinReward,
        teacherName: l.teacher.fullName,
        classroomName: l.classroom?.name || null,
        subject: {
          id: l.subject.id,
          code: l.subject.code,
          titleUz: l.subject.titleUz,
          titleRu: l.subject.titleRu,
          titleEn: l.subject.titleEn,
          iconName: l.subject.iconName,
          colorHex: l.subject.colorHex,
        },
        blockCount: blocks.length,
        questionCount: l._count.questions,
        progress: {
          theoryCompleted: prog?.theoryCompleted ?? false,
          soloGamesUnlocked: prog?.soloGamesUnlocked ?? false,
          arenaUnlocked: prog?.arenaUnlocked ?? false,
          bestScorePercent: prog?.bestScorePercent ?? 0,
          recommendedGrade: prog?.recommendedGrade ?? null,
        },
      };
    });

    return NextResponse.json({ ok: true, lessons: items });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
