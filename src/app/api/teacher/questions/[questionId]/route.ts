import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ questionId: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { questionId } = await context.params;
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        lesson: { select: { schoolId: true, teacherId: true } },
      },
    });

    if (!question || question.lesson.schoolId !== session.schoolId) {
      return NextResponse.json({ ok: false, error: "Savol topilmadi." }, { status: 404 });
    }

    if (session.role === "TEACHER" && question.lesson.teacherId !== session.userId) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 403 });
    }

    await prisma.question.delete({ where: { id: question.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
