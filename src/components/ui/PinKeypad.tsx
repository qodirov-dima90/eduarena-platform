"use client";

import React from "react";
import { motion } from "framer-motion";
import { Delete, ArrowRight, RotateCcw } from "lucide-react";

interface PinKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  clearLabel: string;
  submitLabel: string;
  loading?: boolean;
  disabled?: boolean;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinKeypad({
  value,
  onChange,
  onSubmit,
  clearLabel,
  submitLabel,
  loading = false,
  disabled = false,
}: PinKeypadProps) {
  const handleDigit = (d: string) => {
    if (disabled || loading || value.length >= 4) return;
    onChange(value + d);
  };

  const handleBackspace = () => {
    if (disabled || loading || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || loading) return;
    onChange("");
  };

  return (
    <div className="space-y-4">
      {/* 4 Animated PIN Slots */}
      <div className="flex justify-center gap-3">
        {[0, 1, 2, 3].map((slot) => {
          const filled = slot < value.length;
          return (
            <motion.div
              key={slot}
              animate={filled ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 0.18 }}
              className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-2xl font-black transition-colors ${
                filled
                  ? "border-arena-accent bg-indigo-500/25 text-white shadow-lg shadow-cyan-500/20"
                  : "border-arena-border bg-arena-bg/80 text-slate-600"
              }`}
            >
              {filled ? value[slot] : "•"}
            </motion.div>
          );
        })}
      </div>

      {/* 3D Numeric Keypad */}
      <div className="mx-auto grid max-w-xs grid-cols-3 gap-2.5">
        {DIGITS.map((digit) => (
          <motion.button
            key={digit}
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.93, y: 3 }}
            onClick={() => handleDigit(digit)}
            disabled={disabled || loading}
            className="rounded-2xl border border-arena-border bg-arena-card py-3.5 text-xl font-black text-white shadow-game-sm transition hover:border-indigo-400/60 hover:bg-indigo-500/20 disabled:opacity-50"
          >
            {digit}
          </motion.button>
        ))}

        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.93, y: 3 }}
          onClick={handleClear}
          disabled={disabled || loading}
          title={clearLabel}
          className="flex items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/15 py-3.5 text-xs font-extrabold text-rose-300 shadow-game-sm transition hover:bg-rose-500/25 disabled:opacity-50"
        >
          <RotateCcw className="h-5 w-5" />
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.93, y: 3 }}
          onClick={() => handleDigit("0")}
          disabled={disabled || loading}
          className="rounded-2xl border border-arena-border bg-arena-card py-3.5 text-xl font-black text-white shadow-game-sm transition hover:border-indigo-400/60 hover:bg-indigo-500/20 disabled:opacity-50"
        >
          0
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.93, y: 3 }}
          onClick={handleBackspace}
          disabled={disabled || loading}
          className="flex items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/15 py-3.5 text-amber-300 shadow-game-sm transition hover:bg-amber-500/25 disabled:opacity-50"
        >
          <Delete className="h-5 w-5" />
        </motion.button>
      </div>

      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97, y: 2 }}
        onClick={onSubmit}
        disabled={disabled || loading || value.length < 4}
        className="mx-auto flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-base font-black text-slate-950 shadow-game transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span>{submitLabel}</span>
        <ArrowRight className="h-5 w-5" />
      </motion.button>
    </div>
  );
}
