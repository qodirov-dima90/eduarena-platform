export type LiveArenaMode = "TREASURE_HEIST" | "HEX_TURF_WAR" | "CLASSIC_QUIZ";

export type LiveArenaStatus = "WAITING" | "ACTIVE" | "FINISHED";

export interface LiveArenaPlayerState {
  socketId: string;
  userId: string;
  fullName: string;
  teamKey: string; // "TEAM_RED" | "TEAM_BLUE" | "TEAM_GREEN" | "TEAM_GOLD"
  score: number; // Oltin yoki ball
  correctCount: number;
  wrongCount: number;
  streak: number;
  shieldActive: boolean;
  hasPendingChest: boolean;
  hasPendingHexCapture: boolean;
}

export interface LiveHexCell {
  index: number; // 0..17
  ownerTeam: string | null;
  ownerName: string | null;
  capturedAt: number | null;
}

export interface LiveArenaFeedEvent {
  id: string;
  icon: string;
  messageUz: string;
  messageRu: string;
  messageEn: string;
  timestamp: number;
}

export interface LiveArenaSnapshot {
  sessionId: string;
  pinCode: string;
  schoolId: string;
  lessonId: string;
  lessonTitle: string;
  mode: LiveArenaMode;
  status: LiveArenaStatus;
  durationSec: number;
  endsAt: number | null;
  teamNames: Record<string, string>;
  teamColors: Record<string, string>;
  teamScores: Record<string, number>;
  hexMap: LiveHexCell[];
  players: LiveArenaPlayerState[];
  recentEvents: LiveArenaFeedEvent[];
}

export interface ChestOutcomePayload {
  chestIndex: number;
  type:
    | "GOLD_SMALL"
    | "GOLD_JACKPOT"
    | "DOUBLE_GOLD"
    | "STEAL_LEADER"
    | "SHIELD"
    | "EMPTY_TRAP";
  deltaGold: number;
  stolenFromName?: string;
  newScore: number;
  shieldActive: boolean;
}

export interface LiveSessionGradeRow {
  studentId: string;
  fullName: string;
  teamKey: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
  suggestedGrade: 2 | 3 | 4 | 5;
  xpEarned: number;
  coinsEarned: number;
}
