"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Lock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { FloatingParticles } from "@/components/ui/FloatingParticles";
import { MathBlock } from "@/components/content/MathBlock";
import type { AvatarConfig, GameQuestion } from "@/types/domain";

type TabId = "clans" | "pass" | "shop" | "review";

interface ClanRow {
  id: string;
  name: string;
  gradeLevel: number;
  clanTrophies: number;
  bannerColor: string;
  memberCount: number;
}

interface TopStudentRow {
  id: string;
  fullName: string;
  xp: number;
  trophies: number;
  leagueTier: string;
  avatarConfig: AvatarConfig;
}

interface MistakeQuestionItem extends GameQuestion {
  lessonTitle: string;
}

const AVATAR_EMOJI: Record<string, string> = {
  cyber_fox: "🦊",
  astro_cat: "🐱",
  robo_owl: "🦉",
  pixel_lion: "🦁",
};

const SHOP_ITEMS = [
  { id: "char_cyber_fox", kind: "character", value: "cyber_fox", icon: "🦊", label: "Cyber Fox", price: 0 },
  { id: "char_astro_cat", kind: "character", value: "astro_cat", icon: "🐱", label: "Astro Cat", price: 80 },
  { id: "char_robo_owl", kind: "character", value: "robo_owl", icon: "🦉", label: "Robo Owl", price: 120 },
  { id: "char_pixel_lion", kind: "character", value: "pixel_lion", icon: "🦁", label: "Pixel Lion", price: 180 },
  { id: "frame_starter", kind: "frame", value: "starter", icon: "💠", label: "Starter Frame", price: 0 },
  { id: "frame_neon", kind: "frame", value: "neon_cyan", icon: "⚡", label: "Neon Cyan Frame", price: 100 },
  { id: "frame_gold", kind: "frame", value: "royal_gold", icon: "👑", label: "Royal Gold Frame", price: 200 },
];

export default function StudentRewardsHubPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabId>("clans");
  const [coins, setCoins] = useState(0);
  const [xp, setXp] = useState(0);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>({
    character: "cyber_fox",
    frame: "starter",
    title: "Yangi Ishtirokchi",
  });

  const [clans, setClans] = useState<ClanRow[]>([]);
  const [topStudents, setTopStudents] = useState<TopStudentRow[]>([]);
  const [currentTier, setCurrentTier] = useState(1);
  const [claimedTiers, setClaimedTiers] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState<MistakeQuestionItem[]>([]);
  const [reviewAnswers, setReviewAnswers] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/student/gamification");
        if (res.status === 401) {
          router.replace("/login/student");
          return;
        }
        const data = await res.json();
        if (!active || !data.ok) return;

        setCoins(data.student.coins);
        setXp(data.student.xp);
        setAvatarConfig(data.student.avatarConfig);
        setClans(data.clans || []);
        setTopStudents(data.topStudents || []);
        setCurrentTier(data.seasonPass?.currentTier || 1);
        setClaimedTiers(data.seasonPass?.claimedTiers || []);
        setMistakes(data.mistakeQuestions || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleBuyOrEquip = async (itemId: string) => {
    setNotice("");
    const res = await fetch("/api/student/gamification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "buy_avatar", itemId }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setNotice(data.error || "Xatolik");
      return;
    }
    setCoins(data.coins);
    setAvatarConfig(data.avatarConfig);
  };

  const handleClaimTier = async (tier: number) => {
    setNotice("");
    const res = await fetch("/api/student/gamification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_pass_tier", tier }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setNotice(data.error || "Xatolik");
      return;
    }
    setCoins(data.coins);
    setClaimedTiers(data.claimedTiers);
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
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-arena-border bg-arena-card px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 text-arena-accent" />
              {t("backToLobbyBtn")}
            </Link>
            <h1 className="text-base font-black text-white sm:text-lg">{t("rewardsHubTitle")}</h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-black text-amber-300">
              <Coins className="h-4 w-4" />
              {coins}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/20 px-3 py-1.5 text-xs font-black text-indigo-200">
              ⚡ {xp} XP
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6">
        {notice && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-center text-sm font-bold text-rose-200">
            {notice}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-arena-border bg-arena-card p-1.5 sm:grid-cols-4">
          {[
            { id: "clans" as const, icon: Users, label: t("tabClansLeaderboard") },
            { id: "pass" as const, icon: Crown, label: t("tabBilimPass") },
            { id: "shop" as const, icon: ShoppingBag, label: t("tabAvatarShop") },
            { id: "review" as const, icon: RefreshCw, label: t("tabSmartReview") },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition ${
                tab === item.id
                  ? "bg-arena-primary text-white shadow"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: CLASS CLANS & TOP STUDENTS */}
        {tab === "clans" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-emerald-500/30 bg-arena-card p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-white">
                <Trophy className="h-5 w-5 text-arena-gold" />
                {t("clanCardTitle")}
              </h2>
              <div className="space-y-3">
                {clans.map((c, idx) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-2xl border border-arena-border bg-arena-bg/80 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-sm font-black text-amber-300">
                        #{idx + 1}
                      </span>
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: c.bannerColor }}
                      />
                      <div>
                        <p className="font-black text-white">{c.name}</p>
                        <p className="text-xs text-slate-400">
                          {c.memberCount} {t("studentsCountLabel")}
                        </p>
                      </div>
                    </div>
                    <span className="text-lg font-black text-emerald-300">
                      🏆 {c.clanTrophies}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-indigo-500/30 bg-arena-card p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-white">
                <Flame className="h-5 w-5 text-orange-400" />
                {t("schoolTopStudentsTitle")}
              </h2>
              <div className="space-y-2.5">
                {topStudents.map((s, idx) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-2xl border border-arena-border bg-arena-bg/80 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-black text-slate-400">#{idx + 1}</span>
                      <span className="text-xl">
                        {AVATAR_EMOJI[s.avatarConfig.character] || "🦊"}
                      </span>
                      <div>
                        <p className="text-sm font-black text-white">{s.fullName}</p>
                        <p className="text-[11px] font-bold text-indigo-300">{s.leagueTier}</p>
                      </div>
                    </div>
                    <span className="font-black text-arena-accent">{s.xp} XP</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: QUARTERLY BILIM PASS (1..30) */}
        {tab === "pass" && (
          <section className="rounded-3xl border border-cyan-500/35 bg-arena-card p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-black text-white">{t("bilimPassTitle")}</h2>
              <span className="rounded-xl bg-cyan-500/20 px-3 py-1 text-xs font-black text-cyan-300">
                {t("tierLabel")} {currentTier} / 30
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
              {Array.from({ length: 30 }, (_, i) => i + 1).map((tier) => {
                const unlocked = tier <= currentTier;
                const claimed = claimedTiers.includes(tier);
                const rewardCoins = tier % 5 === 0 ? 50 : 20;

                return (
                  <div
                    key={tier}
                    className={`flex flex-col items-center justify-between rounded-2xl border p-4 text-center ${
                      claimed
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : unlocked
                        ? "border-amber-400/50 bg-amber-400/10"
                        : "border-arena-border bg-arena-bg/50 opacity-60"
                    }`}
                  >
                    <span className="text-xs font-black text-slate-300">
                      {t("tierLabel")} {tier}
                    </span>
                    <p className="my-2 text-lg font-black text-amber-300">+{rewardCoins} 🪙</p>
                    {claimed ? (
                      <span className="text-xs font-black text-emerald-300">
                        {t("claimedBadge")}
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleClaimTier(tier)}
                        className="w-full rounded-xl bg-amber-400 py-1.5 text-xs font-black text-slate-950"
                      >
                        {t("claimRewardBtn")}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                        <Lock className="h-3 w-3" /> {t("lockedTierBadge")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: AVATAR & FRAME SHOP */}
        {tab === "shop" && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SHOP_ITEMS.map((item) => {
              const equipped =
                (item.kind === "character" && avatarConfig.character === item.value) ||
                (item.kind === "frame" && avatarConfig.frame === item.value);

              return (
                <motion.div
                  key={item.id}
                  whileHover={{ y: -4 }}
                  className="flex flex-col items-center justify-between rounded-3xl border border-arena-border bg-arena-card p-6 text-center"
                >
                  <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/20 text-4xl">
                    {item.icon}
                  </div>
                  <h3 className="text-base font-black text-white">{item.label}</h3>
                  <p className="mt-1 text-xs font-bold text-amber-300">
                    {item.price === 0 ? "Free" : `${item.price} 🪙`}
                  </p>
                  <button
                    type="button"
                    disabled={equipped}
                    onClick={() => handleBuyOrEquip(item.id)}
                    className={`mt-4 w-full rounded-2xl py-2.5 text-xs font-black transition ${
                      equipped
                        ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                        : "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow-game-sm hover:brightness-110"
                    }`}
                  >
                    {equipped
                      ? t("equippedBadge")
                      : item.price === 0
                      ? t("equipBtn")
                      : t("buyBtn")}
                  </button>
                </motion.div>
              );
            })}
          </section>
        )}

        {/* TAB 4: SMART REVIEW */}
        {tab === "review" && (
          <section className="space-y-4">
            {mistakes.length === 0 ? (
              <div className="rounded-3xl border border-emerald-500/35 bg-arena-card p-10 text-center">
                <Sparkles className="mx-auto h-10 w-10 text-emerald-400" />
                <p className="mt-3 text-base font-black text-white">{t("smartReviewEmpty")}</p>
              </div>
            ) : (
              mistakes.map((q) => {
                const solved = reviewAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="space-y-3 rounded-3xl border border-arena-border bg-arena-card p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-xl bg-indigo-500/20 px-3 py-1 text-xs font-black text-indigo-300">
                        {q.lessonTitle}
                      </span>
                      {solved && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          {t("checkpointCorrectMsg")}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-black text-white">{q.prompt}</h3>
                    {q.mathFormula && <MathBlock formula={q.mathFormula} />}
                    {q.explanation && (
                      <p className="rounded-xl bg-amber-400/10 p-3 text-xs font-semibold text-amber-200">
                        💡 {q.explanation}
                      </p>
                    )}
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {q.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (idx === (q.correctAnswer.index ?? 0)) {
                              setReviewAnswers((prev) => ({ ...prev, [q.id]: true }));
                            }
                          }}
                          className="rounded-xl border border-arena-border bg-arena-bg px-4 py-2.5 text-left text-xs font-extrabold text-white hover:border-arena-accent"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}
      </main>
    </div>
  );
}
