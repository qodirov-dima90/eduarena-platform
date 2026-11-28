import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import {
  dbQuestionToGameQuestion,
  parseLessonBlocks,
  sanitizeLessonBlocks,
} from "@/lib/lessons";
import type { Locale } from "@/types/domain";
import type { TeacherLessonDetail } from "@/types/lesson-api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function getOwnedLesson(lessonId: string, schoolId: string, userId: string, role: string) {
  return prisma.lesson.findFirst({
    where: {
      id: lessonId,
      schoolId,
      ...(role === "TEACHER" ? { teacherId: userId } : {}),
    },
    include: {
      subject: true,
      classroom: { select: { id: true, name: true, joinCode: true } },
      questions: { orderBy: { sortOrder: "asc" } },
      _count: {
        select: {
          progress: { where: { theoryCompleted: true } },
        },
      },
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id } = await context.params;
    const lesson = await getOwnedLesson(id, session.schoolId, session.userId, session.role);

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const blocks = parseLessonBlocks(lesson.blocksJson);
    const questions = lesson.questions.map(dbQuestionToGameQuestion);

    const detail: TeacherLessonDetail = {
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      gradeLevel: lesson.gradeLevel,
      language: (lesson.language as Locale) || "uz",
      isPublished: lesson.isPublished,
      xpReward: lesson.xpReward,
      coinReward: lesson.coinReward,
      subject: {
        id: lesson.subject.id,
        code: lesson.subject.code,
        titleUz: lesson.subject.titleUz,
        titleRu: lesson.subject.titleRu,
        titleEn: lesson.subject.titleEn,
        iconName: lesson.subject.iconName,
        colorHex: lesson.subject.colorHex,
      },
      classroom: lesson.classroom,
      blockCount: blocks.length,
      questionCount: questions.length,
      completedStudentsCount: lesson._count.progress,
      updatedAt: lesson.updatedAt.toISOString(),
      blocks,
      questions,
    };

    return NextResponse.json({ ok: true, lesson: detail });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.lesson.findFirst({
      where: {
        id,
        schoolId: session.schoolId,
        ...(session.role === "TEACHER" ? { teacherId: session.userId } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (typeof body.title === "string" && body.title.trim()) {
      updateData.title = body.title.trim();
    }
    if (body.summary !== undefined) {
      updateData.summary = body.summary ? String(body.summary).trim() : null;
    }
    if (typeof body.subjectId === "string" && body.subjectId.trim()) {
      updateData.subjectId = body.subjectId.trim();
    }
    if (body.classroomId !== undefined) {
      if (body.classroomId === null || body.classroomId === "") {
        updateData.classroomId = null;
      } else {
        const cls = await prisma.classroom.findFirst({
          where: { id: String(body.classroomId), schoolId: session.schoolId },
          select: { id: true },
        });
        if (!cls) {
          return NextResponse.json(
            { ok: false, error: "Sinf topilmadi." },
            { status: 403 }
          );
        }
        updateData.classroomId = cls.id;
      }
    }
    if (body.gradeLevel !== undefined) {
      updateData.gradeLevel = Math.min(11, Math.max(1, Number(body.gradeLevel)));
    }
    if (body.language === "uz" || body.language === "ru" || body.language === "en") {
      updateData.language = body.language;
    }
    if (body.blocks !== undefined) {
      updateData.blocksJson = JSON.stringify(sanitizeLessonBlocks(body.blocks));
    }
    if (typeof body.xpReward === "number") {
      updateData.xpReward = Math.min(500, Math.max(10, body.xpReward));
    }
    if (typeof body.coinReward === "number") {
      updateData.coinReward = Math.min(200, Math.max(5, body.coinReward));
    }
    if (typeof body.isPublished === "boolean") {
      updateData.isPublished = body.isPublished;
    }

    await prisma.lesson.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({ ok: true, lessonId: existing.id });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.lesson.findFirst({
      where: {
        id,
        schoolId: session.schoolId,
        ...(session.role === "TEACHER" ? { teacherId: session.userId } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    await prisma.lesson.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
