"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Flame, Timer, Zap } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { GameResultModal } from "@/components/games/GameResultModal";
import type { CompleteGameResponse, LessonPlayPack, MatchPairCardItem } from "@/types/game-api";

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function SoloMatchGamePage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [lessonId, setLessonId] = useState("");
  const [loading, setLoading] = useState(true);
  const [pack, setPack] = useState<LessonPlayPack | null>(null);

  const [leftCards, setLeftCards] = useState<MatchPairCardItem[]>([]);
  const [rightCards, setRightCards] = useState<MatchPairCardItem[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState(false);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState<CompleteGameResponse | null>(null);

  const initRound = useCallback((p: LessonPlayPack) => {
    setLeftCards(shuffleArray(p.matchPairs));
    setRightCards(shuffleArray(p.matchPairs));
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedIds([]);
    setWrongFlash(false);
    setScore(0);
    setCombo(0);
    setMistakes(0);
    setElapsedSec(0);
    setResult(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("lessonId") || "";
    setLessonId(id);
    if (!id) {
      router.replace("/student/games");
      return;
    }

    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/student/games/play-pack?lessonId=${encodeURIComponent(id)}`);
        if (res.status === 401) {
          router.replace("/login/student");
          return;
        }
        const data = await res.json();
        if (res.status === 403 && data.redirectTo) {
          router.replace(data.redirectTo);
          return;
        }
        if (active && data.ok && data.pack) {
          setPack(data.pack);
          initRound(data.pack);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [initRound, router]);

  // Timer
  useEffect(() => {
    if (loading || result || !pack) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [loading, result, pack]);

  const finishGame = useCallback(
    async (finalScore: number, totalPairs: number, finalMistakes: number) => {
      if (!lessonId) return;
      const res = await fetch("/api/student/games/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          mode: "SOLO_MATCH",
          score: finalScore,
          correctCount: totalPairs,
          wrongCount: finalMistakes,
          totalQuestions: totalPairs + finalMistakes,
        }),
      });
      const data: CompleteGameResponse = await res.json();
      if (data.ok) {
        setResult(data);
      }
    },
    [lessonId]
  );

  // Match check whenever both sides are selected
  useEffect(() => {
    if (!selectedLeft || !selectedRight || !pack) return;

    if (selectedLeft === selectedRight) {
      const nextCombo = combo + 1;
      const gained = 100 + (nextCombo >= 3 ? 50 : 0);
      const nextScore = score + gained;
      const nextMatched = [...matchedIds, selectedLeft];

      setCombo(nextCombo);
      setScore(nextScore);
      setMatchedIds(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);

      if (nextMatched.length === pack.matchPairs.length) {
        finishGame(nextScore, pack.matchPairs.length, mistakes);
      }
    } else {
      setWrongFlash(true);
      setCombo(0);
      setMistakes((m) => m + 1);
      const timer = window.setTimeout(() => {
        setSelectedLeft(null);
        setSelectedRight(null);
        setWrongFlash(false);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [selectedLeft, selectedRight, pack, combo, score, matchedIds, mistakes, finishGame]);

  if (loading || !pack) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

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

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-black">
            <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/20 px-3 py-1.5 text-indigo-200">
              <Zap className="h-4 w-4 text-cyan-400" />
              {t("scoreLabel")}: {score}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-orange-500/20 px-3 py-1.5 text-orange-300">
              <Flame className="h-4 w-4" />
              {t("comboLabel")}: x{combo}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-slate-200">
              <Timer className="h-4 w-4 text-emerald-400" />
              {elapsedSec}s
            </span>
          </div>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        {result ? (
          <GameResultModal
            result={result}
            score={score}
            lessonId={lessonId}
            onPlayAgain={() => initRound(pack)}
          />
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-black text-white">{t("soloMatchTitle")}</h1>
              <p className="mt-1 text-xs font-bold text-slate-400">
                {pack.lessonTitle} • {matchedIds.length} / {pack.matchPairs.length}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Left Column */}
              <div className="space-y-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-indigo-300">
                  {t("matchLeftTitle")}
                </h2>
                {leftCards.map((card) => {
                  const isMatched = matchedIds.includes(card.pairId);
                  const isSelected = selectedLeft === card.pairId;
                  return (
                    <motion.button
                      key={`L_${card.pairId}`}
                      type="button"
                      disabled={isMatched}
                      whileHover={!isMatched ? { scale: 1.02 } : undefined}
                      whileTap={!isMatched ? { scale: 0.97 } : undefined}
                      onClick={() => setSelectedLeft(card.pairId)}
                      className={`flex w-full items-center justify-between rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${
                        isMatched
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 opacity-60"
                          : isSelected && wrongFlash
                          ? "border-rose-500 bg-rose-500/20 text-rose-200"
                          : isSelected
                          ? "border-arena-accent bg-indigo-500/25 text-white shadow-lg"
                          : "border-arena-border bg-arena-card text-white hover:border-indigo-400/50"
                      }`}
                    >
                      <span>{card.left}</span>
                      {isMatched && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    </motion.button>
                  );
                })}
              </div>

              {/* Right Column */}
              <div className="space-y-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-cyan-300">
                  {t("matchRightTitle")}
                </h2>
                {rightCards.map((card) => {
                  const isMatched = matchedIds.includes(card.pairId);
                  const isSelected = selectedRight === card.pairId;
                  return (
                    <motion.button
                      key={`R_${card.pairId}`}
                      type="button"
                      disabled={isMatched}
                      whileHover={!isMatched ? { scale: 1.02 } : undefined}
                      whileTap={!isMatched ? { scale: 0.97 } : undefined}
                      onClick={() => setSelectedRight(card.pairId)}
                      className={`flex w-full items-center justify-between rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${
                        isMatched
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 opacity-60"
                          : isSelected && wrongFlash
                          ? "border-rose-500 bg-rose-500/20 text-rose-200"
                          : isSelected
                          ? "border-arena-accent bg-cyan-500/25 text-white shadow-lg"
                          : "border-arena-border bg-arena-card text-white hover:border-cyan-400/50"
                      }`}
                    >
                      <span>{card.right}</span>
                      {isMatched && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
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
