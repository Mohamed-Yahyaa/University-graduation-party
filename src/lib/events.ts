/** Story events raised by both the 3D objects and the HTML controls. */
export type StoryEvent = "grad:open-invitation" | "grad:reveal-diploma" | "grad:replay";

export const emit = (e: StoryEvent) => window.dispatchEvent(new CustomEvent(e));

export function listen(e: StoryEvent, fn: () => void) {
  window.addEventListener(e, fn);
  return () => window.removeEventListener(e, fn);
}
