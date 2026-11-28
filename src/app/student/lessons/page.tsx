"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Coins,
  Layers,
  Lock,
  Play,
  Sparkles,
  Unlock,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import type { StudentLessonCardItem, SubjectItem } from "@/types/lesson-api";

export default function StudentLessonsMapPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [lessons, setLessons] = useState<StudentLessonCardItem[]>([]);
  const [activeSubjectCode, setActiveSubjectCode] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const subj = params.get("subject") || "";
      if (subj) setActiveSubjectCode(subj);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [subjRes, lesRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/student/lessons"),
        ]);

        if (lesRes.status === 401) {
          router.replace("/login/student");
          return;
        }

        const [subjData, lesData] = await Promise.all([subjRes.json(), lesRes.json()]);
        if (!active) return;
        if (subjData.ok) setSubjects(subjData.subjects || []);
        if (lesData.ok) setLessons(lesData.lessons || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const getSubjectTitle = (s: SubjectItem) => {
    if (locale === "ru") return s.titleRu;
    if (locale === "en") return s.titleEn;
    return s.titleUz;
  };

  const visibleLessons = activeSubjectCode
    ? lessons.filter((l) => l.subject.code === activeSubjectCode)
    : lessons;

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToLobbyBtn")}
            </Link>
            <div>
              <h1 className="text-base font-black text-white sm:text-lg">{t("lessonsMapTitle")}</h1>
              <p className="hidden text-xs font-medium text-slate-400 sm:block">
                {t("lessonsMapSubtitle")}
              </p>
            </div>
          </div>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6">
        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubjectCode("")}
            className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
              activeSubjectCode === ""
                ? "bg-arena-primary text-white shadow"
                : "border border-arena-border bg-arena-card text-slate-300 hover:text-white"
            }`}
          >
            {t("allSubjectsFilter")}
          </button>
          {subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSubjectCode(s.code)}
              className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                activeSubjectCode === s.code
                  ? "bg-arena-primary text-white shadow"
                  : "border border-arena-border bg-arena-card text-slate-300 hover:text-white"
              }`}
            >
              {getSubjectTitle(s)}
            </button>
          ))}
        </div>

        {/* Lessons Grid */}
        {loading ? (
          <div className="py-12 text-center text-sm font-bold text-slate-400">
            {t("loadingLobby")}
          </div>
        ) : visibleLessons.length === 0 ? (
          <div className="rounded-3xl border border-arena-border bg-arena-card p-10 text-center text-sm font-bold text-slate-400">
            {t("noLessonsForSubject")}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleLessons.map((lesson, idx) => {
              const unlocked = lesson.progress.soloGamesUnlocked;
              return (
                <motion.div
                  key={lesson.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  whileHover={{ y: -5 }}
                  className="flex flex-col justify-between rounded-3xl border border-arena-border bg-arena-card p-6 shadow-xl"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-xl px-2.5 py-1 text-[11px] font-black text-white"
                        style={{ backgroundColor: lesson.subject.colorHex || "#6366F1" }}
                      >
                        {getSubjectTitle(lesson.subject)} • {lesson.gradeLevel}-{t("gradeSuffix")}
                      </span>

                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                          <Unlock className="h-3.5 w-3.5" />
                          {t("unlockedBadge")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                          <Lock className="h-3.5 w-3.5" />
                          {t("lockedGamesBadge")}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-lg font-black text-white">{lesson.title}</h2>
                    {lesson.summary && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-300">{lesson.summary}</p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2.5 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/15 px-2.5 py-1 text-indigo-300">
                        <Zap className="h-3.5 w-3.5 text-cyan-400" />+{lesson.xpReward} XP
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400/15 px-2.5 py-1 text-amber-300">
                        <Coins className="h-3.5 w-3.5" />+{lesson.coinReward}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-white/5 px-2.5 py-1 text-slate-300">
                        <Layers className="h-3.5 w-3.5 text-cyan-400" />
                        {lesson.blockCount} {t("blocksCountLabel")}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-white/5 px-2.5 py-1 text-slate-300">
                        <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                        {lesson.questionCount} {t("questionsCountLabel")}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/student/lessons/${lesson.id}`}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black shadow-game-sm transition hover:brightness-110 ${
                      unlocked
                        ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                        : "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white"
                    }`}
                  >
                    {unlocked ? <BookOpen className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {unlocked ? t("reviewLessonBtn") : t("startLessonBtn")}
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
