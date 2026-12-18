"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { graduationConfig as C } from "@/config/graduation.config";
import { audio } from "@/lib/audio";
import { getDevice } from "@/lib/device";
import { listen } from "@/lib/events";
import { SCENES } from "@/lib/scenes";
import { live, useStory } from "@/lib/store";
import { loadFonts } from "@/lib/textures";
import World from "./canvas/World";
import { Chapters } from "./ui/Chapters";
import { Fallback } from "./ui/Fallback";
import { Cursor, Hud, Veil } from "./ui/Hud";
import { Modals } from "./ui/Modals";

gsap.registerPlugin(ScrollTrigger);

const LAST = SCENES.length - 1;

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error("The 3D experience failed; showing the text version.", e);
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}

function hasWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export default function Experience() {
  const [webgl] = useState(hasWebGL);
  if (!webgl) return <Fallback />;
  return (
    <Boundary>
      <Film />
    </Boundary>
  );
}

function Film() {
  const [fonts, setFonts] = useState(false);
  const ready = useStory((s) => s.ready);
  const opened = useStory((s) => s.opened);
  const modal = useStory((s) => !!s.overlay);
  const active = useStory((s) => s.activeScene);
  const lenis = useRef<Lenis | null>(null);
  const curtain = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let on = true;
    loadFonts().finally(() => on && setFonts(true));
    return () => {
      on = false;
    };
  }, []);

  // smooth scroll + master progress
  useEffect(() => {
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const l = new Lenis({ lerp: 0.085, smoothWheel: !getDevice().reducedMotion });
    lenis.current = l;
    l.stop();
    l.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const st = SCENES.map((_, i) =>
      ScrollTrigger.create({
        trigger: `#chapter-${i}`,
        start: "top top",
        end: i === LAST ? "bottom bottom" : "bottom top",
      }),
    );
    // Read progress from layout each tick so fast jumps can never skip a chapter.
    const track = () => {
      const y = window.scrollY;
      let i = st.findIndex((s) => y < s.end);
      if (i < 0) i = LAST;
      const s = st[i];
      live.progress = i + gsap.utils.clamp(0, 1, (y - s.start) / Math.max(1, s.end - s.start));
      const state = useStory.getState();
      if (state.activeScene !== i) state.setActiveScene(i);
    };
    gsap.ticker.add(track);

    const move = (e: PointerEvent) => {
      live.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      live.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    const vis = () => {
      if (!audio.ctx) return;
      if (document.hidden) void audio.ctx.suspend();
      else void audio.ctx.resume();
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", vis);
      gsap.ticker.remove(raf);
      gsap.ticker.remove(track);
      st.forEach((s) => s.kill());
      l.destroy();
      lenis.current = null;
      audio.stopMusic();
    };
  }, []);

  // scrolling is only available once the invitation is open and no card is up
  useEffect(() => {
    if (opened && !modal) lenis.current?.start();
    else lenis.current?.stop();
  }, [opened, modal]);

  useEffect(() => {
    audio.setLevel(SCENES[active].musicLevel);
    audio.setAmbience(["journey", "friendship", "nextchapter"].includes(SCENES[active].id) ? 1 : 0.2);
  }, [active, opened]);

  const jump = useCallback((i: number, duration?: number) => {
    const el = document.getElementById(`chapter-${i}`);
    if (!el || !lenis.current) return;
    const far = Math.abs(live.progress - i);
    // land just past the iris so the chapter is already open
    const top = el.offsetTop + (i === 0 ? 0 : el.offsetHeight * 0.09);
    lenis.current.scrollTo(top, {
      duration: getDevice().reducedMotion ? 0 : (duration ?? Math.min(6, 2 + far * 0.7)),
      immediate: getDevice().reducedMotion,
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    });
  }, []);

  // ceremony beats shared by 3D objects and buttons
  useEffect(() => {
    const slow = getDevice().reducedMotion ? 0.4 : 1;
    let tl: gsap.core.Timeline | null = null;
    let auto: gsap.core.Tween | null = null;

    const offOpen = listen("grad:open-invitation", () => {
      const s = useStory.getState();
      if (!s.ready || s.opening || s.opened) return;
      s.setOpening(true);
      document.body.dataset.cursor = "";
      audio.unlock();
      audio.startMusic();
      audio.play("seal");
      tl = gsap
        .timeline({
          onComplete: () => {
            useStory.getState().setOpened(true);
            auto = gsap.delayedCall(4, () => {
              if (window.scrollY > 8 || useStory.getState().overlay) return;
              jump(1, 5);
            });
          },
        })
        .to(live, { inviteOpen: 0.16, duration: 0.6 * slow, ease: "power2.out" })
        .call(() => audio.play("unfold"))
        .to(live, { inviteOpen: 0.7, duration: 1.9 * slow, ease: "power1.inOut" })
        .call(() => audio.play("sparkle"), [], "-=0.9")
        .to(live, { inviteOpen: 1, duration: 1.2 * slow, ease: "power1.out" });
    });

    const offDiploma = listen("grad:reveal-diploma", () => {
      const s = useStory.getState();
      if (s.revealing || s.diplomaRevealed) return;
      s.setRevealing(true);
      document.body.dataset.cursor = "";
      audio.play("unfold");
      tl = gsap
        .timeline()
        .to(live, { diploma: 1, duration: 3.2 * slow, ease: "sine.inOut" })
        .to(live, { diplomaSeal: 1, duration: 1.8 * slow, ease: "none" })
        .call(() => audio.play("stamp"), [], `-=${1.0 * slow}`)
        .call(() => {
          useStory.getState().setDiplomaRevealed(true);
          audio.play("celebrate");
        });
    });

    const offReplay = listen("grad:replay", () => {
      auto?.kill();
      audio.play("whoosh");
      gsap
        .timeline()
        .to(curtain.current, { autoAlpha: 1, duration: 1.1, ease: "power2.inOut" })
        .call(() => {
          tl?.kill();
          lenis.current?.scrollTo(0, { immediate: true, force: true });
          useStory.getState().resetJourney();
          ScrollTrigger.update();
        })
        .to(curtain.current, { autoAlpha: 0, duration: 1.6, ease: "power2.inOut" }, "+=0.5");
    });

    return () => {
      offOpen();
      offDiploma();
      offReplay();
      tl?.kill();
      auto?.kill();
    };
  }, [jump]);

  const toggleSound = () => {
    const s = useStory.getState();
    s.setMuted(!s.muted);
    audio.setMuted(!s.muted);
  };

  return (
    <>
      <div className="fixed inset-0 z-0" aria-hidden>
        {fonts && <World />}
      </div>
      <Veil />

      <main>
        <h1 className="sr-only">
          {C.graduate.fullName}, {C.graduate.className}, {C.graduate.university}
        </h1>
        {SCENES.map((s, i) => (
          <section
            key={s.id}
            id={`chapter-${i}`}
            aria-label={s.title}
            style={{ height: `${(i === 0 ? 1.6 : C.experience.scrollLengthPerScene) * 100}lvh` }}
          />
        ))}
        <div className="pointer-events-none fixed inset-0 z-10">
          <Chapters />
        </div>
      </main>

      <Hud onJump={jump} onToggleSound={toggleSound} />
      <Modals />
      <div ref={curtain} aria-hidden className="fixed inset-0 z-40 bg-midnight" style={{ opacity: 0, visibility: "hidden" }} />
      <Loader done={ready} />
      <Cursor />
    </>
  );
}

function Loader({ done }: { done: boolean }) {
  return (
    <div
      role="status"
      className={`fixed inset-0 z-[60] grid place-items-center bg-midnight transition-[opacity,visibility] duration-[1400ms] ${done ? "invisible opacity-0" : "opacity-100"}`}
    >
      <LoaderMark />
    </div>
  );
}

function LoaderMark() {
  return (
    <div className="flex flex-col items-center gap-6 px-6 text-center">
      <p className="display text-4xl italic text-ivory sm:text-5xl">{C.graduate.fullName}</p>
      <span className="relative block h-px w-56 overflow-hidden bg-ivory/15">
        <span className="loader-run absolute inset-y-0 left-0 w-1/3 bg-gold" />
      </span>
      <p className="text-sm text-ivory/70">Preparing your invitation</p>
    </div>
  );
}
