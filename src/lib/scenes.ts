import { graduationConfig, type SceneId } from "@/config/graduation.config";

export interface SceneMeta {
  id: SceneId;
  numeral: string;
  title: string;
  /** Intensity of the score during this chapter (0..1). */
  musicLevel: number;
}

const ALL: SceneMeta[] = [
  { id: "invitation", numeral: "I", title: "The Invitation", musicLevel: 0.25 },
  { id: "journey", numeral: "II", title: "The Journey Begins", musicLevel: 0.45 },
  { id: "hardwork", numeral: "III", title: "The Years of Hard Work", musicLevel: 0.4 },
  { id: "memories", numeral: "IV", title: "The Memories", musicLevel: 0.55 },
  { id: "friendship", numeral: "V", title: "Friendship & University Life", musicLevel: 0.6 },
  { id: "reveal", numeral: "VI", title: "The Reveal", musicLevel: 0.85 },
  { id: "ceremony", numeral: "VII", title: "The Ceremony", musicLevel: 0.75 },
  { id: "nextchapter", numeral: "VIII", title: "The Next Chapter", musicLevel: 1 },
];

const enabled = new Set<SceneId>(["invitation", ...graduationConfig.experience.scenes]);

/** The chapters in play, in story order. Index in this array = chapter index. */
export const SCENES: SceneMeta[] = ALL.filter((s) => enabled.has(s.id)).map((s, i) => ({
  ...s,
  numeral: ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][i],
}));

export const sceneIndex = (id: SceneId) => SCENES.findIndex((s) => s.id === id);
