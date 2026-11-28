"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Crown,
  Flame,
  Map as MapIcon,
  Play,
  Square,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { getArenaSocket } from "@/lib/socket-client";
import type {
  LiveArenaFeedEvent,
  LiveArenaSnapshot,
  LiveSessionGradeRow,
} from "@/types/live-arena-api";

export default function TeacherLiveHostPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const params = useParams<{ pin: string }>();
  const pinCode = params?.pin || "";

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<LiveArenaSnapshot | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [grades, setGrades] = useState<LiveSessionGradeRow[] | null>(null);
  const [finalizing, setFinalizing] = useState(false);

  const finalizeAndGrade = useCallback(async () => {
    if (!pinCode || finalizing || grades) return;
    setFinalizing(true);
    try {
      const res = await fetch(`/api/teacher/live/${encodeURIComponent(pinCode)}/finalize`, {
        method: "POST",
      });
      if (res.status === 401) {
        router.replace("/login/teacher");
        return;
      }
      const data = await res.json();
      if (data.ok && Array.isArray(data.grades)) {
        setGrades(data.grades);
      }
    } finally {
      setFinalizing(false);
    }
  }, [pinCode, finalizing, grades, router]);

  useEffect(() => {
    if (!pinCode) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/live/${encodeURIComponent(pinCode)}`);
        const data = await res.json();
        if (active && data.ok && data.session) {
          setSnapshot(data.session);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    const socket = getArenaSocket();
    socket.emit("live:host_join", { pinCode });

    const onState = (next: LiveArenaSnapshot) => {
      setSnapshot(next);
    };
    socket.on("live:state", onState);

    return () => {
      active = false;
      socket.off("live:state", onState);
    };
  }, [pinCode]);

  // Countdown ticker
  useEffect(() => {
    if (!snapshot || snapshot.status !== "ACTIVE" || !snapshot.endsAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((snapshot.endsAt! - Date.now()) / 1000));
      setRemainingSec(left);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [snapshot]);

  // Auto-finalize when timer finishes
  useEffect(() => {
    if (snapshot?.status === "FINISHED" && !grades && !finalizing) {
      finalizeAndGrade();
    }
  }, [snapshot?.status, grades, finalizing, finalizeAndGrade]);

  const handleStartGame = () => {
    if (!snapshot) return;
    getArenaSocket().emit("live:host_start", {
      pinCode: snapshot.pinCode,
      durationSec: snapshot.durationSec,
    });
  };

  const handleFinishGame = () => {
    if (!snapshot) return;
    getArenaSocket().emit("live:host_finish", { pinCode: snapshot.pinCode });
    finalizeAndGrade();
  };

  const getEventText = (ev: LiveArenaFeedEvent) => {
    if (locale === "ru") return ev.messageRu;
    if (locale === "en") return ev.messageEn;
    return ev.messageUz;
  };

  if (loading || !snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  const teamEntries = Object.keys(snapshot.teamNames);
  const topPlayers = snapshot.players.slice(0, 10);

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/teacher"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToTeacherBtn")}
            </Link>
            <div>
              <h1 className="text-base font-black text-white sm:text-lg">{snapshot.lessonTitle}</h1>
              <p className="text-xs font-bold text-arena-accent">
                {snapshot.mode} • PIN: {snapshot.pinCode}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {snapshot.status === "ACTIVE" && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/40 bg-amber-400/15 px-4 py-2 text-sm font-black text-amber-300">
                <Timer className="h-4 w-4" />
                {Math.floor(remainingSec / 60)}:
                {String(remainingSec % 60).padStart(2, "0")}
              </div>
            )}
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        {/* 1. WAITING LOBBY (PROJECTOR PIN) */}
        {snapshot.status === "WAITING" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8 rounded-3xl border border-indigo-400/40 bg-arena-card p-8 text-center shadow-2xl"
          >
            <p className="text-sm font-bold text-slate-300">{t("liveJoinHint")}</p>
            <div className="mx-auto inline-block rounded-3xl border-2 border-arena-accent bg-arena-bg px-10 py-5 shadow-xl">
              <p className="font-mono text-5xl font-black tracking-[0.22em] text-arena-accent sm:text-6xl">
                {snapshot.pinCode}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500/20 px-4 py-2 text-sm font-black text-indigo-200">
                <Users className="h-4 w-4" />
                {t("liveJoinedPlayers")}: {snapshot.players.length}
              </span>

              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleStartGame}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-8 py-3.5 text-base font-black text-slate-950 shadow-game"
              >
                <Play className="h-5 w-5" />
                {t("liveStartBtn")}
              </motion.button>
            </div>

            {/* Player Bubbles */}
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {snapshot.players.map((p) => (
                <motion.div
                  key={p.userId}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-2 rounded-2xl border border-arena-border bg-arena-bg px-4 py-2 text-sm font-extrabold text-white"
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: snapshot.teamColors[p.teamKey] || "#6366F1" }}
                  />
                  {p.fullName}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* 2. ACTIVE PROJECTOR VIEW */}
        {snapshot.status === "ACTIVE" && (
          <div className="space-y-6">
            {/* Team Scoreboard & Finish Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-arena-border bg-arena-card p-5">
              <div className="flex flex-wrap gap-4">
                {teamEntries.map((tKey) => (
                  <div
                    key={tKey}
                    className="flex items-center gap-3 rounded-2xl border border-arena-border bg-arena-bg px-4 py-2.5"
                  >
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: snapshot.teamColors[tKey] }}
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-400">
                        {snapshot.teamNames[tKey]}
                      </p>
                      <p className="text-xl font-black text-white">
                        {snapshot.teamScores[tKey] || 0}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleFinishGame}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-500 px-5 py-3 text-xs font-black text-white shadow-game-sm hover:brightness-110"
              >
                <Square className="h-4 w-4" />
                {t("liveFinishBtn")}
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Top-10 Leaderboard (or 18-Hex Map for HEX_TURF_WAR) */}
              <div className="space-y-6 lg:col-span-7">
                {snapshot.mode === "HEX_TURF_WAR" && (
                  <section className="rounded-3xl border border-emerald-500/35 bg-arena-card p-6">
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-white">
                      <MapIcon className="h-5 w-5 text-emerald-400" />
                      {t("liveHexMapTitle")}
                    </h2>
                    <div className="grid grid-cols-6 gap-2.5">
                      {snapshot.hexMap.map((cell) => {
                        const color = cell.ownerTeam
                          ? snapshot.teamColors[cell.ownerTeam] || "#6366F1"
                          : "#1E293B";
                        return (
                          <motion.div
                            key={cell.index}
                            animate={{ scale: cell.ownerTeam ? [1, 1.06, 1] : 1 }}
                            className="flex h-16 flex-col items-center justify-center rounded-2xl border border-white/15 p-1 text-center shadow"
                            style={{ backgroundColor: color }}
                          >
                            <span className="text-xs font-black text-white">
                              #{cell.index + 1}
                            </span>
                            {cell.ownerName && (
                              <span className="max-w-full truncate text-[9px] font-bold text-white/90">
                                {cell.ownerName}
                              </span>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="rounded-3xl border border-arena-border bg-arena-card p-6">
                  <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-white">
                    <Trophy className="h-5 w-5 text-arena-gold" />
                    {t("liveLeaderboardTitle")}
                  </h2>
                  <div className="space-y-2.5">
                    {topPlayers.map((p, idx) => (
                      <div
                        key={p.userId}
                        className="flex items-center justify-between rounded-2xl border border-arena-border bg-arena-bg/80 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/20 text-xs font-black text-indigo-200">
                            {idx + 1}
                          </span>
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: snapshot.teamColors[p.teamKey] }}
                          />
                          <span className="font-extrabold text-white">{p.fullName}</span>
                          {p.streak >= 3 && (
                            <span className="inline-flex items-center gap-0.5 rounded-lg bg-orange-500/20 px-2 py-0.5 text-[10px] font-black text-orange-300">
                              <Flame className="h-3 w-3" /> x{p.streak}
                            </span>
                          )}
                        </div>
                        <span className="text-lg font-black text-arena-accent">{p.score}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right: Live Event Feed */}
              <section className="rounded-3xl border border-arena-border bg-arena-card p-6 lg:col-span-5">
                <h2 className="mb-4 text-lg font-black text-white">{t("liveFeedTitle")}</h2>
                <div className="space-y-2.5">
                  {snapshot.recentEvents.map((ev) => (
                    <motion.div
                      key={ev.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 rounded-2xl border border-arena-border bg-arena-bg/75 p-3 text-xs font-bold text-slate-200"
                    >
                      <span className="text-lg">{ev.icon}</span>
                      <span>{getEventText(ev)}</span>
                    </motion.div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* 3. FINISHED PODIUM + AUTOMATIC 5-POINT GRADING TABLE */}
        {snapshot.status === "FINISHED" && (
          <div className="space-y-8">
            {/* Podium */}
            <section className="rounded-3xl border border-amber-400/40 bg-arena-card p-8 text-center">
              <h2 className="text-2xl font-black text-white">{t("livePodiumTitle")}</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {topPlayers.slice(0, 3).map((p, idx) => (
                  <motion.div
                    key={p.userId}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.12 }}
                    className={`rounded-3xl border-2 p-5 ${
                      idx === 0
                        ? "border-amber-400 bg-amber-400/15"
                        : idx === 1
                        ? "border-slate-300/50 bg-slate-300/10"
                        : "border-orange-400/40 bg-orange-400/10"
                    }`}
                  >
                    <Crown
                      className={`mx-auto h-8 w-8 ${
                        idx === 0
                          ? "text-amber-400"
                          : idx === 1
                          ? "text-slate-300"
                          : "text-orange-400"
                      }`}
                    />
                    <p className="mt-2 text-xs font-black uppercase text-slate-400">
                      #{idx + 1}
                    </p>
                    <p className="mt-1 text-lg font-black text-white">{p.fullName}</p>
                    <p className="mt-1 text-2xl font-black text-arena-accent">{p.score}</p>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Automatic Grading Table */}
            <section className="overflow-hidden rounded-3xl border border-arena-border bg-arena-card">
              <div className="border-b border-arena-border px-6 py-4">
                <h2 className="text-lg font-black text-white">{t("liveGradingTitle")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-arena-bg/70 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-5 py-3">{t("colFullName")}</th>
                      <th className="px-5 py-3">{t("scoreLabel")}</th>
                      <th className="px-5 py-3">{t("colCorrectWrong")}</th>
                      <th className="px-5 py-3">{t("colAccuracy")}</th>
                      <th className="px-5 py-3">{t("colSuggestedGrade")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-arena-border/60">
                    {(grades || []).map((g) => (
                      <tr key={g.studentId} className="hover:bg-white/5">
                        <td className="px-5 py-3.5 font-extrabold text-white">{g.fullName}</td>
                        <td className="px-5 py-3.5 font-black text-arena-accent">{g.score}</td>
                        <td className="px-5 py-3.5 text-xs font-bold">
                          <span className="text-emerald-300">{g.correctCount}</span> /{" "}
                          <span className="text-rose-300">{g.wrongCount}</span>
                        </td>
                        <td className="px-5 py-3.5 font-bold text-slate-200">
                          {g.accuracyPercent}%
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-xl px-3 py-1 text-xs font-black ${
                              g.suggestedGrade === 5
                                ? "bg-emerald-500/20 text-emerald-300"
                                : g.suggestedGrade === 4
                                ? "bg-cyan-500/20 text-cyan-300"
                                : g.suggestedGrade === 3
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {g.suggestedGrade}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
