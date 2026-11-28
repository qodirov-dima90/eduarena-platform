import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole } from "@/lib/auth";
import { computeLeagueTierFromXp } from "@/lib/lessons";
import type { CompleteTheoryResponse } from "@/types/lesson-api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const CURRENT_SEASON_KEY = "2026-CHORAK-2";

/**
 * O'quvchi darsning barcha slayd/bloklarini o'qib va ichki tekshiruv savollaridan o'tgach chaqiriladi.
 * 1) Solo mini-o'yinlar va Bellashuv Arenasi qulfini ochadi (`soloGamesUnlocked = true`, `arenaUnlocked = true`).
 * 2) Faqat BIRINCHI marta yakunlaganda XP, Tanga va Sinf Klani kubogini beradi (qayta bosib ball ko'paytirishdan himoya!).
 */
export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await requireServerRole(["STUDENT"]);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Faqat o'quvchilar uchun." },
        { status: 401 }
      );
    }

    const { id: lessonId } = await context.params;
    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        schoolId: session.schoolId,
        isPublished: true,
      },
    });

    if (!lesson) {
      return NextResponse.json({ ok: false, error: "Dars topilmadi." }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingProg = await tx.lessonProgress.findUnique({
        where: {
          lessonId_studentId: {
            lessonId: lesson.id,
            studentId: session.userId,
          },
        },
      });

      const student = await tx.user.findUniqueOrThrow({
        where: { id: session.userId },
        include: {
          classroomLinks: { select: { classroomId: true }, take: 1 },
        },
      });

      // Agar avval yakunlagan bo'lsa, qayta XP bermaymiz
      if (existingProg?.theoryCompleted) {
        return {
          rewardedNow: false,
          xpEarned: 0,
          coinsEarned: 0,
          clanTrophiesEarned: 0,
          newTotalXp: student.xp,
          newTotalCoins: student.coins,
          newLeagueTier: computeLeagueTierFromXp(student.xp),
          progress: {
            theoryCompleted: true,
            soloGamesUnlocked: true,
            arenaUnlocked: true,
            bestScorePercent: existingProg.bestScorePercent,
            recommendedGrade: existingProg.recommendedGrade,
          },
        };
      }

      const updatedProg = await tx.lessonProgress.upsert({
        where: {
          lessonId_studentId: {
            lessonId: lesson.id,
            studentId: session.userId,
          },
        },
        update: {
          theoryCompleted: true,
          soloGamesUnlocked: true,
          arenaUnlocked: true,
          completedAt: new Date(),
        },
        create: {
          lessonId: lesson.id,
          studentId: session.userId,
          theoryCompleted: true,
          soloGamesUnlocked: true,
          arenaUnlocked: true,
          completedAt: new Date(),
        },
      });

      const newTotalXp = student.xp + lesson.xpReward;
      const newTotalCoins = student.coins + lesson.coinReward;
      const newLeagueTier = computeLeagueTierFromXp(newTotalXp);

      await tx.user.update({
        where: { id: student.id },
        data: {
          xp: newTotalXp,
          coins: newTotalCoins,
          leagueTier: newLeagueTier,
        },
      });

      let clanTrophiesEarned = 0;
      const primaryClassId = student.classroomLinks[0]?.classroomId;
      if (primaryClassId) {
        clanTrophiesEarned = 5;
        await tx.classroom.update({
          where: { id: primaryClassId },
          data: { clanTrophies: { increment: clanTrophiesEarned } },
        });
      }

      const nextSeasonTier = Math.min(30, Math.floor(newTotalXp / 100) + 1);
      await tx.seasonPassProgress.upsert({
        where: {
          studentId_seasonKey: {
            studentId: student.id,
            seasonKey: CURRENT_SEASON_KEY,
          },
        },
        update: {
          seasonXp: { increment: lesson.xpReward },
          currentTier: nextSeasonTier,
        },
        create: {
          studentId: student.id,
          seasonKey: CURRENT_SEASON_KEY,
          seasonXp: lesson.xpReward,
          currentTier: nextSeasonTier,
        },
      });

      return {
        rewardedNow: true,
        xpEarned: lesson.xpReward,
        coinsEarned: lesson.coinReward,
        clanTrophiesEarned,
        newTotalXp,
        newTotalCoins,
        newLeagueTier,
        progress: {
          theoryCompleted: updatedProg.theoryCompleted,
          soloGamesUnlocked: updatedProg.soloGamesUnlocked,
          arenaUnlocked: updatedProg.arenaUnlocked,
          bestScorePercent: updatedProg.bestScorePercent,
          recommendedGrade: updatedProg.recommendedGrade,
        },
      };
    });

    return NextResponse.json<CompleteTheoryResponse>({
      ok: true,
      ...result,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
