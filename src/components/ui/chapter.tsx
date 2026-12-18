"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ReactNode } from "react";
import { getDevice } from "@/lib/device";
import { SCENES } from "@/lib/scenes";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type Q = (sel: string) => Element[];

export interface BeatOpts {
  /** vertical travel in px */
  y?: number;
  blur?: number;
  scale?: number;
  /** fade-in length in timeline units (chapter = 1) */
  inDur?: number;
  outDur?: number;
  /** keep visible at the end (final scene) */
  hold?: boolean;
}

/** Fade/blur/rise an element in at `a` and out at `b` (both 0..1 of the chapter). */
export function beat(tl: gsap.core.Timeline, target: gsap.TweenTarget, a: number, b: number, o: BeatOpts = {}) {
  const rm = getDevice().reducedMotion;
  const y = rm ? 0 : (o.y ?? 36);
  const blur = rm ? 0 : (o.blur ?? 10);
  const inDur = o.inDur ?? 0.05;
  const outDur = o.outDur ?? 0.045;
  tl.fromTo(
    target,
    { autoAlpha: 0, y, filter: `blur(${blur}px)`, scale: o.scale ?? 1 },
    { autoAlpha: 1, y: 0, filter: "blur(0px)", scale: 1, duration: inDur, ease: "power2.out" },
    a,
  );
  if (!o.hold) {
    tl.to(target, { autoAlpha: 0, y: -y * 0.7, filter: `blur(${blur * 0.8}px)`, duration: outDur, ease: "power2.in" }, b - outDur);
  }
}

/** Mask-reveal the words of a <Split> inside `root`. */
export function words(tl: gsap.core.Timeline, root: Element | null, a: number, b: number, hold = false) {
  if (!root) return;
  const ws = root.querySelectorAll(".split-w > span");
  const rm = getDevice().reducedMotion;
  tl.set(root, { autoAlpha: 1 }, a - 0.001);
  tl.fromTo(ws, { yPercent: rm ? 0 : 175, opacity: rm ? 0 : 1 }, { yPercent: 0, opacity: 1, duration: 0.05, stagger: 0.006, ease: "power3.out" }, a);
  if (!hold) {
    tl.to(ws, { yPercent: rm ? 0 : -175, opacity: rm ? 0 : 1, duration: 0.04, stagger: 0.003, ease: "power2.in" }, b - 0.05);
    tl.set(root, { autoAlpha: 0 }, b);
  }
}

export function Split({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span className="split-w" key={i} aria-hidden>
          <span>{w}&nbsp;</span>
        </span>
      ))}
    </span>
  );
}

interface ChapterProps {
  index: number;
  build: (tl: gsap.core.Timeline, q: Q, root: HTMLDivElement) => void;
  children: ReactNode;
  className?: string;
}

/**
 * A full-screen overlay bound to one chapter's scroll range. `build` lays out
 * beats on a GSAP timeline normalized to 0..1, scrubbed by ScrollTrigger.
 */
export function ChapterOverlay({ index, build, children, className }: ChapterProps) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = root.current!;
      const last = index === SCENES.length - 1;
      const tl = gsap.timeline({
        defaults: { overwrite: "auto" },
        scrollTrigger: {
          // an element, not a selector: useGSAP would scope a string to this overlay
          trigger: document.getElementById(`chapter-${index}`),
          start: "top top",
          end: last ? "bottom bottom" : "bottom top",
          scrub: getDevice().reducedMotion ? true : 0.8,
        },
      });
      build(tl, gsap.utils.selector(el) as Q, el);
      tl.set({}, {}, 1);
    },
    { scope: root },
  );
  return (
    <div ref={root} className={`pointer-events-none absolute inset-0 ${className ?? ""}`} data-chapter={index}>
      {children}
    </div>
  );
}
