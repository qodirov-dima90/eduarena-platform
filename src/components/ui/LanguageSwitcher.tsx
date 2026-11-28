"use client";

import React from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { Locale } from "@/types/domain";
import { cn } from "@/lib/utils";

const LANGUAGES: Array<{ code: Locale; label: string; badge: string }> = [
  { code: "uz", label: "O'zbek", badge: "UZ" },
  { code: "ru", label: "Русский", badge: "RU" },
  { code: "en", label: "English", badge: "EN" },
];

export function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();

  return (
    <div className="inline-flex items-center gap-1 rounded-2xl border border-arena-border bg-arena-card/90 p-1 backdrop-blur">
      {LANGUAGES.map((item) => {
        const active = locale === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLocale(item.code)}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
              active
                ? "bg-arena-primary text-white shadow-sm"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            )}
          >
            <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] tracking-wider">
              {item.badge}
            </span>
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
