"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathBlockProps {
  formula: string;
  displayMode?: boolean;
}

export function MathBlock({ formula, displayMode = true }: MathBlockProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(formula, {
        displayMode,
        throwOnError: false,
      });
    } catch {
      return formula;
    }
  }, [formula, displayMode]);

  return (
    <div
      className="overflow-x-auto rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-4 py-2.5 text-indigo-100"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
