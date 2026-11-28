"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator,
  Code2,
  Languages,
  QrCode,
  KeyRound,
  Swords,
  Shield,
  Trophy,
  Sparkles,
  Users,
  Crown,
  Flame,
  GraduationCap,
  Gamepad2,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { MathBlock } from "@/components/content/MathBlock";
import { FloatingParticles } from "@/components/ui/FloatingParticles";

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.4, ease: "easeOut" as const },
  }),
};

export default function HomeLobbyPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [pinInput, setPinInput] = useState("");
  const [pinNotice, setPinNotice] = useState(false);

  const handleJoinArena = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinInput.trim();
    if (clean.length >= 4) {
      router.push(`/live/${encodeURIComponent(clean)}`);
      return;
    }
    setPinNotice(true);
    setTimeout(() => setPinNotice(false), 3500);
  };

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <motion.div
              whileHover={{ rotate: [-4, 6, 0], scale: 1.06 }}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-cyan-400 shadow-lg shadow-indigo-500/30"
            >
              <Gamepad2 className="h-6 w-6 text-white" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-white">
                  Edu<span className="text-arena-accent">Arena</span>
                </span>
                <span className="hidden rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 sm:inline-block">
                  {t("gradesLabel")}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-400">{t("brandTagline")}</p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-14 px-4 pt-10 sm:px-6">
        {/* Hero Game Lobby */}
        <motion.section
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45 }}
          className="relative overflow-hidden rounded-3xl border border-arena-border bg-gradient-to-br from-arena-card via-[#192242] to-[#121936] p-6 shadow-2xl sm:p-10"
        >
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <motion.div
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ duration: 2.5, repeat: Infinity }}
                className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300"
              >
                <Flame className="h-4 w-4 text-amber-400" />
                <span>{t("statusReady")} • UZ / RU / EN</span>
              </motion.div>

              <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
                {t("heroTitle")}
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {t("heroSubtitle")}
              </p>

              <div className="flex flex-wrap gap-4 pt-1">
                <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.96, y: 2 }}>
                  <Link
                    href="/login/student"
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500 px-6 py-4 text-sm font-black text-white shadow-game transition-all hover:brightness-110"
                  >
                    <QrCode className="h-5 w-5" />
                    {t("studentLoginBtn")}
                  </Link>
                </motion.div>

                <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.96, y: 2 }}>
                  <Link
                    href="/login/teacher"
                    className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-arena-border bg-white/5 px-6 py-3.5 text-sm font-extrabold text-white shadow-game-sm transition hover:border-arena-gold/50 hover:bg-white/10"
                  >
                    <GraduationCap className="h-5 w-5 text-arena-gold" />
                    {t("teacherStudioBtn")}
                  </Link>
                </motion.div>
              </div>
            </div>

            {/* Live PIN Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="rounded-3xl border border-indigo-400/40 bg-arena-bg/90 p-6 shadow-xl lg:col-span-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-arena-accent">
                  <Zap className="h-4 w-4 text-amber-400" />
                  {t("enterArenaPin")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                  LIVE
                </span>
              </div>

              <form onSubmit={handleJoinArena} className="space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="482 910"
                  className="w-full rounded-2xl border-2 border-arena-border bg-arena-card px-4 py-4 text-center text-2xl font-black tracking-[0.28em] text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                />
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97, y: 2 }}
                  type="submit"
                  className="w-full rounded-2xl bg-arena-emerald py-3.5 text-base font-black text-slate-950 shadow-game-sm transition hover:brightness-110"
                >
                  {t("joinLiveBtn")} →
                </motion.button>
              </form>

              <AnimatePresence>
                {pinNotice && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200"
                  >
                    {t("pinComingSoon")}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-5 space-y-2 border-t border-arena-border pt-4">
                <p className="text-xs font-semibold text-slate-400">{t("sampleMathPreview")}</p>
                <MathBlock formula="\frac{3}{4} + \frac{5}{8} = \frac{11}{8} = 1\frac{3}{8}" />
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* 3 Initial Subject Worlds */}
        <section className="space-y-5">
          <h2 className="text-2xl font-black text-white">{t("subjectsTitle")}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Calculator,
                title: t("subjectMath"),
                desc: t("subjectMathDesc"),
                border: "border-indigo-500/35",
                bgIcon: "bg-indigo-500/20 text-indigo-300",
                glow: "hover:shadow-indigo-500/20",
              },
              {
                icon: Code2,
                title: t("subjectInfo"),
                desc: t("subjectInfoDesc"),
                border: "border-cyan-500/35",
                bgIcon: "bg-cyan-500/20 text-cyan-300",
                glow: "hover:shadow-cyan-500/20",
              },
              {
                icon: Languages,
                title: t("subjectLang"),
                desc: t("subjectLangDesc"),
                border: "border-amber-500/35",
                bgIcon: "bg-amber-500/20 text-amber-300",
                glow: "hover:shadow-amber-500/20",
              },
            ].map((item, idx) => (
              <motion.div
                key={item.title}
                custom={idx}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                variants={cardVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                className={`rounded-3xl border ${item.border} bg-arena-card p-6 shadow-lg transition-shadow ${item.glow}`}
              >
                <div className={`mb-4 inline-flex rounded-2xl p-3.5 ${item.bgIcon}`}>
                  <item.icon className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-extrabold text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-300">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Frictionless Student Login Section */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="rounded-3xl border border-arena-border bg-arena-card/75 p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-black text-white">{t("loginSolutionsTitle")}</h2>
              <p className="mt-1 text-sm text-emerald-300">✓ {t("loginTeacherControl")}</p>
            </div>
            <Link
              href="/login/student"
              className="inline-flex items-center gap-2 self-start rounded-2xl bg-emerald-500/20 px-4 py-2.5 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-500/30"
            >
              <QrCode className="h-4 w-4" />
              {t("studentLoginBtn")} →
            </Link>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <motion.div
              whileHover={{ scale: 1.02 }}
              className="flex items-start gap-4 rounded-2xl border border-arena-border bg-arena-bg/75 p-5"
            >
              <div className="rounded-2xl bg-emerald-500/20 p-3 text-emerald-300">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-white">{t("loginQrTitle")}</h3>
                <p className="mt-1 text-sm text-slate-300">{t("loginQrDesc")}</p>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              className="flex items-start gap-4 rounded-2xl border border-arena-border bg-arena-bg/75 p-5"
            >
              <div className="rounded-2xl bg-amber-500/20 p-3 text-amber-300">
                <KeyRound className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-white">{t("loginPinTitle")}</h3>
                <p className="mt-1 text-sm text-slate-300">{t("loginPinDesc")}</p>
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* Competitive Arena Modes */}
        <section className="space-y-5">
          <h2 className="text-2xl font-black text-white">{t("gamesArenaTitle")}</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                badge: t("mode1v1Badge"),
                badgeColor: "bg-rose-500/20 text-rose-300",
                border: "border-rose-500/30",
                Icon: Swords,
                title: t("gameTugTitle"),
                desc: t("gameTugDesc"),
                span: "",
              },
              {
                badge: t("mode1v1Badge"),
                badgeColor: "bg-cyan-500/20 text-cyan-300",
                border: "border-cyan-500/30",
                Icon: Swords,
                title: t("gameBuilderTitle"),
                desc: t("gameBuilderDesc"),
                span: "",
              },
              {
                badge: t("mode1v1Badge"),
                badgeColor: "bg-purple-500/20 text-purple-300",
                border: "border-purple-500/30",
                Icon: Shield,
                title: t("gameGhostTitle"),
                desc: t("gameGhostDesc"),
                span: "",
              },
              {
                badge: t("modeTeamBadge"),
                badgeColor: "bg-emerald-500/20 text-emerald-300",
                border: "border-emerald-500/30",
                Icon: Users,
                title: t("gameHexTitle"),
                desc: t("gameHexDesc"),
                span: "lg:col-span-2",
              },
              {
                badge: t("modeTeamBadge"),
                badgeColor: "bg-amber-500/20 text-amber-300",
                border: "border-amber-500/30",
                Icon: Trophy,
                title: t("gameTreasureTitle"),
                desc: t("gameTreasureDesc"),
                span: "",
              },
            ].map((game, idx) => (
              <motion.div
                key={game.title}
                custom={idx}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.15 }}
                variants={cardVariants}
                whileHover={{ y: -4 }}
                className={`rounded-3xl border ${game.border} bg-arena-card p-6 ${game.span}`}
              >
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${game.badgeColor}`}
                >
                  <game.Icon className="h-3.5 w-3.5" /> {game.badge}
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-white">{game.title}</h3>
                <p className="mt-1.5 text-sm text-slate-300">{game.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Gamification & Teacher AI Strip */}
        <section className="grid gap-5 md:grid-cols-3">
          {[
            {
              Icon: Crown,
              color: "text-arena-gold",
              title: t("clanCardTitle"),
              desc: t("clanCardDesc"),
            },
            {
              Icon: Trophy,
              color: "text-arena-accent",
              title: t("passCardTitle"),
              desc: t("passCardDesc"),
            },
            {
              Icon: Sparkles,
              color: "text-indigo-400",
              title: t("teacherAiTitle"),
              desc: t("teacherAiDesc"),
            },
          ].map((item, idx) => (
            <motion.div
              key={item.title}
              custom={idx}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={cardVariants}
              whileHover={{ y: -4 }}
              className="rounded-3xl border border-arena-border bg-arena-card p-6"
            >
              <item.Icon className={`h-7 w-7 ${item.color}`} />
              <h3 className="mt-3 font-extrabold text-white">{item.title}</h3>
              <p className="mt-1.5 text-sm text-slate-300">{item.desc}</p>
            </motion.div>
          ))}
        </section>
      </main>
    </div>
  );
}
