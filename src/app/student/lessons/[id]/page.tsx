"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  HelpCircle,
  Sparkles,
  Trophy,
  Unlock,
  Volume2,
  XCircle,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { MathBlock } from "@/components/content/MathBlock";
import type { CompleteTheoryResponse, StudentLessonDetail } from "@/types/lesson-api";

export default function SmartLessonPlayerPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const lessonId = params?.id;

  const [loading, setLoading] = useState(true);
  const [lesson, setLesson] = useState<StudentLessonDetail | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  // Checkpoint Quiz state per blockId
  const [passedCheckpoints, setPassedCheckpoints] = useState<Record<string, boolean>>({});
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [checkpointFeedback, setCheckpointFeedback] = useState<"correct" | "wrong" | null>(null);

  // Completion Reward State
  const [completing, setCompleting] = useState(false);
  const [rewardData, setRewardData] = useState<CompleteTheoryResponse | null>(null);

  useEffect(() => {
    if (!lessonId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/student/lessons/${lessonId}`);
        if (res.status === 401) {
          router.replace("/login/student");
          return;
        }
        const data = await res.json();
        if (active && data.ok && data.lesson) {
          setLesson(data.lesson);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [lessonId, router]);

  useEffect(() => {
    setSelectedOption(null);
    setCheckpointFeedback(null);
  }, [slideIdx]);

  const speakPhrase = (text: string, lang: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "ru" ? "ru-RU" : lang === "uz" ? "uz-UZ" : "en-US";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const handleCompleteLesson = async () => {
    if (!lessonId) return;
    setCompleting(true);
    try {
      const res = await fetch(`/api/student/lessons/${lessonId}/complete-theory`, {
        method: "POST",
      });
      const data: CompleteTheoryResponse = await res.json();
      if (data.ok) {
        setRewardData(data);
      }
    } finally {
      setCompleting(false);
    }
  };

  if (loading || !lesson) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  const blocks = lesson.blocks.length > 0 ? lesson.blocks : [
    {
      id: "fallback",
      type: "TEXT" as const,
      title: lesson.title,
      content: lesson.summary || lesson.title,
    },
  ];
  const currentBlock = blocks[slideIdx];
  const isLastSlide = slideIdx === blocks.length - 1;
  const isCheckpoint = currentBlock.type === "CHECKPOINT_QUIZ";
  const currentCheckpointPassed = !isCheckpoint || Boolean(passedCheckpoints[currentBlock.id]);

  const handleCheckAnswer = (optIdx: number) => {
    setSelectedOption(optIdx);
    const correctIdx = currentBlock.meta?.checkpointCorrectIndex ?? 0;
    if (optIdx === correctIdx) {
      setCheckpointFeedback("correct");
      setPassedCheckpoints((prev) => ({ ...prev, [currentBlock.id]: true }));
    } else {
      setCheckpointFeedback("wrong");
    }
  };

  // Celebratory Completion Screen
  if (rewardData) {
    return (
      <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
        <FloatingParticles />
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 w-full max-w-xl rounded-3xl border-2 border-emerald-400/50 bg-arena-card p-8 text-center shadow-2xl"
        >
          <motion.div
            animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 0.8 }}
            className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 shadow-xl"
          >
            <Unlock className="h-10 w-10" />
          </motion.div>

          <h1 className="text-2xl font-black text-white sm:text-3xl">
            {t("lessonCompletedTitle")}
          </h1>
          <p className="mt-2 text-sm text-slate-300">{t("lessonCompletedSubtitle")}</p>

          {!rewardData.rewardedNow && (
            <p className="mt-3 rounded-xl bg-indigo-500/15 px-3 py-2 text-xs font-bold text-indigo-200">
              {t("alreadyCompletedNote")}
            </p>
          )}

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-indigo-400/30 bg-arena-bg/80 p-4">
              <Zap className="mx-auto h-6 w-6 text-cyan-400" />
              <p className="mt-1 text-xl font-black text-white">+{rewardData.xpEarned}</p>
              <p className="text-[11px] font-bold text-slate-400">{t("earnedXpLabel")}</p>
            </div>
            <div className="rounded-2xl border border-amber-400/30 bg-arena-bg/80 p-4">
              <Coins className="mx-auto h-6 w-6 text-amber-400" />
              <p className="mt-1 text-xl font-black text-white">+{rewardData.coinsEarned}</p>
              <p className="text-[11px] font-bold text-slate-400">{t("earnedCoinsLabel")}</p>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-arena-bg/80 p-4">
              <Trophy className="mx-auto h-6 w-6 text-emerald-400" />
              <p className="mt-1 text-xl font-black text-white">+{rewardData.clanTrophiesEarned}</p>
              <p className="text-[11px] font-bold text-slate-400">{t("earnedClanLabel")}</p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href={`/student/games?lessonId=${lesson.id}`}
              className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500 py-3.5 text-sm font-black text-white shadow-game-sm transition hover:brightness-110"
            >
              🎮 {t("goToGamesArenaBtn")} →
            </Link>
            <Link
              href="/student/lessons"
              className="flex-1 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-sm font-black text-slate-950 shadow-game-sm"
            >
              {t("goToLessonsMapBtn")}
            </Link>
            <Link
              href="/student"
              className="flex-1 rounded-2xl border border-arena-border bg-white/5 py-3.5 text-sm font-black text-white hover:bg-white/10"
            >
              {t("backToLobbyBtn")}
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const progressPercent = Math.round(((slideIdx + 1) / blocks.length) * 100);

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/student/lessons"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4 text-arena-accent" />
            {t("goToLessonsMapBtn")}
          </Link>

          <div className="flex items-center gap-2 text-xs font-black text-arena-accent">
            <span>
              {t("slideLabel")} {slideIdx + 1} / {blocks.length}
            </span>
          </div>

          <LanguageSwitcher />
        </div>

        {/* Animated Progress Bar */}
        <div className="h-1.5 w-full bg-arena-card">
          <motion.div
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.3 }}
            className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400"
          />
        </div>
      </header>

      {/* Main Slide Container */}
      <main className="relative z-10 mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <div className="mb-4 text-center">
          <h1 className="text-xl font-black text-white sm:text-2xl">{lesson.title}</h1>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentBlock.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25 }}
            className="min-h-[340px] rounded-3xl border border-indigo-400/30 bg-arena-card/95 p-6 shadow-2xl sm:p-8"
          >
            {currentBlock.title && (
              <h2 className="mb-3 text-xl font-black text-arena-accent">{currentBlock.title}</h2>
            )}

            {currentBlock.content && currentBlock.type !== "CODE_SNIPPET" && (
              <p className="whitespace-pre-line text-base leading-relaxed text-slate-200">
                {currentBlock.content}
              </p>
            )}

            {/* MATH_FORMULA */}
            {currentBlock.type === "MATH_FORMULA" && currentBlock.meta?.formula && (
              <div className="mt-5">
                <MathBlock formula={currentBlock.meta.formula} />
              </div>
            )}

            {/* CODE_SNIPPET */}
            {currentBlock.type === "CODE_SNIPPET" && (
              <div className="mt-4 overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#070B16]">
                <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-2 text-xs font-black uppercase text-cyan-300">
                  <span>{currentBlock.meta?.codeLanguage || "python"}</span>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-cyan-100">
                  {currentBlock.content}
                </pre>
              </div>
            )}

            {/* VIDEO_EMBED */}
            {currentBlock.type === "VIDEO_EMBED" && currentBlock.meta?.mediaUrl && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-arena-border bg-black">
                <div className="aspect-video w-full">
                  <iframe
                    src={currentBlock.meta.mediaUrl}
                    title={currentBlock.title || "Video"}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>
            )}

            {/* SLIDES_LINK */}
            {currentBlock.type === "SLIDES_LINK" && currentBlock.meta?.mediaUrl && (
              <div className="mt-5 space-y-3">
                <div className="aspect-video w-full overflow-hidden rounded-2xl border border-arena-border bg-black">
                  <iframe
                    src={currentBlock.meta.mediaUrl}
                    title={currentBlock.title || "Slides"}
                    className="h-full w-full"
                    allowFullScreen
                  />
                </div>
                <a
                  href={currentBlock.meta.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-arena-border bg-arena-bg px-4 py-2 text-xs font-extrabold text-arena-accent hover:bg-white/10"
                >
                  <ExternalLink className="h-4 w-4" />
                  {t("openSlidesBtn")}
                </a>
              </div>
            )}

            {/* AUDIO_PHRASE */}
            {currentBlock.type === "AUDIO_PHRASE" && (
              <div className="mt-5 flex flex-col items-start gap-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-lg font-black text-amber-200">{currentBlock.content}</span>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => speakPhrase(currentBlock.content, lesson.language)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-game-sm"
                >
                  <Volume2 className="h-4 w-4" />
                  {t("listenAudioBtn")}
                </motion.button>
              </div>
            )}

            {/* CHECKPOINT_QUIZ */}
            {currentBlock.type === "CHECKPOINT_QUIZ" && (
              <div className="mt-5 space-y-4 rounded-2xl border border-emerald-500/30 bg-arena-bg/80 p-5">
                <div className="flex items-center gap-2 text-emerald-300">
                  <HelpCircle className="h-5 w-5" />
                  <span className="text-base font-black text-white">
                    {currentBlock.meta?.checkpointQuestion}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(currentBlock.meta?.checkpointOptions || []).map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrectOpt = idx === (currentBlock.meta?.checkpointCorrectIndex ?? 0);
                    let cls =
                      "border-arena-border bg-arena-card text-white hover:border-arena-accent";
                    if (isSelected && checkpointFeedback === "correct" && isCorrectOpt) {
                      cls = "border-emerald-400 bg-emerald-500/20 text-emerald-200";
                    } else if (isSelected && checkpointFeedback === "wrong") {
                      cls = "border-rose-400 bg-rose-500/20 text-rose-200";
                    }

                    return (
                      <motion.button
                        key={idx}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => handleCheckAnswer(idx)}
                        className={`rounded-2xl border-2 px-4 py-3 text-left text-sm font-extrabold transition ${cls}`}
                      >
                        {opt}
                      </motion.button>
                    );
                  })}
                </div>

                {checkpointFeedback === "correct" && (
                  <p className="flex items-center gap-2 text-xs font-black text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {t("checkpointCorrectMsg")}
                  </p>
                )}
                {checkpointFeedback === "wrong" && (
                  <p className="flex items-center gap-2 text-xs font-black text-rose-300">
                    <XCircle className="h-4 w-4" />
                    {t("checkpointWrongMsg")}
                  </p>
                )}
                {!currentCheckpointPassed && !checkpointFeedback && (
                  <p className="text-xs font-semibold text-amber-300">
                    {t("checkpointRequiredHint")}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Navigation */}
        <div className="mt-6 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-2 rounded-2xl border border-arena-border bg-arena-card px-5 py-3 text-sm font-black text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("prevSlideBtn")}
          </button>

          {!isLastSlide ? (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={!currentCheckpointPassed}
              onClick={() => setSlideIdx((i) => Math.min(blocks.length - 1, i + 1))}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-6 py-3 text-sm font-black text-white shadow-game-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("nextSlideBtn")}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={!currentCheckpointPassed || completing}
              onClick={handleCompleteLesson}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-3.5 text-sm font-black text-slate-950 shadow-game transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              {completing ? t("finishingLessonBtn") : t("finishLessonBtn")}
            </motion.button>
          )}
        </div>
      </main>
    </div>
  );
}
