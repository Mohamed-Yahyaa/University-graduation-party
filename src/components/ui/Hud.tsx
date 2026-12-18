"use client";

import gsap from "gsap";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";
import { graduationConfig as C, type SceneId } from "@/config/graduation.config";
import { SCENES } from "@/lib/scenes";
import { live, useStory } from "@/lib/store";
import { clamp } from "@/lib/math";
import { getDevice } from "@/lib/device";

/** Scene progress, chapter navigation and the sound control. */
export function Hud({ onJump, onToggleSound }: { onJump: (i: number) => void; onToggleSound: () => void }) {
  const active = useStory((s) => s.activeScene);
  const opened = useStory((s) => s.opened);
  const ready = useStory((s) => s.ready);
  const muted = useStory((s) => s.muted);
  const fill = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const tick = () => {
      const p = clamp(live.progress / SCENES.length);
      if (fill.current) fill.current.style.transform = `scaleY(${p})`;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-7">
        <p className="text-shade font-caps text-sm tracking-[0.12em] text-ivory">
          {C.graduate.monogram} <span className="text-gold">’{C.graduate.graduationYear.slice(-2)}</span>
        </p>
        <button type="button" className="icon-btn" onClick={onToggleSound} aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Mute sound"}>
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      </div>

      <nav
        aria-label="Chapters"
        inert={!opened}
        className={`absolute right-7 top-1/2 hidden -translate-y-1/2 transition-opacity duration-700 md:block ${opened ? "opacity-100" : "opacity-0"}`}
      >
        <span className="absolute bottom-3 right-[5px] top-3 w-px bg-ivory/30" />
        <span ref={fill} className="absolute bottom-3 right-[5px] top-3 w-px origin-top bg-gold" style={{ transform: "scaleY(0)" }} />
        <ol>
          {SCENES.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onJump(i)}
                aria-label={`Chapter ${s.numeral}: ${s.title}`}
                aria-current={i === active ? "step" : undefined}
                className="group pointer-events-auto relative flex items-center py-2.5 pl-3 focus-visible:outline-2 focus-visible:outline-gold-light"
              >
                <span className="pointer-events-none absolute right-full whitespace-nowrap rounded-full bg-midnight/85 px-3 py-1 text-xs text-ivory opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {s.title}
                </span>
                <span
                  className={`relative size-[11px] rounded-full border transition-all duration-500 ${i === active ? "scale-125 border-gold-light bg-gold" : i < active ? "border-gold bg-gold/70" : "border-ivory/60 bg-midnight group-hover:border-gold"}`}
                />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className={`absolute inset-x-0 bottom-0 transition-opacity duration-700 md:hidden ${opened ? "opacity-100" : "opacity-0"}`}>
        <p className="text-shade px-4 pb-2 text-xs text-ivory/90">
          {SCENES[active].numeral}. {SCENES[active].title}
        </p>
        <span className="block h-[3px] bg-ivory/20">
          <span ref={bar} className="block h-full origin-left bg-gold" style={{ transform: "scaleX(0)" }} />
        </span>
      </div>
    </div>
  );
}

/** Colour of the cut INTO each chapter, matched to what fills the lens. */
const VEIL: Record<SceneId, [color: string, width: number]> = {
  invitation: ["#F8F3E9", 0],
  journey: ["#F8F3E9", 0.07],
  hardwork: ["#020408", 0.04],
  memories: ["#EFE4CC", 0.04],
  friendship: ["#0A0C16", 0.035],
  reveal: ["#02050B", 0.035],
  ceremony: ["#F3DCA0", 0.045],
  nextchapter: ["#FFF4DC", 0.06],
};

/** An iris of light that closes at each chapter boundary and opens on the next. */
export function Veil() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tick = () => {
      const el = ref.current;
      if (!el) return;
      const k = Math.round(live.progress);
      const scene = SCENES[k];
      const w = scene ? VEIL[scene.id][1] : 0;
      const v = k > 0 && w ? clamp(1 - Math.abs(live.progress - k) / w) : 0;
      el.style.visibility = v > 0 ? "visible" : "hidden";
      if (!v) return;
      const c = VEIL[scene.id][0];
      const e = v * v * (3 - 2 * v);
      el.style.background = `radial-gradient(circle at 50% 50%, ${c} ${e * 110 - 10}%, transparent ${e * 150}%)`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  return <div ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[5]" style={{ visibility: "hidden" }} />;
}

/** Gold cursor that opens into a label over interactive objects. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const dev = getDevice();
    if (dev.touch || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.body.classList.add("has-cinema-cursor");
    const m = { x: -100, y: -100, rx: -100, ry: -100 };
    const move = (e: PointerEvent) => {
      m.x = e.clientX;
      m.y = e.clientY;
    };
    const tick = () => {
      m.rx += (m.x - m.rx) * 0.18;
      m.ry += (m.y - m.ry) * 0.18;
      if (dot.current) dot.current.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${m.rx}px,${m.ry}px,0)`;
      const l = document.body.dataset.cursor ?? "";
      ring.current?.classList.toggle("is-active", !!l);
      if (l && label.current && label.current.textContent !== l) label.current.textContent = l;
    };
    window.addEventListener("pointermove", move);
    gsap.ticker.add(tick);
    return () => {
      document.body.classList.remove("has-cinema-cursor");
      window.removeEventListener("pointermove", move);
      gsap.ticker.remove(tick);
    };
  }, []);
  return (
    <div aria-hidden className="hidden [@media(hover:hover)_and_(pointer:fine)]:block">
      <div ref={ring} className="cursor-ring">
        <span ref={label} />
      </div>
      <div ref={dot} className="cursor-dot" />
    </div>
  );
}
