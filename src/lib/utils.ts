import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import crypto from "crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** O'quvchilar oson eslab qoladigan 4 xonali PIN (0 bilan boshlanmaydigan) */
export function generateFourDigitPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/** Jonli sinf o'yini uchun 6 xonali xona PIN-kodi */
export function generateArenaPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Chop etiladigan o'quvchi QR-kartochkasi uchun xavfsiz token */
export function generateQrToken(): string {
  return `qr_${crypto.randomBytes(16).toString("hex")}`;
}

/** O'zlashtirish foiziga qarab ustoz jurnali uchun 5 ballik baho tavsiyasi */
export function calculateRecommendedGrade(scorePercent: number): 2 | 3 | 4 | 5 {
  if (scorePercent >= 86) return 5;
  if (scorePercent >= 71) return 4;
  if (scorePercent >= 55) return 3;
  return 2;
}
