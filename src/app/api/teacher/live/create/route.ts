import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { generateArenaPin } from "@/lib/utils";
import { initLiveArenaRoom } from "@/server/socket-handlers";
import type { LiveArenaMode } from "@/types/live-arena-api";

async function generateUniqueLivePin(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const pin = generateArenaPin();
    const exists = await prisma.gameSession.findUnique({
      where: { pinCode: pin },
      select: { id: true },
    });
    if (!exists) return pin;
  }
  return String(Date.now()).slice(-6);
}

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const body = await request.json();
    const lessonId = String(body.lessonId || "").trim();
    const rawMode = String(body.mode || "TREASURE_HEIST");
    const mode: LiveArenaMode =
      rawMode === "HEX_TURF_WAR" || rawMode === "CLASSIC_QUIZ"
        ? rawMode
        : "TREASURE_HEIST";
    const durationSec = Math.min(900, Math.max(60, Number(body.durationSec || 180)));
    const classroomId = body.classroomId ? String(body.classroomId).trim() : null;
    const rivalClassroomId = body.rivalClassroomId ? String(body.rivalClassroomId).trim() : null;

    if (!lessonId) {
      return NextResponse.json(
        { ok: false, error: "Jonli o'yin uchun darsni tanlang." },
        { status: 400 }
      );
    }

    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        schoolId: session.schoolId,
      },
      include: { _count: { select: { questions: true } } },
    });

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    let teamAName: string | undefined;
    let teamBName: string | undefined;

    if (classroomId) {
      const cA = await prisma.classroom.findFirst({
        where: { id: classroomId, schoolId: session.schoolId },
        select: { name: true },
      });
      if (cA) teamAName = `${cA.name} Klani`;
    }
    if (rivalClassroomId) {
      const cB = await prisma.classroom.findFirst({
        where: { id: rivalClassroomId, schoolId: session.schoolId },
        select: { name: true },
      });
      if (cB) teamBName = `${cB.name} Klani`;
    }

    const pinCode = await generateUniqueLivePin();

    const dbSession = await prisma.gameSession.create({
      data: {
        schoolId: session.schoolId,
        lessonId: lesson.id,
        hostUserId: session.userId,
        classroomId,
        rivalClassroomId,
        pinCode,
        mode,
        status: "WAITING",
      },
    });

    initLiveArenaRoom({
      sessionId: dbSession.id,
      pinCode,
      schoolId: session.schoolId,
      hostUserId: session.userId,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      mode,
      durationSec,
      teamAName,
      teamBName,
    });

    return NextResponse.json({
      ok: true,
      sessionId: dbSession.id,
      pinCode,
      mode,
      hostUrl: `/teacher/live/${pinCode}`,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
