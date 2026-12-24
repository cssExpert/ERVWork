"use client";

import { AnimatePresence, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

/** One feel for the whole application: quick, with no bounce on controls. */
const EASE = [0.22, 1, 0.36, 1] as const;
const loadFeatures = () => import("./motion-features").then((module) => module.default);

export function MotionProvider({ nonce, children }: { nonce?: string; children: ReactNode }) {
  return <LazyMotion strict features={loadFeatures}><MotionConfig reducedMotion="user" nonce={nonce} transition={{ duration: 0.28, ease: EASE }}>{children}</MotionConfig></LazyMotion>;
}

/** Pages rise a little when they change. The views of one project count as one page, so its header stays still. */
export function PageMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const key = /^\/[^/]+\/projects\/[^/]+/.exec(pathname)?.[0] ?? pathname;
  const [first] = useState(key); // the page that arrived with the document skips its entrance
  return <m.div key={key} className="h-full" initial={key !== first ? { y: 10 } : false} animate={{ y: 0 }}>{children}</m.div>;
}

/** The mark behind the current tab. It slides from the previous one with the same `group`. */
export function ActiveMark({ group, className }: { group: string; className: string }) {
  return <m.span layoutId={group} aria-hidden="true" className={className} transition={{ type: "spring", stiffness: 520, damping: 42 }} />;
}

/** Opens and closes with its content instead of appearing at once. */
export function Reveal({ show, children, axis = "y", className }: { show: boolean; children: ReactNode; axis?: "x" | "y"; className?: string }) {
  const closed = axis === "x" ? { width: 0 } : { height: 0, opacity: 0 };
  const open = axis === "x" ? { width: "auto" } : { height: "auto", opacity: 1 };
  return <AnimatePresence initial={false}>{show && <m.div initial={closed} animate={open} exit={closed} className={className} style={{ overflow: "hidden" }}>{children}</m.div>}</AnimatePresence>;
}

/** A column that grows from its base to its share of the height. */
export function GrowColumn({ share, className, color }: { share: number; className?: string; color: string }) {
  return <m.span className={className} style={{ background: color, height: `${share * 100}%`, transformOrigin: "bottom" }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, ease: EASE }} />;
}

/** A bar that grows from its start to its share of the whole. */
export function GrowBar({ share, className, color }: { share: number; className?: string; color: string }) {
  return <m.span className={className} style={{ background: color, width: `${share * 100}%`, transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, ease: EASE }} />;
}
