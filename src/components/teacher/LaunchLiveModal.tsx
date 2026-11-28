"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { TeacherClassroomItem } from "@/types/auth-api";
import type { TeacherLessonSummary } from "@/types/lesson-api";
import type { LiveArenaMode } from "@/types/live-arena-api";

interface LaunchLiveModalProps {
  open: boolean;
  onClose: () => void;
  initialLessonId?: string;
}

export function LaunchLiveModal({
  open,
  onClose,
  initialLessonId,
}: LaunchLiveModalProps) {
  const { t } = useLanguage();
  const router = useRouter();

  const [lessons, setLessons] = useState<TeacherLessonSummary[]>([]);
  const [classrooms, setClassrooms] = useState<TeacherClassroomItem[]>([]);
  const [lessonId, setLessonId] = useState(initialLessonId || "");
  const [mode, setMode] = useState<LiveArenaMode>("TREASURE_HEIST");
  const [durationSec, setDurationSec] = useState(180);
  const [classroomId, setClassroomId] = useState("");
  const [rivalClassroomId, setRivalClassroomId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    (async () => {
      const [lesRes, clsRes] = await Promise.all([
        fetch("/api/teacher/lessons"),
        fetch("/api/teacher/classrooms"),
      ]);
      const [lesData, clsData] = await Promise.all([lesRes.json(), clsRes.json()]);
      if (!active) return;

      if (lesData.ok) {
        const list: TeacherLessonSummary[] = lesData.lessons || [];
        setLessons(list);
        if (!lessonId && list.length > 0) {
          setLessonId(initialLessonId || list[0].id);
        }
      }
      if (clsData.ok) {
        setClassrooms(clsData.classrooms || []);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, initialLessonId, lessonId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonId) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/live/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          mode,
          durationSec,
          classroomId: classroomId || null,
          rivalClassroomId: rivalClassroomId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Xona yaratishda xatolik");
        return;
      }
      onClose();
      router.push(data.hostUrl || `/teacher/live/${data.pinCode}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            className="w-full max-w-lg rounded-3xl border border-indigo-400/40 bg-arena-card p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-black text-white">
                  <Zap className="h-5 w-5 text-amber-400" />
                  {t("launchLiveTitle")}
                </h2>
                <p className="mt-1 text-xs text-slate-300">{t("launchLiveSubtitle")}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("lessonTitleLabel")}
                </label>
                <select
                  required
                  value={lessonId}
                  onChange={(e) => setLessonId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                >
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} ({l.questionCount} {t("questionsCountLabel")})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("liveModeLabel")}
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as LiveArenaMode)}
                  className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                >
                  <option value="TREASURE_HEIST">{t("liveModeTreasure")}</option>
                  <option value="HEX_TURF_WAR">{t("liveModeHex")}</option>
                  <option value="CLASSIC_QUIZ">{t("liveModeClassic")}</option>
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("liveTeamALabel")}
                  </label>
                  <select
                    value={classroomId}
                    onChange={(e) => setClassroomId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="">—</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("liveTeamBLabel")}
                  </label>
                  <select
                    value={rivalClassroomId}
                    onChange={(e) => setRivalClassroomId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="">—</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("liveDurationLabel")}
                </label>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {[120, 180, 300].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDurationSec(sec)}
                      className={`rounded-xl py-2 text-xs font-black transition ${
                        durationSec === sec
                          ? "bg-arena-primary text-white"
                          : "border border-arena-border bg-arena-bg text-slate-300"
                      }`}
                    >
                      {sec / 60} min
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !lessonId}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-sm font-black text-slate-950 shadow-game-sm disabled:opacity-50"
              >
                {createButtonLabel(submitting, t("createLiveRoomBtn"))}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function createButtonLabel(submitting: boolean, label: string) {
  return submitting ? "..." : `⚡ ${label}`;
}
