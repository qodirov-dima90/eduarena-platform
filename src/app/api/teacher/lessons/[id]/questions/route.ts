import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { dbQuestionToGameQuestion, sanitizeQuestionInput } from "@/lib/lessons";
import type { QuestionInputPayload } from "@/types/lesson-api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function verifyLessonOwner(lessonId: string, schoolId: string, userId: string, role: string) {
  return prisma.lesson.findFirst({
    where: {
      id: lessonId,
      schoolId,
      ...(role === "TEACHER" ? { teacherId: userId } : {}),
    },
    select: { id: true },
  });
}

/** Darsga bitta yoki bir nechta yangi savol qo'shish */
export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id: lessonId } = await context.params;
    const owned = await verifyLessonOwner(
      lessonId,
      session.schoolId,
      session.userId,
      session.role
    );
    if (!owned) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const body = await request.json();
    const list: QuestionInputPayload[] = Array.isArray(body.questions)
      ? body.questions
      : body.prompt
      ? [body]
      : [];

    if (list.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Savol ma'lumotlari bo'sh." },
        { status: 400 }
      );
    }

    const currentCount = await prisma.question.count({ where: { lessonId } });

    const createdRows = await prisma.$transaction(
      list.slice(0, 40).map((q, idx) =>
        prisma.question.create({
          data: {
            lessonId,
            ...sanitizeQuestionInput(q, currentCount + idx + 1),
          },
        })
      )
    );

    return NextResponse.json({
      ok: true,
      questions: createdRows.map(dbQuestionToGameQuestion),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

/** Darsning barcha savollarini birvarakayiga saqlash / tartiblash */
export async function PUT(request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { id: lessonId } = await context.params;
    const owned = await verifyLessonOwner(
      lessonId,
      session.schoolId,
      session.userId,
      session.role
    );
    if (!owned) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const body = await request.json();
    const list: QuestionInputPayload[] = Array.isArray(body.questions) ? body.questions : [];

    const savedRows = await prisma.$transaction(async (tx) => {
      await tx.question.deleteMany({ where: { lessonId } });
      const inserted = [];
      for (let i = 0; i < Math.min(50, list.length); i++) {
        const row = await tx.question.create({
          data: {
            lessonId,
            ...sanitizeQuestionInput(list[i], i + 1),
          },
        });
        inserted.push(row);
      }
      return inserted;
    });

    return NextResponse.json({
      ok: true,
      questions: savedRows.map(dbQuestionToGameQuestion),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
