import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [schools, subjects, classrooms, users, lessons, questions] = await Promise.all([
      prisma.school.count(),
      prisma.subject.count(),
      prisma.classroom.count(),
      prisma.user.count(),
      prisma.lesson.count(),
      prisma.question.count(),
    ]);

    return NextResponse.json({
      ok: true,
      counts: {
        schools,
        subjects,
        classrooms,
        users,
        lessons,
        questions,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "DB error" },
      { status: 500 }
    );
  }
}
