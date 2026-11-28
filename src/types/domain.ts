export type Locale = "uz" | "ru" | "en";

export type UserRole = "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";

export type SubjectCode = "math" | "informatics" | "foreign_lang" | string;

export type LeagueTier = "BRONZE" | "SILVER" | "GOLD" | "EMERALD" | "DIAMOND";

export type LessonBlockType =
  | "TEXT"
  | "MATH_FORMULA"
  | "CODE_SNIPPET"
  | "SLIDES_LINK"
  | "VIDEO_EMBED"
  | "AUDIO_PHRASE"
  | "CHECKPOINT_QUIZ";

export interface LessonBlock {
  id: string;
  type: LessonBlockType;
  title?: string;
  content: string;
  meta?: {
    formula?: string;
    codeLanguage?: "python" | "cpp" | "javascript" | "pseudo";
    mediaUrl?: string;
    checkpointQuestion?: string;
    checkpointOptions?: string[];
    checkpointCorrectIndex?: number;
  };
}

export type QuestionType =
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "MATCH_PAIRS"
  | "SPEED_BUILDER";

export type GameMode =
  | "CLASSIC_QUIZ"
  | "TREASURE_HEIST"
  | "TUG_OF_WAR_1V1"
  | "CYBER_SHIELD_1V1"
  | "SPEED_BUILDER_DUEL"
  | "HEX_TURF_WAR"
  | "GHOST_DUEL";

export interface GameQuestion {
  id: string;
  questionType: QuestionType;
  prompt: string;
  mathFormula?: string | null;
  codeSnippet?: string | null;
  codeLanguage?: string | null;
  audioText?: string | null;
  options: string[];
  correctAnswer: {
    index?: number;
    booleanVal?: boolean;
    pairs?: Array<{ left: string; right: string }>;
    sequence?: string[];
  };
  explanation?: string | null;
  difficulty: 1 | 2 | 3;
  timeLimitSec: number;
  points: number;
}

export interface AvatarConfig {
  character: string;
  frame: string;
  title: string;
}

export interface GhostAnswerTick {
  questionId: string;
  elapsedMs: number;
  isCorrect: boolean;
}
