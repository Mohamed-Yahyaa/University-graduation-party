"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getDevice } from "@/lib/device";
import { rng } from "@/lib/math";

// ───────────────────────────── confetti ─────────────────────────────

const CONFETTI_COLORS = ["#d8b56d", "#f3dca0", "#f8f3e9", "#b8914a", "#682c45", "#ffffff"];

interface ConfettiProps {
  /** Change this number to fire a new burst. 0 = idle. */
  trigger: number;
  origin?: [number, number, number];
  spread?: [number, number, number];
  count?: number;
  /** Continuous gentle fall instead of a burst. */
  ambient?: boolean;
}

/** Metallic paper confetti with flutter and air drag. */
export function Confetti({ trigger, origin = [0, 8, 0], spread = [14, 2, 8], count = 500, ambient = false }: ConfettiProps) {
  const dev = getDevice();
  const n = Math.round(count * dev.density);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const state = useMemo(() => {
    const r = rng(n);
    return {
      pos: new Float32Array(n * 3),
      vel: new Float32Array(n * 3),
      rot: new Float32Array(n * 3),
      spin: new Float32Array(n * 3),
      seed: Array.from({ length: n }, () => r()),
      start: -100,
      r,
    };
  }, [n]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      c.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
      m.setColorAt(i, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [n]);

  const spawn = (i: number, burst: boolean) => {
    const { pos, vel, rot, spin, r } = state;
    pos[i * 3] = origin[0] + (r() - 0.5) * spread[0];
    pos[i * 3 + 1] = origin[1] + (r() - 0.5) * spread[1] + (burst ? 0 : r() * 10);
    pos[i * 3 + 2] = origin[2] + (r() - 0.5) * spread[2];
    vel[i * 3] = burst ? (r() - 0.5) * 6 : 0;
    vel[i * 3 + 1] = burst ? 2 + r() * 7 : -0.5;
    vel[i * 3 + 2] = burst ? (r() - 0.5) * 6 : 0;
    for (let k = 0; k < 3; k++) {
      rot[i * 3 + k] = r() * Math.PI * 2;
      spin[i * 3 + k] = (r() - 0.5) * 12;
    }
  };

  useEffect(() => {
    if (!trigger && !ambient) return;
    for (let i = 0; i < n; i++) spawn(i, !ambient);
    state.start = performance.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, ambient]);

  useFrame((s, dtRaw) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(dtRaw, 0.05);
    const age = (performance.now() - state.start) / 1000;
    const active = ambient || age < 12;
    m.visible = active;
    if (!active) return;
    const { pos, vel, rot, spin, seed } = state;
    const t = s.clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      vel[j + 1] -= 9.8 * dt * 0.35;
      // drag toward terminal velocity + flutter
      vel[j] *= 1 - 1.6 * dt;
      vel[j + 2] *= 1 - 1.6 * dt;
      if (vel[j + 1] < -1.1) vel[j + 1] = -1.1;
      const f = Math.sin(t * 3 + seed[i] * 40);
      pos[j] += (vel[j] + f * 0.6) * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += (vel[j + 2] + Math.cos(t * 2.3 + seed[i] * 20) * 0.4) * dt;
      rot[j] += spin[j] * dt;
      rot[j + 1] += spin[j + 1] * dt;
      rot[j + 2] += spin[j + 2] * dt;
      if (ambient && pos[j + 1] < origin[1] - 14) spawn(i, false);
      dummy.position.set(pos[j], pos[j + 1], pos[j + 2]);
      dummy.rotation.set(rot[j], rot[j + 1], rot[j + 2]);
      const sc = ambient ? 1 : Math.min(1, Math.max(0, 12 - age) / 2);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false} visible={false}>
      <planeGeometry args={[0.07, 0.13]} />
      <meshStandardMaterial metalness={0.75} roughness={0.3} side={THREE.DoubleSide} emissive="#3a2a10" emissiveIntensity={0.6} />
    </instancedMesh>
  );
}

// ───────────────────────────── fireworks ─────────────────────────────

const fwVert = /* glsl */ `
  uniform float uAge;
  uniform vec3 uOrigin;
  uniform float uPixelRatio;
  uniform float uSize;
  attribute vec3 aDir;
  attribute float aSeed;
  varying float vAlpha;
  varying float vHot;
  void main() {
    float launch = 0.9;
    vec3 p;
    float a;
    if (uAge < launch) {
      // rocket trail rising to the burst point
      float k = uAge / launch;
      p = uOrigin - vec3(0.0, (1.0 - k) * (1.0 - k) * 14.0, 0.0) - vec3(0.0, aSeed * 0.8 * k, 0.0);
      a = step(aSeed, 0.08) * (1.0 - aSeed * 8.0);
      vHot = 1.0;
    } else {
      float t = uAge - launch;
      float speed = 5.0 + aSeed * 3.5;
      float drag = (1.0 - exp(-1.4 * t)) / 1.4;
      p = uOrigin + aDir * speed * drag - vec3(0.0, 0.9 * t * t, 0.0);
      a = clamp(1.0 - t / (2.2 + aSeed * 0.8), 0.0, 1.0);
      a *= 0.65 + 0.35 * sin(t * 30.0 + aSeed * 50.0);
      vHot = clamp(1.0 - t * 1.5, 0.0, 1.0);
    }
    vAlpha = a;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (1.0 / -mv.z) * (0.6 + vHot);
  }
`;
const fwFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  varying float vHot;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = pow(smoothstep(0.5, 0.0, d), 1.6) * vAlpha;
    vec3 c = mix(uColor, vec3(1.0, 0.97, 0.9), vHot * 0.45);
    gl_FragColor = vec4(c * 1.5, a);
  }
`;

const FW_COLORS = ["#ffb340", "#ff8a4a", "#ffd070", "#f0647a", "#ffc25a"];

interface FireworksProps {
  trigger: number;
  /** Bursts per trigger. */
  bursts?: number;
  area?: [number, number, number, number, number, number];
  onBurst?: () => void;
}

/** GPU fireworks: each shell is animated entirely by one uniform. */
export function Fireworks({ trigger, bursts = 7, area = [-14, 14, 10, 18, -30, -20], onBurst }: FireworksProps) {
  const dev = getDevice();
  const per = Math.round(420 * Math.max(0.45, dev.density));
  const pool = 8;
  const shells = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: pool }, (_, k) => {
      const dir = new Float32Array(per * 3);
      const seed = new Float32Array(per);
      const pos = new Float32Array(per * 3);
      for (let i = 0; i < per; i++) {
        // fibonacci sphere with jitter → evenly filled chrysanthemum
        const y = 1 - (i / (per - 1)) * 2;
        const rad = Math.sqrt(1 - y * y);
        const th = i * 2.399963 + r() * 0.2;
        const j = 0.85 + r() * 0.15;
        dir[i * 3] = Math.cos(th) * rad * j;
        dir[i * 3 + 1] = y * j;
        dir[i * 3 + 2] = Math.sin(th) * rad * j;
        seed[i] = r();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
      g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      const m = new THREE.ShaderMaterial({
        uniforms: {
          uAge: { value: 99 },
          uOrigin: { value: new THREE.Vector3() },
          uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
          uSize: { value: 300 },
          uColor: { value: new THREE.Color(FW_COLORS[k % FW_COLORS.length]) },
        },
        vertexShader: fwVert,
        fragmentShader: fwFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      return { g, m, start: -1, k };
    });
  }, [per]);
  const timeouts = useRef<number[]>([]);
  const onBurstRef = useRef(onBurst);
  onBurstRef.current = onBurst;

  useEffect(() => {
    if (!trigger) return;
    const r = rng(trigger * 31);
    for (let b = 0; b < bursts; b++) {
      const id = window.setTimeout(() => {
        const s = shells[(trigger * bursts + b) % pool];
        s.m.uniforms.uOrigin.value.set(
          area[0] + r() * (area[1] - area[0]),
          area[2] + r() * (area[3] - area[2]),
          area[4] + r() * (area[5] - area[4]),
        );
        s.m.uniforms.uColor.value.set(FW_COLORS[Math.floor(r() * FW_COLORS.length)]);
        s.start = performance.now();
        onBurstRef.current?.();
      }, b * 650 + r() * 300);
      timeouts.current.push(id);
    }
    return () => {
      timeouts.current.forEach(clearTimeout);
      timeouts.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  useFrame(() => {
    const now = performance.now();
    for (const s of shells) {
      s.m.uniforms.uAge.value = s.start < 0 ? 99 : (now - s.start) / 1000;
    }
  });

  return (
    <group>
      {shells.map((s) => (
        <points key={s.k} geometry={s.g} material={s.m} frustumCulled={false} />
      ))}
    </group>
  );
}

// ───────────────────────────── burst ─────────────────────────────

const burstVert = /* glsl */ `
  uniform float uT;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uTime;
  attribute vec3 aVel;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    float t = clamp((uT - aSeed * 0.25) / 0.75, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - t, 2.5);
    vec3 p = position + aVel * e;
    p.x += sin(uTime * 1.3 + aSeed * 40.0) * 0.15 * t;
    p.y += cos(uTime * 1.1 + aSeed * 30.0) * 0.15 * t + t * t * 0.6;
    vAlpha = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.6, 1.0, t));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.4 + aSeed) * uPixelRatio / -mv.z;
  }
`;
const burstFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = pow(smoothstep(0.5, 0.0, d), 2.0) * vAlpha;
    gl_FragColor = vec4(uColor * 2.0, a);
  }
`;

/** One-shot particle burst; animate `uT` 0→1 via the returned material. */
export function useBurst(count: number, spread: [number, number, number], originBox: [number, number, number] = [0.2, 0.2, 0.05], color = "#f3d9a0", size = 70) {
  return useMemo(() => {
    const dev = getDevice();
    const n = Math.round(count * Math.max(0.4, dev.density));
    const r = rng(count);
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * originBox[0];
      pos[i * 3 + 1] = (r() - 0.5) * originBox[1];
      pos[i * 3 + 2] = (r() - 0.5) * originBox[2];
      const th = r() * Math.PI * 2;
      const ph = Math.acos(r() * 2 - 1);
      const sp = 0.3 + Math.pow(r(), 0.6);
      vel[i * 3] = Math.sin(ph) * Math.cos(th) * spread[0] * sp;
      vel[i * 3 + 1] = Math.sin(ph) * Math.sin(th) * spread[1] * sp;
      vel[i * 3 + 2] = Math.abs(Math.cos(ph)) * spread[2] * sp;
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aVel", new THREE.BufferAttribute(vel, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uSize: { value: size },
        uColor: { value: new THREE.Color(color) },
      },
      vertexShader: burstVert,
      fragmentShader: burstFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry: g, material: m };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
