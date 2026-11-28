"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, GraduationCap, LogIn, Sparkles, UserPlus } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";

export default function TeacherLoginPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Register fields
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [newSchoolName, setNewSchoolName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const payload =
        mode === "login"
          ? { mode: "login", identifier, password }
          : {
              mode: "register",
              fullName,
              username,
              password: regPassword,
              schoolCode,
              newSchoolName,
              locale,
            };

      const res = await fetch("/api/auth/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Xatolik yuz berdi");
        return;
      }
      router.push(data.redirectTo || "/teacher");
    } catch {
      setErrorMsg("Server bilan bog'lanishda xatolik");
    } finally {
      setLoading(false);
    }
  };

  const fillDemoTeacher = () => {
    setMode("login");
    setIdentifier("ustoz.math");
    setPassword("ustoz123");
    setErrorMsg("");
  };

  return (
    <div className="relative min-h-screen pb-16">
      <FloatingParticles />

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

      <main className="relative z-10 mx-auto max-w-xl px-4 pt-10 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-amber-400/30 bg-arena-card/95 p-6 shadow-2xl sm:p-8"
        >
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-500/25">
              <GraduationCap className="h-7 w-7 text-slate-950" />
            </div>
            <h1 className="text-2xl font-black text-white sm:text-3xl">{t("teacherPortalTitle")}</h1>
            <p className="mt-1 text-sm text-slate-300">{t("teacherPortalSubtitle")}</p>
          </div>

          {/* Demo Helper */}
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={fillDemoTeacher}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs font-extrabold text-amber-300 transition hover:bg-amber-400/20"
            >
              <Sparkles className="h-4 w-4" />
              {t("demoTeacherBtn")}
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-arena-border bg-arena-bg/80 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === "login" ? "bg-arena-primary text-white shadow" : "text-slate-300 hover:text-white"
              }`}
            >
              <LogIn className="h-4 w-4" />
              {t("teacherTabLogin")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg("");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === "register" ? "bg-arena-primary text-white shadow" : "text-slate-300 hover:text-white"
              }`}
            >
              <UserPlus className="h-4 w-4" />
              {t("teacherTabRegister")}
            </button>
          </div>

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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "login" ? (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    {t("teacherIdentifierLabel")}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t("teacherIdentifierPlaceholder")}
                    className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    {t("teacherPasswordLabel")}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("teacherPasswordPlaceholder")}
                    className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    {t("teacherFullNameLabel")}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t("teacherFullNamePlaceholder")}
                    className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      {t("teacherUsernameLabel")}
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t("teacherUsernamePlaceholder")}
                      className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      {t("teacherPasswordLabel")}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder={t("teacherPasswordPlaceholder")}
                      className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      {t("teacherSchoolCodeLabel")}
                    </label>
                    <input
                      type="text"
                      value={schoolCode}
                      onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                      placeholder={t("teacherSchoolCodePlaceholder")}
                      className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold uppercase text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      {t("teacherNewSchoolLabel")}
                    </label>
                    <input
                      type="text"
                      value={newSchoolName}
                      onChange={(e) => setNewSchoolName(e.target.value)}
                      placeholder={t("teacherNewSchoolPlaceholder")}
                      className="w-full rounded-2xl border-2 border-arena-border bg-arena-bg px-4 py-3 text-sm font-bold text-white placeholder:text-slate-600 focus:border-arena-accent focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97, y: 2 }}
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-base font-black text-slate-950 shadow-game transition hover:brightness-110 disabled:opacity-50"
            >
              {loading
                ? t("loggingIn")
                : mode === "login"
                ? t("teacherLoginSubmit")
                : t("teacherRegisterSubmit")}
            </motion.button>
          </form>
        </motion.div>
      </main>
    </div>
  );
}
