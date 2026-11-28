import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildLessonPlayPack } from "@/lib/game-engine";
import {
  getLiveArenaRoom,
  initLiveArenaRoom,
  toLiveArenaSnapshot,
} from "@/server/socket-handlers";
import type { Locale } from "@/types/domain";
import type { LiveArenaMode } from "@/types/live-arena-api";

interface RouteContext {
  params: Promise<{ pin: string }>;
}

/**
 * 6 xonali jonli o'yin PIN-kodini tekshiradi va darsning savollar paketini (`PlayPack`) qaytaradi.
 * Bosh sahifadagi PIN-kod maydoni, O'quvchi telefoni (/live/[pin]) va Ustoz ekrani (/teacher/live/[pin]) ishlatadi.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { pin } = await context.params;
    const cleanPin = String(pin || "").trim();

    let liveRoom = getLiveArenaRoom(cleanPin);

    const dbSession = await prisma.gameSession.findUnique({
      where: { pinCode: cleanPin },
      include: {
        classroom: { select: { name: true } },
        rivalClassroom: { select: { name: true } },
        lesson: {
          include: {
            subject: true,
            questions: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });

    if (!dbSession) {
      return NextResponse.json(
        { ok: false, error: "Bunday PIN-kodli jonli o'yin topilmadi." },
        { status: 404 }
      );
    }

    // Agar server qayta yongan bo'lsa-yu xona bazada WAITING tursa, xotirada tiklab qo'yamiz
    if (!liveRoom && dbSession.status !== "FINISHED") {
      liveRoom = initLiveArenaRoom({
        sessionId: dbSession.id,
        pinCode: dbSession.pinCode,
        schoolId: dbSession.schoolId,
        hostUserId: dbSession.hostUserId,
        lessonId: dbSession.lessonId,
        lessonTitle: dbSession.lesson.title,
        mode: (dbSession.mode as LiveArenaMode) || "TREASURE_HEIST",
        teamAName: dbSession.classroom ? `${dbSession.classroom.name} Klani` : undefined,
        teamBName: dbSession.rivalClassroom
          ? `${dbSession.rivalClassroom.name} Klani`
          : undefined,
      });
    }

    const pack = buildLessonPlayPack({
      lessonId: dbSession.lesson.id,
      lessonTitle: dbSession.lesson.title,
      subjectCode: dbSession.lesson.subject.code,
      gradeLevel: dbSession.lesson.gradeLevel,
      language: (dbSession.lesson.language as Locale) || "uz",
      dbQuestions: dbSession.lesson.questions,
    });

    return NextResponse.json({
      ok: true,
      session: liveRoom
        ? toLiveArenaSnapshot(liveRoom)
        : {
            sessionId: dbSession.id,
            pinCode: dbSession.pinCode,
            schoolId: dbSession.schoolId,
            lessonId: dbSession.lessonId,
            lessonTitle: dbSession.lesson.title,
            mode: dbSession.mode,
            status: dbSession.status,
            durationSec: 180,
            endsAt: null,
            teamNames: {},
            teamColors: {},
            teamScores: {},
            hexMap: [],
            players: [],
            recentEvents: [],
          },
      pack,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
