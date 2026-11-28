"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Award, Coins, RotateCcw, Trophy, Zap } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { CompleteGameResponse } from "@/types/game-api";

interface GameResultModalProps {
  result: CompleteGameResponse;
  score: number;
  onPlayAgain: () => void;
  lessonId: string;
}

export function GameResultModal({
  result,
  score,
  onPlayAgain,
  lessonId,
}: GameResultModalProps) {
  const { t } = useLanguage();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mx-auto w-full max-w-xl rounded-3xl border-2 border-arena-gold/50 bg-arena-card p-8 text-center shadow-2xl"
    >
      <motion.div
        animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 0.7 }}
        className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-xl"
      >
        <Trophy className="h-10 w-10" />
      </motion.div>

      <h1 className="text-2xl font-black text-white sm:text-3xl">{t("gameFinishedTitle")}</h1>

      <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs font-black">
        <span className="rounded-xl bg-indigo-500/20 px-3 py-1.5 text-indigo-200">
          {t("scoreLabel")}: {score}
        </span>
        <span className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-emerald-300">
          {t("accuracyLabel")}: {result.accuracyPercent}%
        </span>
        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400/20 px-3 py-1.5 text-amber-300">
          <Award className="h-3.5 w-3.5" />
          {t("suggestedGradeLabel")}: {result.recommendedGrade}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-indigo-400/30 bg-arena-bg/80 p-4">
          <Zap className="mx-auto h-6 w-6 text-cyan-400" />
          <p className="mt-1 text-xl font-black text-white">+{result.xpEarned}</p>
          <p className="text-[11px] font-bold text-slate-400">{t("earnedXpLabel")}</p>
        </div>
        <div className="rounded-2xl border border-amber-400/30 bg-arena-bg/80 p-4">
          <Coins className="mx-auto h-6 w-6 text-amber-400" />
          <p className="mt-1 text-xl font-black text-white">+{result.coinsEarned}</p>
          <p className="text-[11px] font-bold text-slate-400">{t("earnedCoinsLabel")}</p>
        </div>
        <div className="rounded-2xl border border-emerald-400/30 bg-arena-bg/80 p-4">
          <Trophy className="mx-auto h-6 w-6 text-emerald-400" />
          <p className="mt-1 text-xl font-black text-white">+{result.trophiesEarned}</p>
          <p className="text-[11px] font-bold text-slate-400">{t("trophiesLabel")}</p>
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onPlayAgain}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-sm font-black text-slate-950 shadow-game-sm"
        >
          <RotateCcw className="h-4 w-4" />
          {t("playAgainBtn")}
        </button>
        <Link
          href={`/student/games?lessonId=${lessonId}`}
          className="flex-1 rounded-2xl border border-arena-border bg-white/5 py-3.5 text-sm font-black text-white hover:bg-white/10"
        >
          {t("backToGamesHubBtn")}
        </Link>
      </div>
    </motion.div>
  );
}
