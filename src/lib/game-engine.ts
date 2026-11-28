import type { Question } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { safeParseAvatar } from "@/lib/auth";
import { dbQuestionToGameQuestion } from "@/lib/lessons";
import type {
  GameQuestion,
  GhostAnswerTick,
  LeagueTier,
  Locale,
} from "@/types/domain";
import type {
  GhostOpponentProfile,
  LessonPlayPack,
  MatchPairCardItem,
  SpeedSequenceTask,
} from "@/types/game-api";

/**
 * Darsning barcha savollaridan 3 xil o'yin mexanikasi uchun to'liq to'plam (`LessonPlayPack`) yasaydi.
 * Agar ustoz faqat test (`MULTIPLE_CHOICE`) kiritgan bo'lsa ham, ulardan avtomatik
 * "Juftlikni Top" va "Chaqqon Konstruktor" topshiriqlarini hosil qiladi (bosh o'yin chiqmasligi uchun!).
 */
export function buildLessonPlayPack(params: {
  lessonId: string;
  lessonTitle: string;
  subjectCode: string;
  gradeLevel: number;
  language: Locale;
  dbQuestions: Question[];
}): LessonPlayPack {
  const parsed = params.dbQuestions.map(dbQuestionToGameQuestion);

  const quizQuestions: GameQuestion[] = [];
  const matchPairs: MatchPairCardItem[] = [];
  const speedSequences: SpeedSequenceTask[] = [];

  for (const q of parsed) {
    if (q.questionType === "MULTIPLE_CHOICE" || q.questionType === "TRUE_FALSE") {
      quizQuestions.push(q);
    }

    if (q.questionType === "MATCH_PAIRS" && Array.isArray(q.correctAnswer.pairs)) {
      q.correctAnswer.pairs.forEach((p, idx) => {
        if (p.left && p.right) {
          matchPairs.push({
            pairId: `${q.id}_p${idx}`,
            left: p.left,
            right: p.right,
          });
        }
      });
    }

    if (q.questionType === "SPEED_BUILDER" && Array.isArray(q.correctAnswer.sequence)) {
      const tokens = q.correctAnswer.sequence.map((t) => String(t).trim()).filter(Boolean);
      if (tokens.length >= 3) {
        speedSequences.push({
          id: q.id,
          prompt: q.prompt,
          audioText: q.audioText,
          codeLanguage: q.codeLanguage,
          tokens,
          points: q.points,
          timeLimitSec: q.timeLimitSec,
        });
      }
    }
  }

  // Agar MULTIPLE_CHOICE savollar kam bo'lsa, MATCH_PAIRS lardan ham test savoli yasab qo'shamiz
  if (quizQuestions.length < 4 && matchPairs.length >= 2) {
    matchPairs.slice(0, 4).forEach((pair, idx) => {
      const distractors = matchPairs
        .filter((other) => other.pairId !== pair.pairId)
        .map((other) => other.right)
        .slice(0, 3);
      while (distractors.length < 3) {
        distractors.push(`Variant ${distractors.length + 1}`);
      }
      const options = [pair.right, ...distractors];
      quizQuestions.push({
        id: `synth_mc_${idx}`,
        questionType: "MULTIPLE_CHOICE",
        prompt: `"${pair.left}" uchun to'g'ri moslikni toping:`,
        options,
        correctAnswer: { index: 0 },
        difficulty: 1,
        timeLimitSec: 20,
        points: 100,
      });
    });
  }

  // Agar darsda MATCH_PAIRS savol bo'lmasa, MULTIPLE_CHOICE savollardan juftliklar yasaymiz
  if (matchPairs.length < 4) {
    quizQuestions.forEach((q, idx) => {
      if (matchPairs.length >= 6) return;
      const ansIdx = q.correctAnswer.index ?? 0;
      const rightVal = q.options[ansIdx];
      const leftLabel = q.mathFormula ? q.mathFormula : q.prompt.slice(0, 48);
      if (leftLabel && rightVal) {
        matchPairs.push({
          pairId: `auto_pair_${q.id}_${idx}`,
          left: leftLabel,
          right: rightVal,
        });
      }
    });
  }

  // Fallback juftliklar (agar darsda umuman savol bo'lmasa ham o'yin buzilmasligi uchun)
  if (matchPairs.length < 4) {
    const defaults = [
      { left: "2 + 3 × 4", right: "14" },
      { left: "1/2 + 1/4", right: "3/4" },
      { left: "Python sikli", right: "for i in range()" },
      { left: "Knowledge", right: "Bilim" },
    ];
    defaults.forEach((d, idx) => {
      if (matchPairs.length < 4) {
        matchPairs.push({ pairId: `def_${idx}`, left: d.left, right: d.right });
      }
    });
  }

  // Agar darsda SPEED_BUILDER bo'lmasa, mavjud formula/kod/savollardan ketma-ketlik yasaymiz
  if (speedSequences.length === 0) {
    for (const q of quizQuestions.slice(0, 3)) {
      const ansIdx = q.correctAnswer.index ?? 0;
      const rightVal = q.options[ansIdx] || "";
      if (q.codeSnippet) {
        const line = q.codeSnippet.split("\n")[0] || "";
        const tokens = line.split(/\s+/).filter(Boolean);
        if (tokens.length >= 3) {
          speedSequences.push({
            id: `auto_seq_${q.id}`,
            prompt: q.prompt,
            codeLanguage: q.codeLanguage || "python",
            tokens,
            points: 150,
            timeLimitSec: 25,
          });
          continue;
        }
      }

      const words = `${q.prompt} -> ${rightVal}`
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 6);
      if (words.length >= 3) {
        speedSequences.push({
          id: `auto_seq_${q.id}`,
          prompt: params.lessonTitle,
          tokens: words,
          points: 120,
          timeLimitSec: 25,
        });
      }
    }
  }

  return {
    lessonId: params.lessonId,
    lessonTitle: params.lessonTitle,
    subjectCode: params.subjectCode,
    gradeLevel: params.gradeLevel,
    language: params.language,
    quizQuestions,
    matchPairs: matchPairs.slice(0, 8),
    speedSequences: speedSequences.slice(0, 6),
  };
}

/**
 * Soya Dueli (Ghost Mode) uchun shu maktabdagi sinfdoshning haqiqiy yozib olingan o'yinini topadi.
 * Agar hali hech kim bu darsda o'ynamagan bo'lsa, sun'iy "Maktab Chempioni Soyasi"ni qaytaradi.
 */
export async function findOrBuildGhostOpponent(params: {
  schoolId: string;
  currentStudentId: string;
  lessonId: string;
  questions: GameQuestion[];
}): Promise<GhostOpponentProfile> {
  // 1. Avval shu dars bo'yicha boshqa o'quvchining haqiqiy Ghost yozuvini qidiramiz
  const realParticipant = await prisma.gameParticipant.findFirst({
    where: {
      studentId: { not: params.currentStudentId },
      session: {
        schoolId: params.schoolId,
        lessonId: params.lessonId,
      },
    },
    include: {
      student: {
        include: {
          classroomLinks: {
            include: { classroom: { select: { name: true } } },
            take: 1,
          },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  if (realParticipant) {
    let parsedTicks: GhostAnswerTick[] = [];
    try {
      const raw = JSON.parse(realParticipant.ghostReplayJson || "[]");
      if (Array.isArray(raw)) parsedTicks = raw;
    } catch {
      parsedTicks = [];
    }

    if (parsedTicks.length > 0) {
      return {
        isBotFallback: false,
        opponentId: realParticipant.student.id,
        fullName: realParticipant.student.fullName,
        classroomName: realParticipant.student.classroomLinks[0]?.classroom.name || null,
        leagueTier: (realParticipant.student.leagueTier as LeagueTier) || "BRONZE",
        avatarConfig: safeParseAvatar(realParticipant.student.avatarConfigJson),
        recordedScore: realParticipant.score,
        accuracyPercent: realParticipant.accuracyPercent,
        ticks: parsedTicks,
      };
    }
  }

  // 2. Maktabdagi boshqa biror sinfdosh profilini olib (yoki Chempion Soyasi nomi bilan) tabiiy tezlik hosil qilamiz
  const schoolmate = await prisma.user.findFirst({
    where: {
      schoolId: params.schoolId,
      role: "STUDENT",
      id: { not: params.currentStudentId },
    },
    include: {
      classroomLinks: {
        include: { classroom: { select: { name: true } } },
        take: 1,
      },
    },
  });

  const syntheticTicks: GhostAnswerTick[] = params.questions.map((q, idx) => {
    // Har savolga 4.2s .. 8.5s atrofida, ~75% aniqlikda javob beradigan raqib
    const elapsedMs = 4200 + ((idx * 1370) % 4300);
    const isCorrect = idx % 4 !== 2;
    return {
      questionId: q.id,
      elapsedMs,
      isCorrect,
    };
  });

  const correctCount = syntheticTicks.filter((t) => t.isCorrect).length;
  const accuracy =
    syntheticTicks.length > 0
      ? Math.round((correctCount / syntheticTicks.length) * 100)
      : 75;

  return {
    isBotFallback: true,
    opponentId: schoolmate?.id || "ghost_champion_bot",
    fullName: schoolmate ? `${schoolmate.fullName} (Soya)` : "Arena Chempioni (Soya)",
    classroomName: schoolmate?.classroomLinks[0]?.classroom.name || "5-A",
    leagueTier: (schoolmate?.leagueTier as LeagueTier) || "SILVER",
    avatarConfig: schoolmate
      ? safeParseAvatar(schoolmate.avatarConfigJson)
      : { character: "astro_cat", frame: "gold", title: "Soya Raqib" },
    recordedScore: correctCount * 110,
    accuracyPercent: accuracy,
    ticks: syntheticTicks,
  };
}
