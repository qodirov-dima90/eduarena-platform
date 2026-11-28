"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, Download, Trophy, Users } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";

interface ClassroomStat {
  id: string;
  name: string;
  studentCount: number;
  clanTrophies: number;
  bannerColor: string;
  avgPercent: number;
}

interface StudentAnalyticsRow {
  id: string;
  fullName: string;
  classroomName: string;
  xp: number;
  coins: number;
  trophies: number;
  streakDays: number;
  completedLessons: number;
  gamesPlayed: number;
  avgPercent: number;
  recommendedGrade: number | null;
}

export default function TeacherAnalyticsPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [classroomStats, setClassroomStats] = useState<ClassroomStat[]>([]);
  const [studentRows, setStudentRows] = useState<StudentAnalyticsRow[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/teacher/analytics");
        if (res.status === 401) {
          router.replace("/login/teacher");
          return;
        }
        const data = await res.json();
        if (active && data.ok) {
          setClassroomStats(data.classroomStats || []);
          setStudentRows(data.studentRows || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const exportCsv = () => {
    const header = [
      "FullName",
      "Class",
      "XP",
      "CompletedLessons",
      "GamesPlayed",
      "AvgPercent",
      "SuggestedGrade",
    ];
    const rows = studentRows.map((r) => [
      `"${r.fullName.replace(/"/g, '""')}"`,
      `"${r.classroomName}"`,
      r.xp,
      r.completedLessons,
      r.gamesPlayed,
      r.avgPercent,
      r.recommendedGrade ?? "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "eduarena-journal.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/teacher"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToTeacherBtn")}
            </Link>
            <h1 className="flex items-center gap-2 text-base font-black text-white sm:text-lg">
              <BarChart3 className="h-5 w-5 text-arena-accent" />
              {t("analyticsTitle")}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-game-sm"
            >
              <Download className="h-4 w-4" />
              {t("exportCsvBtn")}
            </button>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        {/* Classroom Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classroomStats.map((cls) => (
            <div
              key={cls.id}
              className="rounded-3xl border border-arena-border bg-arena-card p-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: cls.bannerColor }}
                  />
                  <h2 className="text-xl font-black text-white">{cls.name}</h2>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-black text-amber-300">
                  <Trophy className="h-4 w-4" /> {cls.clanTrophies}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs font-bold text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4 text-cyan-400" />
                  {cls.studentCount} {t("studentsCountLabel")}
                </span>
                <span className="text-emerald-300">
                  {t("colAvgScore")}: {cls.avgPercent}%
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Full Student Mastery Table */}
        <section className="overflow-hidden rounded-3xl border border-arena-border bg-arena-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-arena-bg/70 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3">{t("colFullName")}</th>
                  <th className="px-5 py-3">Sinf</th>
                  <th className="px-5 py-3">XP</th>
                  <th className="px-5 py-3">{t("colCompletedLessons")}</th>
                  <th className="px-5 py-3">{t("colGamesPlayed")}</th>
                  <th className="px-5 py-3">{t("colAvgScore")}</th>
                  <th className="px-5 py-3">{t("colSuggestedGrade")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-border/60">
                {studentRows.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="px-5 py-3.5 font-extrabold text-white">{row.fullName}</td>
                    <td className="px-5 py-3.5 text-xs font-bold text-slate-300">
                      {row.classroomName}
                    </td>
                    <td className="px-5 py-3.5 font-black text-arena-accent">{row.xp}</td>
                    <td className="px-5 py-3.5 font-bold text-slate-200">
                      {row.completedLessons}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-slate-200">{row.gamesPlayed}</td>
                    <td className="px-5 py-3.5 font-bold text-emerald-300">
                      {row.avgPercent}%
                    </td>
                    <td className="px-5 py-3.5">
                      {row.recommendedGrade ? (
                        <span className="rounded-xl bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                          {row.recommendedGrade}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
