import type { Question } from "@prisma/client";
import type {
  GameQuestion,
  LeagueTier,
  LessonBlock,
  LessonBlockType,
  QuestionType,
} from "@/types/domain";
import type { QuestionInputPayload } from "@/types/lesson-api";

const VALID_BLOCK_TYPES = new Set<LessonBlockType>([
  "TEXT",
  "MATH_FORMULA",
  "CODE_SNIPPET",
  "SLIDES_LINK",
  "VIDEO_EMBED",
  "AUDIO_PHRASE",
  "CHECKPOINT_QUIZ",
]);

const VALID_QUESTION_TYPES = new Set<QuestionType>([
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "MATCH_PAIRS",
  "SPEED_BUILDER",
]);

/** YouTube oddiy havolalarini avtomatik iframe-embed formatiga o'tkazadi */
export function normalizeVideoEmbedUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return "";
  const url = rawUrl.trim();
  if (!url) return "";

  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      const videoId = parsed.pathname.replace("/", "").trim();
      if (videoId) return `https://www.youtube.com/embed/${videoId}`;
    }
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith("/shorts/")) {
        const shortId = parsed.pathname.split("/")[2];
        if (shortId) return `https://www.youtube.com/embed/${shortId}`;
      }
    }
  } catch {
    return url;
  }
  return url;
}

export function parseLessonBlocks(blocksJson: string | null | undefined): LessonBlock[] {
  try {
    const raw = JSON.parse(blocksJson || "[]");
    if (!Array.isArray(raw)) return [];
    return sanitizeLessonBlocks(raw);
  } catch {
    return [];
  }
}

export function sanitizeLessonBlocks(input: unknown): LessonBlock[] {
  if (!Array.isArray(input)) return [];
  const cleaned: LessonBlock[] = [];

  input.slice(0, 40).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const rec = item as Record<string, unknown>;
    const rawType = String(rec.type || "TEXT") as LessonBlockType;
    const type: LessonBlockType = VALID_BLOCK_TYPES.has(rawType) ? rawType : "TEXT";
    const id = String(rec.id || `block_${index + 1}`);
    const title = rec.title ? String(rec.title).trim() : undefined;
    const content = String(rec.content || "").trim();

    const rawMeta =
      rec.meta && typeof rec.meta === "object"
        ? (rec.meta as Record<string, unknown>)
        : undefined;

    let mediaUrl = rawMeta?.mediaUrl ? String(rawMeta.mediaUrl).trim() : undefined;
    if (type === "VIDEO_EMBED" && mediaUrl) {
      mediaUrl = normalizeVideoEmbedUrl(mediaUrl);
    }

    const checkpointOptions = Array.isArray(rawMeta?.checkpointOptions)
      ? rawMeta.checkpointOptions.map((o) => String(o).trim()).filter(Boolean)
      : undefined;

    cleaned.push({
      id,
      type,
      title,
      content,
      meta: rawMeta
        ? {
            formula: rawMeta.formula ? String(rawMeta.formula).trim() : undefined,
            codeLanguage:
              rawMeta.codeLanguage === "python" ||
              rawMeta.codeLanguage === "cpp" ||
              rawMeta.codeLanguage === "javascript" ||
              rawMeta.codeLanguage === "pseudo"
                ? rawMeta.codeLanguage
                : undefined,
            mediaUrl,
            checkpointQuestion: rawMeta.checkpointQuestion
              ? String(rawMeta.checkpointQuestion).trim()
              : undefined,
            checkpointOptions,
            checkpointCorrectIndex:
              typeof rawMeta.checkpointCorrectIndex === "number"
                ? rawMeta.checkpointCorrectIndex
                : undefined,
          }
        : undefined,
    });
  });

  return cleaned;
}

export function dbQuestionToGameQuestion(q: Question): GameQuestion {
  let options: string[] = [];
  let correctAnswer: GameQuestion["correctAnswer"] = {};

  try {
    const parsedOpts = JSON.parse(q.optionsJson || "[]");
    if (Array.isArray(parsedOpts)) {
      options = parsedOpts.map((o) => String(o));
    }
  } catch {
    options = [];
  }

  try {
    const parsedAns = JSON.parse(q.correctAnswerJson || "{}");
    if (parsedAns && typeof parsedAns === "object") {
      correctAnswer = parsedAns;
    }
  } catch {
    correctAnswer = {};
  }

  const qType = VALID_QUESTION_TYPES.has(q.questionType as QuestionType)
    ? (q.questionType as QuestionType)
    : "MULTIPLE_CHOICE";

  const diff = q.difficulty === 3 ? 3 : q.difficulty === 2 ? 2 : 1;

  return {
    id: q.id,
    questionType: qType,
    prompt: q.prompt,
    mathFormula: q.mathFormula,
    codeSnippet: q.codeSnippet,
    codeLanguage: q.codeLanguage,
    audioText: q.audioText,
    options,
    correctAnswer,
    explanation: q.explanation,
    difficulty: diff,
    timeLimitSec: q.timeLimitSec,
    points: q.points,
  };
}

export function sanitizeQuestionInput(raw: QuestionInputPayload, sortOrder: number) {
  const qType: QuestionType = VALID_QUESTION_TYPES.has(raw.questionType)
    ? raw.questionType
    : "MULTIPLE_CHOICE";

  const options = Array.isArray(raw.options)
    ? raw.options.map((o) => String(o).trim()).filter(Boolean)
    : [];

  const difficulty = raw.difficulty === 3 ? 3 : raw.difficulty === 2 ? 2 : 1;
  const timeLimitSec = Math.min(120, Math.max(8, Number(raw.timeLimitSec || 20)));
  const points = Math.min(500, Math.max(25, Number(raw.points || difficulty * 100)));

  return {
    questionType: qType,
    prompt: String(raw.prompt || "").trim() || "Savol",
    mathFormula: raw.mathFormula ? String(raw.mathFormula).trim() : null,
    codeSnippet: raw.codeSnippet ? String(raw.codeSnippet) : null,
    codeLanguage: raw.codeLanguage ? String(raw.codeLanguage).trim() : null,
    audioText: raw.audioText ? String(raw.audioText).trim() : null,
    optionsJson: JSON.stringify(options),
    correctAnswerJson: JSON.stringify(raw.correctAnswer || {}),
    explanation: raw.explanation ? String(raw.explanation).trim() : null,
    difficulty,
    timeLimitSec,
    points,
    sortOrder,
  };
}

/** O'quvchining jami XP ko'rsatkichiga qarab Ligasini avtomatik belgilaydi */
export function computeLeagueTierFromXp(xp: number): LeagueTier {
  if (xp >= 2500) return "DIAMOND";
  if (xp >= 1400) return "EMERALD";
  if (xp >= 700) return "GOLD";
  if (xp >= 300) return "SILVER";
  return "BRONZE";
}
