"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Code2,
  FileText,
  HelpCircle,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Trash2,
  Video,
  Volume2,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { MathBlock } from "@/components/content/MathBlock";
import type { GameQuestion, LessonBlock, LessonBlockType, QuestionType } from "@/types/domain";
import type { TeacherLessonDetail } from "@/types/lesson-api";

export default function TeacherLessonBuilderPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const lessonId = params?.id;

  const [loading, setLoading] = useState(true);
  const [lesson, setLesson] = useState<TeacherLessonDetail | null>(null);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [blocks, setBlocks] = useState<LessonBlock[]>([]);
  const [questions, setQuestions] = useState<GameQuestion[]>([]);

  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState("");
  const [aiCount, setAiCount] = useState(6);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiSourceNotice, setAiSourceNotice] = useState<"gemini_flash" | "smart_template" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Manual Question Adder
  const [showManualQ, setShowManualQ] = useState(false);
  const [qType, setQType] = useState<QuestionType>("MULTIPLE_CHOICE");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptionsText, setQOptionsText] = useState("Variant A\nVariant B\nVariant C\nVariant D");
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qFormula, setQFormula] = useState("");

  useEffect(() => {
    if (!lessonId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/teacher/lessons/${lessonId}`);
        if (res.status === 401) {
          router.replace("/login/teacher");
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.ok || !data.lesson) {
          setErrorMsg(data.error || "Dars topilmadi");
          return;
        }
        const detail: TeacherLessonDetail = data.lesson;
        setLesson(detail);
        setTitle(detail.title);
        setSummary(detail.summary || "");
        setIsPublished(detail.isPublished);
        setBlocks(detail.blocks || []);
        setQuestions(detail.questions || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [lessonId, router]);

  const handleSaveLesson = async (nextPublished?: boolean) => {
    if (!lessonId) return;
    setSaving(true);
    setErrorMsg("");
    const publishVal = typeof nextPublished === "boolean" ? nextPublished : isPublished;
    try {
      const res = await fetch(`/api/teacher/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          blocks,
          isPublished: publishVal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Saqlashda xatolik");
        return;
      }
      setIsPublished(publishVal);
      setSaveToast(t("savedSuccessMsg"));
      setTimeout(() => setSaveToast(""), 3000);
    } finally {
      setSaving(false);
    }
  };

  const addBlock = (type: LessonBlockType) => {
    const newBlock: LessonBlock = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title: "",
      content: "",
      meta:
        type === "MATH_FORMULA"
          ? { formula: "\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}" }
          : type === "CODE_SNIPPET"
          ? { codeLanguage: "python" }
          : type === "CHECKPOINT_QUIZ"
          ? {
              checkpointQuestion: "",
              checkpointOptions: ["A", "B", "C", "D"],
              checkpointCorrectIndex: 0,
            }
          : {},
    };
    setBlocks((prev) => [...prev, newBlock]);
  };

  const updateBlock = (index: number, patch: Partial<LessonBlock>) => {
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const removeBlock = (index: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGenerateAiQuestions = async () => {
    if (!lessonId) return;
    setGeneratingAi(true);
    setErrorMsg("");
    try {
      // Avval bloklarni saqlaymiz
      await fetch(`/api/teacher/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary, blocks }),
      });

      const res = await fetch("/api/teacher/ai/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          title,
          rawText: summary,
          blocks,
          subjectCode: lesson?.subject.code || "math",
          gradeLevel: lesson?.gradeLevel || 5,
          language: lesson?.language || "uz",
          count: aiCount,
          autoSave: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "AI generatsiyada xatolik");
        return;
      }
      if (Array.isArray(data.questions)) {
        setQuestions((prev) => [...prev, ...data.questions]);
      }
      if (data.source === "gemini_flash" || data.source === "smart_template") {
        setAiSourceNotice(data.source);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleAddManualQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonId || !qPrompt.trim()) return;
    const opts =
      qType === "TRUE_FALSE"
        ? ["To'g'ri", "Noto'g'ri"]
        : qOptionsText
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

    const res = await fetch(`/api/teacher/lessons/${lessonId}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionType: qType,
        prompt: qPrompt,
        mathFormula: qFormula || null,
        options: opts,
        correctAnswer:
          qType === "TRUE_FALSE"
            ? { booleanVal: qCorrectIdx === 0, index: qCorrectIdx }
            : { index: qCorrectIdx },
      }),
    });
    const data = await res.json();
    if (data.ok && Array.isArray(data.questions)) {
      setQuestions((prev) => [...prev, ...data.questions]);
      setQPrompt("");
      setQFormula("");
      setShowManualQ(false);
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    const res = await fetch(`/api/teacher/questions/${qId}`, { method: "DELETE" });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== qId));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-bg text-white">
        {t("loadingLobby")}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-24">
      <FloatingParticles />

      <AnimatePresence>
        {saveToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-2xl border border-emerald-400/50 bg-emerald-950/90 px-5 py-3 text-sm font-black text-emerald-200 shadow-xl"
          >
            ✓ {saveToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-arena-border/80 bg-arena-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/teacher/lessons"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToLessonsBtn")}
            </Link>
            <LanguageSwitcher />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSaveLesson(!isPublished)}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-black transition ${
                isPublished
                  ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                  : "border border-amber-400/40 bg-amber-500/15 text-amber-300"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPublished ? t("publishToggleOn") : t("publishToggleOff")}
            </button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={saving}
              onClick={() => handleSaveLesson()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-arena-emerald px-5 py-2 text-xs font-black text-slate-950 shadow-game-sm disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? t("savingLabel") : t("saveLessonBtn")}
            </motion.button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Lesson Header Card */}
        <section className="grid gap-4 rounded-3xl border border-arena-border bg-arena-card p-6 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-400">{t("lessonTitleLabel")}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-arena-border bg-arena-bg px-4 py-3 text-base font-black text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400">{t("lessonSummaryLabel")}</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-arena-border bg-arena-bg px-4 py-3 text-sm font-semibold text-white"
            />
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Block Builder */}
          <section className="space-y-4 lg:col-span-7">
            <div className="rounded-3xl border border-arena-border bg-arena-card p-5">
              <h2 className="text-lg font-black text-white">{t("blocksBuilderTitle")}</h2>
              <p className="mt-1 text-xs font-bold text-slate-400">{t("addBlockLabel")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { type: "TEXT" as const, icon: FileText, label: t("blockTypeText") },
                  { type: "MATH_FORMULA" as const, icon: Calculator, label: t("blockTypeMath") },
                  { type: "CODE_SNIPPET" as const, icon: Code2, label: t("blockTypeCode") },
                  { type: "VIDEO_EMBED" as const, icon: Video, label: t("blockTypeVideo") },
                  { type: "SLIDES_LINK" as const, icon: Presentation, label: t("blockTypeSlides") },
                  { type: "AUDIO_PHRASE" as const, icon: Volume2, label: t("blockTypeAudio") },
                  { type: "CHECKPOINT_QUIZ" as const, icon: HelpCircle, label: t("blockTypeQuiz") },
                ].map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    onClick={() => addBlock(btn.type)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs font-extrabold text-slate-200 transition hover:border-arena-accent hover:text-white"
                  >
                    <btn.icon className="h-3.5 w-3.5 text-arena-accent" />
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            {blocks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-arena-border bg-arena-card/50 p-8 text-center text-sm text-slate-400">
                {t("noBlocksYet")}
              </div>
            ) : (
              <div className="space-y-4">
                {blocks.map((block, idx) => (
                  <div
                    key={block.id}
                    className="space-y-3 rounded-3xl border border-arena-border bg-arena-card p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-indigo-500/20 px-2.5 py-1 text-[11px] font-black text-indigo-300">
                        #{idx + 1} • {block.type}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveBlock(idx, -1)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(idx, 1)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBlock(idx)}
                          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={block.title || ""}
                      onChange={(e) => updateBlock(idx, { title: e.target.value })}
                      placeholder={t("blockTitlePlaceholder")}
                      className="w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm font-bold text-white"
                    />

                    <textarea
                      rows={block.type === "CODE_SNIPPET" ? 4 : 3}
                      value={block.content}
                      onChange={(e) => updateBlock(idx, { content: e.target.value })}
                      placeholder={t("blockContentPlaceholder")}
                      className={`w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-sm text-white ${
                        block.type === "CODE_SNIPPET" ? "font-mono text-cyan-200" : ""
                      }`}
                    />

                    {block.type === "MATH_FORMULA" && (
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-indigo-300">
                          {t("formulaInputLabel")}
                        </label>
                        <input
                          type="text"
                          value={block.meta?.formula || ""}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: { ...block.meta, formula: e.target.value },
                            })
                          }
                          className="w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 font-mono text-xs text-white"
                        />
                        {block.meta?.formula && (
                          <div>
                            <p className="mb-1 text-[11px] font-bold text-slate-400">
                              {t("formulaPreviewLabel")}
                            </p>
                            <MathBlock formula={block.meta.formula} />
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === "CODE_SNIPPET" && (
                      <div>
                        <label className="block text-xs font-bold text-cyan-300">
                          {t("codeLangLabel")}
                        </label>
                        <select
                          value={block.meta?.codeLanguage || "python"}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: {
                                ...block.meta,
                                codeLanguage: e.target.value as
                                  | "python"
                                  | "cpp"
                                  | "javascript"
                                  | "pseudo",
                              },
                            })
                          }
                          className="mt-1 rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs font-bold text-white"
                        >
                          <option value="python">Python</option>
                          <option value="cpp">C++</option>
                          <option value="javascript">JavaScript</option>
                          <option value="pseudo">Pseudocode</option>
                        </select>
                      </div>
                    )}

                    {(block.type === "VIDEO_EMBED" || block.type === "SLIDES_LINK") && (
                      <div>
                        <label className="block text-xs font-bold text-amber-300">
                          {t("mediaUrlLabel")}
                        </label>
                        <input
                          type="url"
                          value={block.meta?.mediaUrl || ""}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: { ...block.meta, mediaUrl: e.target.value },
                            })
                          }
                          placeholder="https://youtube.com/watch?v=..."
                          className="mt-1 w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}

                    {block.type === "CHECKPOINT_QUIZ" && (
                      <div className="space-y-2 rounded-2xl border border-emerald-500/25 bg-arena-bg/60 p-3.5">
                        <label className="block text-xs font-bold text-emerald-300">
                          {t("checkpointQLabel")}
                        </label>
                        <input
                          type="text"
                          value={block.meta?.checkpointQuestion || ""}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: { ...block.meta, checkpointQuestion: e.target.value },
                            })
                          }
                          className="w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs font-bold text-white"
                        />
                        <label className="block text-xs font-bold text-slate-300">
                          {t("checkpointOptionsLabel")}
                        </label>
                        <textarea
                          rows={3}
                          value={(block.meta?.checkpointOptions || []).join("\n")}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: {
                                ...block.meta,
                                checkpointOptions: e.target.value
                                  .split(/\r?\n/)
                                  .map((s) => s.trim()),
                              },
                            })
                          }
                          className="w-full rounded-xl border border-arena-border bg-arena-bg px-3 py-2 text-xs text-white"
                        />
                        <label className="block text-xs font-bold text-slate-300">
                          {t("checkpointCorrectLabel")}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={block.meta?.checkpointCorrectIndex ?? 0}
                          onChange={(e) =>
                            updateBlock(idx, {
                              meta: {
                                ...block.meta,
                                checkpointCorrectIndex: Number(e.target.value),
                              },
                            })
                          }
                          className="w-24 rounded-xl border border-arena-border bg-arena-bg px-3 py-1.5 text-xs font-bold text-white"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: AI Generator & Question Bank */}
          <section className="space-y-5 lg:col-span-5">
            {/* AI Generator Card */}
            <div className="rounded-3xl border border-purple-500/40 bg-gradient-to-br from-indigo-950/80 via-arena-card to-arena-card p-6 shadow-xl">
              <div className="flex items-center gap-2 text-purple-300">
                <Sparkles className="h-5 w-5" />
                <h2 className="text-lg font-black text-white">{t("aiGeneratorTitle")}</h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {t("aiGeneratorDesc")}
              </p>

              <div className="mt-4 flex items-center gap-3">
                <label className="text-xs font-bold text-slate-300">
                  {t("aiQuestionsCountLabel")}:
                </label>
                <select
                  value={aiCount}
                  onChange={(e) => setAiCount(Number(e.target.value))}
                  className="rounded-xl border border-arena-border bg-arena-bg px-3 py-1.5 text-xs font-black text-white"
                >
                  <option value={4}>4</option>
                  <option value={6}>6</option>
                  <option value={10}>10</option>
                </select>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                disabled={generatingAi}
                onClick={handleGenerateAiQuestions}
                className="mt-4 w-full rounded-2xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500 py-3 text-sm font-black text-white shadow-game-sm transition hover:brightness-110 disabled:opacity-50"
              >
                {generatingAi ? t("aiGeneratingBtn") : t("aiGenerateBtn")}
              </motion.button>

              {aiSourceNotice && (
                <div
                  className={`mt-3 rounded-xl border px-3 py-2 text-xs font-bold ${
                    aiSourceNotice === "gemini_flash"
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  {aiSourceNotice === "gemini_flash"
                    ? t("aiSourceGemini")
                    : t("aiSourceTemplateWarn")}
                </div>
              )}
            </div>

            {/* Question Bank */}
            <div className="space-y-4 rounded-3xl border border-arena-border bg-arena-card p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-white">
                  {t("questionsBankTitle")} ({questions.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowManualQ((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl border border-arena-border bg-arena-bg px-3 py-1.5 text-xs font-extrabold text-arena-accent hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("addManualQuestionBtn")}
                </button>
              </div>

              {showManualQ && (
                <form
                  onSubmit={handleAddManualQuestion}
                  className="space-y-3 rounded-2xl border border-indigo-400/30 bg-arena-bg/80 p-4"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-300">
                      {t("questionTypeLabel")}
                    </label>
                    <select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="mt-1 w-full rounded-xl border border-arena-border bg-arena-card px-3 py-2 text-xs font-bold text-white"
                    >
                      <option value="MULTIPLE_CHOICE">MULTIPLE_CHOICE</option>
                      <option value="TRUE_FALSE">TRUE_FALSE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300">
                      {t("questionPromptLabel")}
                    </label>
                    <input
                      type="text"
                      required
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-arena-border bg-arena-card px-3 py-2 text-xs font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300">
                      {t("formulaInputLabel")} (ixtiyoriy)
                    </label>
                    <input
                      type="text"
                      value={qFormula}
                      onChange={(e) => setQFormula(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-arena-border bg-arena-card px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  {qType === "MULTIPLE_CHOICE" && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300">
                        {t("checkpointOptionsLabel")}
                      </label>
                      <textarea
                        rows={3}
                        value={qOptionsText}
                        onChange={(e) => setQOptionsText(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-arena-border bg-arena-card px-3 py-2 text-xs text-white"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-300">
                      {t("checkpointCorrectLabel")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={3}
                      value={qCorrectIdx}
                      onChange={(e) => setQCorrectIdx(Number(e.target.value))}
                      className="mt-1 w-24 rounded-xl border border-arena-border bg-arena-card px-3 py-1.5 text-xs font-bold text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-arena-emerald px-4 py-2 text-xs font-black text-slate-950"
                  >
                    {t("questionSaveBtn")}
                  </button>
                </form>
              )}

              {questions.length === 0 ? (
                <p className="text-center text-xs text-slate-400">{t("noQuestionsYet")}</p>
              ) : (
                <div className="space-y-3">
                  {questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-arena-border bg-arena-bg/75 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-black text-cyan-300">
                          #{idx + 1} • {q.questionType}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-bold text-white">{q.prompt}</p>
                      {q.mathFormula && (
                        <div className="mt-2">
                          <MathBlock formula={q.mathFormula} displayMode={false} />
                        </div>
                      )}
                      {q.codeSnippet && (
                        <pre className="mt-2 overflow-x-auto rounded-xl bg-black/50 p-2.5 font-mono text-[11px] text-cyan-200">
                          {q.codeSnippet}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
