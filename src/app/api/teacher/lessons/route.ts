import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import {
  parseLessonBlocks,
  sanitizeLessonBlocks,
  sanitizeQuestionInput,
} from "@/lib/lessons";
import type { Locale } from "@/types/domain";
import type { QuestionInputPayload, TeacherLessonSummary } from "@/types/lesson-api";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const subjectId = request.nextUrl.searchParams.get("subjectId") || undefined;
    const classroomId = request.nextUrl.searchParams.get("classroomId") || undefined;
    const gradeParam = request.nextUrl.searchParams.get("gradeLevel");
    const gradeLevel = gradeParam ? Number(gradeParam) : undefined;

    const lessons = await prisma.lesson.findMany({
      where: {
        schoolId: session.schoolId,
        ...(session.role === "TEACHER" ? { teacherId: session.userId } : {}),
        ...(subjectId ? { subjectId } : {}),
        ...(classroomId ? { classroomId } : {}),
        ...(gradeLevel && !Number.isNaN(gradeLevel) ? { gradeLevel } : {}),
      },
      include: {
        subject: true,
        classroom: {
          select: { id: true, name: true, joinCode: true },
        },
        _count: {
          select: {
            questions: true,
            progress: { where: { theoryCompleted: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const items: TeacherLessonSummary[] = lessons.map((l) => {
      const blocks = parseLessonBlocks(l.blocksJson);
      return {
        id: l.id,
        title: l.title,
        summary: l.summary,
        gradeLevel: l.gradeLevel,
        language: (l.language as Locale) || "uz",
        isPublished: l.isPublished,
        xpReward: l.xpReward,
        coinReward: l.coinReward,
        subject: {
          id: l.subject.id,
          code: l.subject.code,
          titleUz: l.subject.titleUz,
          titleRu: l.subject.titleRu,
          titleEn: l.subject.titleEn,
          iconName: l.subject.iconName,
          colorHex: l.subject.colorHex,
        },
        classroom: l.classroom,
        blockCount: blocks.length,
        questionCount: l._count.questions,
        completedStudentsCount: l._count.progress,
        updatedAt: l.updatedAt.toISOString(),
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

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const body = await request.json();
    const title = String(body.title || "").trim();
    const summary = body.summary ? String(body.summary).trim() : null;
    const subjectId = String(body.subjectId || "").trim();
    const subjectCode = String(body.subjectCode || "").trim();
    const classroomId = body.classroomId ? String(body.classroomId).trim() : null;
    const gradeLevel = Math.min(11, Math.max(1, Number(body.gradeLevel || 5)));
    const language: Locale =
      body.language === "ru" || body.language === "en" ? body.language : "uz";
    const xpReward = Math.min(500, Math.max(10, Number(body.xpReward || 50)));
    const coinReward = Math.min(200, Math.max(5, Number(body.coinReward || 20)));
    const isPublished = Boolean(body.isPublished);

    if (!title) {
      return NextResponse.json(
        { ok: false, error: "Dars mavzusi nomini kiriting." },
        { status: 400 }
      );
    }

    const subject = subjectId
      ? await prisma.subject.findUnique({ where: { id: subjectId } })
      : subjectCode
      ? await prisma.subject.findUnique({ where: { code: subjectCode } })
      : null;

    if (!subject) {
      return NextResponse.json(
        { ok: false, error: "Fanni tanlang." },
        { status: 400 }
      );
    }

    if (classroomId) {
      const ownedClass = await prisma.classroom.findFirst({
        where: { id: classroomId, schoolId: session.schoolId },
        select: { id: true },
      });
      if (!ownedClass) {
        return NextResponse.json(
          { ok: false, error: "Tanlangan sinf ushbu maktabga tegishli emas." },
          { status: 403 }
        );
      }
    }

    const cleanBlocks = sanitizeLessonBlocks(body.blocks || []);
    const rawQuestions: QuestionInputPayload[] = Array.isArray(body.questions)
      ? body.questions
      : [];

    const created = await prisma.lesson.create({
      data: {
        schoolId: session.schoolId,
        teacherId: session.userId,
        subjectId: subject.id,
        classroomId,
        gradeLevel,
        language,
        title,
        summary,
        blocksJson: JSON.stringify(cleanBlocks),
        xpReward,
        coinReward,
        isPublished,
        ...(rawQuestions.length > 0
          ? {
              questions: {
                create: rawQuestions.map((q, idx) => sanitizeQuestionInput(q, idx + 1)),
              },
            }
          : {}),
      },
    });

    return NextResponse.json({ ok: true, lessonId: created.id });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
