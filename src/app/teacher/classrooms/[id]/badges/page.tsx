"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Gamepad2, Printer } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { TeacherStudentBadgeItem } from "@/types/auth-api";

interface ClassroomBadgeHeader {
  id: string;
  name: string;
  gradeLevel: number;
  joinCode: string;
  schoolName: string;
}

export default function PrintableBadgesPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const classroomId = params?.id;

  const [loading, setLoading] = useState(true);
  const [classroom, setClassroom] = useState<ClassroomBadgeHeader | null>(null);
  const [students, setStudents] = useState<TeacherStudentBadgeItem[]>([]);

  useEffect(() => {
    if (!classroomId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/teacher/classrooms/${classroomId}/students?includeQr=1`
        );
        if (res.status === 401) {
          router.replace("/login/teacher");
          return;
        }
        const data = await res.json();
        if (active && data.ok) {
          setClassroom(data.classroom);
          setStudents(data.students || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [classroomId, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-16 text-slate-900 print:bg-white print:pb-0">
      {/* Screen-only Toolbar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/teacher"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("backToTeacherBtn")}
            </Link>
            <div>
              <h1 className="text-sm font-black text-slate-900 sm:text-base">
                {t("badgesPageTitle")} — {classroom?.name}
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                {classroom?.schoolName} • {t("joinCodeLabel")}: {classroom?.joinCode}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-black text-white shadow hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            {t("badgesPrintBtn")}
          </button>
        </div>
      </div>

      {/* A4 Printable Grid */}
      <div className="mx-auto max-w-6xl p-6 print:max-w-none print:p-2">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-3">
          {students.map((st) => (
            <div
              key={st.id}
              className="flex break-inside-avoid flex-col justify-between rounded-2xl border-2 border-dashed border-indigo-400 bg-white p-4 shadow-sm print:shadow-none"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <Gamepad2 className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-black tracking-tight text-indigo-900">
                    EduArena
                  </span>
                </div>
                <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-black text-indigo-800">
                  {classroom?.name} • {classroom?.joinCode}
                </span>
              </div>

              <div className="my-3 flex items-center gap-3.5">
                {st.qrDataUrl && (
                  <img
                    src={st.qrDataUrl}
                    alt={`QR ${st.fullName}`}
                    className="h-24 w-24 shrink-0 rounded-xl border border-slate-200"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-base font-black text-slate-900">{st.fullName}</p>
                  <p className="text-xs font-semibold text-slate-600">
                    Login: <span className="font-mono font-bold text-slate-900">{st.username}</span>
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    PIN:{" "}
                    <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-sm font-black text-amber-900">
                      {st.pinDisplay || "----"}
                    </span>
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2 text-center text-[10px] font-semibold text-slate-500">
                {classroom?.schoolName} • {t("badgeScanHint")}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
