import type { Server as SocketIOServer, Socket } from "socket.io";
import type {
  DuelPlayerState,
  DuelRoomSnapshot,
  OpenDuelInviteItem,
  PowerUpType,
} from "@/types/game-api";
import type {
  ChestOutcomePayload,
  LiveArenaFeedEvent,
  LiveArenaMode,
  LiveArenaPlayerState,
  LiveArenaSnapshot,
  LiveHexCell,
} from "@/types/live-arena-api";

/** Bolalar xavfsizligi uchun ruxsat etilgan odobli stikerlar ro'yxati (ochiq chat yo'q!) */
const SAFE_EMOJIS = new Set(["🔥", "👏", "⚡", "😎", "🚀", "🛡️"]);
const VALID_POWERUPS = new Set<PowerUpType>([
  "FIFTY_FIFTY",
  "DOUBLE_POINTS",
  "SHIELD",
  "FREEZE",
]);

interface ActiveDuelRoom {
  pinCode: string;
  schoolId: string;
  lessonId: string;
  lessonTitle: string;
  mode: "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1";
  status: "WAITING" | "COUNTDOWN" | "ACTIVE" | "FINISHED";
  isPrivate: boolean;
  totalQuestions: number;
  currentQuestionIndex: number;
  tugPosition: number; // -100 .. +100
  winnerSide: "LEFT" | "RIGHT" | "DRAW" | null;
  createdAt: number;
  players: Map<string, DuelPlayerState>;
}

export interface ActiveLiveSession {
  sessionId: string;
  pinCode: string;
  schoolId: string;
  hostUserId: string;
  lessonId: string;
  lessonTitle: string;
  mode: LiveArenaMode;
  status: "WAITING" | "ACTIVE" | "FINISHED";
  durationSec: number;
  endsAt: number | null;
  teamNames: Record<string, string>;
  teamColors: Record<string, string>;
  hexMap: LiveHexCell[];
  players: Map<string, LiveArenaPlayerState>; // keyed by userId for reconnect safety!
  socketToUser: Map<string, string>; // socketId -> userId
  recentEvents: LiveArenaFeedEvent[];
  createdAt: number;
}

const globalForArena = globalThis as unknown as {
  __eduDuelRooms?: Map<string, ActiveDuelRoom>;
  __eduLiveSessions?: Map<string, ActiveLiveSession>;
};

const duelRooms =
  globalForArena.__eduDuelRooms ??
  (globalForArena.__eduDuelRooms = new Map<string, ActiveDuelRoom>());

const liveSessions =
  globalForArena.__eduLiveSessions ??
  (globalForArena.__eduLiveSessions = new Map<string, ActiveLiveSession>());

function makeDuelPin(): string {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!duelRooms.has(code) && !liveSessions.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function toDuelSnapshot(room: ActiveDuelRoom): DuelRoomSnapshot {
  return {
    pinCode: room.pinCode,
    lessonId: room.lessonId,
    lessonTitle: room.lessonTitle,
    mode: room.mode,
    status: room.status,
    currentQuestionIndex: room.currentQuestionIndex,
    tugPosition: room.tugPosition,
    winnerSide: room.winnerSide,
    players: Array.from(room.players.values()),
  };
}

function createInitialHexMap(): LiveHexCell[] {
  return Array.from({ length: 18 }, (_, index) => ({
    index,
    ownerTeam: null,
    ownerName: null,
    capturedAt: null,
  }));
}

function computeTeamScores(session: ActiveLiveSession): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const key of Object.keys(session.teamNames)) {
    scores[key] = 0;
  }
  for (const p of session.players.values()) {
    scores[p.teamKey] = (scores[p.teamKey] || 0) + p.score;
  }
  if (session.mode === "HEX_TURF_WAR") {
    for (const cell of session.hexMap) {
      if (cell.ownerTeam) {
        scores[cell.ownerTeam] = (scores[cell.ownerTeam] || 0) + 120;
      }
    }
  }
  return scores;
}

export function toLiveArenaSnapshot(session: ActiveLiveSession): LiveArenaSnapshot {
  const playersSorted = Array.from(session.players.values()).sort(
    (a, b) => b.score - a.score
  );
  return {
    sessionId: session.sessionId,
    pinCode: session.pinCode,
    schoolId: session.schoolId,
    lessonId: session.lessonId,
    lessonTitle: session.lessonTitle,
    mode: session.mode,
    status: session.status,
    durationSec: session.durationSec,
    endsAt: session.endsAt,
    teamNames: session.teamNames,
    teamColors: session.teamColors,
    teamScores: computeTeamScores(session),
    hexMap: session.hexMap,
    players: playersSorted,
    recentEvents: session.recentEvents.slice(0, 8),
  };
}

/** API orqali yangi Jonli Sinf Xonasini xotirada ishga tushirish */
export function initLiveArenaRoom(params: {
  sessionId: string;
  pinCode: string;
  schoolId: string;
  hostUserId: string;
  lessonId: string;
  lessonTitle: string;
  mode: LiveArenaMode;
  durationSec?: number;
  teamAName?: string;
  teamBName?: string;
}): ActiveLiveSession {
  const teamNames: Record<string, string> = {
    TEAM_RED: params.teamAName || "Qizil Qoplonlar",
    TEAM_BLUE: params.teamBName || "Ko'k Burgutlar",
  };
  const teamColors: Record<string, string> = {
    TEAM_RED: "#F43F5E",
    TEAM_BLUE: "#06B6D4",
  };

  const session: ActiveLiveSession = {
    sessionId: params.sessionId,
    pinCode: params.pinCode,
    schoolId: params.schoolId,
    hostUserId: params.hostUserId,
    lessonId: params.lessonId,
    lessonTitle: params.lessonTitle,
    mode: params.mode,
    status: "WAITING",
    durationSec: Math.min(900, Math.max(60, Number(params.durationSec || 180))),
    endsAt: null,
    teamNames,
    teamColors,
    hexMap: createInitialHexMap(),
    players: new Map(),
    socketToUser: new Map(),
    recentEvents: [],
    createdAt: Date.now(),
  };

  liveSessions.set(params.pinCode, session);
  return session;
}

export function getLiveArenaRoom(pinCode: string): ActiveLiveSession | undefined {
  return liveSessions.get(pinCode.trim());
}

function pushFeedEvent(
  session: ActiveLiveSession,
  ev: Omit<LiveArenaFeedEvent, "id" | "timestamp">
) {
  session.recentEvents.unshift({
    id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    ...ev,
  });
  if (session.recentEvents.length > 15) {
    session.recentEvents.length = 15;
  }
}

/** O'quvchi Lobbisida maktabdoshlar ochgan faol 1v1 chorlovlarni ko'rsatish uchun */
export function getOpenSchoolDuelInvites(schoolId: string): OpenDuelInviteItem[] {
  const now = Date.now();
  const list: OpenDuelInviteItem[] = [];

  for (const [pin, room] of duelRooms.entries()) {
    if (now - room.createdAt > 15 * 60 * 1000 && room.status === "WAITING") {
      duelRooms.delete(pin);
      continue;
    }
    if (room.schoolId === schoolId && room.status === "WAITING" && room.players.size === 1) {
      const host = Array.from(room.players.values())[0];
      list.push({
        pinCode: room.pinCode,
        lessonId: room.lessonId,
        lessonTitle: room.lessonTitle,
        mode: room.mode,
        hostName: host?.fullName || "O'yinchi",
        createdAt: room.createdAt,
      });
    }
  }
  return list;
}

function computeWinnerByScoreOrTug(room: ActiveDuelRoom): "LEFT" | "RIGHT" | "DRAW" {
  const list = Array.from(room.players.values());
  const left = list.find((p) => p.side === "LEFT");
  const right = list.find((p) => p.side === "RIGHT");

  if (room.mode === "TUG_OF_WAR_1V1") {
    if (room.tugPosition <= -15) return "LEFT";
    if (room.tugPosition >= 15) return "RIGHT";
  } else {
    if ((left?.hp ?? 100) > (right?.hp ?? 100)) return "LEFT";
    if ((right?.hp ?? 100) > (left?.hp ?? 100)) return "RIGHT";
  }

  if ((left?.score ?? 0) > (right?.score ?? 0)) return "LEFT";
  if ((right?.score ?? 0) > (left?.score ?? 0)) return "RIGHT";
  return "DRAW";
}

export function registerArenaSocketHandlers(io: SocketIOServer) {
  io.on("connection", (socket: Socket) => {
    // =========================================================================
    // 1. REAL-TIME 1v1 DUEL ENGINE (Arqon Tortish & Kiber-Qalqon HP Jangi)
    // =========================================================================

    socket.on(
      "duel:find_or_create",
      (payload: {
        schoolId: string;
        lessonId: string;
        lessonTitle: string;
        userId: string;
        fullName: string;
        mode?: "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1";
        totalQuestions?: number;
        isPrivate?: boolean;
      }) => {
        const mode =
          payload.mode === "CYBER_SHIELD_1V1" ? "CYBER_SHIELD_1V1" : "TUG_OF_WAR_1V1";
        const totalQuestions = Math.max(3, Number(payload.totalQuestions || 5));

        let matchedRoom: ActiveDuelRoom | undefined;
        if (!payload.isPrivate) {
          for (const room of duelRooms.values()) {
            if (
              room.status === "WAITING" &&
              !room.isPrivate &&
              room.schoolId === payload.schoolId &&
              room.lessonId === payload.lessonId &&
              room.mode === mode &&
              room.players.size === 1
            ) {
              const existingHost = Array.from(room.players.values())[0];
              if (existingHost && existingHost.userId !== payload.userId) {
                matchedRoom = room;
                break;
              }
            }
          }
        }

        if (!matchedRoom) {
          const pinCode = makeDuelPin();
          const newRoom: ActiveDuelRoom = {
            pinCode,
            schoolId: payload.schoolId,
            lessonId: payload.lessonId,
            lessonTitle: payload.lessonTitle || "1v1 Duel",
            mode,
            status: "WAITING",
            isPrivate: Boolean(payload.isPrivate),
            totalQuestions,
            currentQuestionIndex: 0,
            tugPosition: 0,
            winnerSide: null,
            createdAt: Date.now(),
            players: new Map(),
          };

          newRoom.players.set(socket.id, {
            socketId: socket.id,
            userId: payload.userId,
            fullName: payload.fullName,
            side: "LEFT",
            score: 0,
            streak: 0,
            hp: 100,
            shieldActive: false,
            doublePointsActive: false,
            usedPowerUps: [],
          });

          duelRooms.set(pinCode, newRoom);
          socket.join(`duel:${pinCode}`);
          io.to(`duel:${pinCode}`).emit("duel:state", toDuelSnapshot(newRoom));
          return;
        }

        matchedRoom.players.set(socket.id, {
          socketId: socket.id,
          userId: payload.userId,
          fullName: payload.fullName,
          side: "RIGHT",
          score: 0,
          streak: 0,
          hp: 100,
          shieldActive: false,
          doublePointsActive: false,
          usedPowerUps: [],
        });

        matchedRoom.status = "COUNTDOWN";
        socket.join(`duel:${matchedRoom.pinCode}`);
        io.to(`duel:${matchedRoom.pinCode}`).emit("duel:state", toDuelSnapshot(matchedRoom));

        const targetPin = matchedRoom.pinCode;
        setTimeout(() => {
          const r = duelRooms.get(targetPin);
          if (r && r.status === "COUNTDOWN") {
            r.status = "ACTIVE";
            io.to(`duel:${targetPin}`).emit("duel:state", toDuelSnapshot(r));
          }
        }, 2800);
      }
    );

    socket.on(
      "duel:join_by_pin",
      (payload: { pinCode: string; userId: string; fullName: string }) => {
        const pinCode = String(payload.pinCode || "").trim();
        const room = duelRooms.get(pinCode);
        if (!room || room.status !== "WAITING" || room.players.size >= 2) {
          socket.emit("duel:error", {
            message: "Duel xonasi topilmadi yoki o'yin allaqachon boshlangan.",
          });
          return;
        }

        room.players.set(socket.id, {
          socketId: socket.id,
          userId: payload.userId,
          fullName: payload.fullName,
          side: "RIGHT",
          score: 0,
          streak: 0,
          hp: 100,
          shieldActive: false,
          doublePointsActive: false,
          usedPowerUps: [],
        });

        room.status = "COUNTDOWN";
        socket.join(`duel:${pinCode}`);
        io.to(`duel:${pinCode}`).emit("duel:state", toDuelSnapshot(room));

        setTimeout(() => {
          const r = duelRooms.get(pinCode);
          if (r && r.status === "COUNTDOWN") {
            r.status = "ACTIVE";
            io.to(`duel:${pinCode}`).emit("duel:state", toDuelSnapshot(r));
          }
        }, 2800);
      }
    );

    socket.on(
      "duel:use_powerup",
      (payload: { pinCode: string; powerUp: PowerUpType }) => {
        const room = duelRooms.get(payload.pinCode);
        if (!room || room.status !== "ACTIVE") return;
        if (!VALID_POWERUPS.has(payload.powerUp)) return;

        const player = room.players.get(socket.id);
        if (!player || player.usedPowerUps.includes(payload.powerUp)) return;

        player.usedPowerUps.push(payload.powerUp);
        if (payload.powerUp === "SHIELD") {
          player.shieldActive = true;
        } else if (payload.powerUp === "DOUBLE_POINTS") {
          player.doublePointsActive = true;
        } else if (payload.powerUp === "FREEZE") {
          io.to(`duel:${room.pinCode}`).emit("duel:freeze_effect", {
            bySide: player.side,
            durationMs: 3000,
          });
        }

        io.to(`duel:${room.pinCode}`).emit("duel:state", toDuelSnapshot(room));
      }
    );

    socket.on(
      "duel:submit_answer",
      (payload: {
        pinCode: string;
        isCorrect: boolean;
        basePoints?: number;
        finishedAllQuestions?: boolean;
      }) => {
        const room = duelRooms.get(payload.pinCode);
        if (!room || room.status !== "ACTIVE") return;

        const player = room.players.get(socket.id);
        if (!player) return;

        const opponent = Array.from(room.players.values()).find(
          (p) => p.socketId !== socket.id
        );

        const base = Math.min(300, Math.max(50, Number(payload.basePoints || 100)));

        if (payload.isCorrect) {
          player.streak += 1;
          const comboMult = player.streak >= 3 ? 1.5 : 1;
          const powerMult = player.doublePointsActive ? 2 : 1;
          player.doublePointsActive = false;

          player.score += Math.round(base * comboMult * powerMult);

          const pullDir = player.side === "LEFT" ? -1 : 1;
          const rawPull = player.streak >= 3 ? 28 : 18;
          const effectivePull = opponent?.shieldActive ? Math.round(rawPull * 0.35) : rawPull;
          if (opponent?.shieldActive) opponent.shieldActive = false;

          room.tugPosition = Math.max(
            -100,
            Math.min(100, room.tugPosition + pullDir * effectivePull)
          );

          if (opponent) {
            const rawDmg = player.streak >= 3 ? 34 : 22;
            const dmg = opponent.shieldActive ? 5 : rawDmg;
            opponent.hp = Math.max(0, opponent.hp - dmg);
          }

          if (room.mode === "TUG_OF_WAR_1V1" && Math.abs(room.tugPosition) >= 100) {
            room.status = "FINISHED";
            room.winnerSide = room.tugPosition <= -100 ? "LEFT" : "RIGHT";
          } else if (
            room.mode === "CYBER_SHIELD_1V1" &&
            opponent &&
            opponent.hp <= 0
          ) {
            room.status = "FINISHED";
            room.winnerSide = player.side;
          }
        } else {
          player.streak = 0;
          player.doublePointsActive = false;
          if (!player.shieldActive) {
            player.hp = Math.max(0, player.hp - 8);
          } else {
            player.shieldActive = false;
          }
        }

        if (payload.finishedAllQuestions && room.status === "ACTIVE") {
          room.status = "FINISHED";
          room.winnerSide = computeWinnerByScoreOrTug(room);
        }

        io.to(`duel:${room.pinCode}`).emit("duel:state", toDuelSnapshot(room));
      }
    );

    socket.on(
      "duel:safe_emoji",
      (payload: { pinCode: string; emoji: string; senderName: string }) => {
        if (!SAFE_EMOJIS.has(payload.emoji)) return;
        io.to(`duel:${payload.pinCode}`).emit("duel:safe_emoji", {
          emoji: payload.emoji,
          senderName: payload.senderName,
          sentAt: Date.now(),
        });
      }
    );

    // =========================================================================
    // 2. CLASSROOM LIVE ARENA ENGINE (Blooket Treasure Heist & Hex Turf War)
    // =========================================================================

    socket.on("live:host_join", (payload: { pinCode: string }) => {
      const pinCode = String(payload.pinCode || "").trim();
      const session = liveSessions.get(pinCode);
      if (!session) {
        socket.emit("live:error", { message: "Jonli xona topilmadi." });
        return;
      }
      socket.join(`live:${pinCode}`);
      socket.emit("live:state", toLiveArenaSnapshot(session));
    });

    socket.on(
      "live:student_join",
      (payload: { pinCode: string; userId: string; fullName: string; teamKey?: string }) => {
        const pinCode = String(payload.pinCode || "").trim();
        const session = liveSessions.get(pinCode);
        if (!session) {
          socket.emit("live:error", { message: "Bunday PIN-kodli jonli o'yin topilmadi." });
          return;
        }
        if (session.status === "FINISHED") {
          socket.emit("live:error", { message: "Bu o'yin allaqachon yakunlangan." });
          return;
        }

        socket.join(`live:${pinCode}`);
        session.socketToUser.set(socket.id, payload.userId);

        const existing = session.players.get(payload.userId);
        if (existing) {
          existing.socketId = socket.id;
        } else {
          // Jamoalarni avtomatik teng taqsimlaymiz
          const teamKeys = Object.keys(session.teamNames);
          let chosenTeam = payload.teamKey && session.teamNames[payload.teamKey]
            ? payload.teamKey
            : teamKeys[0];

          if (!payload.teamKey) {
            const counts: Record<string, number> = {};
            teamKeys.forEach((k) => (counts[k] = 0));
            for (const p of session.players.values()) {
              counts[p.teamKey] = (counts[p.teamKey] || 0) + 1;
            }
            chosenTeam = teamKeys.sort((a, b) => counts[a] - counts[b])[0];
          }

          session.players.set(payload.userId, {
            socketId: socket.id,
            userId: payload.userId,
            fullName: payload.fullName,
            teamKey: chosenTeam,
            score: 0,
            correctCount: 0,
            wrongCount: 0,
            streak: 0,
            shieldActive: false,
            hasPendingChest: false,
            hasPendingHexCapture: false,
          });

          pushFeedEvent(session, {
            icon: "🎮",
            messageUz: `${payload.fullName} arenaga qo'shildi!`,
            messageRu: `${payload.fullName} вошёл на арену!`,
            messageEn: `${payload.fullName} joined the arena!`,
          });
        }

        io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));
      }
    );

    socket.on("live:host_start", (payload: { pinCode: string; durationSec?: number }) => {
      const pinCode = String(payload.pinCode || "").trim();
      const session = liveSessions.get(pinCode);
      if (!session || session.status !== "WAITING") return;

      if (payload.durationSec) {
        session.durationSec = Math.min(900, Math.max(60, Number(payload.durationSec)));
      }
      session.status = "ACTIVE";
      session.endsAt = Date.now() + session.durationSec * 1000;

      pushFeedEvent(session, {
        icon: "🚀",
        messageUz: "Jonli bellashuv boshlandi! Olg'a!",
        messageRu: "Живое соревнование началось! Вперёд!",
        messageEn: "Live classroom battle started! Go!",
      });

      io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));

      // Avtomatik taymer yakuni
      setTimeout(() => {
        const s = liveSessions.get(pinCode);
        if (s && s.status === "ACTIVE") {
          s.status = "FINISHED";
          io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(s));
        }
      }, session.durationSec * 1000);
    });

    socket.on(
      "live:submit_answer",
      (payload: { pinCode: string; isCorrect: boolean; basePoints?: number }) => {
        const pinCode = String(payload.pinCode || "").trim();
        const session = liveSessions.get(pinCode);
        if (!session || session.status !== "ACTIVE") return;

        const userId = session.socketToUser.get(socket.id);
        if (!userId) return;
        const player = session.players.get(userId);
        if (!player) return;

        const base = Math.min(200, Math.max(50, Number(payload.basePoints || 100)));

        if (payload.isCorrect) {
          player.correctCount += 1;
          player.streak += 1;
          const comboMult = player.streak >= 3 ? 1.5 : 1;

          if (session.mode === "CLASSIC_QUIZ") {
            player.score += Math.round(base * comboMult);
          } else if (session.mode === "TREASURE_HEIST") {
            player.score += 25;
            player.hasPendingChest = true;
            socket.emit("live:chest_ready", { pinCode });
          } else if (session.mode === "HEX_TURF_WAR") {
            player.score += 40;
            player.hasPendingHexCapture = true;
            socket.emit("live:hex_ready", { pinCode });
          }
        } else {
          player.wrongCount += 1;
          player.streak = 0;
        }

        io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));
      }
    );

    socket.on("live:open_chest", (payload: { pinCode: string; chestIndex: number }) => {
      const pinCode = String(payload.pinCode || "").trim();
      const session = liveSessions.get(pinCode);
      if (!session || session.status !== "ACTIVE") return;

      const userId = session.socketToUser.get(socket.id);
      if (!userId) return;
      const player = session.players.get(userId);
      if (!player || !player.hasPendingChest) return;

      player.hasPendingChest = false;
      const roll = Math.random();
      let outcome: ChestOutcomePayload;

      if (roll < 0.25) {
        player.score += 60;
        outcome = {
          chestIndex: payload.chestIndex,
          type: "GOLD_SMALL",
          deltaGold: 60,
          newScore: player.score,
          shieldActive: player.shieldActive,
        };
      } else if (roll < 0.43) {
        player.score += 150;
        outcome = {
          chestIndex: payload.chestIndex,
          type: "GOLD_JACKPOT",
          deltaGold: 150,
          newScore: player.score,
          shieldActive: player.shieldActive,
        };
        pushFeedEvent(session, {
          icon: "💎",
          messageUz: `${player.fullName} sandiqdan +150 oltin JEKPOT topdi!`,
          messageRu: `${player.fullName} нашёл ДЖЕКПОТ +150 золота!`,
          messageEn: `${player.fullName} hit a +150 Gold JACKPOT!`,
        });
      } else if (roll < 0.55) {
        const gain = Math.max(50, Math.round(player.score * 0.5));
        player.score += gain;
        outcome = {
          chestIndex: payload.chestIndex,
          type: "DOUBLE_GOLD",
          deltaGold: gain,
          newScore: player.score,
          shieldActive: player.shieldActive,
        };
      } else if (roll < 0.77) {
        // Yetakchidan oltin tortib olish (Blooket Gold Quest ruhi!)
        const others = Array.from(session.players.values())
          .filter((p) => p.userId !== player.userId && p.score > 20)
          .sort((a, b) => b.score - a.score);
        const leader = others[0];

        if (leader && !leader.shieldActive) {
          const stolen = Math.max(30, Math.round(leader.score * 0.2));
          leader.score = Math.max(0, leader.score - stolen);
          player.score += stolen;
          outcome = {
            chestIndex: payload.chestIndex,
            type: "STEAL_LEADER",
            deltaGold: stolen,
            stolenFromName: leader.fullName,
            newScore: player.score,
            shieldActive: player.shieldActive,
          };
          pushFeedEvent(session, {
            icon: "🏴‍☠️",
            messageUz: `${player.fullName} yetakchi ${leader.fullName}dan ${stolen} oltin tortib oldi!`,
            messageRu: `${player.fullName} забрал ${stolen} золота у лидера ${leader.fullName}!`,
            messageEn: `${player.fullName} stole ${stolen} gold from ${leader.fullName}!`,
          });
        } else {
          if (leader?.shieldActive) leader.shieldActive = false;
          player.score += 80;
          outcome = {
            chestIndex: payload.chestIndex,
            type: "GOLD_SMALL",
            deltaGold: 80,
            newScore: player.score,
            shieldActive: player.shieldActive,
          };
        }
      } else if (roll < 0.92) {
        player.shieldActive = true;
        player.score += 40;
        outcome = {
          chestIndex: payload.chestIndex,
          type: "SHIELD",
          deltaGold: 40,
          newScore: player.score,
          shieldActive: true,
        };
      } else {
        const lost = Math.min(player.score, 15);
        player.score -= lost;
        outcome = {
          chestIndex: payload.chestIndex,
          type: "EMPTY_TRAP",
          deltaGold: -lost,
          newScore: player.score,
          shieldActive: player.shieldActive,
        };
      }

      socket.emit("live:chest_result", outcome);
      io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));
    });

    socket.on("live:claim_hex", (payload: { pinCode: string; hexIndex: number }) => {
      const pinCode = String(payload.pinCode || "").trim();
      const session = liveSessions.get(pinCode);
      if (!session || session.status !== "ACTIVE" || session.mode !== "HEX_TURF_WAR") return;

      const userId = session.socketToUser.get(socket.id);
      if (!userId) return;
      const player = session.players.get(userId);
      if (!player || !player.hasPendingHexCapture) return;

      const idx = Number(payload.hexIndex);
      if (Number.isNaN(idx) || idx < 0 || idx >= session.hexMap.length) return;

      player.hasPendingHexCapture = false;
      const cell = session.hexMap[idx];
      const prevOwner = cell.ownerTeam;
      cell.ownerTeam = player.teamKey;
      cell.ownerName = player.fullName;
      cell.capturedAt = Date.now();

      const teamTitle = session.teamNames[player.teamKey] || player.teamKey;
      pushFeedEvent(session, {
        icon: prevOwner && prevOwner !== player.teamKey ? "⚔️" : "🗺️",
        messageUz: `${player.fullName} (${teamTitle}) #${idx + 1} hududni zabt etdi!`,
        messageRu: `${player.fullName} (${teamTitle}) захватил сектор #${idx + 1}!`,
        messageEn: `${player.fullName} (${teamTitle}) captured hex #${idx + 1}!`,
      });

      io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));
    });

    socket.on("live:host_finish", (payload: { pinCode: string }) => {
      const pinCode = String(payload.pinCode || "").trim();
      const session = liveSessions.get(pinCode);
      if (!session) return;
      session.status = "FINISHED";
      io.to(`live:${pinCode}`).emit("live:state", toLiveArenaSnapshot(session));
    });

    socket.on("disconnect", () => {
      for (const [pinCode, dRoom] of duelRooms.entries()) {
        if (dRoom.players.has(socket.id)) {
          const leaving = dRoom.players.get(socket.id);
          dRoom.players.delete(socket.id);
          if (dRoom.status === "ACTIVE" && dRoom.players.size === 1) {
            dRoom.status = "FINISHED";
            dRoom.winnerSide = leaving?.side === "LEFT" ? "RIGHT" : "LEFT";
            io.to(`duel:${pinCode}`).emit("duel:state", toDuelSnapshot(dRoom));
          }
          if (dRoom.players.size === 0) {
            duelRooms.delete(pinCode);
          }
        }
      }

      for (const session of liveSessions.values()) {
        if (session.socketToUser.has(socket.id)) {
          session.socketToUser.delete(socket.id);
        }
      }
    });
  });
}
