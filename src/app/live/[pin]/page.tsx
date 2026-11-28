"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Crown, Flame, Map as MapIcon, Shield, Trophy } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { MathBlock } from "@/components/content/MathBlock";
import { getArenaSocket } from "@/lib/socket-client";
import type { LessonPlayPack } from "@/types/game-api";
import type { ChestOutcomePayload, LiveArenaSnapshot } from "@/types/live-arena-api";

export default function StudentLiveArenaPage() {
  const { t } = useLanguage();
  const params = useParams<{ pin: string }>();
  const pinCode = params?.pin || "";

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [snapshot, setSnapshot] = useState<LiveArenaSnapshot | null>(null);
  const [pack, setPack] = useState<LessonPlayPack | null>(null);

  const [userId, setUserId] = useState("");
  const [fullName, setFullName] = useState("");
  const [joined, setJoined] = useState(false);

  const [qIdx, setQIdx] = useState(0);
  const [answeredFeedback, setAnsweredFeedback] = useState<{
    selected: number;
    isCorrect: boolean;
  } | null>(null);

  // Treasure Chest & Hex Map Modals
  const [chestReady, setChestReady] = useState(false);
  const [chestResult, setChestResult] = useState<ChestOutcomePayload | null>(null);
  const [hexReady, setHexReady] = useState(false);

  useEffect(() => {
    if (!pinCode) return;
    let active = true;

    (async () => {
      try {
        const [liveRes, meRes] = await Promise.all([
          fetch(`/api/live/${encodeURIComponent(pinCode)}`),
          fetch("/api/auth/me"),
        ]);

        const liveData = await liveRes.json();
        const meData = await meRes.json();
        if (!active) return;

        if (!liveRes.ok || !liveData.ok) {
          setErrorMsg(liveData.error || "Xona topilmadi");
          return;
        }

        setSnapshot(liveData.session);
        setPack(liveData.pack);

        if (meData.authenticated && meData.user) {
          setUserId(meData.user.id);
          setFullName(meData.user.fullName);
          getArenaSocket().emit("live:student_join", {
            pinCode,
            userId: meData.user.id,
            fullName: meData.user.fullName,
          });
          setJoined(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    const socket = getArenaSocket();
    const onState = (next: LiveArenaSnapshot) => setSnapshot(next);
    const onChestReady = () => {
      setChestResult(null);
      setChestReady(true);
    };
    const onChestResult = (outcome: ChestOutcomePayload) => {
      setChestResult(outcome);
      window.setTimeout(() => {
        setChestReady(false);
        setChestResult(null);
      }, 2000);
    };
    const onHexReady = () => setHexReady(true);
    const onErr = (err: { message?: string }) => {
      setErrorMsg(err.message || "Xatolik");
    };

    socket.on("live:state", onState);
    socket.on("live:chest_ready", onChestReady);
    socket.on("live:chest_result", onChestResult);
    socket.on("live:hex_ready", onHexReady);
    socket.on("live:error", onErr);

    return () => {
      active = false;
      socket.off("live:state", onState);
      socket.off("live:chest_ready", onChestReady);
      socket.off("live:chest_result", onChestResult);
      socket.off("live:hex_ready", onHexReady);
      socket.off("live:error", onErr);
    };
  }, [pinCode]);

  const handleGuestJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setUserId(guestId);
    getArenaSocket().emit("live:student_join", {
      pinCode,
      userId: guestId,
      fullName: fullName.trim(),
    });
    setJoined(true);
  };

  const handleAnswer = (optIdx: number) => {
    if (!pack || answeredFeedback || chestReady || hexReady) return;
    const question = pack.quizQuestions[qIdx % pack.quizQuestions.length];
    const isCorrect = optIdx === (question.correctAnswer.index ?? 0);

    setAnsweredFeedback({ selected: optIdx, isCorrect });
    getArenaSocket().emit("live:submit_answer", {
      pinCode,
      isCorrect,
      basePoints: question.points,
    });

    window.setTimeout(() => {
      setAnsweredFeedback(null);
      setQIdx((i) => i + 1);
    }, 650);
  };

  const handleOpenChest = (chestIndex: number) => {
    if (chestResult) return;
    getArenaSocket().emit("live:open_chest", { pinCode, chestIndex });
  };

  const handleClaimHex = (hexIndex: number) => {
    getArenaSocket().emit("live:claim_hex", { pinCode, hexIndex });
    setHexReady(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  const myPlayer = snapshot?.players.find((p) => p.userId === userId);
  const myRank = snapshot ? snapshot.players.findIndex((p) => p.userId === userId) + 1 : 0;
  const currentQ =
    pack && pack.quizQuestions.length > 0
      ? pack.quizQuestions[qIdx % pack.quizQuestions.length]
      : null;

  return (
    <div className="relative min-h-screen pb-16">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3 py-2 text-xs font-extrabold text-slate-200"
          >
            <ArrowLeft className="h-4 w-4 text-arena-accent" />
            {t("backToHome")}
          </Link>

          {myPlayer && (
            <div className="flex items-center gap-2 text-xs font-black">
              <span className="rounded-xl bg-amber-400/20 px-3 py-1.5 text-amber-300">
                🪙 {myPlayer.score}
              </span>
              {myPlayer.shieldActive && (
                <span className="rounded-xl bg-cyan-500/20 px-2.5 py-1.5 text-cyan-300">
                  <Shield className="h-4 w-4" />
                </span>
              )}
            </div>
          )}

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-8 sm:px-6">
        {errorMsg && (
          <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-4 text-center text-sm font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Guest Name Prompt if not logged in */}
        {!joined && snapshot && (
          <form
            onSubmit={handleGuestJoin}
            className="space-y-4 rounded-3xl border border-indigo-400/35 bg-arena-card p-6 text-center shadow-2xl"
          >
            <h1 className="text-xl font-black text-white">{snapshot.lessonTitle}</h1>
            <p className="text-sm text-slate-300">{t("liveEnterNamePrompt")}</p>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("liveEnterNamePlaceholder")}
              className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-center text-base font-black text-white"
            />
            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-sm font-black text-slate-950 shadow-game-sm"
            >
              {t("liveJoinNowBtn")} →
            </button>
          </form>
        )}

        {/* Waiting */}
        {joined && snapshot?.status === "WAITING" && (
          <div className="rounded-3xl border border-indigo-400/35 bg-arena-card p-8 text-center shadow-2xl">
            {myPlayer && (
              <span
                className="inline-block rounded-full px-4 py-1 text-xs font-black text-white"
                style={{ backgroundColor: snapshot.teamColors[myPlayer.teamKey] || "#6366F1" }}
              >
                {snapshot.teamNames[myPlayer.teamKey]}
              </span>
            )}
            <h1 className="mt-4 text-2xl font-black text-white">{fullName}</h1>
            <p className="mt-2 text-sm text-slate-300">{t("liveWaitTeacherStart")}</p>
          </div>
        )}

        {/* Active Questions */}
        {joined && snapshot?.status === "ACTIVE" && currentQ && (
          <div className="space-y-5 rounded-3xl border border-indigo-400/35 bg-arena-card p-6 shadow-2xl">
            <div className="flex items-center justify-between text-xs font-black">
              <span
                className="rounded-xl px-3 py-1 text-white"
                style={{
                  backgroundColor: myPlayer
                    ? snapshot.teamColors[myPlayer.teamKey]
                    : "#6366F1",
                }}
              >
                {myPlayer ? snapshot.teamNames[myPlayer.teamKey] : ""}
              </span>
              {myPlayer && myPlayer.streak >= 3 && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-orange-500/20 px-2.5 py-1 text-orange-300">
                  <Flame className="h-3.5 w-3.5" /> x{myPlayer.streak}
                </span>
              )}
            </div>

            <h2 className="text-lg font-black text-white sm:text-xl">{currentQ.prompt}</h2>
            {currentQ.mathFormula && <MathBlock formula={currentQ.mathFormula} />}
            {currentQ.codeSnippet && (
              <pre className="overflow-x-auto rounded-2xl bg-[#070B16] p-4 font-mono text-xs text-cyan-200">
                {currentQ.codeSnippet}
              </pre>
            )}

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {currentQ.options.map((opt, idx) => {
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
                    disabled={Boolean(answeredFeedback)}
                    onClick={() => handleAnswer(idx)}
                    className={`rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${cls}`}
                  >
                    {opt}
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}

        {/* Finished Screen */}
        {joined && snapshot?.status === "FINISHED" && (
          <div className="rounded-3xl border-2 border-amber-400/50 bg-arena-card p-8 text-center shadow-2xl">
            <Crown className="mx-auto h-12 w-12 text-amber-400" />
            <h1 className="mt-3 text-2xl font-black text-white">
              {t("liveFinishedStudentTitle")}
            </h1>
            <div className="mt-5 flex justify-center gap-4">
              <div className="rounded-2xl bg-arena-bg px-6 py-4">
                <p className="text-xs font-bold text-slate-400">{t("liveYourRankLabel")}</p>
                <p className="text-3xl font-black text-arena-accent">#{myRank || "-"}</p>
              </div>
              <div className="rounded-2xl bg-arena-bg px-6 py-4">
                <p className="text-xs font-bold text-slate-400">{t("scoreLabel")}</p>
                <p className="text-3xl font-black text-amber-300">{myPlayer?.score || 0}</p>
              </div>
            </div>
            <Link
              href="/student"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-6 py-3 text-sm font-black text-white"
            >
              <Trophy className="h-4 w-4" />
              {t("backToLobbyBtn")}
            </Link>
          </div>
        )}
      </main>

      {/* TREASURE CHEST MODAL (Blooket Style) */}
      <AnimatePresence>
        {chestReady && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-amber-400/60 bg-arena-card p-6 text-center shadow-2xl"
            >
              <h2 className="text-xl font-black text-amber-300">{t("liveChooseChestTitle")}</h2>
              <p className="mt-1 text-xs text-slate-300">{t("liveChooseChestDesc")}</p>

              {chestResult ? (
                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  className="my-6 rounded-2xl border border-amber-400/40 bg-arena-bg p-6"
                >
                  <p className="text-2xl font-black text-white">{chestResult.type}</p>
                  <p className="mt-2 text-3xl font-black text-amber-300">
                    {chestResult.deltaGold >= 0
                      ? `+${chestResult.deltaGold} 🪙`
                      : `${chestResult.deltaGold} 🪙`}
                  </p>
                  {chestResult.stolenFromName && (
                    <p className="mt-1 text-xs font-bold text-rose-300">
                      ← {chestResult.stolenFromName}
                    </p>
                  )}
                </motion.div>
              ) : (
                <div className="my-6 grid grid-cols-3 gap-3">
                  {[0, 1, 2].map((idx) => (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.08, y: -4 }}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => handleOpenChest(idx)}
                      className="flex flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-gradient-to-b from-amber-500/20 to-arena-bg py-6 text-4xl shadow-lg"
                    >
                      🧰
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* HEX TURF WAR CAPTURE MODAL */}
      <AnimatePresence>
        {hexReady && snapshot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg rounded-3xl border-2 border-emerald-400/60 bg-arena-card p-6 text-center shadow-2xl"
            >
              <h2 className="flex items-center justify-center gap-2 text-xl font-black text-emerald-300">
                <MapIcon className="h-5 w-5" />
                {t("liveChooseHexTitle")}
              </h2>
              <p className="mt-1 text-xs text-slate-300">{t("liveChooseHexDesc")}</p>

              <div className="mt-5 grid grid-cols-6 gap-2">
                {snapshot.hexMap.map((cell) => {
                  const color = cell.ownerTeam
                    ? snapshot.teamColors[cell.ownerTeam] || "#6366F1"
                    : "#1E293B";
                  return (
                    <motion.button
                      key={cell.index}
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => handleClaimHex(cell.index)}
                      className="flex h-14 items-center justify-center rounded-xl border border-white/20 text-xs font-black text-white shadow"
                      style={{ backgroundColor: color }}
                    >
                      #{cell.index + 1}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
