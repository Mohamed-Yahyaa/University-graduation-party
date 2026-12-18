/**
 * Audio engine.
 *
 * - A generative, slowly evolving orchestral score (string pads, low cello
 *   drone, celesta-like bell arpeggios and a brass-like swell for climaxes),
 *   synthesized with Web Audio so the experience ships with no audio assets.
 * - If `audio.musicUrl` is configured, that file is used instead.
 * - Synthesized SFX: wax seal crack, paper unfold, book open, sparkles,
 *   whooshes, celebration chord, fireworks.
 *
 * Nothing is created until `unlock()` runs inside a user gesture.
 */
import { graduationConfig } from "@/config/graduation.config";

type Sfx = "seal" | "unfold" | "book" | "sparkle" | "whoosh" | "celebrate" | "firework" | "click" | "stamp" | "chime";

// D major world: Dmaj9 → Bm7(add11) → Gmaj7 → A6sus → (Em9 → Gmaj7/A as variation)
const PROGRESSION: number[][] = [
  [50, 57, 62, 64, 66, 69],
  [47, 54, 62, 64, 66, 69],
  [43, 55, 59, 62, 66, 71],
  [45, 52, 57, 62, 64, 66],
  [40, 55, 59, 62, 66, 69],
  [45, 55, 59, 62, 66, 71],
];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private delay!: DelayNode;
  private ambience: GainNode | null = null;
  private noiseBuffer!: AudioBuffer;
  private file: HTMLAudioElement | null = null;
  private timer: number | null = null;
  private nextChordTime = 0;
  private chordIndex = 0;
  private level = 0.3;
  private targetLevel = 0.3;
  private muted = false;
  private started = false;
  readonly cfg = graduationConfig.audio;

  get ready() {
    return !!this.ctx;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(4.2, 2.6);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.9;
    this.reverbSend.connect(this.reverb).connect(this.master);

    this.delay = ctx.createDelay(2);
    this.delay.delayTime.value = 0.46;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const dl = ctx.createBiquadFilter();
    dl.type = "lowpass";
    dl.frequency.value = 2600;
    this.delay.connect(dl).connect(fb).connect(this.delay);
    dl.connect(this.reverbSend);
    dl.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.cfg.enableMusic ? this.cfg.musicVolume : 0;
    this.musicBus.connect(this.master);
    this.musicBus.connect(this.reverbSend);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.cfg.enableSfx ? this.cfg.sfxVolume : 0;
    this.sfxBus.connect(this.master);
    this.sfxBus.connect(this.reverbSend);

    const len = ctx.sampleRate * 3;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Start the score. Call after unlock(). */
  startMusic() {
    if (!this.ctx || this.started) return;
    this.started = true;
    if (!this.cfg.enableMusic) return;
    if (this.cfg.musicUrl) {
      const el = new Audio(this.cfg.musicUrl);
      el.loop = true;
      el.crossOrigin = "anonymous";
      const src = this.ctx.createMediaElementSource(el);
      src.connect(this.musicBus);
      this.file = el;
      el.play().catch(() => {
        /* file missing or blocked: fall back to generative score */
        this.file = null;
        this.startGenerative();
      });
      return;
    }
    this.startGenerative();
    this.startAmbience();
  }

  private startGenerative() {
    if (!this.ctx) return;
    this.nextChordTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 250);
  }

  stopMusic() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    this.file?.pause();
    this.started = false;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m ? 0 : 1, t, 0.15);
    if (this.file) {
      if (m) this.file.pause();
      else void this.file.play().catch(() => {});
    }
  }

  /** 0..1 intensity of the score; follows the story. */
  setLevel(l: number) {
    this.targetLevel = l;
  }

  /** University ambience (soft wind / room air). */
  setAmbience(v: number) {
    if (!this.ctx || !this.ambience) return;
    this.ambience.gain.setTargetAtTime(v * 0.05, this.ctx.currentTime, 1.2);
  }

  // ───────────────────────────── score ─────────────────────────────

  private schedule() {
    const ctx = this.ctx!;
    this.level += (this.targetLevel - this.level) * 0.08;
    const bar = 7.5; // seconds per chord (~64 bpm, 2 bars)
    while (this.nextChordTime < ctx.currentTime + 1.0) {
      const t = this.nextChordTime;
      const chord = PROGRESSION[this.chordIndex % PROGRESSION.length];
      this.chord(chord, t, bar);
      this.bells(chord, t, bar);
      if (this.level > 0.7) this.brass(chord, t, bar);
      this.chordIndex++;
      this.nextChordTime += bar;
    }
  }

  private chord(notes: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    const L = this.level;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(500 + L * 1400, t);
    filter.frequency.linearRampToValueAtTime(800 + L * 2200, t + dur * 0.6);
    filter.frequency.linearRampToValueAtTime(500 + L * 1200, t + dur + 3);
    const out = ctx.createGain();
    out.gain.value = 0.05 + L * 0.03;
    filter.connect(out).connect(this.musicBus);

    // cello drone
    this.voice(mtof(notes[0] - 12), "triangle", t, dur + 2.5, 0.35, filter, 2.5, 0);
    // string pad
    notes.forEach((n, i) => {
      const g = i === 0 ? 0.2 : 0.13;
      this.voice(mtof(n), "sawtooth", t + i * 0.06, dur + 3, g, filter, 2.8, -6);
      this.voice(mtof(n), "sawtooth", t + i * 0.06, dur + 3, g, filter, 2.8, 7);
      if (L > 0.45 && i >= 2) this.voice(mtof(n + 12), "sawtooth", t + 1.2, dur + 2, g * 0.5 * L, filter, 3.5, 3);
    });
  }

  private voice(
    f: number,
    type: OscillatorType,
    t: number,
    dur: number,
    gain: number,
    dest: AudioNode,
    attack: number,
    detune: number,
  ) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    // gentle vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4.6 + Math.random() * 0.8;
    const lg = ctx.createGain();
    lg.gain.value = 3;
    lfo.connect(lg).connect(o.detune);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + dur - 3);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.1);
    lfo.stop(t + dur + 0.1);
  }

  private bells(notes: number[], t: number, dur: number) {
    const L = this.level;
    const steps = Math.floor(dur / 0.47);
    const pool = notes.slice(1).map((n) => n + 12);
    for (let i = 0; i < steps; i++) {
      const p = 0.12 + L * 0.5;
      if (Math.random() > p) continue;
      const n = pool[(i * 3 + this.chordIndex) % pool.length] + (Math.random() < 0.25 ? 12 : 0);
      this.bell(mtof(n), t + i * 0.47 + Math.random() * 0.02, 0.035 + L * 0.03, this.musicBus, true);
    }
  }

  private bell(f: number, t: number, gain: number, dest: AudioNode, echo = false) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    [1, 2.01, 3.98].forEach((m, k) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f * m;
      const pg = ctx.createGain();
      pg.gain.value = [1, 0.3, 0.12][k];
      o.connect(pg).connect(g);
      o.start(t);
      o.stop(t + 3);
    });
    g.connect(dest);
    if (echo) g.connect(this.delay);
  }

  private brass(notes: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(1800 * this.level, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(400, t + dur);
    const g = ctx.createGain();
    g.gain.value = 0.05 * this.level;
    f.connect(g).connect(this.musicBus);
    [notes[0], notes[0] + 7, notes[0] + 12].forEach((n) => {
      this.voice(mtof(n), "sawtooth", t, dur, 0.4, f, dur * 0.45, 0);
    });
  }

  private startAmbience() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 420;
    bp.Q.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 260;
    lfo.connect(lg).connect(bp.frequency);
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(bp).connect(g).connect(this.master);
    src.start();
    lfo.start();
    this.ambience = g;
  }

  // ───────────────────────────── sfx ─────────────────────────────

  play(name: Sfx) {
    if (!this.ctx || !this.cfg.enableSfx) return;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case "seal":
        this.noise(t, 0.08, 2400, 4, 0.9, "highpass");
        this.noise(t + 0.03, 0.05, 1200, 3, 0.6, "bandpass");
        this.thump(t, 90, 0.5);
        break;
      case "unfold":
        this.sweep(t, 0.9, 600, 3200, 0.35);
        this.sweep(t + 0.35, 0.8, 900, 4200, 0.25);
        break;
      case "book":
        this.sweep(t, 0.45, 500, 2400, 0.3);
        this.thump(t + 0.32, 120, 0.35);
        this.noise(t + 0.32, 0.06, 1600, 1, 0.2, "bandpass");
        break;
      case "sparkle":
        for (let i = 0; i < 7; i++) this.bell(mtof(86 + [0, 4, 7, 11, 14, 12, 19][i]), t + i * 0.06, 0.05, this.sfxBus, true);
        break;
      case "chime":
        [74, 78, 81, 86].forEach((n, i) => this.bell(mtof(n), t + i * 0.09, 0.07, this.sfxBus, true));
        break;
      case "whoosh":
        this.sweep(t, 1.4, 200, 2200, 0.28);
        break;
      case "click":
        this.bell(mtof(93), t, 0.025, this.sfxBus);
        break;
      case "stamp":
        this.thump(t, 70, 0.9);
        this.noise(t, 0.12, 900, 1, 0.35, "lowpass");
        [62, 69, 74, 78].forEach((n, i) => this.bell(mtof(n + 12), t + 0.15 + i * 0.05, 0.05, this.sfxBus, true));
        break;
      case "celebrate": {
        const f = this.ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.setValueAtTime(400, t);
        f.frequency.linearRampToValueAtTime(3200, t + 1.2);
        const g = this.ctx.createGain();
        g.gain.value = 0.12;
        f.connect(g).connect(this.sfxBus);
        [50, 57, 62, 66, 69, 74].forEach((n) => this.voice(mtof(n), "sawtooth", t, 6, 0.3, f, 0.9, (Math.random() - 0.5) * 10));
        for (let i = 0; i < 12; i++) this.bell(mtof(74 + [0, 4, 7, 12][i % 4] + (i > 7 ? 12 : 0)), t + 0.4 + i * 0.08, 0.05, this.sfxBus, true);
        break;
      }
      case "firework":
        this.sweep(t, 0.5, 2000, 400, 0.12);
        this.noise(t + 0.5, 1.4, 1800, 0.7, 0.5, "lowpass");
        this.thump(t + 0.5, 60, 0.5);
        for (let i = 0; i < 10; i++) this.noise(t + 0.7 + Math.random() * 0.9, 0.02, 5000, 2, 0.15, "highpass");
        break;
    }
  }

  private noise(t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.05);
  }

  private sweep(t: number, dur: number, from: number, to: number, gain: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private thump(t: number, f: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f * 2, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.4);
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
}

export const audio = new AudioEngine();
