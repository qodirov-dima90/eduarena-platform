import type {
  AvatarConfig,
  GameMode,
  GameQuestion,
  GhostAnswerTick,
  LeagueTier,
  Locale,
} from "./domain";

export type PowerUpType = "FIFTY_FIFTY" | "DOUBLE_POINTS" | "SHIELD" | "FREEZE";

export interface MatchPairCardItem {
  pairId: string;
  left: string;
  right: string;
}

export interface SpeedSequenceTask {
  id: string;
  prompt: string;
  audioText?: string | null;
  codeLanguage?: string | null;
  tokens: string[]; // To'g'ri tartibdagi bo'laklar (UI ularni aralashtirib ko'rsatadi)
  points: number;
  timeLimitSec: number;
}

export interface LessonPlayPack {
  lessonId: string;
  lessonTitle: string;
  subjectCode: string;
  gradeLevel: number;
  language: Locale;
  /** 1v1 Duel, Soya Dueli va Tezkor Test uchun 4/2 variantli savollar */
  quizQuestions: GameQuestion[];
  /** Solo "Juftlikni Top" o'yini uchun kamida 4 ta juftlik */
  matchPairs: MatchPairCardItem[];
  /** Solo/Duel "Chaqqon Konstruktor" uchun ketma-ket yig'iladigan topshiriqlar */
  speedSequences: SpeedSequenceTask[];
}

export interface GhostOpponentProfile {
  isBotFallback: boolean;
  opponentId: string;
  fullName: string;
  classroomName: string | null;
  leagueTier: LeagueTier;
  avatarConfig: AvatarConfig;
  recordedScore: number;
  accuracyPercent: number;
  /** Har bir savol indeksi yoki savol ID bo'yicha javob berish vaqti (ms) */
  ticks: GhostAnswerTick[];
}

export interface GameHubLessonItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectTitleUz: string;
  subjectTitleRu: string;
  subjectTitleEn: string;
  colorHex: string;
  gradeLevel: number;
  questionCount: number;
  soloGamesUnlocked: boolean;
  arenaUnlocked: boolean;
  bestScorePercent: number;
  recommendedGrade: number | null;
}

export interface OpenDuelInviteItem {
  pinCode: string;
  lessonId: string;
  lessonTitle: string;
  mode: "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1";
  hostName: string;
  createdAt: number;
}

export interface CompleteGameRequest {
  lessonId: string;
  mode: GameMode | "SOLO_MATCH" | "SOLO_SPEED_BUILDER";
  score: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  wonDuel?: boolean;
  mistakeQuestionIds?: string[];
  ghostTicks?: GhostAnswerTick[];
}

export interface CompleteGameResponse {
  ok: boolean;
  accuracyPercent: number;
  recommendedGrade: 2 | 3 | 4 | 5;
  xpEarned: number;
  coinsEarned: number;
  trophiesEarned: number;
  clanTrophiesEarned: number;
  newTotalXp: number;
  newTotalCoins: number;
  newTotalTrophies: number;
  newLeagueTier: LeagueTier;
}

/** Real-time 1v1 Duel xonasi o'yinchisi holati */
export interface DuelPlayerState {
  socketId: string;
  userId: string;
  fullName: string;
  side: "LEFT" | "RIGHT";
  score: number;
  streak: number;
  hp: number; // Kiber-Qalqon rejimi uchun 0..100
  shieldActive: boolean;
  doublePointsActive: boolean;
  usedPowerUps: PowerUpType[];
}

/** Real-time 1v1 Duel xonasi umumiy holati */
export interface DuelRoomSnapshot {
  pinCode: string;
  lessonId: string;
  lessonTitle: string;
  mode: "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1";
  status: "WAITING" | "COUNTDOWN" | "ACTIVE" | "FINISHED";
  currentQuestionIndex: number;
  tugPosition: number; // -100 (LEFT yutdi) .. 0 .. +100 (RIGHT yutdi)
  winnerSide: "LEFT" | "RIGHT" | "DRAW" | null;
  players: DuelPlayerState[];
}
