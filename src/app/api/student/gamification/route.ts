import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerRole, safeParseAvatar } from "@/lib/auth";
import { dbQuestionToGameQuestion } from "@/lib/lessons";

const CURRENT_SEASON_KEY = "2026-CHORAK-2";

const SHOP_CATALOG: Record<
  string,
  { kind: "character" | "frame"; price: number; value: string }
> = {
  char_cyber_fox: { kind: "character", price: 0, value: "cyber_fox" },
  char_astro_cat: { kind: "character", price: 80, value: "astro_cat" },
  char_robo_owl: { kind: "character", price: 120, value: "robo_owl" },
  char_pixel_lion: { kind: "character", price: 180, value: "pixel_lion" },
  frame_starter: { kind: "frame", price: 0, value: "starter" },
  frame_neon: { kind: "frame", price: 100, value: "neon_cyan" },
  frame_gold: { kind: "frame", price: 200, value: "royal_gold" },
};

export async function GET() {
  try {
    const session = await requireServerRole(["STUDENT"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const [student, clans, topStudents, passRow, progressRows] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      }),
      prisma.classroom.findMany({
        where: { schoolId: session.schoolId },
        include: { _count: { select: { members: true } } },
        orderBy: { clanTrophies: "desc" },
      }),
      prisma.user.findMany({
        where: { schoolId: session.schoolId, role: "STUDENT" },
        select: {
          id: true,
          fullName: true,
          xp: true,
          trophies: true,
          leagueTier: true,
          avatarConfigJson: true,
        },
        orderBy: { xp: "desc" },
        take: 15,
      }),
      prisma.seasonPassProgress.findUnique({
        where: {
          studentId_seasonKey: {
            studentId: session.userId,
            seasonKey: CURRENT_SEASON_KEY,
          },
        },
      }),
      prisma.lessonProgress.findMany({
        where: { studentId: session.userId },
        include: { lesson: { select: { id: true, title: true } } },
      }),
    ]);

    // Smart Review: xato qilingan savol ID larini yig'amiz
    const mistakeIds: string[] = [];
    const lessonTitleByQId: Record<string, string> = {};
    for (const row of progressRows) {
      try {
        const ids = JSON.parse(row.mistakesJson || "[]");
        if (Array.isArray(ids)) {
          for (const id of ids) {
            if (typeof id === "string" && !mistakeIds.includes(id)) {
              mistakeIds.push(id);
              lessonTitleByQId[id] = row.lesson.title;
            }
          }
        }
      } catch {
        // ignore
      }
    }

    const mistakeQuestionsRaw =
      mistakeIds.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: mistakeIds.slice(0, 20) } },
          })
        : [];

    const mistakeQuestions = mistakeQuestionsRaw.map((q) => ({
      ...dbQuestionToGameQuestion(q),
      lessonTitle: lessonTitleByQId[q.id] || "",
    }));

    let claimedTiers: number[] = [];
    try {
      claimedTiers = JSON.parse(passRow?.claimedTiersJson || "[]");
    } catch {
      claimedTiers = [];
    }

    const currentTier = Math.min(30, Math.floor(student.xp / 100) + 1);

    return NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        fullName: student.fullName,
        xp: student.xp,
        coins: student.coins,
        trophies: student.trophies,
        leagueTier: student.leagueTier,
        avatarConfig: safeParseAvatar(student.avatarConfigJson),
      },
      clans: clans.map((c) => ({
        id: c.id,
        name: c.name,
        gradeLevel: c.gradeLevel,
        clanTrophies: c.clanTrophies,
        bannerColor: c.bannerColor,
        memberCount: c._count.members,
      })),
      topStudents: topStudents.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        xp: s.xp,
        trophies: s.trophies,
        leagueTier: s.leagueTier,
        avatarConfig: safeParseAvatar(s.avatarConfigJson),
      })),
      seasonPass: {
        seasonKey: CURRENT_SEASON_KEY,
        currentTier,
        seasonXp: passRow?.seasonXp ?? student.xp,
        claimedTiers,
      },
      mistakeQuestions,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireServerRole(["STUDENT"]);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Ruxsat yo'q." }, { status: 401 });
    }

    const body = await request.json();
    const action = String(body.action || "");

    if (action === "buy_avatar") {
      const itemId = String(body.itemId || "");
      const item = SHOP_CATALOG[itemId];
      if (!item) {
        return NextResponse.json({ ok: false, error: "Mahsulot topilmadi." }, { status: 404 });
      }

      const student = await prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      });

      if (student.coins < item.price) {
        return NextResponse.json(
          { ok: false, error: "Tangalaringiz yetarli emas!" },
          { status: 400 }
        );
      }

      const currentAvatar = safeParseAvatar(student.avatarConfigJson);
      const nextAvatar =
        item.kind === "character"
          ? { ...currentAvatar, character: item.value }
          : { ...currentAvatar, frame: item.value };

      const updated = await prisma.user.update({
        where: { id: student.id },
        data: {
          coins: { decrement: item.price },
          avatarConfigJson: JSON.stringify(nextAvatar),
        },
      });

      return NextResponse.json({
        ok: true,
        coins: updated.coins,
        avatarConfig: nextAvatar,
      });
    }

    if (action === "claim_pass_tier") {
      const tier = Number(body.tier || 0);
      if (tier < 1 || tier > 30) {
        return NextResponse.json({ ok: false, error: "Noto'g'ri bosqich." }, { status: 400 });
      }

      const student = await prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      });
      const currentTier = Math.min(30, Math.floor(student.xp / 100) + 1);
      if (tier > currentTier) {
        return NextResponse.json(
          { ok: false, error: "Bu bosqich hali ochilmagan!" },
          { status: 400 }
        );
      }

      const passRow = await prisma.seasonPassProgress.findUnique({
        where: {
          studentId_seasonKey: {
            studentId: student.id,
            seasonKey: CURRENT_SEASON_KEY,
          },
        },
      });

      let claimed: number[] = [];
      try {
        claimed = JSON.parse(passRow?.claimedTiersJson || "[]");
      } catch {
        claimed = [];
      }

      if (claimed.includes(tier)) {
        return NextResponse.json(
          { ok: false, error: "Bu mukofot allaqachon olingan." },
          { status: 400 }
        );
      }

      const nextClaimed = [...claimed, tier];
      const bonusCoins = tier % 5 === 0 ? 50 : 20;

      const [updatedStudent] = await prisma.$transaction([
        prisma.user.update({
          where: { id: student.id },
          data: { coins: { increment: bonusCoins } },
        }),
        prisma.seasonPassProgress.upsert({
          where: {
            studentId_seasonKey: {
              studentId: student.id,
              seasonKey: CURRENT_SEASON_KEY,
            },
          },
          update: {
            currentTier,
            claimedTiersJson: JSON.stringify(nextClaimed),
          },
          create: {
            studentId: student.id,
            seasonKey: CURRENT_SEASON_KEY,
            seasonXp: student.xp,
            currentTier,
            claimedTiersJson: JSON.stringify(nextClaimed),
          },
        }),
      ]);

      return NextResponse.json({
        ok: true,
        bonusCoins,
        coins: updatedStudent.coins,
        claimedTiers: nextClaimed,
      });
    }

    return NextResponse.json({ ok: false, error: "Noma'lum amal." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server xatoligi" },
      { status: 500 }
    );
  }
}
