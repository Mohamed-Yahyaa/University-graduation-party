"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, GraduationCap, Image as ImageIcon, RotateCcw, ScrollText, Sparkles } from "lucide-react";
import { Fragment, type ComponentType } from "react";
import { graduationConfig as C, type SceneId } from "@/config/graduation.config";
import { SCENES } from "@/lib/scenes";
import { useStory } from "@/lib/store";
import { audio } from "@/lib/audio";
import { emit } from "@/lib/events";
import { beat, ChapterOverlay, Split, words } from "./chapter";
import { MagneticButton } from "./MagneticButton";

const G = C.graduate;
const ease = [0.22, 1, 0.36, 1] as const;

function Eyebrow({ index, children }: { index: number; children: string }) {
  return (
    <p className="eyebrow text-shade !text-ivory">
      Chapter {SCENES[index].numeral} <span className="mx-2 opacity-60">—</span> {children}
    </p>
  );
}

// ───────────────────────────── I ─────────────────────────────

function Invitation({ index }: { index: number }) {
  const ready = useStory((s) => s.ready);
  const opened = useStory((s) => s.opened);
  const opening = useStory((s) => s.opening);
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        tl.fromTo(q(".intro-ui"), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.18, ease: "none" }, 0.02);
      }}
    >
      <div className="intro-ui absolute inset-0">
        <AnimatePresence>
          {ready && !opening && !opened && (
            <motion.div
              key="closed"
              className="absolute inset-x-0 bottom-[max(5vh,2rem)] flex flex-col items-center gap-4 px-6 text-center"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 1.4, delay: 0.9, ease } }}
              exit={{ opacity: 0, y: 12, transition: { duration: 0.4 } }}
            >
              <MagneticButton onClick={() => emit("grad:open-invitation")}>Open invitation</MagneticButton>
              <p className="text-shade text-xs tracking-wide text-ivory/75">Best experienced with sound</p>
            </motion.div>
          )}
          {opened && (
            <motion.div
              key="open"
              className="absolute inset-x-0 bottom-[max(3vh,1rem)] flex flex-col items-center gap-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 1 } }}
              exit={{ opacity: 0 }}
            >
              <p className="text-shade text-xs tracking-wide text-ivory/85">Scroll to step inside</p>
              <span className="scroll-cue" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── II ─────────────────────────────

function Journey({ index }: { index: number }) {
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        beat(tl, q(".j-eye"), 0.07, 0.36);
        words(tl, q(".j-head")[0], 0.09, 0.36);
        words(tl, q(".j-body")[0], 0.38, 0.58);
        beat(tl, q(".j-card"), 0.6, 0.86, { y: 60 });
      }}
    >
      <div className="absolute inset-x-0 top-[10vh] flex flex-col items-center gap-4 px-6 text-center">
        <div className="j-eye beat">
          <Eyebrow index={index}>{C.journey.startYear}</Eyebrow>
        </div>
        <h2 className="j-head beat display text-shade max-w-[18ch] text-[clamp(2.7rem,6.2vw,6rem)]">
          <Split text={C.journey.headline} />
        </h2>
      </div>
      <div className="absolute inset-x-0 top-[12vh] px-6 sm:top-[5vh] text-center">
        <p className="j-body beat text-shade mx-auto max-w-[34ch] font-serif text-[clamp(1.7rem,3.6vw,3.2rem)] italic leading-[1.15]">
          <Split text={C.journey.body} />
        </p>
      </div>
      <dl className="j-card beat absolute inset-x-5 bottom-[12vh] rounded-sm border-t border-gold/60 bg-midnight/75 p-6 sm:inset-x-auto sm:left-[6vw] sm:w-[25rem] sm:p-8">
        {[
          ["University", G.university],
          ["Faculty", G.faculty],
          ["Degree", G.degree],
          ["Graduation", G.graduationYear],
        ].map(([k, v]) => (
          <div key={k} className="border-b border-ivory/10 py-3 last:border-0 last:pb-0 first:pt-0">
            <dt className="text-xs text-gold">{k}</dt>
            <dd className="mt-1 font-serif text-xl leading-tight sm:text-2xl">{v}</dd>
          </div>
        ))}
      </dl>
    </ChapterOverlay>
  );
}

// ───────────────────────────── III ─────────────────────────────

function HardWork({ index }: { index: number }) {
  const opened = useStory((s) => s.openedBooks.length);
  const msgs = C.hardWork.messages;
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        beat(tl, q(".h-title"), 0.09, 0.26);
        const a = 0.27;
        const step = 0.54 / msgs.length;
        q(".h-msg").forEach((el, i) => words(tl, el, a + i * step, a + (i + 1) * step - 0.004));
        beat(tl, q(".h-hint"), 0.28, 0.82, { y: 12, blur: 0 });
      }}
    >
      <div className="h-title beat absolute inset-x-0 top-[11vh] sm:top-[7vh] flex flex-col items-center gap-4 px-6 text-center">
        <Eyebrow index={index}>The long nights</Eyebrow>
        <h2 className="display text-shade max-w-[24ch] text-[clamp(2.1rem,4vw,3.9rem)]">Behind every achievement, there is a story.</h2>
      </div>
      <div className="absolute inset-x-0 top-[13vh] grid sm:top-[8vh] justify-items-center px-6 text-center">
        {msgs.map((m) => (
          <p key={m} className="h-msg beat display text-shade [grid-area:1/1] text-[clamp(2.4rem,5.4vw,5.2rem)] italic">
            <Split text={m} />
          </p>
        ))}
      </div>
      <div className="h-hint beat absolute inset-x-0 bottom-[9vh] flex justify-center px-4">
        <span className="hint-chip">
          <BookOpen size={15} className="shrink-0 text-gold" />
          {opened ? `${opened} of ${C.hardWork.books.length} books opened` : "Open a book"}
          <ImageIcon size={15} className="ml-2 shrink-0 text-gold" /> or pick up a photograph
        </span>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── IV ─────────────────────────────

function Memories({ index }: { index: number }) {
  const hovered = useStory((s) => s.hoveredPhoto);
  const m = C.memories.items[hovered];
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        words(tl, q(".m-head")[0], 0.05, 0.24);
        beat(tl, q(".m-hint"), 0.2, 0.84, { y: 12, blur: 0 });
        words(tl, q(".m-sub")[0], 0.84, 0.965);
      }}
    >
      <div className="absolute inset-x-0 top-[12vh] px-6 text-center sm:top-[7vh]">
        <h2 className="m-head beat display text-shade mx-auto max-w-[30ch] text-[clamp(2.4rem,4.6vw,4.5rem)]">
          <Split text={C.memories.headline} />
        </h2>
      </div>
      <div className="absolute inset-0 grid place-items-center px-6 text-center">
        <p className="m-sub beat display text-shade max-w-[16ch] text-[clamp(2.2rem,5.6vw,5.2rem)] italic">
          <Split text={C.memories.subline} />
        </p>
      </div>
      <div className="m-hint beat absolute inset-x-0 bottom-[9vh] flex justify-center px-4">
        <span className="hint-chip">
          <ImageIcon size={15} className="text-gold" />
          {m ? `${m.title}, ${m.date}` : "Select a photograph to relive it"}
        </span>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── V ─────────────────────────────

function Friendship({ index }: { index: number }) {
  const visited = useStory((s) => s.visitedStars.length);
  const msgs = C.friendship.messages;
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        const step = 0.74 / msgs.length;
        q(".f-msg").forEach((el, i) => words(tl, el, 0.1 + i * step, 0.1 + (i + 1) * step - 0.004));
        beat(tl, q(".f-hint"), 0.28, 0.84, { y: 12, blur: 0 });
      }}
    >
      <div className="absolute inset-x-0 bottom-[28vh] grid items-end justify-items-center px-6 text-center">
        {msgs.map((m) => (
          <p key={m} className="f-msg beat display text-shade max-w-[30ch] [grid-area:1/1] text-[clamp(2.2rem,4.6vw,4.4rem)]">
            <Split text={m} />
          </p>
        ))}
      </div>
      <div className="f-hint beat absolute inset-x-0 bottom-[9vh] flex justify-center px-4">
        <span className="hint-chip">
          <Sparkles size={15} className="text-gold" />
          {visited ? `${visited} of ${C.friendship.people.length} messages read` : "Touch a star to read its message"}
        </span>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── VI ─────────────────────────────

function Reveal({ index }: { index: number }) {
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        words(tl, q(".r-one")[0], 0.3, 0.45);
        beat(tl, q(".r-two"), 0.46, 0.6, { scale: 1.5, y: 0, blur: 24 });
        beat(tl, q(".r-name"), 0.64, 0.92, { scale: 1.25, y: 0, blur: 22, inDur: 0.08 });
        tl.fromTo(q(".r-rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.08, ease: "power3.out" }, 0.7);
        beat(tl, q(".r-class"), 0.72, 0.92, { y: 24 });
      }}
    >
      <div className="absolute inset-x-0 bottom-[12vh] px-6 text-center">
        <h2 className="r-one beat font-caps text-shade mx-auto max-w-[20ch] text-[clamp(1.6rem,4.6vw,4.2rem)] uppercase leading-tight tracking-[0.06em]">
          <Split text={C.reveal.lineOne} />
        </h2>
      </div>
      <div className="absolute inset-x-0 bottom-[10vh] px-6 text-center">
        <p className="r-two beat">
          <span className="display gold-text inline-block pb-[0.15em] text-[clamp(4rem,13vw,12rem)] italic">{C.reveal.lineTwo}</span>
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-[11vh] flex flex-col items-center gap-6 px-4 text-center">
        <p className="r-name beat">
          <span className="display gold-text inline-block pb-[0.12em] text-[clamp(3rem,10.5vw,10.5rem)]">{G.fullName}</span>
        </p>
        <span className="r-rule hairline block w-[min(60vw,32rem)]" />
        <p className="r-class beat font-caps text-shade text-[clamp(1rem,2vw,1.7rem)] uppercase tracking-[0.3em]">Class of {G.graduationYear}</p>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── VII ─────────────────────────────

function Ceremony({ index }: { index: number }) {
  const revealed = useStory((s) => s.diplomaRevealed);
  const tossed = useStory((s) => s.capsTossed);
  const revealing = useStory((s) => s.revealing);
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        beat(tl, q(".c-title"), 0.1, 0.3);
        beat(tl, q(".c-ui"), 0.34, 0.86, { y: 24, blur: 0 });
      }}
    >
      <div className="c-title beat absolute inset-x-0 bottom-[14vh] flex flex-col items-center gap-4 px-6 text-center">
        <Eyebrow index={index}>{C.invitation.venue}</Eyebrow>
        <h2 className="display text-shade max-w-[18ch] text-[clamp(2.2rem,5.4vw,5rem)]">A moment worth celebrating forever.</h2>
      </div>
      <div className="c-ui beat absolute inset-x-0 bottom-0 flex justify-center px-5 pb-[6vh]">
        <div className={`absolute inset-x-0 bottom-0 -z-10 h-[42vh] bg-linear-to-t from-black via-black/80 to-transparent transition-opacity duration-1000 ${revealed ? "opacity-100" : "opacity-0"}`} />
        <AnimatePresence mode="wait">
          {!revealed && !revealing && (
            <motion.div key="ask" exit={{ opacity: 0, y: 10 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <MagneticButton onClick={() => emit("grad:reveal-diploma")}>
                <ScrollText size={16} /> Reveal the diploma
              </MagneticButton>
            </motion.div>
          )}
          {revealed && (
            <motion.div
              key="done"
              className="flex flex-col items-center gap-3 text-center"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 1.2, ease } }}
              exit={{ opacity: 0 }}
            >
              <h3 className="font-caps gold-text text-[clamp(1.5rem,3.6vw,3rem)] uppercase leading-tight tracking-[0.05em]">{C.ceremony.headline}</h3>
              <p className="text-shade max-w-[44ch] font-serif text-lg italic leading-snug sm:text-xl">{C.ceremony.body}</p>
              <MagneticButton
                className="mt-1"
                variant="ghost"
                onClick={() => {
                  useStory.getState().tossCaps();
                  audio.play("whoosh");
                  audio.play("celebrate");
                }}
              >
                <GraduationCap size={16} /> {tossed ? "Toss again" : "Toss the caps"}
              </MagneticButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ChapterOverlay>
  );
}

// ───────────────────────────── VIII ─────────────────────────────

function NextChapter({ index }: { index: number }) {
  const [one, two, three] = C.finale.lines;
  return (
    <ChapterOverlay
      index={index}
      build={(tl, q) => {
        words(tl, q(".n-1")[0], 0.08, 0.25);
        words(tl, q(".n-2")[0], 0.26, 0.43);
        words(tl, q(".n-3")[0], 0.44, 0.63);
        tl.fromTo(q(".n-scrim"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14 }, 0.68);
        q(".n-fin").forEach((el, i) => beat(tl, el, 0.72 + i * 0.035, 1, { hold: true, y: 40 }));
      }}
    >
      <div className="absolute inset-x-0 top-[14vh] grid justify-items-center px-6 text-center">
        {[one, two, three].map((l, i) => (
          <h2
            key={l}
            className={`n-${i + 1} beat font-caps [grid-area:1/1] max-w-[16ch] text-[clamp(2rem,6.4vw,6rem)] uppercase leading-[1.08] tracking-[0.03em] text-academic`}
          >
            <Split text={l} />
          </h2>
        ))}
      </div>
      <div className="n-scrim beat absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,rgba(7,20,38,.5),transparent_70%)]" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-5 pt-[16vh] text-center sm:gap-5">
        <p className="n-fin beat font-caps text-[clamp(0.95rem,1.8vw,1.5rem)] uppercase tracking-[0.24em] text-shade text-ivory">{C.finale.congratulations},</p>
        <h2 className="n-fin beat">
          <span className="display gold-text inline-block pb-[0.12em] text-[clamp(3.2rem,min(10vw,17vh),9.5rem)]">{G.fullName}!</span>
        </h2>
        <p className="n-fin beat max-w-[38ch] text-shade font-serif text-[clamp(1.35rem,2.4vw,2.1rem)] italic leading-snug">{C.finale.message}</p>
        <p className="n-fin beat font-caps text-[clamp(0.7rem,1.1vw,0.95rem)] uppercase tracking-[0.2em] text-ivory">
          Class of {G.graduationYear} — {C.finale.signoff}.
        </p>
        <div className="n-fin beat mt-3 flex flex-wrap justify-center gap-4">
          <MagneticButton onClick={() => emit("grad:replay")}>
            <RotateCcw size={15} /> Replay experience
          </MagneticButton>
          <MagneticButton
            variant="ghost"
            onClick={() => {
              useStory.getState().celebrate();
              audio.play("celebrate");
            }}
          >
            <Sparkles size={15} /> More fireworks
          </MagneticButton>
        </div>
      </div>
    </ChapterOverlay>
  );
}

const REGISTRY: Record<SceneId, ComponentType<{ index: number }>> = {
  invitation: Invitation,
  journey: Journey,
  hardwork: HardWork,
  memories: Memories,
  friendship: Friendship,
  reveal: Reveal,
  ceremony: Ceremony,
  nextchapter: NextChapter,
};

export function Chapters() {
  return (
    <Fragment>
      {SCENES.map((s, i) => {
        const O = REGISTRY[s.id];
        return <O key={s.id} index={i} />;
      })}
    </Fragment>
  );
}
