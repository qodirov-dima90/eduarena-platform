"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Flame,
  RotateCcw,
  Timer,
  Volume2,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { GameResultModal } from "@/components/games/GameResultModal";
import type { CompleteGameResponse, LessonPlayPack } from "@/types/game-api";

interface TokenChip {
  uid: string;
  text: string;
}

function shuffleChips(tokens: string[]): TokenChip[] {
  const chips = tokens.map((text, idx) => ({ uid: `${idx}_${text}`, text }));
  for (let i = chips.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chips[i], chips[j]] = [chips[j], chips[i]];
  }
  return chips;
}

export default function SpeedBuilderGamePage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [lessonId, setLessonId] = useState("");
  const [loading, setLoading] = useState(true);
  const [pack, setPack] = useState<LessonPlayPack | null>(null);

  const [taskIdx, setTaskIdx] = useState(0);
  const [pool, setPool] = useState<TokenChip[]>([]);
  const [tray, setTray] = useState<TokenChip[]>([]);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState<CompleteGameResponse | null>(null);

  const loadTask = useCallback((p: LessonPlayPack, idx: number) => {
    const task = p.speedSequences[idx];
    if (!task) return;
    setPool(shuffleChips(task.tokens));
    setTray([]);
    setFeedback(null);
  }, []);

  const initRound = useCallback(
    (p: LessonPlayPack) => {
      setTaskIdx(0);
      setScore(0);
      setCombo(0);
      setMistakes(0);
      setElapsedSec(0);
      setResult(null);
      loadTask(p, 0);
    },
    [loadTask]
  );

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

  useEffect(() => {
    if (loading || result || !pack) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [loading, result, pack]);

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = pack?.language === "ru" ? "ru-RU" : "en-US";
    window.speechSynthesis.speak(utter);
  };

  const handlePickFromPool = (chip: TokenChip) => {
    if (feedback === "correct") return;
    setPool((prev) => prev.filter((c) => c.uid !== chip.uid));
    setTray((prev) => [...prev, chip]);
    setFeedback(null);
  };

  const handleReturnToPool = (chip: TokenChip) => {
    if (feedback === "correct") return;
    setTray((prev) => prev.filter((c) => c.uid !== chip.uid));
    setPool((prev) => [...prev, chip]);
    setFeedback(null);
  };

  const handleClearTray = () => {
    if (!pack) return;
    loadTask(pack, taskIdx);
  };

  const handleCheckOrder = async () => {
    if (!pack) return;
    const currentTask = pack.speedSequences[taskIdx];
    const assembled = tray.map((c) => c.text).join(" ");
    const target = currentTask.tokens.join(" ");

    if (assembled === target) {
      const nextCombo = combo + 1;
      const nextScore = score + currentTask.points + (nextCombo >= 3 ? 50 : 0);
      setCombo(nextCombo);
      setScore(nextScore);
      setFeedback("correct");

      window.setTimeout(async () => {
        if (taskIdx + 1 < pack.speedSequences.length) {
          const nextIdx = taskIdx + 1;
          setTaskIdx(nextIdx);
          loadTask(pack, nextIdx);
        } else {
          const res = await fetch("/api/student/games/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lessonId,
              mode: "SOLO_SPEED_BUILDER",
              score: nextScore,
              correctCount: pack.speedSequences.length,
              wrongCount: mistakes,
              totalQuestions: pack.speedSequences.length + mistakes,
            }),
          });
          const data: CompleteGameResponse = await res.json();
          if (data.ok) setResult(data);
        }
      }, 650);
    } else {
      setCombo(0);
      setMistakes((m) => m + 1);
      setFeedback("wrong");
    }
  };

  if (loading || !pack) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  const currentTask = pack.speedSequences[taskIdx];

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

      <main className="relative z-10 mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        {result ? (
          <GameResultModal
            result={result}
            score={score}
            lessonId={lessonId}
            onPlayAgain={() => initRound(pack)}
          />
        ) : (
          <div className="space-y-6 rounded-3xl border border-cyan-500/35 bg-arena-card p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-xl bg-cyan-500/20 px-3 py-1 text-xs font-black text-cyan-300">
                {t("taskLabel")} {taskIdx + 1} / {pack.speedSequences.length}
              </span>
              {currentTask.audioText && (
                <button
                  type="button"
                  onClick={() => speakText(currentTask.audioText!)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950"
                >
                  <Volume2 className="h-4 w-4" />
                  {t("listenAudioBtn")}
                </button>
              )}
            </div>

            <h1 className="text-xl font-black text-white sm:text-2xl">{currentTask.prompt}</h1>

            {/* Assembly Tray */}
            <div
              className={`min-h-[84px] rounded-2xl border-2 p-4 transition ${
                feedback === "correct"
                  ? "border-emerald-400 bg-emerald-500/15"
                  : feedback === "wrong"
                  ? "border-rose-400 bg-rose-500/15"
                  : "border-dashed border-arena-border bg-arena-bg/80"
              }`}
            >
              <div className="flex flex-wrap gap-2.5">
                {tray.map((chip) => (
                  <motion.button
                    key={chip.uid}
                    layout
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={() => handleReturnToPool(chip)}
                    className="rounded-xl bg-indigo-500 px-4 py-2 font-mono text-sm font-black text-white shadow-game-sm"
                  >
                    {chip.text}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Token Pool */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              {pool.map((chip) => (
                <motion.button
                  key={chip.uid}
                  layout
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => handlePickFromPool(chip)}
                  className="rounded-xl border-2 border-arena-border bg-arena-bg px-4 py-2 font-mono text-sm font-black text-cyan-200 shadow-game-sm hover:border-cyan-400"
                >
                  {chip.text}
                </motion.button>
              ))}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3 pt-4">
              <button
                type="button"
                onClick={handleClearTray}
                className="inline-flex items-center gap-2 rounded-2xl border border-arena-border bg-white/5 px-5 py-3 text-sm font-black text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                {t("clearOrderBtn")}
              </button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                disabled={tray.length === 0}
                onClick={handleCheckOrder}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3 text-sm font-black text-slate-950 shadow-game-sm disabled:opacity-45"
              >
                <Check className="h-4 w-4" />
                {t("checkOrderBtn")}
              </motion.button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
