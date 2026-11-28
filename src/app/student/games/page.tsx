"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Blocks,
  Gamepad2,
  Ghost,
  Layers,
  Lock,
  Play,
  Shield,
  Swords,
  Trophy,
  Unlock,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import type { GameHubLessonItem, OpenDuelInviteItem } from "@/types/game-api";

interface RecentGameItem {
  id: string;
  mode: string;
  lessonTitle: string;
  score: number;
  accuracyPercent: number;
  suggestedGrade: number | null;
  playedAt: string;
}

export default function StudentGamesHubPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [lessons, setLessons] = useState<GameHubLessonItem[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [openInvites, setOpenInvites] = useState<OpenDuelInviteItem[]>([]);
  const [recentGames, setRecentGames] = useState<RecentGameItem[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/student/games/hub");
        if (res.status === 401) {
          router.replace("/login/student");
          return;
        }
        const data = await res.json();
        if (!active || !data.ok) return;

        const list: GameHubLessonItem[] = data.lessons || [];
        setLessons(list);
        setOpenInvites(data.openDuelInvites || []);
        setRecentGames(data.recentGames || []);

        const urlParams = new URLSearchParams(window.location.search);
        const paramLesson = urlParams.get("lessonId");
        if (paramLesson && list.some((l) => l.id === paramLesson)) {
          setSelectedLessonId(paramLesson);
        } else {
          const unlocked = list.find((l) => l.soloGamesUnlocked);
          setSelectedLessonId(unlocked?.id || list[0]?.id || "");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const getSubjectTitle = (l: GameHubLessonItem) => {
    if (locale === "ru") return l.subjectTitleRu;
    if (locale === "en") return l.subjectTitleEn;
    return l.subjectTitleUz;
  };

  const selectedLesson = lessons.find((l) => l.id === selectedLessonId);
  const isUnlocked = Boolean(selectedLesson?.soloGamesUnlocked);

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToLobbyBtn")}
            </Link>
            <div>
              <h1 className="text-base font-black text-white sm:text-lg">{t("gamesHubTitle")}</h1>
              <p className="hidden text-xs font-medium text-slate-400 sm:block">
                {t("gamesHubSubtitle")}
              </p>
            </div>
          </div>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        {loading ? (
          <div className="py-16 text-center text-sm font-bold text-slate-400">
            {t("loadingLobby")}
          </div>
        ) : (
          <>
            {/* Lesson Selector */}
            <section className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-arena-accent">
                {t("chooseLessonLabel")}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((l) => {
                  const active = l.id === selectedLessonId;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLessonId(l.id)}
                      className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition ${
                        active
                          ? "border-arena-accent bg-arena-card shadow-lg"
                          : "border-arena-border bg-arena-card/60 hover:border-indigo-400/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <span
                          className="inline-block rounded-lg px-2 py-0.5 text-[10px] font-black text-white"
                          style={{ backgroundColor: l.colorHex || "#6366F1" }}
                        >
                          {getSubjectTitle(l)} • {l.gradeLevel}-{t("gradeSuffix")}
                        </span>
                        <p className="mt-1.5 truncate text-sm font-black text-white">{l.title}</p>
                      </div>
                      {l.soloGamesUnlocked ? (
                        <Unlock className="h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <Lock className="h-5 w-5 shrink-0 text-amber-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Locked Warning if lesson not completed */}
            {selectedLesson && !isUnlocked && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-400/40 bg-amber-500/15 p-5">
                <div className="flex items-center gap-3">
                  <Lock className="h-6 w-6 text-amber-300" />
                  <p className="text-sm font-extrabold text-amber-200">
                    {t("lockedLessonWarn")} — {selectedLesson.title}
                  </p>
                </div>
                <Link
                  href={`/student/lessons/${selectedLesson.id}`}
                  className="rounded-2xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-game-sm"
                >
                  {t("startLessonBtn")} →
                </Link>
              </div>
            )}

            {/* 5 Game Modes Grid */}
            {selectedLesson && (
              <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {/* Solo #1: Juftlikni Top */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-3xl border border-indigo-500/40 bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="mb-3 inline-flex rounded-2xl bg-indigo-500/20 p-3 text-indigo-300">
                      <Layers className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-black text-white">{t("soloMatchTitle")}</h3>
                    <p className="mt-2 text-sm text-slate-300">{t("soloMatchDesc")}</p>
                  </div>
                  <Link
                    href={
                      isUnlocked
                        ? `/student/games/solo-match?lessonId=${selectedLesson.id}`
                        : `/student/lessons/${selectedLesson.id}`
                    }
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black shadow-game-sm ${
                      isUnlocked
                        ? "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white"
                        : "border border-arena-border bg-white/5 text-slate-400"
                    }`}
                  >
                    <Play className="h-4 w-4" />
                    {t("playNowBtn")}
                  </Link>
                </motion.div>

                {/* Solo #2: Chaqqon Konstruktor */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-3xl border border-cyan-500/40 bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="mb-3 inline-flex rounded-2xl bg-cyan-500/20 p-3 text-cyan-300">
                      <Blocks className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-black text-white">{t("speedBuilderTitle")}</h3>
                    <p className="mt-2 text-sm text-slate-300">{t("speedBuilderDesc")}</p>
                  </div>
                  <Link
                    href={
                      isUnlocked
                        ? `/student/games/speed-builder?lessonId=${selectedLesson.id}`
                        : `/student/lessons/${selectedLesson.id}`
                    }
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black shadow-game-sm ${
                      isUnlocked
                        ? "bg-cyan-500 text-slate-950"
                        : "border border-arena-border bg-white/5 text-slate-400"
                    }`}
                  >
                    <Play className="h-4 w-4" />
                    {t("playNowBtn")}
                  </Link>
                </motion.div>

                {/* 1v1 Arqon Tortish */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-3xl border border-rose-500/40 bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="mb-3 inline-flex rounded-2xl bg-rose-500/20 p-3 text-rose-300">
                      <Swords className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-black text-white">{t("gameTugTitle")}</h3>
                    <p className="mt-2 text-sm text-slate-300">{t("gameTugDesc")}</p>
                  </div>
                  <Link
                    href={`/student/games/duel?lessonId=${selectedLesson.id}&mode=TUG_OF_WAR_1V1`}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 py-3 text-sm font-black text-white shadow-game-sm"
                  >
                    <Swords className="h-4 w-4" />
                    {t("playDuelBtn")}
                  </Link>
                </motion.div>

                {/* 1v1 Kiber-Qalqon */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-3xl border border-emerald-500/40 bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="mb-3 inline-flex rounded-2xl bg-emerald-500/20 p-3 text-emerald-300">
                      <Shield className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-black text-white">{t("cyberShieldTitle")}</h3>
                    <p className="mt-2 text-sm text-slate-300">{t("cyberShieldDesc")}</p>
                  </div>
                  <Link
                    href={`/student/games/duel?lessonId=${selectedLesson.id}&mode=CYBER_SHIELD_1V1`}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-black text-slate-950 shadow-game-sm"
                  >
                    <Shield className="h-4 w-4" />
                    {t("playDuelBtn")}
                  </Link>
                </motion.div>

                {/* 24/7 Soya Dueli */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-3xl border border-purple-500/40 bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="mb-3 inline-flex rounded-2xl bg-purple-500/20 p-3 text-purple-300">
                      <Ghost className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-black text-white">{t("gameGhostTitle")}</h3>
                    <p className="mt-2 text-sm text-slate-300">{t("gameGhostDesc")}</p>
                  </div>
                  <Link
                    href={`/student/games/duel?lessonId=${selectedLesson.id}&mode=GHOST_DUEL`}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-purple-500 py-3 text-sm font-black text-white shadow-game-sm"
                  >
                    <Ghost className="h-4 w-4" />
                    {t("playDuelBtn")}
                  </Link>
                </motion.div>
              </section>
            )}

            {/* Open 1v1 Invites & Recent Results */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-3xl border border-arena-border bg-arena-card p-6">
                <h3 className="flex items-center gap-2 text-base font-black text-white">
                  <Gamepad2 className="h-5 w-5 text-arena-accent" />
                  {t("openDuelsTitle")}
                </h3>
                {openInvites.length === 0 ? (
                  <p className="mt-3 text-xs font-semibold text-slate-400">{t("noOpenDuels")}</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {openInvites.map((inv) => (
                      <div
                        key={inv.pinCode}
                        className="flex items-center justify-between rounded-2xl border border-arena-border bg-arena-bg/80 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-black text-white">{inv.hostName}</p>
                          <p className="text-xs text-slate-400">
                            {inv.lessonTitle} • PIN: {inv.pinCode}
                          </p>
                        </div>
                        <Link
                          href={`/student/games/duel?lessonId=${inv.lessonId}&mode=${inv.mode}&pin=${inv.pinCode}`}
                          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950"
                        >
                          {t("acceptDuelBtn")}
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-3xl border border-arena-border bg-arena-card p-6">
                <h3 className="flex items-center gap-2 text-base font-black text-white">
                  <Trophy className="h-5 w-5 text-arena-gold" />
                  {t("recentGamesTitle")}
                </h3>
                {recentGames.length === 0 ? (
                  <p className="mt-3 text-xs font-semibold text-slate-400">—</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {recentGames.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between rounded-2xl border border-arena-border bg-arena-bg/80 p-3.5 text-xs"
                      >
                        <div>
                          <p className="font-black text-white">{g.lessonTitle}</p>
                          <p className="text-slate-400">{g.mode}</p>
                        </div>
                        <div className="text-right font-black">
                          <p className="text-arena-accent">{g.score} pts</p>
                          <p className="text-emerald-300">{g.accuracyPercent}%</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
