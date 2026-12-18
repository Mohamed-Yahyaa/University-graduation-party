"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { graduationConfig as C } from "@/config/graduation.config";
import { useStory, type Overlay } from "@/lib/store";
import { placeholderDataUrl } from "@/lib/textures";
import { audio } from "@/lib/audio";
import { getDevice } from "@/lib/device";

const ease = [0.22, 1, 0.36, 1] as const;

function stepPhoto(d: 1 | -1) {
  const { overlay: o, setOverlay } = useStory.getState();
  if (o?.kind !== "photo") return;
  const i = (o.index + d + o.list.length) % o.list.length;
  setOverlay({ ...o, index: i, memory: o.list[i] });
  audio.play("chime");
}

/** User-supplied files live in /public with unknown dimensions, so a plain img is intended. */
function Photo({ src, index, title, className }: { src?: string; index: number; title: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src || placeholderDataUrl(index, title)}
      alt={src ? title : `Placeholder for the photo “${title}”`}
      className={className}
      onError={(e) => {
        const fb = placeholderDataUrl(index, title);
        if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
      }}
    />
  );
}

function Content({ o }: { o: NonNullable<Overlay> }) {
  const still = getDevice().reducedMotion;
  const rise = {
    initial: { opacity: 0, y: still ? 0 : 50 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.8, ease } },
    exit: { opacity: 0, y: still ? 0 : 24, transition: { duration: 0.3 } },
  };

  if (o.kind === "book") {
    return (
      <motion.div {...rise} className="relative grid w-full max-w-4xl [perspective:1800px] md:grid-cols-2">
        <div className="paper flex flex-col justify-between gap-8 rounded-t-sm p-7 md:min-h-[26rem] md:rounded-l-sm md:rounded-tr-none md:p-12 md:shadow-[inset_-40px_0_50px_-35px_rgba(60,40,20,.5)]">
          <div>
            <h2 className="font-serif text-4xl font-medium leading-none text-burgundy md:text-5xl">{o.book.title}</h2>
            <p className="mt-2 font-caps text-sm">{o.book.year}</p>
          </div>
          <p className="font-serif text-xl leading-relaxed md:text-2xl">{o.book.pageLeft}</p>
        </div>
        <motion.div
          initial={still ? false : { rotateY: -165 }}
          animate={{ rotateY: 0, transition: { duration: 1.3, delay: 0.2, ease } }}
          className="paper flex origin-left items-end rounded-b-sm p-7 [backface-visibility:hidden] md:rounded-r-sm md:rounded-bl-none md:p-12 md:shadow-[inset_40px_0_50px_-35px_rgba(60,40,20,.5)]"
        >
          <p className="font-hand text-3xl leading-snug text-academic md:text-4xl">{o.book.pageRight}</p>
        </motion.div>
      </motion.div>
    );
  }

  if (o.kind === "photo") {
    const many = o.list.length > 1;
    return (
      <motion.div {...rise} className="grid w-full max-w-6xl items-center gap-6 md:grid-cols-[1.25fr_1fr] md:gap-14">
        <motion.figure
          key={o.index}
          initial={{ opacity: 0, scale: still ? 1 : 1.04 }}
          animate={{ opacity: 1, scale: 1, transition: { duration: 0.8, ease } }}
          className="bg-ivory p-3 shadow-2xl md:p-4"
        >
          <Photo src={o.memory.src} index={o.index} title={o.memory.title} className="max-h-[48svh] w-full object-cover md:max-h-[74svh]" />
        </motion.figure>
        <motion.div key={`t${o.index}`} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.8, delay: 0.15 } }}>
          <p className="text-sm text-gold">{o.memory.date}</p>
          <h2 className="display mt-2 text-5xl md:text-7xl">{o.memory.title}</h2>
          <p className="mt-4 font-serif text-2xl italic leading-snug">{o.memory.caption}</p>
          <p className="mt-4 max-w-[52ch] leading-relaxed text-ivory/80">{o.memory.story}</p>
          {many && (
            <div className="mt-7 flex items-center gap-4">
              <button type="button" className="icon-btn" onClick={() => stepPhoto(-1)} aria-label="Previous photograph">
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="icon-btn" onClick={() => stepPhoto(1)} aria-label="Next photograph">
                <ChevronRight size={18} />
              </button>
              <span className="text-sm tabular-nums text-ivory/75">
                {o.index + 1} of {o.list.length}
              </span>
            </div>
          )}
        </motion.div>
      </motion.div>
    );
  }

  if (o.kind === "desk") {
    const i = C.hardWork.deskPhotos.indexOf(o.photo);
    return (
      <motion.figure {...rise} className="paper w-full max-w-md p-4 pb-8 shadow-2xl">
        <Photo src={o.photo.src} index={100 + i} title={o.photo.title} className="aspect-square w-full object-cover" />
        <figcaption className="px-2 pt-5">
          <h2 className="font-hand text-4xl text-academic">{o.photo.title}</h2>
          <p className="mt-2 font-serif text-xl leading-snug">{o.photo.memory}</p>
        </figcaption>
      </motion.figure>
    );
  }

  return (
    <motion.article {...rise} className="w-full max-w-2xl border-y border-gold/50 px-2 py-10 text-center sm:px-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {o.friend.photo && <img src={o.friend.photo} alt={o.friend.name} className="mx-auto mb-6 size-28 rounded-full object-cover ring-1 ring-gold" />}
      <blockquote className="font-serif text-[clamp(1.6rem,3.6vw,2.7rem)] italic leading-[1.22]">“{o.friend.message}”</blockquote>
      <h2 className="gold-text mt-7 font-caps text-xl">{o.friend.name}</h2>
      <p className="mt-1 text-sm text-ivory/75">{o.friend.role}</p>
    </motion.article>
  );
}

const titleOf = (o: NonNullable<Overlay>) =>
  o.kind === "book" ? o.book.title : o.kind === "photo" ? o.memory.title : o.kind === "desk" ? o.photo.title : `Message from ${o.friend.name}`;

export function Modals() {
  const overlay = useStory((s) => s.overlay);
  const setOverlay = useStory((s) => s.setOverlay);
  const dialog = useRef<HTMLDivElement>(null);
  const open = !!overlay;

  useEffect(() => {
    if (!open) return;
    document.body.dataset.cursor = "";
    const before = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOverlay(null);
      if (e.key === "ArrowRight") stepPhoto(1);
      if (e.key === "ArrowLeft") stepPhoto(-1);
      if (e.key === "Tab") {
        const f = [...(dialog.current?.querySelectorAll<HTMLElement>("button") ?? [])];
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      before?.focus?.();
    };
  }, [open, setOverlay]);

  return (
    <AnimatePresence>
      {overlay && (
        <motion.div
          key={overlay.kind}
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label={titleOf(overlay)}
          data-lenis-prevent
          className="fixed inset-0 z-50 overflow-y-auto bg-midnight/90"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.5 } }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
        >
          <div
            className="flex min-h-full items-center justify-center px-5 py-20 sm:px-10"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOverlay(null);
            }}
          >
            <Content o={overlay} />
          </div>
          <button type="button" data-close className="icon-btn !fixed right-4 top-4 sm:right-7 sm:top-7" onClick={() => setOverlay(null)} aria-label="Close">
            <X size={18} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
