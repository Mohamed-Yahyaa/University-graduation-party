"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type Ref } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { rng } from "@/lib/math";
import { fonts } from "@/lib/textures";
import { graduationConfig as C } from "@/config/graduation.config";

export const BOARD = 2.4;
const SEGMENTS = 18;
/** Cord points 0..PINNED lie on the board; the rest hang free over its edge. */
const PINNED = 12;
const SEG_LEN = 0.105;

let weave: THREE.CanvasTexture | null = null;
function weaveTexture() {
  if (weave) return weave;
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, s, s);
  for (let i = 0; i < s; i += 4) {
    x.fillStyle = i % 8 ? "#9a9a9a" : "#6a6a6a";
    x.fillRect(0, i, s, 2);
    x.fillStyle = i % 8 ? "#727272" : "#8f8f8f";
    x.fillRect(i, 0, 2, s);
  }
  weave = new THREE.CanvasTexture(c);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(6, 6);
  return weave;
}

let charm: THREE.CanvasTexture | null = null;
function charmTexture() {
  if (charm) return charm;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0, "#a8823f");
  g.addColorStop(0.5, "#f6e3b0");
  g.addColorStop(1, "#a8823f");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#5a4318";
  x.font = `700 72px ${fonts.caps}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(C.graduate.graduationYear, 128, 68);
  charm = new THREE.CanvasTexture(c);
  charm.colorSpace = THREE.SRGBColorSpace;
  return charm;
}

export function useCapMaterials(opacity = 1) {
  return useMemo(() => {
    const fabric = new THREE.MeshStandardMaterial({
      color: "#0b0b11",
      roughness: 0.78,
      forceSinglePass: true,
      envMapIntensity: 0.5,
      bumpMap: weaveTexture(),
      bumpScale: 0.6,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
    });
    const gold = new THREE.MeshStandardMaterial({ color: "#e0bd73", metalness: 1, roughness: 0.28, transparent: opacity < 1, opacity });
    const thread = new THREE.MeshStandardMaterial({ color: "#e6c47e", metalness: 0.6, roughness: 0.45, emissive: "#5a4010", emissiveIntensity: 0.4, transparent: opacity < 1, opacity });
    const charm = new THREE.MeshStandardMaterial({ map: charmTexture(), metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide, forceSinglePass: true, transparent: opacity < 1, opacity });
    return { fabric, gold, thread, charm };
  }, [opacity]);
}

/** Rest position of cord point i on the board, in cap space. */
function pinned(i: number, out: THREE.Vector3) {
  const u = Math.min(i / PINNED, 1);
  return out.set(u * (BOARD / 2 + 0.02), 0.06 - u * 0.012, u * (BOARD / 2) * 0.35);
}

interface CapProps {
  ref?: Ref<THREE.Group>;
  /** Simulated tassel (disable for crowds of caps). */
  tassel?: boolean;
  materials?: ReturnType<typeof useCapMaterials>;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

/**
 * A mortarboard: woven fabric board and skullcap, gilded button and a
 * physically simulated tassel (Verlet chain with board collision) that swings
 * naturally whenever the cap moves.
 */
export function GraduationCap({ ref, tassel = true, materials, position, rotation, scale }: CapProps) {
  const own = useCapMaterials();
  const m = materials ?? own;
  const root = useRef<THREE.Group>(null);
  const cord = useRef<(THREE.Mesh | null)[]>([]);
  const bundle = useRef<THREE.Group>(null);

  const skull = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const v = i / 12;
      pts.push(new THREE.Vector2(0.8 + Math.sin(v * Math.PI) * 0.05 - v * 0.04, -0.62 + v * 0.6));
    }
    return new THREE.LatheGeometry(pts, 48);
  }, []);

  const strands = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 26 }, () => ({ a: r() * Math.PI * 2, rad: 0.015 + r() * 0.035, tilt: r() * 0.18, len: 0.34 + r() * 0.06 }));
  }, []);

  const sim = useMemo(() => {
    const pts = Array.from({ length: SEGMENTS + 1 }, () => new THREE.Vector3());
    const prev = Array.from({ length: SEGMENTS + 1 }, () => new THREE.Vector3());
    return { pts, prev, init: false };
  }, []);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), inv: new THREE.Matrix4(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), []);

  useFrame((s, dtRaw) => {
    if (!tassel || !root.current) return;
    const g = root.current;
    if (!g.visible) return;
    let p: THREE.Object3D | null = g;
    while (p) {
      if (!p.visible) return;
      p = p.parent;
    }
    const dt = Math.min(dtRaw, 1 / 30);
    g.updateWorldMatrix(true, false);
    const mw = g.matrixWorld;
    tmp.inv.copy(mw).invert();
    const worldScale = new THREE.Vector3().setFromMatrixScale(mw).x;
    const seg = SEG_LEN * worldScale;
    const { pts, prev } = sim;
    if (!sim.init) {
      for (let i = 0; i <= SEGMENTS; i++) {
        pinned(i, pts[i]).applyMatrix4(mw);
        if (i > PINNED) pts[i].y -= (i - PINNED) * seg;
        prev[i].copy(pts[i]);
      }
      sim.init = true;
    }
    const gravity = -9.8 * worldScale;
    const wind = Math.sin(s.clock.elapsedTime * 1.3) * 0.25 * worldScale;
    for (let i = 0; i <= PINNED; i++) pinned(i, pts[i]).applyMatrix4(mw);
    // a jump (replay, chapter skip) would fling the tail: re-seat it instead
    if (pts[PINNED + 1].distanceTo(pts[PINNED]) > seg * 6) {
      for (let i = PINNED + 1; i <= SEGMENTS; i++) {
        pts[i].copy(pts[PINNED]);
        pts[i].y -= (i - PINNED) * seg;
        prev[i].copy(pts[i]);
      }
    }
    for (let i = PINNED + 1; i <= SEGMENTS; i++) {
      const c = pts[i];
      const v = tmp.d.copy(c).sub(prev[i]).multiplyScalar(0.985);
      prev[i].copy(c);
      c.add(v);
      c.y += gravity * dt * dt;
      c.x += wind * dt * dt;
    }
    for (let it = 0; it < 10; it++) {
      for (let i = PINNED; i < SEGMENTS; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const delta = tmp.d.copy(b).sub(a);
        const len = delta.length() || 1e-6;
        const diff = (len - seg) / len;
        if (i === PINNED) b.addScaledVector(delta, -diff);
        else {
          a.addScaledVector(delta, diff * 0.5);
          b.addScaledVector(delta, -diff * 0.5);
        }
      }
      // the tail may not pass through the board
      for (let i = PINNED + 1; i <= SEGMENTS; i++) {
        const l = tmp.b.copy(pts[i]).applyMatrix4(tmp.inv);
        const half = BOARD / 2 + 0.01;
        if (Math.abs(l.x) < half && Math.abs(l.z) < half && l.y < 0.045 && l.y > -0.35) {
          l.x = half;
          pts[i].copy(l.applyMatrix4(mw));
        }
      }
    }
    // draw cord segments in cap-local space
    for (let i = 0; i < SEGMENTS; i++) {
      const mesh = cord.current[i];
      if (!mesh) continue;
      const a = tmp.a.copy(pts[i]).applyMatrix4(tmp.inv);
      const b = tmp.b.copy(pts[i + 1]).applyMatrix4(tmp.inv);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      const dir = tmp.d.copy(b).sub(a);
      const len = dir.length();
      mesh.scale.set(1, len / SEG_LEN, 1);
      mesh.quaternion.setFromUnitVectors(tmp.up, dir.normalize());
    }
    if (bundle.current) {
      const a = tmp.a.copy(pts[SEGMENTS - 1]).applyMatrix4(tmp.inv);
      const b = tmp.b.copy(pts[SEGMENTS]).applyMatrix4(tmp.inv);
      bundle.current.position.copy(b);
      const dir = tmp.d.copy(b).sub(a).normalize().negate();
      bundle.current.quaternion.setFromUnitVectors(tmp.up, dir);
    }
  });

  return (
    <group
      ref={(g) => {
        root.current = g;
        if (typeof ref === "function") ref(g);
        else if (ref) (ref as { current: THREE.Group | null }).current = g;
      }}
      position={position}
      rotation={rotation}
      scale={scale}
    >
      <RoundedBox args={[BOARD, 0.06, BOARD]} radius={0.025} smoothness={3} material={m.fabric} />
      <mesh geometry={skull} material={m.fabric} />
      <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.fabric}>
        <circleGeometry args={[0.8, 48]} />
      </mesh>
      <mesh position={[0, 0.045, 0]} material={m.gold}>
        <cylinderGeometry args={[0.075, 0.085, 0.04, 24]} />
      </mesh>
      {tassel && (
        <>
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <mesh
              key={i}
              ref={(mm) => {
                cord.current[i] = mm;
              }}
              material={m.thread}
            >
              <cylinderGeometry args={[0.014, 0.014, SEG_LEN, 6]} />
            </mesh>
          ))}
          <group ref={bundle}>
            <mesh position={[0, -0.03, 0]} material={m.gold}>
              <cylinderGeometry args={[0.035, 0.05, 0.08, 16]} />
            </mesh>
            <mesh position={[0.075, -0.02, 0]} material={m.charm}>
              <planeGeometry args={[0.13, 0.065]} />
            </mesh>
            {strands.map((st, i) => (
              <mesh
                key={i}
                position={[Math.cos(st.a) * st.rad, -0.07 - st.len / 2, Math.sin(st.a) * st.rad]}
                rotation={[Math.sin(st.a) * st.tilt, 0, -Math.cos(st.a) * st.tilt]}
                material={m.thread}
              >
                <cylinderGeometry args={[0.006, 0.004, st.len, 4]} />
              </mesh>
            ))}
          </group>
        </>
      )}
    </group>
  );
}
