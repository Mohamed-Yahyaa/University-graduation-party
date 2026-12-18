"use client";

import dynamic from "next/dynamic";
import { graduationConfig as C } from "@/config/graduation.config";

/** Three.js and the whole film load as a separate browser-only chunk. */
const Experience = dynamic(() => import("./Experience"), {
  ssr: false,
  loading: () => (
    <div role="status" className="fixed inset-0 grid place-items-center bg-midnight">
      <div className="flex flex-col items-center gap-6 px-6 text-center">
        <p className="display text-4xl italic text-ivory sm:text-5xl">{C.graduate.fullName}</p>
        <span className="relative block h-px w-56 overflow-hidden bg-ivory/15">
          <span className="loader-run absolute inset-y-0 left-0 w-1/3 bg-gold" />
        </span>
        <p className="text-sm text-ivory/70">Preparing your invitation</p>
      </div>
    </div>
  ),
});

export function ExperienceLoader() {
  return <Experience />;
}
