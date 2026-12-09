"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import { Fragment, type ReactNode } from "react";

const ease = [0.16, 1, 0.3, 1] as const;

/** Revelação ao entrar na tela (uma vez). Respeita movimento reduzido via MotionConfig. */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
  as = "div",
  amount = 0.25,
  ...rest
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "section" | "li" | "header" | "p" | "span";
  amount?: number;
} & Omit<HTMLMotionProps<"div">, "children">) {
  const Comp = motion[as] as typeof motion.div;
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 1, ease, delay }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

/** Título com revelação palavra a palavra (máscara).
 *  O gatilho fica no título inteiro: cada palavra começa fora da máscara
 *  (overflow hidden), e um IntersectionObserver nela nunca dispararia. */
export function RevealWords({
  text,
  className,
  delay = 0,
  stagger = 0.06,
  as = "h2",
  accent,
  id,
}: {
  id?: string;
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: "h1" | "h2" | "h3" | "p";
  /** Palavra(s) exibidas em serifa itálica (acento editorial). */
  accent?: string[];
}) {
  const Tag = motion[as] as typeof motion.h2;
  const words = text.split(" ");
  return (
    <Tag
      id={id}
      className={className}
      aria-label={text}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      transition={{ delayChildren: delay, staggerChildren: stagger }}
    >
      {words.map((w, i) => {
        const isAccent = accent?.includes(w.replace(/[.,!?]/g, ""));
        return (
          <Fragment key={i}>
            <span aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
              <motion.span
                className={isAccent ? "inline-block font-serif font-normal italic tracking-normal stretch-normal" : "inline-block"}
                variants={{ hidden: { y: "110%" }, show: { y: "0%", transition: { duration: 1.05, ease } } }}
              >
                {w}
              </motion.span>
            </span>
            {i < words.length - 1 && " "}
          </Fragment>
        );
      })}
    </Tag>
  );
}
