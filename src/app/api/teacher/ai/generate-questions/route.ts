import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { generateGameQuestionsWithAi } from "@/lib/ai-question-generator";
import {
  dbQuestionToGameQuestion,
  parseLessonBlocks,
  sanitizeLessonBlocks,
  sanitizeQuestionInput,
} from "@/lib/lessons";
import type { Locale } from "@/types/domain";
import type { AiGenerateQuestionsResponse } from "@/types/lesson-api";

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json<AiGenerateQuestionsResponse>(
        { ok: false, error: "Ruxsat yo'q." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const lessonId = body.lessonId ? String(body.lessonId).trim() : "";
    const autoSave = Boolean(body.autoSave && lessonId);

    let title = String(body.title || "").trim();
    let subjectCode = String(body.subjectCode || "math").trim();
    let gradeLevel = Number(body.gradeLevel || 5);
    let language: Locale =
      body.language === "ru" || body.language === "en" ? body.language : "uz";
    let blocks = Array.isArray(body.blocks) ? sanitizeLessonBlocks(body.blocks) : [];

    if (lessonId) {
      const lesson = await prisma.lesson.findFirst({
        where: {
          id: lessonId,
          schoolId: session.schoolId,
          ...(session.role === "TEACHER" ? { teacherId: session.userId } : {}),
        },
        include: { subject: true },
      });

      if (!lesson) {
        return NextResponse.json<AiGenerateQuestionsResponse>(
          { ok: false, error: "Dars topilmadi." },
          { status: 404 }
        );
      }

      if (!title) title = lesson.title;
      subjectCode = lesson.subject.code;
      gradeLevel = lesson.gradeLevel;
      language = (lesson.language as Locale) || "uz";
      if (blocks.length === 0) {
        blocks = parseLessonBlocks(lesson.blocksJson);
      }
    }

    if (!title) {
      return NextResponse.json<AiGenerateQuestionsResponse>(
        { ok: false, error: "Savol generatsiya qilish uchun mavzu nomini kiriting." },
        { status: 400 }
      );
    }

    const generated = await generateGameQuestionsWithAi({
      title,
      rawText: body.rawText ? String(body.rawText) : undefined,
      blocks,
      subjectCode,
      gradeLevel,
      language,
      count: Number(body.count || 6),
    });

    if (autoSave && lessonId) {
      const existingCount = await prisma.question.count({ where: { lessonId } });
      const createdRows = await prisma.$transaction(
        generated.questions.map((q, idx) =>
          prisma.question.create({
            data: {
              lessonId,
              ...sanitizeQuestionInput(q, existingCount + idx + 1),
            },
          })
        )
      );

      return NextResponse.json<AiGenerateQuestionsResponse>({
        ok: true,
        source: generated.source,
        savedCount: createdRows.length,
        questions: createdRows.map(dbQuestionToGameQuestion),
      });
    }

    const previewQuestions = generated.questions.map((q, idx) => {
      const clean = sanitizeQuestionInput(q, idx + 1);
      return {
        id: `preview_${Date.now()}_${idx}`,
        questionType: clean.questionType,
        prompt: clean.prompt,
        mathFormula: clean.mathFormula,
        codeSnippet: clean.codeSnippet,
        codeLanguage: clean.codeLanguage,
        audioText: clean.audioText,
        options: JSON.parse(clean.optionsJson) as string[],
        correctAnswer: JSON.parse(clean.correctAnswerJson),
        explanation: clean.explanation,
        difficulty: clean.difficulty as 1 | 2 | 3,
        timeLimitSec: clean.timeLimitSec,
        points: clean.points,
      };
    });

    return NextResponse.json<AiGenerateQuestionsResponse>({
      ok: true,
      source: generated.source,
      savedCount: 0,
      questions: previewQuestions,
    });
  } catch (error) {
    return NextResponse.json<AiGenerateQuestionsResponse>(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
