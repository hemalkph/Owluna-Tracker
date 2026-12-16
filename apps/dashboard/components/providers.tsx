"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";

/** Motion follows the system's reduce-motion setting everywhere; toasts appear bottom-right. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
      <Toaster position="bottom-right" />
    </MotionConfig>
  );
}
