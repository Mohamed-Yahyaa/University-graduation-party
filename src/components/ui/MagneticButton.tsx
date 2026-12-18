"use client";

import gsap from "gsap";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { getDevice } from "@/lib/device";
import { audio } from "@/lib/audio";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "gold" | "ghost";
  strength?: number;
  cursorLabel?: string;
}

/** A button that leans toward the cursor and springs back. */
export function MagneticButton({ children, variant = "gold", strength = 0.22, cursorLabel, className, onClick, ...rest }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const inner = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const dev = getDevice();
    if (!el || dev.touch || dev.reducedMotion) return;
    const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3.out" });
    const ixTo = gsap.quickTo(inner.current, "x", { duration: 0.6, ease: "power3.out" });
    const iyTo = gsap.quickTo(inner.current, "y", { duration: 0.6, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      // a tight field, so neighbouring buttons never pull into each other
      const near = Math.abs(dx) < r.width / 2 && Math.abs(dy) < r.height / 2 + 6;
      xTo(near ? dx * strength : 0);
      yTo(near ? dy * strength : 0);
      ixTo(near ? dx * strength * 0.35 : 0);
      iyTo(near ? dy * strength * 0.35 : 0);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [strength]);

  return (
    <button
      ref={ref}
      type="button"
      data-cursor={cursorLabel ?? ""}
      className={`${variant === "gold" ? "btn-gold" : "btn-ghost"} ${className ?? ""}`}
      onClick={(e) => {
        audio.play("click");
        onClick?.(e);
      }}
      {...rest}
    >
      <span ref={inner} className="inline-flex items-center gap-3">
        {children}
      </span>
    </button>
  );
}
