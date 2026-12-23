"use client";

import { useState } from "react";
import { MotionConfig, motion } from "motion/react";
import { wentBack } from "@/lib/went-back";

/**
 * Gentle entrance for page content: fade up over a quarter second, so a page
 * arriving after the route spinner (or a slow ingestion) settles in instead
 * of popping. Client-side param changes on an already-mounted page keep the
 * same instance, so this plays on real arrivals only, not on every tab or
 * query switch. Going back to a page shows it as it was left, without this.
 */
export function FadeIn({ children }: { children: React.ReactNode }) {
  const [still] = useState(wentBack);
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={still ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
