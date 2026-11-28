"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Flame,
  Ghost,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Volume2,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { MathBlock } from "@/components/content/MathBlock";
import { GameResultModal } from "@/components/games/GameResultModal";
import { getArenaSocket } from "@/lib/socket-client";
import type { AuthUserSummary } from "@/types/auth-api";
import type { GhostAnswerTick } from "@/types/domain";
import type {
  CompleteGameResponse,
  DuelRoomSnapshot,
  GhostOpponentProfile,
  LessonPlayPack,
  PowerUpType,
} from "@/types/game-api";

type DuelModeParam = "TUG_OF_WAR_1V1" | "CYBER_SHIELD_1V1" | "GHOST_DUEL";

const SAFE_EMOJI_LIST = ["🔥", "👏", "⚡", "😎", "🚀", "🛡️"];

interface FloatingEmoji {
  id: string;
  emoji: string;
  senderName: string;
}

export default function DuelArenaPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [lessonId, setLessonId] = useState("");
  const [mode, setMode] = useState<DuelModeParam>("TUG_OF_WAR_1V1");
  const [loading, setLoading] = useState(true);

  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [pack, setPack] = useState<LessonPlayPack | null>(null);
  const [ghostOpponent, setGhostOpponent] = useState<GhostOpponentProfile | null>(null);

  // Live Socket Duel State
  const [roomSnapshot, setRoomSnapshot] = useState<DuelRoomSnapshot | null>(null);
  const [socketError, setSocketError] = useState("");
  const [frozenUntil, setFrozenUntil] = useState<number>(0);

  // Local Ghost Mode State
  const [ghostPhase, setGhostPhase] = useState<"COUNTDOWN" | "ACTIVE" | "FINISHED">("COUNTDOWN");
  const [myScore, setMyScore] = useState(0);
  const [myStreak, setMyStreak] = useState(0);
  const [myHp, setMyHp] = useState(100);
  const [rivalScore, setRivalScore] = useState(0);
  const [rivalHp, setRivalHp] = useState(100);
  const [ghostTugPos, setGhostTugPos] = useState(0); // -100 (You) .. +100 (Ghost)

  // Question Progression
  const [qIdx, setQIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [mistakeIds, setMistakeIds] = useState<string[]>([]);
  const [ghostTicks, setGhostTicks] = useState<GhostAnswerTick[]>([]);
  const questionStartRef = useRef<number>(Date.now());
  const [answeredFeedback, setAnsweredFeedback] = useState<{
    selected: number;
    isCorrect: boolean;
  } | null>(null);

  // Power-ups
  const [usedPowerUps, setUsedPowerUps] = useState<PowerUpType[]>([]);
  const [hiddenOptionIndices, setHiddenOptionIndices] = useState<number[]>([]);
  const [localDoubleActive, setLocalDoubleActive] = useState(false);
  const [localShieldActive, setLocalShieldActive] = useState(false);

  // Floating Emojis & Final Result
  const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);
  const [finalOutcome, setFinalOutcome] = useState<"WIN" | "LOSS" | "DRAW" | null>(null);
  const [resultModal, setResultModal] = useState<CompleteGameResponse | null>(null);
  const submittedCompleteRef = useRef(false);

  const loadDuelSession = useCallback(
    async (targetLessonId: string, targetMode: DuelModeParam, joinPin: string | null) => {
      setLoading(true);
      setSocketError("");
      submittedCompleteRef.current = false;
      setResultModal(null);
      setFinalOutcome(null);
      setQIdx(0);
      setMyScore(0);
      setMyStreak(0);
      setMyHp(100);
      setRivalScore(0);
      setRivalHp(100);
      setGhostTugPos(0);
      setCorrectCount(0);
      setWrongCount(0);
      setMistakeIds([]);
      setGhostTicks([]);
      setUsedPowerUps([]);
      setHiddenOptionIndices([]);

      try {
        const meRes = await fetch("/api/auth/me");
        const meData = await meRes.json();
        if (!meData.authenticated || !meData.user) {
          router.replace("/login/student");
          return;
        }
        setUser(meData.user);

        if (targetMode === "GHOST_DUEL") {
          const res = await fetch(
            `/api/student/games/ghost-opponent?lessonId=${encodeURIComponent(targetLessonId)}`
          );
          const data = await res.json();
          if (data.ok && data.pack && data.opponent) {
            setPack(data.pack);
            setGhostOpponent(data.opponent);
            setGhostPhase("COUNTDOWN");
            window.setTimeout(() => {
              setGhostPhase("ACTIVE");
              questionStartRef.current = Date.now();
            }, 2200);
          }
        } else {
          const res = await fetch(
            `/api/student/games/play-pack?lessonId=${encodeURIComponent(targetLessonId)}`
          );
          const data = await res.json();
          if (res.status === 403 && data.redirectTo) {
            router.replace(data.redirectTo);
            return;
          }
          if (!data.ok || !data.pack) {
            setSocketError(data.error || "Dars yuklanmadi");
            return;
          }
          setPack(data.pack);

          const socket = getArenaSocket();
          if (joinPin) {
            socket.emit("duel:join_by_pin", {
              pinCode: joinPin,
              userId: meData.user.id,
              fullName: meData.user.fullName,
            });
          } else {
            socket.emit("duel:find_or_create", {
              schoolId: meData.user.schoolId,
              lessonId: targetLessonId,
              lessonTitle: data.pack.lessonTitle,
              userId: meData.user.id,
              fullName: meData.user.fullName,
              mode: targetMode,
              totalQuestions: data.pack.quizQuestions.length,
            });
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("lessonId") || "";
    const m = (params.get("mode") || "TUG_OF_WAR_1V1") as DuelModeParam;
    const pin = params.get("pin");

    if (!id) {
      router.replace("/student/games");
      return;
    }
    setLessonId(id);
    setMode(m);
    loadDuelSession(id, m, pin);
  }, [loadDuelSession, router]);

  // Socket Listeners for Live 1v1
  useEffect(() => {
    if (mode === "GHOST_DUEL") return;
    const socket = getArenaSocket();

    const onState = (snapshot: DuelRoomSnapshot) => {
      setRoomSnapshot(snapshot);
      if (snapshot.status === "ACTIVE") {
        questionStartRef.current = Date.now();
      }
    };

    const onError = (err: { message?: string }) => {
      setSocketError(err.message || "Xona xatoligi");
    };

    const onFreeze = (payload: { bySide: "LEFT" | "RIGHT"; durationMs: number }) => {
      setRoomSnapshot((curr) => {
        const me = curr?.players.find((p) => p.userId === user?.id);
        if (me && me.side !== payload.bySide) {
          setFrozenUntil(Date.now() + payload.durationMs);
        }
        return curr;
      });
    };

    const onEmoji = (payload: { emoji: string; senderName: string; sentAt: number }) => {
      const uid = `${payload.sentAt}_${Math.random()}`;
      setFloatingEmojis((prev) => [
        ...prev.slice(-6),
        { id: uid, emoji: payload.emoji, senderName: payload.senderName },
      ]);
      window.setTimeout(() => {
        setFloatingEmojis((prev) => prev.filter((e) => e.id !== uid));
      }, 2400);
    };

    socket.on("duel:state", onState);
    socket.on("duel:error", onError);
    socket.on("duel:freeze_effect", onFreeze);
    socket.on("duel:safe_emoji", onEmoji);

    return () => {
      socket.off("duel:state", onState);
      socket.off("duel:error", onError);
      socket.off("duel:freeze_effect", onFreeze);
      socket.off("duel:safe_emoji", onEmoji);
    };
  }, [mode, user?.id]);

  // Ghost Opponent Simulated Tick per Question
  useEffect(() => {
    if (mode !== "GHOST_DUEL" || ghostPhase !== "ACTIVE" || !ghostOpponent) return;
    const tick = ghostOpponent.ticks[qIdx];
    if (!tick) return;

    const timer = window.setTimeout(() => {
      if (tick.isCorrect) {
        setRivalScore((s) => s + 110);
        setGhostTugPos((pos) => Math.min(100, pos + 18));
        if (!localShieldActive) {
          setMyHp((hp) => Math.max(0, hp - 18));
        } else {
          setLocalShieldActive(false);
        }
      }
    }, tick.elapsedMs);

    return () => window.clearTimeout(timer);
  }, [mode, ghostPhase, ghostOpponent, qIdx, localShieldActive]);

  const submitFinalResults = useCallback(
    async (outcome: "WIN" | "LOSS" | "DRAW", finalScore: number) => {
      if (submittedCompleteRef.current || !lessonId || !pack) return;
      submittedCompleteRef.current = true;
      setFinalOutcome(outcome);

      const res = await fetch("/api/student/games/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          mode,
          score: finalScore,
          correctCount,
          wrongCount,
          totalQuestions: pack.quizQuestions.length || 1,
          wonDuel: outcome === "WIN",
          mistakeQuestionIds: mistakeIds,
          ghostTicks,
        }),
      });
      const data: CompleteGameResponse = await res.json();
      if (data.ok) {
        setResultModal(data);
      }
    },
    [lessonId, pack, mode, correctCount, wrongCount, mistakeIds, ghostTicks]
  );

  // Detect Live Duel Finish
  useEffect(() => {
    if (mode === "GHOST_DUEL" || !roomSnapshot || roomSnapshot.status !== "FINISHED") return;
    const me = roomSnapshot.players.find((p) => p.userId === user?.id);
    if (!me) return;

    const outcome =
      roomSnapshot.winnerSide === "DRAW"
        ? "DRAW"
        : roomSnapshot.winnerSide === me.side
        ? "WIN"
        : "LOSS";
    submitFinalResults(outcome, me.score);
  }, [mode, roomSnapshot, user?.id, submitFinalResults]);

  // Detect Ghost Duel Finish
  useEffect(() => {
    if (mode !== "GHOST_DUEL" || ghostPhase !== "FINISHED") return;
    const outcome =
      ghostTugPos <= -15 || myScore > rivalScore
        ? "WIN"
        : myScore < rivalScore
        ? "LOSS"
        : "DRAW";
    submitFinalResults(outcome, myScore);
  }, [mode, ghostPhase, ghostTugPos, myScore, rivalScore, submitFinalResults]);

  const currentQuestion = pack?.quizQuestions[qIdx];

  const handleUsePowerUp = (pType: PowerUpType) => {
    if (usedPowerUps.includes(pType) || !currentQuestion) return;
    setUsedPowerUps((prev) => [...prev, pType]);

    if (pType === "FIFTY_FIFTY") {
      const correctIdx = currentQuestion.correctAnswer.index ?? 0;
      const wrongIndices = currentQuestion.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== correctIdx);
      setHiddenOptionIndices(wrongIndices.slice(0, 2));
      return;
    }

    if (mode === "GHOST_DUEL") {
      if (pType === "DOUBLE_POINTS") setLocalDoubleActive(true);
      if (pType === "SHIELD") setLocalShieldActive(true);
      return;
    }

    if (roomSnapshot) {
      getArenaSocket().emit("duel:use_powerup", {
        pinCode: roomSnapshot.pinCode,
        powerUp: pType,
      });
    }
  };

  const handleAnswer = (optIdx: number) => {
    if (!currentQuestion || !pack || answeredFeedback) return;
    if (Date.now() < frozenUntil) return;

    const elapsedMs = Date.now() - questionStartRef.current;
    const correctIdx = currentQuestion.correctAnswer.index ?? 0;
    const isCorrect = optIdx === correctIdx;

    setAnsweredFeedback({ selected: optIdx, isCorrect });
    setGhostTicks((prev) => [
      ...prev,
      { questionId: currentQuestion.id, elapsedMs, isCorrect },
    ]);

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setWrongCount((w) => w + 1);
      setMistakeIds((prev) => [...prev, currentQuestion.id]);
    }

    const isLast = qIdx + 1 >= pack.quizQuestions.length;

    if (mode === "GHOST_DUEL") {
      if (isCorrect) {
        const nextStreak = myStreak + 1;
        const mult = (nextStreak >= 3 ? 1.5 : 1) * (localDoubleActive ? 2 : 1);
        setLocalDoubleActive(false);
        setMyStreak(nextStreak);
        setMyScore((s) => s + Math.round(currentQuestion.points * mult));
        setGhostTugPos((pos) => Math.max(-100, pos - (nextStreak >= 3 ? 28 : 18)));
        setRivalHp((hp) => Math.max(0, hp - (nextStreak >= 3 ? 34 : 22)));
      } else {
        setMyStreak(0);
        setLocalDoubleActive(false);
      }
    } else if (roomSnapshot) {
      getArenaSocket().emit("duel:submit_answer", {
        pinCode: roomSnapshot.pinCode,
        isCorrect,
        basePoints: currentQuestion.points,
        finishedAllQuestions: isLast,
      });
    }

    window.setTimeout(() => {
      setAnsweredFeedback(null);
      setHiddenOptionIndices([]);
      if (!isLast) {
        setQIdx((i) => i + 1);
        questionStartRef.current = Date.now();
      } else if (mode === "GHOST_DUEL") {
        setGhostPhase("FINISHED");
      }
    }, 650);
  };

  const sendEmoji = (emoji: string) => {
    if (mode === "GHOST_DUEL") {
      const uid = `${Date.now()}_${Math.random()}`;
      setFloatingEmojis((prev) => [
        ...prev.slice(-6),
        { id: uid, emoji, senderName: user?.fullName || t("youLabel") },
      ]);
      window.setTimeout(() => {
        setFloatingEmojis((prev) => prev.filter((e) => e.id !== uid));
      }, 2200);
      return;
    }
    if (roomSnapshot && user) {
      getArenaSocket().emit("duel:safe_emoji", {
        pinCode: roomSnapshot.pinCode,
        emoji,
        senderName: user.fullName,
      });
    }
  };

  const speakAudio = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = pack?.language === "ru" ? "ru-RU" : "en-US";
    window.speechSynthesis.speak(utter);
  };

  if (loading || !pack) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  const isFrozen = Date.now() < frozenUntil;
  const meLive = roomSnapshot?.players.find((p) => p.userId === user?.id);
  const rivalLive = roomSnapshot?.players.find((p) => p.userId !== user?.id);

  const displayMyName = user?.fullName || t("youLabel");
  const displayRivalName =
    mode === "GHOST_DUEL"
      ? ghostOpponent?.fullName || t("rivalLabel")
      : rivalLive?.fullName || t("rivalLabel");

  const displayMyScore = mode === "GHOST_DUEL" ? myScore : meLive?.score ?? 0;
  const displayRivalScore = mode === "GHOST_DUEL" ? rivalScore : rivalLive?.score ?? 0;
  const displayMyStreak = mode === "GHOST_DUEL" ? myStreak : meLive?.streak ?? 0;
  const displayMyHp = mode === "GHOST_DUEL" ? myHp : meLive?.hp ?? 100;
  const displayRivalHp = mode === "GHOST_DUEL" ? rivalHp : rivalLive?.hp ?? 100;
  const rawTug = mode === "GHOST_DUEL" ? ghostTugPos : roomSnapshot?.tugPosition ?? 0;
  const beamPercent = Math.max(5, Math.min(95, 50 + rawTug / 2));

  return (
    <div className="relative min-h-screen overflow-hidden pb-20">
      <FloatingParticles />

      {/* Floating Safe Emojis */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center">
        <AnimatePresence>
          {floatingEmojis.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20, scale: 0.7 }}
              animate={{ opacity: 1, y: -120, scale: 1.25 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.8 }}
              className="mx-2 rounded-full bg-arena-card/90 px-3 py-1.5 text-xl shadow-xl"
            >
              {item.emoji} <span className="text-xs font-bold text-slate-300">{item.senderName}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={`/student/games?lessonId=${lessonId}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4 text-arena-accent" />
            {t("backToGamesHubBtn")}
          </Link>

          <span className="rounded-xl bg-indigo-500/20 px-3 py-1 text-xs font-black text-indigo-200">
            {pack.lessonTitle}
          </span>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        {socketError && (
          <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-4 text-center text-sm font-bold text-rose-200">
            {socketError}
          </div>
        )}

        {/* 1. WAITING FOR LIVE OPPONENT */}
        {mode !== "GHOST_DUEL" && (!roomSnapshot || roomSnapshot.status === "WAITING") && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-indigo-400/35 bg-arena-card p-8 text-center shadow-2xl"
          >
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-500/20 text-arena-accent"
            >
              <Swords className="h-8 w-8" />
            </motion.div>
            <h1 className="text-2xl font-black text-white">{t("duelWaitingTitle")}</h1>
            <p className="mt-1 text-sm text-slate-300">{t("duelWaitingDesc")}</p>

            {roomSnapshot?.pinCode && (
              <div className="mx-auto mt-5 inline-block rounded-2xl border border-arena-accent/40 bg-arena-bg px-6 py-3">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  {t("duelPinLabel")}
                </p>
                <p className="font-mono text-3xl font-black tracking-[0.2em] text-arena-accent">
                  {roomSnapshot.pinCode}
                </p>
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={() => {
                  setMode("GHOST_DUEL");
                  loadDuelSession(lessonId, "GHOST_DUEL", null);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-purple-500 px-6 py-3 text-sm font-black text-white shadow-game-sm transition hover:brightness-110"
              >
                <Ghost className="h-4 w-4" />
                {t("switchToGhostBtn")}
              </button>
            </div>
          </motion.div>
        )}

        {/* 2. COUNTDOWN */}
        {((mode === "GHOST_DUEL" && ghostPhase === "COUNTDOWN") ||
          (mode !== "GHOST_DUEL" && roomSnapshot?.status === "COUNTDOWN")) && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-3xl border border-amber-400/40 bg-arena-card p-10 text-center shadow-2xl"
          >
            <p className="text-sm font-black uppercase tracking-widest text-amber-300">
              {t("duelStartingTitle")}
            </p>
            <div className="mt-6 flex items-center justify-center gap-6">
              <span className="text-xl font-black text-cyan-300">{displayMyName}</span>
              <span className="rounded-2xl bg-rose-500 px-4 py-2 text-2xl font-black text-white">
                {t("vsLabel")}
              </span>
              <span className="text-xl font-black text-rose-300">{displayRivalName}</span>
            </div>
          </motion.div>
        )}

        {/* 3. FINISHED RESULT */}
        {resultModal && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-arena-border bg-arena-card p-4 text-center text-lg font-black text-white">
              {finalOutcome === "WIN"
                ? t("duelVictoryTitle")
                : finalOutcome === "DRAW"
                ? t("duelDrawTitle")
                : t("duelDefeatTitle")}
            </div>
            <GameResultModal
              result={resultModal}
              score={displayMyScore}
              lessonId={lessonId}
              onPlayAgain={() => loadDuelSession(lessonId, mode, null)}
            />
          </div>
        )}

        {/* 4. ACTIVE BATTLE ARENA */}
        {!resultModal &&
          ((mode === "GHOST_DUEL" && ghostPhase === "ACTIVE") ||
            (mode !== "GHOST_DUEL" && roomSnapshot?.status === "ACTIVE")) &&
          currentQuestion && (
            <div className="space-y-6">
              {/* Top VS HUD */}
              <div className="rounded-3xl border border-arena-border bg-arena-card p-5 shadow-xl">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-left">
                    <p className="text-sm font-black text-cyan-300">{displayMyName}</p>
                    <p className="text-2xl font-black text-white">{displayMyScore}</p>
                  </div>

                  {displayMyStreak >= 3 && (
                    <motion.span
                      animate={{ scale: [1, 1.08, 1] }}
                      transition={{ duration: 0.7, repeat: Infinity }}
                      className="rounded-full bg-orange-500/20 px-3 py-1 text-xs font-black text-orange-300"
                    >
                      {t("comboStrikeBadge")}
                    </motion.span>
                  )}

                  <div className="text-right">
                    <p className="text-sm font-black text-rose-300">{displayRivalName}</p>
                    <p className="text-2xl font-black text-white">{displayRivalScore}</p>
                  </div>
                </div>

                {/* Energy Tug-of-War Beam OR Cyber Shield HP Bars */}
                {mode === "CYBER_SHIELD_1V1" ? (
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-bold text-cyan-300">
                        <span>HP</span>
                        <span>{displayMyHp} / 100</span>
                      </div>
                      <div className="h-3.5 overflow-hidden rounded-full bg-arena-bg">
                        <motion.div
                          animate={{ width: `${displayMyHp}%` }}
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-bold text-rose-300">
                        <span>HP</span>
                        <span>{displayRivalHp} / 100</span>
                      </div>
                      <div className="h-3.5 overflow-hidden rounded-full bg-arena-bg">
                        <motion.div
                          animate={{ width: `${displayRivalHp}%` }}
                          className="h-full bg-gradient-to-r from-rose-500 to-orange-400"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="relative h-5 overflow-hidden rounded-full bg-rose-500/30">
                      <motion.div
                        animate={{ width: `${beamPercent}%` }}
                        transition={{ type: "spring", stiffness: 120 }}
                        className="h-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-cyan-300"
                      />
                      <div
                        className="absolute top-0 h-full w-1.5 bg-white shadow-lg"
                        style={{ left: `${beamPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Power-ups & Safe Emoji Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "FIFTY_FIFTY" as const, icon: Sparkles, label: t("powerUp5050") },
                    { id: "DOUBLE_POINTS" as const, icon: Zap, label: t("powerUp2x") },
                    { id: "SHIELD" as const, icon: Shield, label: t("powerUpShield") },
                    { id: "FREEZE" as const, icon: Snowflake, label: t("powerUpFreeze") },
                  ].map((pw) => {
                    const used = usedPowerUps.includes(pw.id);
                    return (
                      <button
                        key={pw.id}
                        type="button"
                        disabled={used}
                        onClick={() => handleUsePowerUp(pw.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition ${
                          used
                            ? "border-arena-border bg-arena-bg/40 text-slate-600"
                            : "border-amber-400/40 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25"
                        }`}
                      >
                        <pw.icon className="h-3.5 w-3.5" />
                        {pw.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {SAFE_EMOJI_LIST.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => sendEmoji(em)}
                      className="rounded-xl border border-arena-border bg-arena-card px-2.5 py-1 text-base transition hover:scale-110"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {isFrozen && (
                <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/20 p-3 text-center text-sm font-black text-cyan-200">
                  {t("frozenNotice")}
                </div>
              )}

              {/* Question Card */}
              <div className="space-y-4 rounded-3xl border border-indigo-400/35 bg-arena-card p-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="rounded-xl bg-indigo-500/20 px-3 py-1 text-xs font-black text-indigo-300">
                    {qIdx + 1} / {pack.quizQuestions.length}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-black text-amber-300">
                    <Flame className="h-4 w-4" />+{currentQuestion.points}
                  </span>
                </div>

                <h2 className="text-lg font-black text-white sm:text-xl">
                  {currentQuestion.prompt}
                </h2>

                {currentQuestion.mathFormula && (
                  <MathBlock formula={currentQuestion.mathFormula} />
                )}

                {currentQuestion.codeSnippet && (
                  <pre className="overflow-x-auto rounded-2xl bg-[#070B16] p-4 font-mono text-xs text-cyan-200">
                    {currentQuestion.codeSnippet}
                  </pre>
                )}

                {currentQuestion.audioText && (
                  <button
                    type="button"
                    onClick={() => speakAudio(currentQuestion.audioText!)}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950"
                  >
                    <Volume2 className="h-4 w-4" />
                    {t("listenAudioBtn")}
                  </button>
                )}

                <div className="grid gap-3 pt-2 sm:grid-cols-2">
                  {currentQuestion.options.map((opt, idx) => {
                    if (hiddenOptionIndices.includes(idx)) {
                      return (
                        <div
                          key={idx}
                          className="rounded-2xl border border-dashed border-arena-border/50 p-4 text-center text-xs text-slate-600"
                        >
                          —
                        </div>
                      );
                    }

                    const isPicked = answeredFeedback?.selected === idx;
                    let cls =
                      "border-arena-border bg-arena-bg text-white hover:border-arena-accent";
                    if (isPicked && answeredFeedback?.isCorrect) {
                      cls = "border-emerald-400 bg-emerald-500/25 text-emerald-200";
                    } else if (isPicked && !answeredFeedback?.isCorrect) {
                      cls = "border-rose-400 bg-rose-500/25 text-rose-200";
                    }

                    return (
                      <motion.button
                        key={idx}
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        disabled={Boolean(answeredFeedback) || isFrozen}
                        onClick={() => handleAnswer(idx)}
                        className={`rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${cls}`}
                      >
                        {opt}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
      </main>
    </div>
  );
}
