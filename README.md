# The Graduation Experience

A scroll-driven 3D graduation film in eight chapters, from a wax-sealed invitation to a sunrise finale. Built with Next.js, React Three Fiber, GSAP and Lenis.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Make it yours

Everything personal lives in [`src/config/graduation.config.ts`](src/config/graduation.config.ts): names, degree, books, memories, friends' messages, diploma wording, colours, sound and pacing.

- **Photos:** put files in `public/memories/` and set `src: "/memories/first-day.jpg"` on a memory, desk photo (`src`) or friend (`photo`). Anything without a photo shows a numbered placeholder.
- **Music:** put a file in `public/audio/` and set `audio.musicUrl`. Without one, a score is synthesized in the browser. All sound effects are synthesized.
- **Chapters:** remove ids from `experience.scenes` to hide chapters. The invitation is always shown.
- **Motion:** `experience.animationIntensity` runs from 0 (calm) to 1 (full). Visitors who ask for reduced motion get a calmer version automatically.
- **Colours:** `theme` recolours the interface and most printed surfaces. Scene lighting and 3D materials are set in each scene file.

## How it fits together

| Path | What it does |
| --- | --- |
| `src/components/Experience.tsx` | Scroll, story progress, opening / diploma / replay sequences |
| `src/components/canvas/scenes/` | One 3D scene per chapter |
| `src/components/canvas/props`, `effects` | Graduation cap, sky, particles, confetti, fireworks |
| `src/components/ui/Chapters.tsx` | On-screen text and buttons for each chapter |
| `src/lib/textures.ts` | Draws the invitation, diploma, books, photos and banners |
| `src/lib/audio.ts` | Score and sound effects |

Browsers without WebGL 2 or JavaScript get a text version of the story.
