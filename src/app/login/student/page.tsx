"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Gamepad2,
  KeyRound,
  QrCode,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { PinKeypad } from "@/components/ui/PinKeypad";
import type { ClassroomRosterResponse } from "@/types/auth-api";

type LoginTab = "class_pin" | "username_pin" | "qr_badge";

const AVATAR_EMOJI: Record<string, string> = {
  cyber_fox: "🦊",
  astro_cat: "🐱",
  robo_owl: "🦉",
  pixel_lion: "🦁",
};

export default function StudentLoginPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<LoginTab>("class_pin");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Tab 1: Class Code + Roster + PIN
  const [joinCode, setJoinCode] = useState("");
  const [searchingClass, setSearchingClass] = useState(false);
  const [roster, setRoster] = useState<ClassroomRosterResponse["classroom"] | null>(null);
  const [students, setStudents] = useState<NonNullable<ClassroomRosterResponse["students"]>>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [classPin, setClassPin] = useState("");

  // Tab 2: Username + PIN
  const [username, setUsername] = useState("");
  const [userPin, setUserPin] = useState("");

  // Tab 3: QR Scanner / Token
  const [qrToken, setQrToken] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraHint, setCameraHint] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("error") === "invalid_qr") {
        setActiveTab("qr_badge");
        setErrorMsg(t("invalidQrError"));
      }
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const fetchRoster = async (codeToFetch: string) => {
    const clean = codeToFetch.trim().toUpperCase();
    if (!clean) return;
    setErrorMsg("");
    setSearchingClass(true);
    setSelectedStudentId("");
    setClassPin("");

    try {
      const res = await fetch(`/api/auth/classroom-roster?joinCode=${encodeURIComponent(clean)}`);
      const data: ClassroomRosterResponse = await res.json();
      if (!data.ok || !data.classroom) {
        setRoster(null);
        setStudents([]);
        setErrorMsg(data.error || "Sinf topilmadi");
      } else {
        setRoster(data.classroom);
        setStudents(data.students || []);
      }
    } catch {
      setErrorMsg("Tarmoq xatoligi");
    } finally {
      setSearchingClass(false);
    }
  };

  const submitStudentPin = async (payload: { studentId?: string; username?: string; pin: string }) => {
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/student-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "PIN noto'g'ri");
        return;
      }
      router.push(data.redirectTo || "/student");
    } catch {
      setErrorMsg("Server bilan bog'lanishda xatolik");
    } finally {
      setSubmitting(false);
    }
  };

  const submitQrToken = async (tokenValue: string) => {
    const clean = tokenValue.trim();
    if (!clean) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/student-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken: clean }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || t("invalidQrError"));
        return;
      }
      stopCamera();
      router.push(data.redirectTo || "/student");
    } catch {
      setErrorMsg("Server bilan bog'lanishda xatolik");
    } finally {
      setSubmitting(false);
    }
  };

  const startCameraScanner = async () => {
    setCameraHint("");
    setErrorMsg("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraHint(t("cameraUnsupported"));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setCameraHint(t("cameraUnsupported"));
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const barcodes = await detector.detect(videoRef.current);
          const raw = barcodes[0]?.rawValue;
          if (raw) {
            setQrToken(raw);
            stopCamera();
            await submitQrToken(raw);
          }
        } catch {
          // frame skip
        }
      }, 500);
    } catch {
      setCameraHint(t("cameraError"));
      stopCamera();
    }
  };

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  return (
    <div className="relative min-h-screen pb-16">
      <FloatingParticles />

      {/* Header */}
      <header className="relative z-10 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 transition hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4 text-arena-accent" />
            {t("backToHome")}
          </Link>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-8 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-indigo-400/30 bg-arena-card/95 p-6 shadow-2xl sm:p-8"
        >
          {/* Title */}
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 shadow-lg shadow-indigo-500/30">
              <Gamepad2 className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-black text-white sm:text-3xl">{t("studentPortalTitle")}</h1>
            <p className="mt-1 text-sm text-slate-300">{t("studentPortalSubtitle")}</p>
          </div>

          {/* Demo Quick-Fill Helper */}
          <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-300">
                <Sparkles className="h-4 w-4" /> {t("demoHelpersTitle")}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("class_pin");
                    setJoinCode("5A-777");
                    fetchRoster("5A-777");
                  }}
                  className="rounded-xl bg-emerald-500/20 px-3 py-1.5 font-bold text-emerald-200 transition hover:bg-emerald-500/30"
                >
                  {t("demoStudent1")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("class_pin");
                    setJoinCode("5B-888");
                    fetchRoster("5B-888");
                  }}
                  className="rounded-xl bg-cyan-500/20 px-3 py-1.5 font-bold text-cyan-200 transition hover:bg-cyan-500/30"
                >
                  {t("demoStudent2")}
                </button>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-arena-border bg-arena-bg/80 p-1.5">
            {[
              { id: "class_pin" as const, icon: Users, label: t("tabClassPin") },
              { id: "username_pin" as const, icon: KeyRound, label: t("tabUsernamePin") },
              { id: "qr_badge" as const, icon: QrCode, label: t("tabQrBadge") },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setErrorMsg("");
                    if (tab.id !== "qr_badge") stopCamera();
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                    active
                      ? "bg-arena-primary text-white shadow-md"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <tab.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Error Banner */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-center text-sm font-bold text-rose-200"
              >
                {errorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Tab Content */}
          <div className="mt-6">
            {activeTab === "class_pin" && (
              <div className="space-y-6">
                {/* Step 1: Class Code */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchRoster(joinCode);
                  }}
                  className="space-y-2"
                >
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-arena-accent">
                    {t("enterClassCodeLabel")}
                  </label>
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder={t("classCodePlaceholder")}
                      className="flex-1 rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-lg font-black uppercase tracking-wider text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="submit"
                      disabled={searchingClass}
                      className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500 px-5 py-3 text-sm font-black text-white shadow-game-sm transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Search className="h-4 w-4" />
                      {searchingClass ? t("searchingClass") : t("findClassBtn")}
                    </motion.button>
                  </div>
                </form>

                {/* Step 2: Roster Grid */}
                {roster && !selectedStudent && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                        {t("selectYourNameLabel")}
                      </span>
                      <span
                        className="rounded-xl px-3 py-1 text-xs font-black text-white"
                        style={{ backgroundColor: roster.bannerColor || "#6366F1" }}
                      >
                        {roster.schoolName} • {roster.name}
                      </span>
                    </div>

                    {students.length === 0 ? (
                      <p className="rounded-2xl border border-arena-border bg-arena-bg/60 p-4 text-center text-sm text-slate-400">
                        {t("noStudentsInClass")}
                      </p>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {students.map((st) => (
                          <motion.button
                            key={st.id}
                            type="button"
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                              setSelectedStudentId(st.id);
                              setClassPin("");
                              setErrorMsg("");
                            }}
                            className="flex items-center gap-3 rounded-2xl border-2 border-arena-border bg-arena-bg/85 p-3.5 text-left transition hover:border-arena-accent"
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/20 text-2xl">
                              {AVATAR_EMOJI[st.avatarConfig.character] || "🦊"}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-extrabold text-white">{st.fullName}</p>
                              <p className="text-xs font-semibold text-slate-400">@{st.username}</p>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* Step 3: 4-Digit PIN Keypad */}
                {selectedStudent && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="space-y-4 rounded-3xl border border-indigo-500/30 bg-arena-bg/70 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/25 text-2xl">
                          {AVATAR_EMOJI[selectedStudent.avatarConfig.character] || "🦊"}
                        </div>
                        <div>
                          <p className="font-black text-white">{selectedStudent.fullName}</p>
                          <p className="text-xs text-arena-accent">{t("enterPinLabel")}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId("");
                          setClassPin("");
                        }}
                        className="rounded-xl border border-arena-border px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/10"
                      >
                        {t("changeStudentBtn")}
                      </button>
                    </div>

                    <PinKeypad
                      value={classPin}
                      onChange={setClassPin}
                      onSubmit={() =>
                        submitStudentPin({ studentId: selectedStudent.id, pin: classPin })
                      }
                      clearLabel={t("pinClearBtn")}
                      submitLabel={submitting ? t("loggingIn") : t("pinEnterBtn")}
                      loading={submitting}
                    />
                  </motion.div>
                )}
              </div>
            )}

            {activeTab === "username_pin" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-arena-accent">
                    {t("usernameLabel")}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t("usernamePlaceholder")}
                    className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-base font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                  />
                </div>

                <PinKeypad
                  value={userPin}
                  onChange={setUserPin}
                  onSubmit={() => submitStudentPin({ username, pin: userPin })}
                  clearLabel={t("pinClearBtn")}
                  submitLabel={submitting ? t("loggingIn") : t("pinEnterBtn")}
                  loading={submitting}
                  disabled={!username.trim()}
                />
              </div>
            )}

            {activeTab === "qr_badge" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-arena-border bg-arena-bg/75 p-5 text-center">
                  <h3 className="text-lg font-extrabold text-white">{t("qrScannerTitle")}</h3>
                  <p className="mt-1 text-sm text-slate-300">{t("qrScannerDesc")}</p>

                  <div className="mt-4 flex justify-center gap-3">
                    {!cameraActive ? (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={startCameraScanner}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-black text-slate-950 shadow-game-sm transition hover:brightness-110"
                      >
                        <Camera className="h-5 w-5" />
                        {t("startCameraBtn")}
                      </motion.button>
                    ) : (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={stopCamera}
                        className="inline-flex items-center gap-2 rounded-2xl bg-rose-500 px-5 py-3 text-sm font-black text-white shadow-game-sm"
                      >
                        <CameraOff className="h-5 w-5" />
                        {t("stopCameraBtn")}
                      </motion.button>
                    )}
                  </div>

                  {cameraActive && (
                    <div className="mx-auto mt-4 max-w-xs overflow-hidden rounded-2xl border-2 border-arena-accent bg-black">
                      <video ref={videoRef} autoPlay playsInline muted className="h-56 w-full object-cover" />
                    </div>
                  )}

                  {cameraHint && (
                    <p className="mt-3 text-xs font-semibold text-amber-300">{cameraHint}</p>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitQrToken(qrToken);
                  }}
                  className="space-y-3"
                >
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    {t("qrTokenLabel")}
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      type="text"
                      value={qrToken}
                      onChange={(e) => setQrToken(e.target.value)}
                      placeholder={t("qrTokenPlaceholder")}
                      className="flex-1 rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="submit"
                      disabled={submitting || !qrToken.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-sm font-black text-white shadow-game-sm disabled:opacity-50"
                    >
                      <UserCheck className="h-4 w-4" />
                      {submitting ? t("loggingIn") : t("qrLoginSubmitBtn")}
                    </motion.button>
                  </div>

                  <button
                    type="button"
                    onClick={() => submitQrToken("qr_demo_jasur_5a_2026")}
                    className="text-xs font-bold text-arena-accent underline-offset-4 hover:underline"
                  >
                    ⚡ Demo QR: qr_demo_jasur_5a_2026
                  </button>
                </form>
              </div>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
