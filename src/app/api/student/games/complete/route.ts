import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { computeLeagueTierFromXp } from "@/lib/lessons";
import { calculateRecommendedGrade } from "@/lib/utils";
import type { CompleteGameRequest, CompleteGameResponse } from "@/types/game-api";

const CURRENT_SEASON_KEY = "2026-CHORAK-2";

async function generateUniqueHistoryPin(): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const pin = `G${Math.floor(100000 + Math.random() * 900000)}`;
    const exists = await prisma.gameSession.findUnique({
      where: { pinCode: pin },
      select: { id: true },
    });
    if (!exists) return pin;
  }
  return `G${Date.now().toString().slice(-7)}`;
}

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["STUDENT"]);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Faqat o'quvchilar natijasi saqlanadi." },
        { status: 401 }
      );
    }

    const body: CompleteGameRequest = await request.json();
    const lessonId = String(body.lessonId || "").trim();
    const mode = String(body.mode || "SOLO_MATCH");
    const correctCount = Math.max(0, Number(body.correctCount || 0));
    const wrongCount = Math.max(0, Number(body.wrongCount || 0));
    const totalQuestions = Math.max(1, Number(body.totalQuestions || correctCount + wrongCount || 1));
    const rawScore = Math.max(0, Math.min(20000, Number(body.score || correctCount * 100)));
    const wonDuel = Boolean(body.wonDuel);

    const accuracyPercent = Math.min(100, Math.round((correctCount / totalQuestions) * 100));
    const recommendedGrade = calculateRecommendedGrade(accuracyPercent);

    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        schoolId: session.schoolId,
      },
      select: { id: true },
    });

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const mistakeIds = Array.isArray(body.mistakeQuestionIds)
      ? body.mistakeQuestionIds.map((id) => String(id)).slice(0, 30)
      : [];

    const ghostTicks = Array.isArray(body.ghostTicks)
      ? body.ghostTicks.slice(0, 30).map((t) => ({
          questionId: String(t.questionId || ""),
          elapsedMs: Math.min(60000, Math.max(300, Number(t.elapsedMs || 4000))),
          isCorrect: Boolean(t.isCorrect),
        }))
      : [];

    // Anti-farming: so'nggi 10 daqiqada 5 martadan ko'p o'ynagan bo'lsa mukofotni 25% ga tushiramiz
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentPlaysCount = await prisma.gameParticipant.count({
      where: {
        studentId: session.userId,
        joinedAt: { gte: tenMinsAgo },
      },
    });
    const antiFarmMultiplier = recentPlaysCount >= 5 ? 0.25 : 1;

    const isDuelMode =
      mode === "TUG_OF_WAR_1V1" ||
      mode === "CYBER_SHIELD_1V1" ||
      mode === "GHOST_DUEL" ||
      mode === "SPEED_BUILDER_DUEL";

    const baseXp = Math.round((20 + accuracyPercent * 0.45 + (wonDuel ? 30 : 0)) * antiFarmMultiplier);
    const baseCoins = Math.round((10 + accuracyPercent * 0.2 + (wonDuel ? 15 : 0)) * antiFarmMultiplier);
    const trophiesEarned = isDuelMode
      ? Math.round((wonDuel ? 25 : 6) * antiFarmMultiplier)
      : Math.round((accuracyPercent >= 80 ? 10 : 4) * antiFarmMultiplier);

    const pinCode = await generateUniqueHistoryPin();

    const txResult = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findUniqueOrThrow({
        where: { id: session.userId },
        include: {
          classroomLinks: { select: { classroomId: true }, take: 1 },
        },
      });

      const primaryClassId = student.classroomLinks[0]?.classroomId || null;

      // 1. O'yin sessiyasi va Ghost Replay yozuvini saqlash
      const createdSession = await tx.gameSession.create({
        data: {
          schoolId: session.schoolId,
          lessonId: lesson.id,
          hostUserId: session.userId,
          classroomId: primaryClassId,
          pinCode,
          mode,
          status: "FINISHED",
          startedAt: new Date(),
          finishedAt: new Date(),
        },
      });

      await tx.gameParticipant.create({
        data: {
          sessionId: createdSession.id,
          studentId: session.userId,
          score: rawScore,
          correctCount,
          wrongCount,
          accuracyPercent,
          suggestedGrade: recommendedGrade,
          ghostReplayJson: JSON.stringify(ghostTicks),
        },
      });

      // 2. LessonProgress yangilash (eng yuqori ball + Smart Review xatolari)
      const prevProg = await tx.lessonProgress.findUnique({
        where: {
          lessonId_studentId: {
            lessonId: lesson.id,
            studentId: session.userId,
          },
        },
      });

      const nextBest = Math.max(prevProg?.bestScorePercent ?? 0, accuracyPercent);
      const nextGrade = calculateRecommendedGrade(nextBest);

      await tx.lessonProgress.upsert({
        where: {
          lessonId_studentId: {
            lessonId: lesson.id,
            studentId: session.userId,
          },
        },
        update: {
          bestScorePercent: nextBest,
          recommendedGrade: nextGrade,
          mistakesJson: JSON.stringify(mistakeIds),
        },
        create: {
          lessonId: lesson.id,
          studentId: session.userId,
          theoryCompleted: true,
          soloGamesUnlocked: true,
          arenaUnlocked: true,
          bestScorePercent: nextBest,
          recommendedGrade: nextGrade,
          mistakesJson: JSON.stringify(mistakeIds),
        },
      });

      // 3. Foydalanuvchi XP, Tanga, Kubok va Ligasini oshirish
      const newTotalXp = student.xp + baseXp;
      const newTotalCoins = student.coins + baseCoins;
      const newTotalTrophies = student.trophies + trophiesEarned;
      const newLeagueTier = computeLeagueTierFromXp(newTotalXp);

      await tx.user.update({
        where: { id: student.id },
        data: {
          xp: newTotalXp,
          coins: newTotalCoins,
          trophies: newTotalTrophies,
          leagueTier: newLeagueTier,
        },
      });

      // 4. Sinf Klani kubogini oshirish
      let clanTrophiesEarned = 0;
      if (primaryClassId && trophiesEarned > 0) {
        clanTrophiesEarned = wonDuel ? 8 : 4;
        await tx.classroom.update({
          where: { id: primaryClassId },
          data: { clanTrophies: { increment: clanTrophiesEarned } },
        });
      }

      // 5. Choraklik Bilim Pass
      const nextTier = Math.min(30, Math.floor(newTotalXp / 100) + 1);
      await tx.seasonPassProgress.upsert({
        where: {
          studentId_seasonKey: {
            studentId: student.id,
            seasonKey: CURRENT_SEASON_KEY,
          },
        },
        update: {
          seasonXp: { increment: baseXp },
          currentTier: nextTier,
        },
        create: {
          studentId: student.id,
          seasonKey: CURRENT_SEASON_KEY,
          seasonXp: baseXp,
          currentTier: nextTier,
        },
      });

      return {
        newTotalXp,
        newTotalCoins,
        newTotalTrophies,
        newLeagueTier,
        clanTrophiesEarned,
      };
    });

    return NextResponse.json<CompleteGameResponse>({
      ok: true,
      accuracyPercent,
      recommendedGrade,
      xpEarned: baseXp,
      coinsEarned: baseCoins,
      trophiesEarned,
      clanTrophiesEarned: txResult.clanTrophiesEarned,
      newTotalXp: txResult.newTotalXp,
      newTotalCoins: txResult.newTotalCoins,
      newTotalTrophies: txResult.newTotalTrophies,
      newLeagueTier: txResult.newLeagueTier,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
