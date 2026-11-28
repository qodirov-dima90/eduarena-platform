"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator,
  Code2,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Languages,
  LogOut,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import type { AuthUserSummary } from "@/types/auth-api";

interface ClassroomBrief {
  id: string;
  name: string;
  gradeLevel: number;
  joinCode: string;
  clanTrophies: number;
  bannerColor: string;
}

const AVATAR_EMOJI: Record<string, string> = {
  cyber_fox: "🦊",
  astro_cat: "🐱",
  robo_owl: "🦉",
  pixel_lion: "🦁",
};

export default function StudentLobbyPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [classrooms, setClassrooms] = useState<ClassroomBrief[]>([]);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (!active) return;
        if (!data.authenticated || !data.user || data.user.role !== "STUDENT") {
          router.replace("/login/student");
          return;
        }
        setUser(data.user);
        setClassrooms(data.classrooms || []);
      } catch {
        if (active) router.replace("/login/student");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
          className="mr-3 h-7 w-7 rounded-full border-4 border-arena-accent border-t-transparent"
        />
        <span className="text-base font-extrabold text-white">{t("loadingLobby")}</span>
      </div>
    );
  }

  const mainClan = classrooms[0];
  const passTier = Math.min(30, Math.floor(user.xp / 100) + 1);
  const passPercent = user.xp % 100;

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-2xl border border-arena-accent/50 bg-arena-card px-5 py-3 text-sm font-extrabold text-white shadow-2xl"
          >
            ✨ {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Player Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 shadow-md">
              <Gamepad2 className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-black text-white">
              Edu<span className="text-arena-accent">Arena</span>
            </span>
          </Link>

          {/* Live Stats Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-500/15 px-3 py-1.5 text-xs font-black text-orange-300">
              <Flame className="h-4 w-4 text-orange-400" />
              <span>{user.streakDays}</span>
              <span className="hidden sm:inline">{t("streakLabel")}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-300">
              <Coins className="h-4 w-4 text-amber-400" />
              <span>{user.coins}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-black text-indigo-200">
              <Zap className="h-4 w-4 text-cyan-400" />
              <span>{user.xp} XP</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-black text-emerald-300">
              <Trophy className="h-4 w-4 text-emerald-400" />
              <span>{user.trophies}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/student/rewards"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2 text-xs font-black text-slate-950 shadow-game-sm transition hover:brightness-110"
            >
              <Crown className="h-4 w-4" />
              <span>{t("rewardsHubBtn")}</span>
            </Link>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-extrabold text-rose-300 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t("logoutBtn")}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        {/* Player Profile + Clan + Bilim Pass */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Player Card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-4 rounded-3xl border border-indigo-500/35 bg-gradient-to-br from-arena-card to-[#1a2447] p-6 shadow-xl lg:col-span-5"
          >
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border-2 border-arena-gold/60 bg-indigo-500/20 text-4xl shadow-lg"
            >
              {AVATAR_EMOJI[user.avatarConfig.character] || "🦊"}
            </motion.div>
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                <Crown className="h-3.5 w-3.5" />
                {user.leagueTier} {t("leagueLabel")}
              </div>
              <h1 className="truncate text-2xl font-black text-white">{user.fullName}</h1>
              <p className="text-xs font-semibold text-slate-300">
                {user.schoolName} • {user.gradeLevel ? `${user.gradeLevel}-${t("gradeSuffix")}` : ""}
              </p>
            </div>
          </motion.div>

          {/* Class Clan Card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="flex flex-col justify-between rounded-3xl border border-emerald-500/30 bg-arena-card p-6 lg:col-span-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                {t("myClanTitle")}
              </span>
              <Users className="h-5 w-5 text-emerald-400" />
            </div>
            <div className="my-2">
              <p className="text-3xl font-black text-white">{mainClan ? mainClan.name : "—"}</p>
              <p className="text-xs font-bold text-slate-400">
                {mainClan ? `${t("clanTrophiesLabel")}: 🏆 ${mainClan.clanTrophies}` : ""}
              </p>
            </div>
          </motion.div>

          {/* Quarterly Bilim Pass */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14 }}
            className="flex flex-col justify-between rounded-3xl border border-cyan-500/30 bg-arena-card p-6 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-arena-accent">
                {t("bilimPassTitle")}
              </span>
              <span className="rounded-lg bg-cyan-500/20 px-2.5 py-0.5 text-xs font-black text-cyan-200">
                {t("tierLabel")} {passTier} / 30
              </span>
            </div>
            <div className="my-3 space-y-2">
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-arena-bg">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(10, passPercent)}%` }}
                  transition={{ duration: 0.8 }}
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400"
                />
              </div>
              <p className="text-xs font-semibold text-slate-400">
                {t("nextRewardHint")}: {100 - passPercent} XP
              </p>
            </div>
          </motion.div>
        </div>

        {/* Daily Quest Banner */}
        <motion.section
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-arena-card p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">{t("dailyChallengeTitle")}</h2>
              <p className="text-sm text-slate-300">{t("dailyChallengeDesc")}</p>
            </div>
          </div>
          <motion.div
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
          >
            <Link
              href="/student/lessons"
              className="inline-block rounded-2xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 shadow-game-sm"
            >
              {t("startDailyBtn")} →
            </Link>
          </motion.div>
        </motion.section>

        {/* Subject Worlds */}
        <section className="space-y-4">
          <h2 className="text-2xl font-black text-white">{t("subjectsTitle")}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                code: "math",
                Icon: Calculator,
                title: t("subjectMath"),
                desc: t("subjectMathDesc"),
                border: "border-indigo-500/40",
                btn: "bg-indigo-500",
                iconBg: "bg-indigo-500/20 text-indigo-300",
              },
              {
                code: "informatics",
                Icon: Code2,
                title: t("subjectInfo"),
                desc: t("subjectInfoDesc"),
                border: "border-cyan-500/40",
                btn: "bg-cyan-500 text-slate-950",
                iconBg: "bg-cyan-500/20 text-cyan-300",
              },
              {
                code: "foreign_lang",
                Icon: Languages,
                title: t("subjectLang"),
                desc: t("subjectLangDesc"),
                border: "border-amber-500/40",
                btn: "bg-amber-400 text-slate-950",
                iconBg: "bg-amber-500/20 text-amber-300",
              },
            ].map((subj) => (
              <motion.div
                key={subj.title}
                whileHover={{ y: -5 }}
                className={`flex flex-col justify-between rounded-3xl border ${subj.border} bg-arena-card p-6 shadow-lg`}
              >
                <div>
                  <div className={`mb-4 inline-flex rounded-2xl p-3.5 ${subj.iconBg}`}>
                    <subj.Icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-xl font-black text-white">{subj.title}</h3>
                  <p className="mt-2 text-sm text-slate-300">{subj.desc}</p>
                </div>
                <Link
                  href={`/student/lessons?subject=${subj.code}`}
                  className={`mt-5 block w-full rounded-2xl py-3 text-center text-sm font-black text-white shadow-game-sm transition hover:brightness-110 ${subj.btn}`}
                >
                  {t("enterSubjectBtn")} →
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Battle Arena Cards */}
        <section className="space-y-4">
          <h2 className="text-2xl font-black text-white">{t("gamesArenaTitle")}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                Icon: Swords,
                badge: t("mode1v1Badge"),
                title: t("gameTugTitle"),
                desc: t("gameTugDesc"),
                border: "border-rose-500/35",
              },
              {
                Icon: Shield,
                badge: t("mode1v1Badge"),
                title: t("gameGhostTitle"),
                desc: t("gameGhostDesc"),
                border: "border-purple-500/35",
              },
              {
                Icon: Trophy,
                badge: t("modeTeamBadge"),
                title: t("gameHexTitle"),
                desc: t("gameHexDesc"),
                border: "border-emerald-500/35",
              },
            ].map((arena) => (
              <motion.div
                key={arena.title}
                whileHover={{ y: -4 }}
                className={`flex flex-col justify-between rounded-3xl border ${arena.border} bg-arena-card p-6`}
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                    <arena.Icon className="h-3.5 w-3.5 text-arena-gold" />
                    {arena.badge}
                  </span>
                  <h3 className="mt-3 text-lg font-black text-white">{arena.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-300">{arena.desc}</p>
                </div>
                <Link
                  href="/student/games"
                  className="mt-5 block w-full rounded-2xl border border-arena-border bg-white/5 py-2.5 text-center text-sm font-black text-white transition hover:bg-arena-primary"
                >
                  {t("playDuelBtn")} →
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
