"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  GraduationCap,
  KeyRound,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { LaunchLiveModal } from "@/components/teacher/LaunchLiveModal";
import type {
  AuthUserSummary,
  TeacherClassroomItem,
  TeacherStudentBadgeItem,
} from "@/types/auth-api";
import type { Locale } from "@/types/domain";

const TEACHER_ROLES = new Set(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);
const BANNER_COLORS = ["#6366F1", "#10B981", "#06B6D4", "#F59E0B", "#EC4899"];

export default function TeacherStudioPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [classrooms, setClassrooms] = useState<TeacherClassroomItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  const [students, setStudents] = useState<TeacherStudentBadgeItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Create Classroom Form
  const [showNewClass, setShowNewClass] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newGrade, setNewGrade] = useState(5);
  const [newLang, setNewLang] = useState<Locale>(locale);
  const [newColor, setNewColor] = useState("#6366F1");
  const [creatingClass, setCreatingClass] = useState(false);

  // Bulk Add Students Form
  const [bulkNames, setBulkNames] = useState("");
  const [addingStudents, setAddingStudents] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const meRes = await fetch("/api/auth/me");
        const meData = await meRes.json();
        if (!active) return;

        if (!meData.authenticated || !meData.user || !TEACHER_ROLES.has(meData.user.role)) {
          router.replace("/login/teacher");
          return;
        }
        setUser(meData.user);

        const clsRes = await fetch("/api/teacher/classrooms");
        const clsData = await clsRes.json();
        if (active && clsData.ok) {
          const list: TeacherClassroomItem[] = clsData.classrooms || [];
          setClassrooms(list);
          if (list.length > 0) {
            setSelectedId(list[0].id);
          }
        }
      } catch {
        if (active) router.replace("/login/teacher");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!selectedId) {
      setStudents([]);
      return;
    }
    let active = true;
    (async () => {
      setLoadingStudents(true);
      try {
        const res = await fetch(`/api/teacher/classrooms/${selectedId}/students`);
        const data = await res.json();
        if (active && data.ok) {
          setStudents(data.students || []);
        }
      } finally {
        if (active) setLoadingStudents(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setCreatingClass(true);
    try {
      const res = await fetch("/api/teacher/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newClassName,
          gradeLevel: newGrade,
          language: newLang,
          bannerColor: newColor,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Sinf yaratishda xatolik");
        return;
      }
      const created: TeacherClassroomItem = data.classroom;
      setClassrooms((prev) => [...prev, created]);
      setSelectedId(created.id);
      setNewClassName("");
      setShowNewClass(false);
    } finally {
      setCreatingClass(false);
    }
  };

  const handleBulkAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    const names = bulkNames
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 2);
    if (names.length === 0) return;

    setErrorMsg("");
    setAddingStudents(true);
    try {
      const res = await fetch(`/api/teacher/classrooms/${selectedId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "O'quvchilarni qo'shishda xatolik");
        return;
      }
      const added: TeacherStudentBadgeItem[] = data.students || [];
      setStudents((prev) => [...prev, ...added]);
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === selectedId ? { ...c, studentCount: c.studentCount + added.length } : c
        )
      );
      setBulkNames("");
    } finally {
      setAddingStudents(false);
    }
  };

  const handleResetPin = async (studentId: string) => {
    setResettingId(studentId);
    try {
      const res = await fetch(`/api/teacher/students/${studentId}/reset-pin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateQr: false }),
      });
      const data = await res.json();
      if (data.ok && data.student) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId ? { ...s, pinDisplay: data.student.pinDisplay } : s
          )
        );
      }
    } finally {
      setResettingId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg">
        <span className="text-base font-extrabold text-white">{t("loadingLobby")}</span>
      </div>
    );
  }

  const selectedClassroom = classrooms.find((c) => c.id === selectedId);

  return (
    <div className="relative min-h-screen pb-20">
      <FloatingParticles />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow"
            >
              <GraduationCap className="h-5 w-5 text-slate-950" />
            </Link>
            <div>
              <h1 className="text-base font-black text-white sm:text-lg">
                {t("teacherStudioTitle")} • {user.fullName}
              </h1>
              <p className="text-xs font-semibold text-slate-400">
                {user.schoolName} • {t("schoolCodeBadge")}:{" "}
                <span className="font-black text-arena-accent">{user.schoolCode}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowLiveModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-game-sm transition hover:brightness-110"
            >
              <Zap className="h-4 w-4" />
              <span>{t("launchLiveGameBtn")}</span>
            </button>
            <Link
              href="/teacher/lessons"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-3.5 py-2 text-xs font-black text-white shadow-game-sm transition hover:brightness-110"
            >
              <BookOpen className="h-4 w-4" />
              <span>{t("lessonsConstructorBtn")}</span>
            </Link>
            <Link
              href="/teacher/analytics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <BarChart3 className="h-4 w-4" />
              <span>{t("analyticsBtn")}</span>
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

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        {errorMsg && (
          <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Classrooms */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-white">{t("myClassroomsTitle")}</h2>
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setShowNewClass((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-arena-primary px-3.5 py-2 text-xs font-black text-white shadow-game-sm"
              >
                <Plus className="h-4 w-4" />
                {t("newClassroomBtn")}
              </motion.button>
            </div>

            <AnimatePresence>
              {showNewClass && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCreateClassroom}
                  className="space-y-3 overflow-hidden rounded-3xl border border-indigo-400/40 bg-arena-card p-5"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-300">
                      {t("classroomNameLabel")}
                    </label>
                    <input
                      type="text"
                      required
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      placeholder={t("classroomNamePlaceholder")}
                      className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-300">
                        {t("classroomGradeLabel")}
                      </label>
                      <select
                        value={newGrade}
                        onChange={(e) => setNewGrade(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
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
                        value={newLang}
                        onChange={(e) => setNewLang(e.target.value as Locale)}
                        className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                      >
                        <option value="uz">O&apos;zbek (UZ)</option>
                        <option value="ru">Русский (RU)</option>
                        <option value="en">English (EN)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {BANNER_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewColor(hex)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          newColor === hex ? "border-white scale-110" : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={creatingClass}
                      className="flex-1 rounded-xl bg-arena-emerald py-2 text-xs font-black text-slate-950"
                    >
                      {t("createClassroomSubmit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewClass(false)}
                      className="rounded-xl border border-arena-border px-3 py-2 text-xs font-bold text-slate-300"
                    >
                      {t("cancelBtn")}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="space-y-3">
              {classrooms.map((cls) => {
                const active = cls.id === selectedId;
                return (
                  <motion.button
                    key={cls.id}
                    type="button"
                    whileHover={{ x: 3 }}
                    onClick={() => setSelectedId(cls.id)}
                    className={`w-full rounded-3xl border-2 p-4 text-left transition ${
                      active
                        ? "border-arena-accent bg-arena-card shadow-lg"
                        : "border-arena-border bg-arena-card/60 hover:border-indigo-400/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: cls.bannerColor }}
                        />
                        <span className="text-lg font-black text-white">{cls.name}</span>
                        <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                          {cls.language}
                        </span>
                      </div>
                      <span className="rounded-xl bg-indigo-500/20 px-2.5 py-1 text-xs font-black text-indigo-200">
                        {cls.joinCode}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-semibold text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {cls.studentCount} {t("studentsCountLabel")}
                      </span>
                      <span>🏆 {cls.clanTrophies}</span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </aside>

          {/* Right Column: Selected Classroom Workspace */}
          <section className="space-y-6 lg:col-span-8">
            {!selectedClassroom ? (
              <div className="rounded-3xl border border-arena-border bg-arena-card p-10 text-center text-slate-400">
                {t("selectClassroomPrompt")}
              </div>
            ) : (
              <>
                {/* Classroom Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-arena-border bg-arena-card p-6">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-2xl font-black text-white">{selectedClassroom.name}</h2>
                      <span className="rounded-xl bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                        {t("joinCodeLabel")}: {selectedClassroom.joinCode}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/teacher/classrooms/${selectedClassroom.id}/badges`}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-xs font-black text-white shadow-game-sm transition hover:brightness-110"
                  >
                    <Printer className="h-4 w-4" />
                    {t("printQrBadgesBtn")}
                  </Link>
                </div>

                {/* Bulk Add Students */}
                <form
                  onSubmit={handleBulkAddStudents}
                  className="space-y-3 rounded-3xl border border-arena-border bg-arena-card/90 p-6"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-5 w-5 text-arena-accent" />
                    <h3 className="text-base font-black text-white">{t("bulkAddTitle")}</h3>
                  </div>
                  <p className="text-xs text-slate-300">{t("bulkAddHint")}</p>
                  <textarea
                    rows={3}
                    value={bulkNames}
                    onChange={(e) => setBulkNames(e.target.value)}
                    placeholder={t("bulkAddPlaceholder")}
                    className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg p-3.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                  />
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    disabled={addingStudents || !bulkNames.trim()}
                    className="inline-flex items-center gap-2 rounded-2xl bg-arena-emerald px-5 py-2.5 text-xs font-black text-slate-950 shadow-game-sm disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    {addingStudents ? t("addingStudents") : t("bulkAddSubmit")}
                  </motion.button>
                </form>

                {/* Student Roster Table */}
                <div className="overflow-hidden rounded-3xl border border-arena-border bg-arena-card">
                  <div className="border-b border-arena-border px-6 py-4">
                    <h3 className="text-base font-black text-white">{t("studentRosterTitle")}</h3>
                  </div>

                  {loadingStudents ? (
                    <div className="p-6 text-center text-sm text-slate-400">...</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-arena-bg/70 text-xs uppercase text-slate-400">
                          <tr>
                            <th className="px-5 py-3">{t("colFullName")}</th>
                            <th className="px-5 py-3">{t("colLogin")}</th>
                            <th className="px-5 py-3">{t("colPin")}</th>
                            <th className="px-5 py-3">{t("colStats")}</th>
                            <th className="px-5 py-3 text-right">{t("colActions")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-arena-border/60">
                          {students.map((st) => (
                            <tr key={st.id} className="hover:bg-white/5">
                              <td className="px-5 py-3.5 font-extrabold text-white">
                                {st.fullName}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                                {st.username}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/15 px-3 py-1 font-mono text-sm font-black text-amber-300">
                                  <KeyRound className="h-3.5 w-3.5" />
                                  {st.pinDisplay || "••••"}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-xs font-bold text-slate-300">
                                ⚡ {st.xp} • 🪙 {st.coins}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  disabled={resettingId === st.id}
                                  onClick={() => handleResetPin(st.id)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-arena-border bg-arena-bg px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-arena-accent hover:text-white disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`h-3.5 w-3.5 ${
                                      resettingId === st.id ? "animate-spin" : ""
                                    }`}
                                  />
                                  {t("resetPinBtn")}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
      <LaunchLiveModal open={showLiveModal} onClose={() => setShowLiveModal(false)} />
    </div>
  );
}
