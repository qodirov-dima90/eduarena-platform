"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileEdit,
  FolderPlus,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { LaunchLiveModal } from "@/components/teacher/LaunchLiveModal";
import type { TeacherClassroomItem } from "@/types/auth-api";
import type { Locale } from "@/types/domain";
import type { SubjectItem, TeacherLessonSummary } from "@/types/lesson-api";

export default function TeacherLessonsListPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [classrooms, setClassrooms] = useState<TeacherClassroomItem[]>([]);
  const [lessons, setLessons] = useState<TeacherLessonSummary[]>([]);
  const [filterSubjectId, setFilterSubjectId] = useState<string>("");

  // New Lesson Form
  const [showNewLesson, setShowNewLesson] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [gradeLevel, setGradeLevel] = useState(5);
  const [lessonLang, setLessonLang] = useState<Locale>(locale);
  const [creatingLesson, setCreatingLesson] = useState(false);

  // New Subject Form
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [subjUz, setSubjUz] = useState("");
  const [subjRu, setSubjRu] = useState("");
  const [subjEn, setSubjEn] = useState("");
  const [creatingSubject, setCreatingSubject] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [subjRes, clsRes, lesRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/teacher/classrooms"),
          fetch("/api/teacher/lessons"),
        ]);

        if (clsRes.status === 401 || lesRes.status === 401) {
          router.replace("/login/teacher");
          return;
        }

        const [subjData, clsData, lesData] = await Promise.all([
          subjRes.json(),
          clsRes.json(),
          lesRes.json(),
        ]);

        if (!active) return;
        if (subjData.ok) {
          const list: SubjectItem[] = subjData.subjects || [];
          setSubjects(list);
          if (list.length > 0) setSubjectId(list[0].id);
        }
        if (clsData.ok) {
          setClassrooms(clsData.classrooms || []);
        }
        if (lesData.ok) {
          setLessons(lesData.lessons || []);
        }
      } catch {
        if (active) setErrorMsg("Ma'lumotlarni yuklashda xatolik");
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

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setCreatingLesson(true);
    try {
      const res = await fetch("/api/teacher/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          subjectId,
          classroomId: classroomId || null,
          gradeLevel,
          language: lessonLang,
          isPublished: false,
          blocks: [
            {
              id: `b_${Date.now()}`,
              type: "TEXT",
              title,
              content: summary || "",
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Dars yaratishda xatolik");
        return;
      }
      router.push(`/teacher/lessons/${data.lessonId}`);
    } finally {
      setCreatingLesson(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setCreatingSubject(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleUz: subjUz,
          titleRu: subjRu || subjUz,
          titleEn: subjEn || subjUz,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Fan yaratishda xatolik");
        return;
      }
      const created: SubjectItem = data.subject;
      setSubjects((prev) => {
        const exists = prev.some((s) => s.id === created.id);
        return exists ? prev : [...prev, created];
      });
      setSubjectId(created.id);
      setSubjUz("");
      setSubjRu("");
      setSubjEn("");
      setShowNewSubject(false);
    } finally {
      setCreatingSubject(false);
    }
  };

  const handleDeleteLesson = async (id: string) => {
    const res = await fetch(`/api/teacher/lessons/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLessons((prev) => prev.filter((l) => l.id !== id));
    }
  };

  const visibleLessons = filterSubjectId
    ? lessons.filter((l) => l.subject.id === filterSubjectId)
    : lessons;

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/teacher"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToTeacherBtn")}
            </Link>
            <div>
              <h1 className="text-base font-black text-white sm:text-lg">{t("myLessonsTitle")}</h1>
              <p className="hidden text-xs font-medium text-slate-400 sm:block">
                {t("myLessonsSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowLiveModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-game-sm transition hover:brightness-110"
            >
              <Zap className="h-4 w-4" />
              <span>{t("launchLiveGameBtn")}</span>
            </button>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6">
        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Action Bar & Subject Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterSubjectId("")}
              className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                filterSubjectId === ""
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
                onClick={() => setFilterSubjectId(s.id)}
                className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                  filterSubjectId === s.id
                    ? "bg-arena-primary text-white shadow"
                    : "border border-arena-border bg-arena-card text-slate-300 hover:text-white"
                }`}
              >
                {getSubjectTitle(s)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowNewSubject((v) => !v);
                setShowNewLesson(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-4 py-2.5 text-xs font-black text-slate-200 transition hover:border-arena-accent"
            >
              <FolderPlus className="h-4 w-4 text-arena-accent" />
              {t("newSubjectBtn")}
            </button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => {
                setShowNewLesson((v) => !v);
                setShowNewSubject(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-game-sm"
            >
              <Plus className="h-4 w-4" />
              {t("newLessonBtn")}
            </motion.button>
          </div>
        </div>

        {/* Add Subject Drawer */}
        <AnimatePresence>
          {showNewSubject && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateSubject}
              className="grid gap-4 overflow-hidden rounded-3xl border border-cyan-500/35 bg-arena-card p-6 sm:grid-cols-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("subjectTitleUzLabel")}
                </label>
                <input
                  type="text"
                  required
                  value={subjUz}
                  onChange={(e) => setSubjUz(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("subjectTitleRuLabel")}
                </label>
                <input
                  type="text"
                  value={subjRu}
                  onChange={(e) => setSubjRu(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300">
                  {t("subjectTitleEnLabel")}
                </label>
                <input
                  type="text"
                  value={subjEn}
                  onChange={(e) => setSubjEn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div className="flex gap-2 sm:col-span-3">
                <button
                  type="submit"
                  disabled={creatingSubject}
                  className="rounded-xl bg-cyan-500 px-5 py-2 text-xs font-black text-slate-950"
                >
                  {t("createSubjectSubmit")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewSubject(false)}
                  className="rounded-xl border border-arena-border px-4 py-2 text-xs font-bold text-slate-300"
                >
                  {t("cancelBtn")}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Create New Lesson Drawer */}
        <AnimatePresence>
          {showNewLesson && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateLesson}
              className="space-y-4 overflow-hidden rounded-3xl border border-emerald-500/35 bg-arena-card p-6"
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("lessonTitleLabel")}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t("lessonTitlePlaceholder")}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3.5 py-2.5 text-sm font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("lessonSummaryLabel")}
                  </label>
                  <input
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder={t("lessonSummaryPlaceholder")}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3.5 py-2.5 text-sm font-bold text-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("selectSubjectLabel")}
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {getSubjectTitle(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("selectClassroomLabel")}
                  </label>
                  <select
                    value={classroomId}
                    onChange={(e) => setClassroomId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                  >
                    <option value="">{t("allClassroomsOption")}</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.joinCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("classroomGradeLabel")}
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                  >
                    {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    {t("classroomLangLabel")}
                  </label>
                  <select
                    value={lessonLang}
                    onChange={(e) => setLessonLang(e.target.value as Locale)}
                    className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2.5 text-sm font-bold text-white"
                  >
                    <option value="uz">O&apos;zbek (UZ)</option>
                    <option value="ru">Русский (RU)</option>
                    <option value="en">English (EN)</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="submit"
                  disabled={creatingLesson}
                  className="rounded-xl bg-arena-emerald px-5 py-2.5 text-xs font-black text-slate-950"
                >
                  {t("createLessonSubmit")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewLesson(false)}
                  className="rounded-xl border border-arena-border px-4 py-2.5 text-xs font-bold text-slate-300"
                >
                  {t("cancelBtn")}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Lessons Grid */}
        {loading ? (
          <div className="py-12 text-center text-sm font-bold text-slate-400">
            {t("loadingLobby")}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleLessons.map((lesson) => (
              <motion.div
                key={lesson.id}
                whileHover={{ y: -4 }}
                className="flex flex-col justify-between rounded-3xl border border-arena-border bg-arena-card p-6 shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-xl px-2.5 py-1 text-[11px] font-black text-white"
                      style={{ backgroundColor: lesson.subject.colorHex || "#6366F1" }}
                    >
                      {getSubjectTitle(lesson.subject)} • {lesson.gradeLevel}-{t("gradeSuffix")}
                    </span>

                    {lesson.isPublished ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("publishedBadge")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                        <FileEdit className="h-3.5 w-3.5" />
                        {t("draftBadge")}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-black text-white">{lesson.title}</h2>
                  {lesson.summary && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-300">{lesson.summary}</p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-cyan-400" />
                      {lesson.blockCount} {t("blocksCountLabel")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      {lesson.questionCount} {t("questionsCountLabel")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-emerald-400" />
                      {lesson.completedStudentsCount} {t("completedCountLabel")}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-arena-border pt-4">
                  <Link
                    href={`/teacher/lessons/${lesson.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-indigo-500 py-2.5 text-xs font-black text-white shadow-game-sm transition hover:brightness-110"
                  >
                    <BookOpen className="h-4 w-4" />
                    {t("openBuilderBtn")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDeleteLesson(lesson.id)}
                    title={t("deleteLessonBtn")}
                    className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>
      <LaunchLiveModal open={showLiveModal} onClose={() => setShowLiveModal(false)} />
    </div>
  );
}
