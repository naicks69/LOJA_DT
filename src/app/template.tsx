"use client";

import { motion } from "motion/react";
import { useEffect } from "react";

let firstLoad = true;

/** Transição suave entre páginas (não atrasa o primeiro carregamento). */
export default function Template({ children }: { children: React.ReactNode }) {
  const initial = firstLoad ? false : { opacity: 0, y: 14 };
  useEffect(() => {
    firstLoad = false;
  }, []);
  return (
    <motion.div initial={initial} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}
