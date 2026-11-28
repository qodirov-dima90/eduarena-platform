import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { computeLeagueTierFromXp } from "@/lib/lessons";
import { calculateRecommendedGrade } from "@/lib/utils";
import { getLiveArenaRoom, toLiveArenaSnapshot } from "@/server/socket-handlers";
import type { LiveSessionGradeRow } from "@/types/live-arena-api";

interface RouteContext {
  params: Promise<{ pin: string }>;
}

/**
 * Jonli Sinf O'yini yakunlanganda Ustoz chaqiradi:
 * 1) Har bir qatnashgan o'quvchi uchun Aniqlik (%) va Avtomatik 2..5 baho hisoblaydi;
 * 2) GameParticipant, LessonProgress, XP, Tanga va Sinf Klani kuboklarini bazaga yozadi;
 * 3) Ustoz jurnaliga tayyor baholar jadvalini (`grades: LiveSessionGradeRow[]`) qaytaradi!
 */
export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const { pin } = await context.params;
    const cleanPin = String(pin || "").trim();

    const dbSession = await prisma.gameSession.findFirst({
      where: {
        pinCode: cleanPin,
        schoolId: session.schoolId,
      },
    });

    if (!dbSession) {
      return NextResponse.json({ ok: false, error: "Jonli xona topilmadi." }, { status: 404 });
    }

    const liveRoom = getLiveArenaRoom(cleanPin);
    if (liveRoom) {
      liveRoom.status = "FINISHED";
    }

    const snapshot = liveRoom ? toLiveArenaSnapshot(liveRoom) : null;
    const livePlayers = snapshot?.players || [];

    const grades: LiveSessionGradeRow[] = [];

    await prisma.$transaction(async (tx) => {
      await tx.gameSession.update({
        where: { id: dbSession.id },
        data: {
          status: "FINISHED",
          finishedAt: new Date(),
          stateJson: JSON.stringify({
            teamScores: snapshot?.teamScores || {},
          }),
        },
      });

      for (let rankIdx = 0; rankIdx < livePlayers.length; rankIdx++) {
        const p = livePlayers[rankIdx];
        const totalAnswered = p.correctCount + p.wrongCount;
        const accuracyPercent =
          totalAnswered > 0 ? Math.round((p.correctCount / totalAnswered) * 100) : 0;
        const suggestedGrade = calculateRecommendedGrade(accuracyPercent);

        // Top-3 uchun bonus XP va Tangalar
        const podiumBonus = rankIdx === 0 ? 40 : rankIdx === 1 ? 25 : rankIdx === 2 ? 15 : 0;
        const xpEarned = Math.round(25 + accuracyPercent * 0.4 + podiumBonus);
        const coinsEarned = Math.round(15 + accuracyPercent * 0.2 + Math.round(podiumBonus / 2));

        // Faqat haqiqiy bazadagi STUDENT foydalanuvchilarini saqlaymiz (mehmon nomlar bo'lsa o'tkazib yuboramiz)
        const dbUser = await tx.user.findFirst({
          where: { id: p.userId, schoolId: session.schoolId },
          include: { classroomLinks: { select: { classroomId: true }, take: 1 } },
        });

        if (dbUser) {
          await tx.gameParticipant.upsert({
            where: {
              sessionId_studentId: {
                sessionId: dbSession.id,
                studentId: dbUser.id,
              },
            },
            update: {
              teamKey: p.teamKey,
              score: p.score,
              correctCount: p.correctCount,
              wrongCount: p.wrongCount,
              accuracyPercent,
              suggestedGrade,
            },
            create: {
              sessionId: dbSession.id,
              studentId: dbUser.id,
              teamKey: p.teamKey,
              score: p.score,
              correctCount: p.correctCount,
              wrongCount: p.wrongCount,
              accuracyPercent,
              suggestedGrade,
            },
          });

          const newXp = dbUser.xp + xpEarned;
          await tx.user.update({
            where: { id: dbUser.id },
            data: {
              xp: newXp,
              coins: { increment: coinsEarned },
              trophies: { increment: rankIdx < 3 ? 20 - rankIdx * 5 : 5 },
              leagueTier: computeLeagueTierFromXp(newXp),
            },
          });

          const prevProg = await tx.lessonProgress.findUnique({
            where: {
              lessonId_studentId: {
                lessonId: dbSession.lessonId,
                studentId: dbUser.id,
              },
            },
          });
          const bestScore = Math.max(prevProg?.bestScorePercent ?? 0, accuracyPercent);

          await tx.lessonProgress.upsert({
            where: {
              lessonId_studentId: {
                lessonId: dbSession.lessonId,
                studentId: dbUser.id,
              },
            },
            update: {
              bestScorePercent: bestScore,
              recommendedGrade: calculateRecommendedGrade(bestScore),
            },
            create: {
              lessonId: dbSession.lessonId,
              studentId: dbUser.id,
              theoryCompleted: true,
              soloGamesUnlocked: true,
              arenaUnlocked: true,
              bestScorePercent: bestScore,
              recommendedGrade: calculateRecommendedGrade(bestScore),
            },
          });

          const classId = dbUser.classroomLinks[0]?.classroomId;
          if (classId) {
            await tx.classroom.update({
              where: { id: classId },
              data: { clanTrophies: { increment: rankIdx === 0 ? 15 : 5 } },
            });
          }
        }

        grades.push({
          studentId: p.userId,
          fullName: p.fullName,
          teamKey: p.teamKey,
          score: p.score,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          accuracyPercent,
          suggestedGrade,
          xpEarned,
          coinsEarned,
        });
      }
    });

    return NextResponse.json({
      ok: true,
      grades,
      teamScores: snapshot?.teamScores || {},
      teamNames: snapshot?.teamNames || {},
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
