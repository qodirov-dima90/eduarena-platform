"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Star, Trophy, Zap, Shield, Crown } from "lucide-react";

const FLOATING_ITEMS = [
  { Icon: Star, color: "text-amber-400/25", x: "8%", y: "14%", size: 28, duration: 7, delay: 0 },
  { Icon: Zap, color: "text-cyan-400/20", x: "88%", y: "18%", size: 32, duration: 8.5, delay: 0.8 },
  { Icon: Trophy, color: "text-indigo-400/20", x: "14%", y: "62%", size: 34, duration: 9, delay: 1.4 },
  { Icon: Shield, color: "text-emerald-400/20", x: "84%", y: "58%", size: 30, duration: 7.5, delay: 0.4 },
  { Icon: Sparkles, color: "text-purple-400/25", x: "48%", y: "8%", size: 24, duration: 6.5, delay: 1.1 },
  { Icon: Crown, color: "text-amber-300/20", x: "68%", y: "82%", size: 30, duration: 8, delay: 1.8 },
];

export function FloatingParticles() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Soft radial ambient glows */}
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/15 blur-3xl" />
      <div className="absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-purple-600/10 blur-3xl" />

      {FLOATING_ITEMS.map(({ Icon, color, x, y, size, duration, delay }, idx) => (
        <motion.div
          key={idx}
          className={`absolute ${color}`}
          style={{ left: x, top: y }}
          animate={{
            y: [0, -18, 0, 14, 0],
            rotate: [0, 8, -8, 4, 0],
            scale: [1, 1.08, 0.96, 1],
          }}
          transition={{
            duration,
            repeat: Infinity,
            ease: "easeInOut",
            delay,
          }}
        >
          <Icon style={{ width: size, height: size }} />
        </motion.div>
      ))}
    </div>
  );
}
