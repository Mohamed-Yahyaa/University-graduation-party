import { create } from "zustand";
import type { Memory, FriendMessage, BookStory, DeskPhoto } from "@/config/graduation.config";

/**
 * Hot values written every frame / scroll tick. Read these inside useFrame and
 * GSAP callbacks; they never cause React renders.
 */
export const live = {
  /** Global story progress: chapter index + local 0..1 (e.g. 3.42). */
  progress: 0,
  /** Smoothed pointer in NDC (-1..1). */
  pointer: { x: 0, y: 0 },
  /** Invitation open animation 0..1 (seal break → flaps open → light). */
  inviteOpen: 0,
  /** Diploma unroll 0..1. */
  diploma: 0,
  /** Gold seal stamp 0..1. */
  diplomaSeal: 0,
};

export type Overlay =
  | { kind: "book"; book: BookStory; index: number }
  | { kind: "photo"; memory: Memory; index: number; list: Memory[] }
  | { kind: "desk"; photo: DeskPhoto }
  | { kind: "friend"; friend: FriendMessage; index: number }
  | null;

interface UIState {
  ready: boolean;
  opened: boolean;
  /** Seal broken, gatefold still moving. */
  opening: boolean;
  /** Diploma unrolling. */
  revealing: boolean;
  tossCount: number;
  activeScene: number;
  muted: boolean;
  overlay: Overlay;
  hoveredPhoto: number;
  diplomaRevealed: boolean;
  capsTossed: boolean;
  finaleCelebrated: boolean;
  openedBooks: number[];
  visitedStars: number[];
  replayToken: number;
  celebrateCount: number;
  celebrate: () => void;
  setReady: (v: boolean) => void;
  setOpened: (v: boolean) => void;
  setOpening: (v: boolean) => void;
  setRevealing: (v: boolean) => void;
  tossCaps: () => void;
  setActiveScene: (i: number) => void;
  setMuted: (v: boolean) => void;
  setOverlay: (o: Overlay) => void;
  setHoveredPhoto: (i: number) => void;
  setDiplomaRevealed: (v: boolean) => void;
  setFinaleCelebrated: (v: boolean) => void;
  markBook: (i: number) => void;
  markStar: (i: number) => void;
  resetJourney: () => void;
}

export const useStory = create<UIState>((set) => ({
  ready: false,
  opened: false,
  opening: false,
  revealing: false,
  tossCount: 0,
  activeScene: 0,
  muted: false,
  overlay: null,
  hoveredPhoto: -1,
  diplomaRevealed: false,
  capsTossed: false,
  finaleCelebrated: false,
  openedBooks: [],
  visitedStars: [],
  replayToken: 0,
  celebrateCount: 0,
  celebrate: () => set((s) => ({ celebrateCount: s.celebrateCount + 1, finaleCelebrated: true })),
  setReady: (ready) => set({ ready }),
  setOpened: (opened) => set({ opened }),
  setOpening: (opening) => set({ opening }),
  setRevealing: (revealing) => set({ revealing }),
  tossCaps: () => set((s) => ({ capsTossed: true, tossCount: s.tossCount + 1 })),
  setActiveScene: (activeScene) => set({ activeScene }),
  setMuted: (muted) => set({ muted }),
  setOverlay: (overlay) => set({ overlay }),
  setHoveredPhoto: (hoveredPhoto) => set({ hoveredPhoto }),
  setDiplomaRevealed: (diplomaRevealed) => set({ diplomaRevealed }),
  setFinaleCelebrated: (finaleCelebrated) => set({ finaleCelebrated }),
  markBook: (i) => set((s) => ({ openedBooks: s.openedBooks.includes(i) ? s.openedBooks : [...s.openedBooks, i] })),
  markStar: (i) => set((s) => ({ visitedStars: s.visitedStars.includes(i) ? s.visitedStars : [...s.visitedStars, i] })),
  resetJourney: () => {
    live.inviteOpen = 0;
    live.diploma = 0;
    live.diplomaSeal = 0;
    live.progress = 0;
    set((s) => ({
      opened: false,
      opening: false,
      revealing: false,
      tossCount: 0,
      celebrateCount: 0,
      activeScene: 0,
      overlay: null,
      hoveredPhoto: -1,
      diplomaRevealed: false,
      capsTossed: false,
      finaleCelebrated: false,
      openedBooks: [],
      visitedStars: [],
      replayToken: s.replayToken + 1,
    }));
  },
}));
