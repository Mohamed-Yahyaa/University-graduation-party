/**
 * Procedural canvas textures. Every printed surface in the film is drawn here
 * with the site's real webfonts, so the 3D world and the HTML typography share
 * one visual identity. "Layered" textures also return gold masks that drive
 * metalness / roughness / bump, so foil lettering catches light like real
 * hot-foil stamping.
 */
import * as THREE from "three";
import { graduationConfig as C } from "@/config/graduation.config";
import { rng } from "./math";

const T = C.theme;
const cache = new Map<string, unknown>();
function memo<V>(key: string, make: () => V): V {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as V;
}
export function clearTextureCache() {
  cache.clear();
}

export const fonts = {
  serif: "'Cormorant Garamond', Georgia, serif",
  caps: "Cinzel, 'Times New Roman', serif",
  sans: "Manrope, system-ui, sans-serif",
  hand: "Caveat, cursive",
  script: "'Pinyon Script', cursive",
};

/** Resolve next/font family names from CSS variables (call once fonts are ready). */
export function resolveFonts() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
  fonts.serif = v("--nf-serif", fonts.serif);
  fonts.caps = v("--nf-caps", fonts.caps);
  fonts.sans = v("--nf-sans", fonts.sans);
  fonts.hand = v("--nf-hand", fonts.hand);
  fonts.script = v("--nf-script", fonts.script);
}

export async function loadFonts() {
  resolveFonts();
  const specs = [
    `500 40px ${fonts.serif}`,
    `italic 500 40px ${fonts.serif}`,
    `600 40px ${fonts.serif}`,
    `500 40px ${fonts.caps}`,
    `700 40px ${fonts.caps}`,
    `500 40px ${fonts.sans}`,
    `500 40px ${fonts.hand}`,
    `400 40px ${fonts.script}`,
  ];
  await Promise.all(specs.map((s) => document.fonts.load(s).catch(() => null)));
  await document.fonts.ready;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function tex(c: HTMLCanvasElement, color = true) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#9c7a3c");
  g.addColorStop(0.25, "#f3dca0");
  g.addColorStop(0.5, "#c89f55");
  g.addColorStop(0.75, "#f6e3b0");
  g.addColorStop(1, "#a8823f");
  return g;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 1) {
  const r = rng(seed);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function fibers(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, count: number, seed = 2) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.6;
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI * 2;
    const l = 4 + r() * 16;
    ctx.globalAlpha = 0.05 + r() * 0.08;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  ctx.fillText(line, x, yy);
  return yy;
}

export interface Layered {
  map: THREE.Texture;
  metal: THREE.Texture;
  rough: THREE.Texture;
  bump: THREE.Texture;
}

/**
 * Draw a surface twice: once in color, once as a mask. `gold(ctx, fill)` must
 * draw only the foil elements using `fill` as the fillStyle/strokeStyle.
 */
function layered(
  w: number,
  h: number,
  base: (ctx: CanvasRenderingContext2D) => void,
  gold: (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient) => void,
  baseRough = 0.85,
): Layered {
  const [c1, x1] = canvas(w, h);
  base(x1);
  gold(x1, goldGradient(x1, 0, 0, w, h));
  const [c2, x2] = canvas(w, h);
  x2.fillStyle = "#000";
  x2.fillRect(0, 0, w, h);
  gold(x2, "#fff");
  const [c3, x3] = canvas(w, h);
  const r = Math.round(baseRough * 255);
  x3.fillStyle = `rgb(${r},${r},${r})`;
  x3.fillRect(0, 0, w, h);
  gold(x3, "rgb(70,70,70)");
  const [c4, x4] = canvas(w, h);
  x4.fillStyle = "#000";
  x4.fillRect(0, 0, w, h);
  x4.filter = "blur(1.5px)";
  gold(x4, "#fff");
  return { map: tex(c1), metal: tex(c2, false), rough: tex(c3, false), bump: tex(c4, false) };
}

// ───────────────────────────── emblem ─────────────────────────────

function laurel(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, fill: string | CanvasGradient, side: 1 | -1) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.lineWidth = R * 0.02;
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI * (side === 1 ? 0.62 : 0.38), Math.PI * (side === 1 ? 1.32 : -0.32), side === -1);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (side === 1 ? 0.66 + i * 0.075 : 0.34 - i * 0.075);
    const x = cx + Math.cos(a) * R;
    const y = cy + Math.sin(a) * R;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + (side === 1 ? Math.PI * 0.85 : -Math.PI * 0.85) * 0.5 + Math.PI / 2);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * R * 0.07, 0, R * 0.085, R * 0.032, s * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Draw the university crest centered at (cx, cy). */
export function drawCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, fill: string | CanvasGradient, opts?: { text?: boolean }) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  laurel(ctx, cx, cy, R, fill, 1);
  laurel(ctx, cx, cy, R, fill, -1);
  // shield
  const s = R * 0.62;
  ctx.lineWidth = R * 0.03;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.7, cy - s * 0.75);
  ctx.lineTo(cx + s * 0.7, cy - s * 0.75);
  ctx.lineTo(cx + s * 0.7, cy + s * 0.05);
  ctx.quadraticCurveTo(cx + s * 0.66, cy + s * 0.7, cx, cy + s * 0.95);
  ctx.quadraticCurveTo(cx - s * 0.66, cy + s * 0.7, cx - s * 0.7, cy + s * 0.05);
  ctx.closePath();
  ctx.stroke();
  // open book
  ctx.lineWidth = R * 0.018;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.18);
  ctx.quadraticCurveTo(cx - s * 0.25, cy - s * 0.32, cx - s * 0.48, cy - s * 0.22);
  ctx.lineTo(cx - s * 0.48, cy + s * 0.22);
  ctx.quadraticCurveTo(cx - s * 0.25, cy + s * 0.12, cx, cy + s * 0.26);
  ctx.quadraticCurveTo(cx + s * 0.25, cy + s * 0.12, cx + s * 0.48, cy + s * 0.22);
  ctx.lineTo(cx + s * 0.48, cy - s * 0.22);
  ctx.quadraticCurveTo(cx + s * 0.25, cy - s * 0.32, cx, cy - s * 0.18);
  ctx.lineTo(cx, cy + s * 0.26);
  ctx.stroke();
  // star above book
  star(ctx, cx, cy - s * 0.5, s * 0.13);
  // chevron below
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.35, cy + s * 0.45);
  ctx.lineTo(cx, cy + s * 0.62);
  ctx.lineTo(cx + s * 0.35, cy + s * 0.45);
  ctx.stroke();
  if (opts?.text !== false) {
    ctx.font = `600 ${R * 0.13}px ${fonts.caps}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(C.graduate.universityShort.split("").join(" "), cx, cy + R * 1.12);
  }
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function ornamentRule(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, fill: string | CanvasGradient) {
  ctx.save();
  ctx.strokeStyle = fill;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y);
  ctx.lineTo(cx - 16, y);
  ctx.moveTo(cx + 16, y);
  ctx.lineTo(cx + w / 2, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, y - 9);
  ctx.lineTo(cx + 9, y);
  ctx.lineTo(cx, y + 9);
  ctx.lineTo(cx - 9, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Gold crest on transparent background (sprites, screens, embossing). */
export function crestTexture(size = 1024) {
  return memo(`crest${size}`, () => {
    const [c, x] = canvas(size, size);
    drawCrest(x, size / 2, size * 0.44, size * 0.34, goldGradient(x, 0, 0, size, size), { text: false });
    return tex(c);
  });
}

// ───────────────────────────── invitation ─────────────────────────────

export const INVITE_W = 1024;
export const INVITE_H = 1434; // 3 : 4.2

export function invitationCover() {
  return memo("inviteCover", () =>
    layered(
      INVITE_W,
      INVITE_H,
      (ctx) => {
        const g = ctx.createLinearGradient(0, 0, INVITE_W, INVITE_H);
        g.addColorStop(0, "#0d2442");
        g.addColorStop(1, "#06121f");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, INVITE_W, INVITE_H);
        // linen weave
        ctx.globalAlpha = 0.05;
        ctx.fillStyle = "#fff";
        for (let y = 0; y < INVITE_H; y += 3) ctx.fillRect(0, y, INVITE_W, 1);
        for (let x = 0; x < INVITE_W; x += 3) ctx.fillRect(x, 0, 1, INVITE_H);
        ctx.globalAlpha = 1;
        grain(ctx, INVITE_W, INVITE_H, 14, 7);
      },
      (ctx, fill) => {
        const W = INVITE_W;
        const H = INVITE_H;
        ctx.strokeStyle = fill;
        ctx.fillStyle = fill;
        ctx.lineWidth = 4;
        ctx.strokeRect(48, 48, W - 96, H - 96);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(66, 66, W - 132, H - 132);
        // corner flourishes
        for (const [cx, cy, sx, sy] of [
          [66, 66, 1, 1],
          [W - 66, 66, -1, 1],
          [66, H - 66, 1, -1],
          [W - 66, H - 66, -1, -1],
        ]) {
          ctx.beginPath();
          ctx.arc(cx + sx * 30, cy + sy * 30, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx + sx * 30, cy + sy * 30, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCrest(ctx, W / 2, 290, 130, fill, { text: false });
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `500 30px ${fonts.caps}`;
        ctx.fillText("Y O U   A R E   C O R D I A L L Y", W / 2, 490);
        ctx.fillText("I N V I T E D", W / 2, 534);
        ctx.font = `italic 500 92px ${fonts.serif}`;
        ctx.fillText("A Celebration", W / 2, 935);
        ctx.font = `italic 500 72px ${fonts.serif}`;
        ctx.fillText("of Achievement", W / 2, 1015);
        ornamentRule(ctx, W / 2, 1095, 420, fill);
        ctx.font = `600 34px ${fonts.caps}`;
        ctx.fillText(C.graduate.className.toUpperCase(), W / 2, 1165);
        ctx.font = `500 24px ${fonts.caps}`;
        ctx.fillText(C.graduate.university.toUpperCase(), W / 2, 1270);
      },
      0.7,
    ),
  );
}

export function invitationInner() {
  return memo("inviteInner", () =>
    layered(
      INVITE_W,
      INVITE_H,
      (ctx) => {
        ctx.fillStyle = T.ivory;
        ctx.fillRect(0, 0, INVITE_W, INVITE_H);
        fibers(ctx, INVITE_W, INVITE_H, "#8a7a5a", 2600, 3);
        grain(ctx, INVITE_W, INVITE_H, 10, 4);
        // deckled vignette
        const v = ctx.createRadialGradient(INVITE_W / 2, INVITE_H / 2, INVITE_W * 0.3, INVITE_W / 2, INVITE_H / 2, INVITE_H * 0.75);
        v.addColorStop(0, "rgba(0,0,0,0)");
        v.addColorStop(1, "rgba(120,90,40,0.18)");
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, INVITE_W, INVITE_H);
        ctx.fillStyle = T.academic;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `500 26px ${fonts.caps}`;
        ctx.fillText(C.invitation.subline.toUpperCase().split("").join(" ").replace(/ {3}/g, "   "), INVITE_W / 2, 560);
        ctx.font = `italic 500 48px ${fonts.serif}`;
        ctx.fillStyle = "#2a3346";
        wrapText(ctx, C.invitation.headline, INVITE_W / 2, 1010, 760, 60);
        ctx.font = `500 26px ${fonts.sans}`;
        ctx.fillStyle = "#4b5468";
        ctx.fillText(C.graduate.degree, INVITE_W / 2, 790);
        ctx.font = `500 22px ${fonts.caps}`;
        ctx.fillText(`${C.invitation.ceremonyDate.toUpperCase()}  ·  ${C.invitation.venue.toUpperCase()}`, INVITE_W / 2, 1250);
      },
      (ctx, fill) => {
        ctx.strokeStyle = fill;
        ctx.fillStyle = fill;
        ctx.lineWidth = 3;
        ctx.strokeRect(56, 56, INVITE_W - 112, INVITE_H - 112);
        drawCrest(ctx, INVITE_W / 2, 300, 120, fill, { text: false });
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `400 120px ${fonts.script}`;
        ctx.fillText(C.graduate.fullName, INVITE_W / 2, 680);
        ornamentRule(ctx, INVITE_W / 2, 880, 380, fill);
        ctx.font = `700 44px ${fonts.caps}`;
        ctx.fillText(`CLASS OF ${C.graduate.graduationYear}`, INVITE_W / 2, 1170);
      },
      0.9,
    ),
  );
}

/** Ivory back of the gatefold flaps. */
export function paperTexture(key = "paper", tone = T.ivory, w = 512, h = 512) {
  return memo(key, () => {
    const [c, x] = canvas(w, h);
    x.fillStyle = tone;
    x.fillRect(0, 0, w, h);
    fibers(x, w, h, "#8a7a5a", (w * h) / 300, 11);
    grain(x, w, h, 12, 12);
    const t = tex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

/** Monogram bump for the wax seal. */
export function sealBump() {
  return memo("sealBump", () => {
    const s = 512;
    const [c, x] = canvas(s, s);
    x.fillStyle = "#808080";
    x.fillRect(0, 0, s, s);
    x.strokeStyle = "#c8c8c8";
    x.lineWidth = 10;
    x.beginPath();
    x.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2);
    x.stroke();
    x.lineWidth = 4;
    x.beginPath();
    x.arc(s / 2, s / 2, s * 0.31, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = "#e6e6e6";
    x.font = `600 ${s * 0.3}px ${fonts.caps}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(C.graduate.monogram, s / 2, s / 2 + 6);
    x.fillStyle = "#3a3a3a";
    x.fillText(C.graduate.monogram, s / 2 + 4, s / 2 + 10);
    x.fillStyle = "#d8d8d8";
    x.fillText(C.graduate.monogram, s / 2, s / 2 + 6);
    x.filter = "blur(2px)";
    x.drawImage(c, 0, 0);
    return tex(c, false);
  });
}

// ───────────────────────────── atmosphere ─────────────────────────────

export function glowSprite() {
  return memo("glow", () => {
    const s = 256;
    const [c, x] = canvas(s, s);
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.2, "rgba(255,240,210,0.6)");
    g.addColorStop(0.5, "rgba(255,220,160,0.15)");
    g.addColorStop(1, "rgba(255,200,120,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
    return tex(c);
  });
}

export function starSprite() {
  return memo("star", () => {
    const s = 256;
    const [c, x] = canvas(s, s);
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.08, "rgba(255,240,200,0.9)");
    g.addColorStop(0.3, "rgba(216,181,109,0.25)");
    g.addColorStop(1, "rgba(216,181,109,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
    x.globalCompositeOperation = "lighter";
    for (const [w, h] of [
      [s * 0.9, 3],
      [3, s * 0.9],
    ]) {
      const lg = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.45);
      lg.addColorStop(0, "rgba(255,245,220,0.9)");
      lg.addColorStop(1, "rgba(255,245,220,0)");
      x.fillStyle = lg;
      x.fillRect(s / 2 - w / 2, s / 2 - h / 2, w, h);
    }
    return tex(c);
  });
}

export function cloudTexture(seed: number) {
  return memo(`cloud${seed}`, () => {
    const w = 512;
    const h = 256;
    const [c, x] = canvas(w, h);
    const r = rng(seed);
    for (let i = 0; i < 40; i++) {
      const cx = w * 0.15 + r() * w * 0.7;
      const cy = h * 0.4 + (r() - 0.5) * h * 0.35;
      const rad = 30 + r() * 70;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, "rgba(255,255,255,0.22)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    }
    return tex(c);
  });
}

// ───────────────────────────── study room ─────────────────────────────

export function cityWindowTexture() {
  return memo("city", () => {
    const w = 1024;
    const h = 768;
    const [c, x] = canvas(w, h);
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#030a16");
    sky.addColorStop(0.6, "#0b1f3b");
    sky.addColorStop(1, "#2a2140");
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);
    const r = rng(21);
    // stars
    for (let i = 0; i < 160; i++) {
      x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
      x.fillRect(r() * w, r() * h * 0.45, 1.5, 1.5);
    }
    // moon
    const mg = x.createRadialGradient(w * 0.78, h * 0.18, 0, w * 0.78, h * 0.18, 80);
    mg.addColorStop(0, "rgba(255,248,230,1)");
    mg.addColorStop(0.35, "rgba(255,240,210,0.95)");
    mg.addColorStop(0.4, "rgba(255,240,210,0.25)");
    mg.addColorStop(1, "rgba(255,240,210,0)");
    x.fillStyle = mg;
    x.fillRect(0, 0, w, h);
    // skyline layers
    for (let layer = 0; layer < 3; layer++) {
      let xx = 0;
      const base = h * (0.55 + layer * 0.12);
      const shade = ["#0c1a30", "#081324", "#050c18"][layer];
      while (xx < w) {
        const bw = 30 + r() * 80;
        const bh = 60 + r() * (220 - layer * 50);
        x.fillStyle = shade;
        x.fillRect(xx, base - bh, bw, h);
        if (r() < 0.25) {
          x.fillRect(xx + bw / 2 - 2, base - bh - 30, 4, 30);
        }
        for (let wy = base - bh + 10; wy < h; wy += 12) {
          for (let wx = xx + 6; wx < xx + bw - 6; wx += 10) {
            if (r() < 0.22 - layer * 0.04) {
              x.fillStyle = r() < 0.8 ? `rgba(255,${190 + r() * 40},${110 + r() * 50},${0.6 + r() * 0.4})` : "rgba(170,200,255,0.8)";
              x.fillRect(wx, wy, 5, 6);
            }
          }
        }
        xx += bw + r() * 6;
      }
    }
    return tex(c);
  });
}

export function laptopScreenTexture() {
  return memo("laptop", () => {
    const w = 1024;
    const h = 640;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#0b1626";
    x.fillRect(0, 0, w, h);
    x.fillStyle = "#13233a";
    x.fillRect(0, 0, w, 36);
    for (const [i, col] of ["#e06c75", "#e5c07b", "#98c379"].entries()) {
      x.fillStyle = col;
      x.beginPath();
      x.arc(22 + i * 22, 18, 7, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = "#8fa3bf";
    x.font = `500 18px ${fonts.sans}`;
    x.fillText("thesis_final_v11.tex", 110, 24);
    const lines = [
      ["#c678dd", "\\section{", "#e5c07b", "Conclusion", "#c678dd", "}"],
      ["#7f8ea3", "% four years in one paragraph"],
      ["#abb2bf", "This work demonstrates that persistence,"],
      ["#abb2bf", "curiosity and a great deal of coffee"],
      ["#abb2bf", "converge to a result greater than"],
      ["#abb2bf", "the sum of its late nights."],
      [""],
      ["#c678dd", "\\begin{", "#e5c07b", "equation", "#c678dd", "}"],
      ["#61afef", "  \\lim_{t \\to \\infty} ", "#d8b56d", "effort(t) = dream"],
      ["#c678dd", "\\end{", "#e5c07b", "equation", "#c678dd", "}"],
      [""],
      ["#98c379", "\\textbf{Acknowledgements}"],
      ["#abb2bf", "To everyone who believed before I did."],
    ];
    x.font = `500 24px ui-monospace, Menlo, monospace`;
    lines.forEach((ln, i) => {
      let xx = 70;
      x.fillStyle = "#3d4b60";
      x.fillText(String(i + 1).padStart(2, " "), 18, 84 + i * 38);
      for (let k = 0; k < ln.length; k += 2) {
        x.fillStyle = ln[k] || "#abb2bf";
        const s = ln[k + 1] ?? "";
        x.fillText(s, xx, 84 + i * 38);
        xx += x.measureText(s).width;
      }
    });
    x.fillStyle = "#d8b56d";
    x.fillRect(70 + 400, 84 + 12 * 38 - 22, 3, 28);
    return tex(c);
  });
}

export function notebookTexture(seed: number) {
  return memo(`notebook${seed}`, () => {
    const w = 1024;
    const h = 700;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#f6f0e2";
    x.fillRect(0, 0, w, h);
    fibers(x, w, h, "#7a6a4a", 1500, seed);
    x.strokeStyle = "rgba(70,110,170,0.25)";
    x.lineWidth = 1.5;
    for (let y = 70; y < h; y += 34) {
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(w, y);
      x.stroke();
    }
    x.strokeStyle = "rgba(180,60,70,0.35)";
    x.beginPath();
    x.moveTo(80, 0);
    x.lineTo(80, h);
    x.moveTo(w / 2 + 80, 0);
    x.lineTo(w / 2 + 80, h);
    x.stroke();
    // spine shadow
    const sg = x.createLinearGradient(w / 2 - 40, 0, w / 2 + 40, 0);
    sg.addColorStop(0, "rgba(0,0,0,0)");
    sg.addColorStop(0.5, "rgba(60,40,20,0.35)");
    sg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = sg;
    x.fillRect(w / 2 - 40, 0, 80, h);
    const r = rng(seed * 13);
    const notes = [
      ["∇·E = ρ/ε₀", "F(ω) = ∫ f(t) e^{-iωt} dt", "O(n log n)!!", "→ ask Prof. L tomorrow", "λ = h / p"],
      ["Σ 1/n² = π²/6", "exam fri 9am — room 204", "dy/dx = ky", "don't forget: sleep", "eigen-everything"],
    ][seed % 2];
    x.fillStyle = "#24365a";
    x.font = `500 36px ${fonts.hand}`;
    notes.forEach((n, i) => {
      const left = i % 2 === 0;
      x.save();
      x.translate(left ? 100 + r() * 30 : w / 2 + 100 + r() * 30, 60 + 34 * (2 + i * 3) + r() * 8);
      x.rotate((r() - 0.5) * 0.04);
      x.fillText(n, 0, 0);
      x.restore();
    });
    // doodle: a little cap
    x.strokeStyle = "#24365a";
    x.lineWidth = 2.5;
    x.beginPath();
    x.moveTo(w - 220, 560);
    x.lineTo(w - 150, 530);
    x.lineTo(w - 80, 560);
    x.lineTo(w - 150, 590);
    x.closePath();
    x.stroke();
    x.beginPath();
    x.moveTo(w - 150, 560);
    x.lineTo(w - 95, 600);
    x.stroke();
    return tex(c);
  });
}

export function bookCoverTexture(i: number, title: string, numeral: string, year: string) {
  const palettes = [
    ["#5c2238", "#3d1424"],
    ["#14304f", "#0a1c31"],
    ["#1f3d33", "#11241e"],
  ];
  const [a, b] = palettes[i % palettes.length];
  return memo(`book${i}`, () =>
    layered(
      512,
      700,
      (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 700);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 700);
        grain(ctx, 512, 700, 22, 30 + i);
      },
      (ctx, fill) => {
        ctx.strokeStyle = fill;
        ctx.fillStyle = fill;
        ctx.lineWidth = 3;
        ctx.strokeRect(28, 28, 456, 644);
        ctx.lineWidth = 1;
        ctx.strokeRect(38, 38, 436, 624);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `600 64px ${fonts.caps}`;
        ctx.fillText(numeral, 256, 180);
        ornamentRule(ctx, 256, 250, 220, fill);
        ctx.font = `italic 600 50px ${fonts.serif}`;
        wrapText(ctx, title, 256, 340, 380, 56);
        ctx.font = `500 26px ${fonts.caps}`;
        ctx.fillText(year, 256, 600);
      },
      0.75,
    ),
  );
}

export function formulaTexture(text: string) {
  return memo(`f:${text}`, () => {
    const [c, x] = canvas(512, 160);
    x.font = `italic 500 84px ${fonts.serif}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.shadowColor = "rgba(216,181,109,0.9)";
    x.shadowBlur = 18;
    x.fillStyle = "#f3dca0";
    x.fillText(text, 256, 80);
    return tex(c);
  });
}

export function woodTexture() {
  return memo("wood", () => {
    const w = 1024;
    const h = 512;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#3b2416";
    x.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 260; i++) {
      const y = r() * h;
      x.strokeStyle = r() < 0.5 ? "rgba(20,10,5,0.25)" : "rgba(120,75,40,0.18)";
      x.lineWidth = 0.5 + r() * 2.5;
      x.beginPath();
      x.moveTo(0, y);
      for (let xx = 0; xx <= w; xx += 32) x.lineTo(xx, y + Math.sin(xx * 0.01 + i) * 4 + (r() - 0.5) * 2);
      x.stroke();
    }
    grain(x, w, h, 10, 6);
    const t = tex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

export function stoneTexture() {
  return memo("stone", () => {
    const s = 512;
    const [c, x] = canvas(s, s);
    x.fillStyle = "#d9d1c1";
    x.fillRect(0, 0, s, s);
    const r = rng(8);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? "90,80,60" : "255,250,240"},${r() * 0.06})`;
      const rad = 4 + r() * 40;
      x.beginPath();
      x.arc(r() * s, r() * s, rad, 0, Math.PI * 2);
      x.fill();
    }
    grain(x, s, s, 18, 9);
    const t = tex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

export function pavingTexture() {
  return memo("paving", () => {
    const s = 1024;
    const [c, x] = canvas(s, s);
    x.fillStyle = "#6f6558";
    x.fillRect(0, 0, s, s);
    const r = rng(19);
    const n = 8;
    const cell = s / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const off = j % 2 ? cell / 2 : 0;
        const v = 120 + r() * 50;
        x.fillStyle = `rgb(${v},${v * 0.93},${v * 0.84})`;
        x.fillRect(i * cell + off + 3, j * cell + 3, cell - 6, cell - 6);
      }
    grain(x, s, s, 20, 20);
    const t = tex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

// ───────────────────────────── memories ─────────────────────────────

const PLACEHOLDER_TONES = [
  ["#2b4a6f", "#d8b56d"],
  ["#682c45", "#f3dca0"],
  ["#1f3d33", "#d8b56d"],
  ["#4a3a5e", "#f3dca0"],
  ["#5e4630", "#f8f3e9"],
  ["#102b4c", "#d8b56d"],
];

function drawPlaceholderPhoto(x: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number, index: number, title: string) {
  const [a, b] = PLACEHOLDER_TONES[index % PLACEHOLDER_TONES.length];
  const g = x.createLinearGradient(px, py, px + pw, py + ph);
  g.addColorStop(0, a);
  g.addColorStop(1, "#0b1424");
  x.fillStyle = g;
  x.fillRect(px, py, pw, ph);
  // soft light leak
  const lg = x.createRadialGradient(px + pw * 0.75, py + ph * 0.2, 0, px + pw * 0.75, py + ph * 0.2, pw * 0.8);
  lg.addColorStop(0, "rgba(255,220,160,0.35)");
  lg.addColorStop(1, "rgba(255,220,160,0)");
  x.fillStyle = lg;
  x.fillRect(px, py, pw, ph);
  x.save();
  x.strokeStyle = b;
  x.fillStyle = b;
  x.globalAlpha = 0.85;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `500 ${pw * 0.26}px ${fonts.serif}`;
  x.fillText(String((index % 100) + 1).padStart(2, "0"), px + pw / 2, py + ph * 0.42);
  x.globalAlpha = 0.6;
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(px + pw * 0.38, py + ph * 0.6);
  x.lineTo(px + pw * 0.62, py + ph * 0.6);
  x.stroke();
  x.font = `500 ${pw * 0.045}px ${fonts.caps}`;
  x.fillText("A D D   Y O U R   P H O T O", px + pw / 2, py + ph * 0.7);
  x.globalAlpha = 0.45;
  x.font = `italic 500 ${pw * 0.06}px ${fonts.serif}`;
  x.fillText(title, px + pw / 2, py + ph * 0.8);
  x.restore();
}

/** A polaroid with photo (or placeholder) and handwritten caption. */
export function polaroidTexture(index: number, title: string, date: string, img?: HTMLImageElement | null) {
  const key = `polaroid${index}:${img ? img.src : "ph"}`;
  return memo(key, () => {
    const w = 600;
    const h = 720;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#f7f3ea";
    x.fillRect(0, 0, w, h);
    fibers(x, w, h, "#8a7a5a", 900, 40 + index);
    const px = 36;
    const py = 36;
    const pw = w - 72;
    const ph = pw;
    if (img) {
      const s = Math.max(pw / img.width, ph / img.height);
      const iw = img.width * s;
      const ih = img.height * s;
      x.save();
      x.beginPath();
      x.rect(px, py, pw, ph);
      x.clip();
      x.drawImage(img, px + (pw - iw) / 2, py + (ph - ih) / 2, iw, ih);
      // warm film grade
      x.globalCompositeOperation = "soft-light";
      x.fillStyle = "rgba(255,200,140,0.25)";
      x.fillRect(px, py, pw, ph);
      x.restore();
    } else drawPlaceholderPhoto(x, px, py, pw, ph, index, title);
    x.strokeStyle = "rgba(0,0,0,0.12)";
    x.strokeRect(px, py, pw, ph);
    x.fillStyle = "#24365a";
    x.font = `500 46px ${fonts.hand}`;
    x.textAlign = "left";
    x.fillText(title, 44, py + ph + 70);
    x.font = `500 30px ${fonts.hand}`;
    x.fillStyle = "#6a5a3e";
    x.textAlign = "right";
    x.fillText(date, w - 44, py + ph + 110);
    grain(x, w, h, 8, 50 + index);
    return tex(c);
  });
}

/** Data-URL version of a placeholder, for the HTML lightbox. */
export function placeholderDataUrl(index: number, title: string) {
  return memo(`phurl${index}`, () => {
    const [c, x] = canvas(800, 800);
    drawPlaceholderPhoto(x, 0, 0, 800, 800, index, title);
    return c.toDataURL("image/jpeg", 0.85);
  });
}

// ───────────────────────────── courtyard / ceremony ─────────────────────────────

export function bannerTexture(i: number) {
  return memo(`banner${i}`, () => {
    const w = 256;
    const h = 768;
    const [c, x] = canvas(w, h);
    x.fillStyle = i % 2 ? T.academic : T.burgundy;
    x.fillRect(0, 0, w, h);
    grain(x, w, h, 18, 60 + i);
    const g = goldGradient(x, 0, 0, w, h);
    x.fillStyle = g;
    x.fillRect(0, 0, w, 14);
    x.fillRect(18, 30, 4, h - 140);
    x.fillRect(w - 22, 30, 4, h - 140);
    drawCrest(x, w / 2, 280, 80, g, { text: false });
    x.font = `600 30px ${fonts.caps}`;
    x.textAlign = "center";
    x.fillText(C.graduate.graduationYear, w / 2, 470);
    // swallowtail cut
    x.globalCompositeOperation = "destination-out";
    x.beginPath();
    x.moveTo(0, h);
    x.lineTo(w / 2, h - 90);
    x.lineTo(w, h);
    x.closePath();
    x.fill();
    return tex(c);
  });
}

export function curtainTexture() {
  return memo("curtain", () => {
    const w = 512;
    const h = 1024;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#4a1a2c";
    x.fillRect(0, 0, w, h);
    // velvet sheen bands
    for (let i = 0; i < w; i += 2) {
      const v = Math.sin(i * 0.05) * 0.5 + 0.5;
      x.fillStyle = `rgba(160,60,90,${v * 0.25})`;
      x.fillRect(i, 0, 2, h);
    }
    grain(x, w, h, 16, 70);
    const g = goldGradient(x, 0, h - 60, w, h);
    x.fillStyle = g;
    x.fillRect(0, h - 50, w, 10);
    for (let i = 0; i < w; i += 16) x.fillRect(i, h - 40, 3, 40);
    const t = tex(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

export function screenTexture() {
  return memo("screen", () => {
    const w = 1600;
    const h = 900;
    const [c, x] = canvas(w, h);
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, "#14365e");
    g.addColorStop(1, "#050d1a");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const gg = goldGradient(x, 0, 0, w, h);
    drawCrest(x, w / 2, 300, 150, gg, { text: false });
    x.fillStyle = gg;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = `600 56px ${fonts.caps}`;
    x.fillText(C.graduate.university.toUpperCase(), w / 2, 560);
    x.font = `italic 500 64px ${fonts.serif}`;
    x.fillText(`Commencement ${C.graduate.graduationYear}`, w / 2, 660);
    x.font = `500 30px ${fonts.caps}`;
    x.fillText(C.graduate.faculty.toUpperCase(), w / 2, 760);
    return tex(c);
  });
}

export const DIPLOMA_W = 1400;
export const DIPLOMA_H = 1000;

export function diplomaTexture() {
  return memo("diploma", () => {
    const [c, x] = canvas(DIPLOMA_W, DIPLOMA_H);
    const W = DIPLOMA_W;
    const H = DIPLOMA_H;
    x.fillStyle = "#f7f0df";
    x.fillRect(0, 0, W, H);
    fibers(x, W, H, "#7a6a4a", 5000, 80);
    const v = x.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(140,100,40,0.22)");
    x.fillStyle = v;
    x.fillRect(0, 0, W, H);
    const g = goldGradient(x, 0, 0, W, H);
    x.strokeStyle = g;
    x.lineWidth = 10;
    x.strokeRect(40, 40, W - 80, H - 80);
    x.lineWidth = 2;
    x.strokeRect(62, 62, W - 124, H - 124);
    // guilloche-like border waves
    x.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      for (let t = 0; t <= W - 160; t += 4) {
        x.lineTo(80 + t, 84 + Math.sin(t * 0.06 + k) * 6);
      }
      x.stroke();
      x.beginPath();
      for (let t = 0; t <= W - 160; t += 4) x.lineTo(80 + t, H - 84 + Math.sin(t * 0.06 + k) * 6);
      x.stroke();
    }
    x.globalAlpha = 0.07;
    drawCrest(x, W / 2, H / 2 + 20, 300, "#682c45", { text: false });
    x.globalAlpha = 1;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = "#1a2a44";
    x.font = `700 52px ${fonts.caps}`;
    x.fillText(C.graduate.university.toUpperCase(), W / 2, 170);
    x.font = `500 24px ${fonts.caps}`;
    x.fillStyle = "#5a4a2e";
    x.fillText(C.graduate.faculty.toUpperCase(), W / 2, 225);
    x.font = `italic 500 34px ${fonts.serif}`;
    x.fillStyle = "#33405a";
    x.fillText("This is to certify that", W / 2, 300);
    x.font = `400 110px ${fonts.script}`;
    x.fillStyle = "#13233d";
    x.fillText(C.graduate.fullName, W / 2, 400);
    x.font = `italic 500 30px ${fonts.serif}`;
    x.fillStyle = "#33405a";
    wrapText(x, C.ceremony.diplomaConferral, W / 2, 495, 980, 38);
    x.font = `600 46px ${fonts.serif}`;
    x.fillStyle = "#682c45";
    x.fillText(C.graduate.degree, W / 2, 610);
    x.font = `italic 500 32px ${fonts.serif}`;
    x.fillStyle = "#5a4a2e";
    x.fillText(C.graduate.honours, W / 2, 660);
    x.font = `500 26px ${fonts.caps}`;
    x.fillStyle = "#33405a";
    x.fillText(`CONFERRED IN THE YEAR ${C.graduate.graduationYear}`, W / 2, 720);
    // signatures
    for (const [sx, name, title] of [
      [W * 0.25, C.ceremony.chancellor, C.ceremony.chancellorTitle],
      [W * 0.75, C.ceremony.dean, C.ceremony.deanTitle],
    ] as const) {
      x.font = `400 54px ${fonts.script}`;
      x.fillStyle = "#1f2f50";
      x.fillText(name, sx, 830);
      x.strokeStyle = "#5a4a2e";
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(sx - 170, 862);
      x.lineTo(sx + 170, 862);
      x.stroke();
      x.font = `500 20px ${fonts.caps}`;
      x.fillStyle = "#5a4a2e";
      x.fillText(title.toUpperCase(), sx, 890);
    }
    return tex(c);
  });
}

export function sealTopTexture() {
  return memo("goldSeal", () =>
    layered(
      512,
      512,
      (ctx) => {
        ctx.fillStyle = "#b8914a";
        ctx.fillRect(0, 0, 512, 512);
      },
      (ctx, fill) => {
        ctx.strokeStyle = fill;
        ctx.fillStyle = fill;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(256, 256, 220, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(256, 256, 196, 0, Math.PI * 2);
        ctx.stroke();
        drawCrest(ctx, 256, 250, 130, fill, { text: false });
        ctx.font = `600 26px ${fonts.caps}`;
        ctx.textAlign = "center";
        const label = `${C.graduate.universityShort} · ${C.graduate.graduationYear} · `;
        const full = label.repeat(3);
        for (let i = 0; i < full.length; i++) {
          const a = (i / full.length) * Math.PI * 2 - Math.PI / 2;
          ctx.save();
          ctx.translate(256 + Math.cos(a) * 172, 256 + Math.sin(a) * 172);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillText(full[i], 0, 0);
          ctx.restore();
        }
      },
      0.55,
    ),
  );
}

/** Carved frieze inscription (dark lettering on stone, used with bump). */
export function inscriptionTexture() {
  return memo("inscription", () => {
    const w = 2048;
    const h = 128;
    const [c, x] = canvas(w, h);
    x.fillStyle = "#d9d1c1";
    x.fillRect(0, 0, w, h);
    grain(x, w, h, 14, 90);
    x.fillStyle = "#6b6252";
    x.font = `600 70px ${fonts.caps}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    const text = C.graduate.university.toUpperCase().split("").join(" ");
    x.fillText(text, w / 2, h / 2 + 4);
    return tex(c);
  });
}
