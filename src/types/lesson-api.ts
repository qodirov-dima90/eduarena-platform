import type {
  GameQuestion,
  LeagueTier,
  LessonBlock,
  Locale,
  QuestionType,
  SubjectCode,
} from "./domain";

export interface SubjectItem {
  id: string;
  code: SubjectCode;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  iconName: string;
  colorHex: string;
  lessonCount?: number;
}

export interface TeacherLessonSummary {
  id: string;
  title: string;
  summary: string | null;
  gradeLevel: number;
  language: Locale;
  isPublished: boolean;
  xpReward: number;
  coinReward: number;
  subject: SubjectItem;
  classroom: {
    id: string;
    name: string;
    joinCode: string;
  } | null;
  blockCount: number;
  questionCount: number;
  completedStudentsCount: number;
  updatedAt: string;
}

export interface TeacherLessonDetail extends TeacherLessonSummary {
  blocks: LessonBlock[];
  questions: GameQuestion[];
}

export interface QuestionInputPayload {
  id?: string;
  questionType: QuestionType;
  prompt: string;
  mathFormula?: string | null;
  codeSnippet?: string | null;
  codeLanguage?: string | null;
  audioText?: string | null;
  options?: string[];
  correctAnswer: {
    index?: number;
    booleanVal?: boolean;
    pairs?: Array<{ left: string; right: string }>;
    sequence?: string[];
  };
  explanation?: string | null;
  difficulty?: 1 | 2 | 3;
  timeLimitSec?: number;
  points?: number;
}

export interface AiGenerateQuestionsRequest {
  lessonId?: string;
  title: string;
  rawText?: string;
  blocks?: LessonBlock[];
  subjectCode?: SubjectCode;
  gradeLevel?: number;
  language?: Locale;
  count?: number;
  autoSave?: boolean;
}

export interface AiGenerateQuestionsResponse {
  ok: boolean;
  source?: "gemini_flash" | "smart_template";
  questions?: GameQuestion[];
  savedCount?: number;
  error?: string;
}

export interface StudentLessonProgressState {
  theoryCompleted: boolean;
  soloGamesUnlocked: boolean;
  arenaUnlocked: boolean;
  bestScorePercent: number;
  recommendedGrade: number | null;
}

export interface StudentLessonCardItem {
  id: string;
  title: string;
  summary: string | null;
  gradeLevel: number;
  language: Locale;
  xpReward: number;
  coinReward: number;
  teacherName: string;
  classroomName: string | null;
  subject: SubjectItem;
  blockCount: number;
  questionCount: number;
  progress: StudentLessonProgressState;
}

export interface StudentLessonDetail {
  id: string;
  title: string;
  summary: string | null;
  gradeLevel: number;
  language: Locale;
  xpReward: number;
  coinReward: number;
  teacherName: string;
  subject: SubjectItem;
  blocks: LessonBlock[];
  questionStats: {
    total: number;
    multipleChoice: number;
    trueFalse: number;
    matchPairs: number;
    speedBuilder: number;
  };
  progress: StudentLessonProgressState;
}

export interface CompleteTheoryResponse {
  ok: boolean;
  rewardedNow: boolean;
  xpEarned: number;
  coinsEarned: number;
  clanTrophiesEarned: number;
  newTotalXp: number;
  newTotalCoins: number;
  newLeagueTier: LeagueTier;
  progress: StudentLessonProgressState;
}
