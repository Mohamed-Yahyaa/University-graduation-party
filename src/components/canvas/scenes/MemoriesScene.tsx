"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Line } from "@react-three/drei";
import { SceneSlot, Tick, placeCamera, useFrameFit, useHoverCursor } from "../core";
import { GoldDust } from "../effects/GoldDust";
import { graduationConfig as C, type Memory } from "@/config/graduation.config";
import { useStory } from "@/lib/store";
import { glowSprite, polaroidTexture } from "@/lib/textures";
import { audio } from "@/lib/audio";
import { damp, easeIn, easeInOut, easeOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

export function useImage(src?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) return;
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setImg(null);
    i.src = src;
  }, [src]);
  return img;
}

const PW = 1.25;
const PH = 1.5;

interface Layout {
  pin: THREE.Vector3;
  tilt: number;
  yaw: number;
  seed: number;
  at: number;
}

function Polaroid({ memory, index, layout, progress }: { memory: Memory; index: number; layout: Layout; progress: { current: number } }) {
  const img = useImage(memory.src);
  const map = useMemo(() => polaroidTexture(index, memory.title, memory.date, img), [index, memory.title, memory.date, img]);
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.Sprite>(null);
  const hovered = useRef(false);
  const hv = useRef(0);
  const cursor = useHoverCursor();
  const dev = getDevice();

  return (
    <group position={layout.pin}>
      <Tick
        onFrame={(time, dt) => {
          const t = progress.current;
          const g = group.current;
          if (!g) return;
          hv.current += ((hovered.current ? 1 : 0) - hv.current) * damp(8, dt);
          const appear = easeOut(range(t, layout.at - 0.2, layout.at - 0.1));
          const leave = easeIn(range(t, 0.84 + index * 0.012, 0.97));
          const sway = Math.sin(time * 0.9 + layout.seed * 20) * 0.05 * dev.motion * (1 - hv.current);
          g.rotation.set(-0.05 + (1 - appear) * 0.8, layout.yaw * (1 - hv.current), layout.tilt * (1 - hv.current) + sway);
          g.position.set(0, (1 - appear) * 1.6 + leave * 9, hv.current * 0.7);
          const sc = (0.6 + appear * 0.4) * (1 + hv.current * 0.1) * (1 - leave * 0.96);
          g.scale.setScalar(Math.max(sc, 0.001));
          if (mat.current) {
            mat.current.opacity = appear;
            mat.current.emissiveIntensity = 0.2 + hv.current * 0.2 + leave * 2;
          }
          if (glow.current) {
            const m = glow.current.material as THREE.SpriteMaterial;
            m.opacity = appear * (0.12 + hv.current * 0.35) + leave;
          }
        }}
      />
      <group ref={group}>
        <sprite ref={glow} position={[0, -PH / 2 - 0.1, -0.15]} scale={[3.2, 3.2, 1]}>
          <spriteMaterial map={glowSprite()} color="#ffcf8a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        {/* little brass clip on the thread */}
        <mesh position={[0, -0.02, 0.02]}>
          <boxGeometry args={[0.08, 0.16, 0.04]} />
          <meshStandardMaterial color="#d8b56d" metalness={1} roughness={0.3} />
        </mesh>
        <mesh
          position={[0, -PH / 2 - 0.05, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            hovered.current = true;
            useStory.getState().setHoveredPhoto(index);
            cursor.onPointerOver("View");
          }}
          onPointerOut={() => {
            hovered.current = false;
            useStory.getState().setHoveredPhoto(-1);
            cursor.onPointerOut();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (progress.current < layout.at - 0.16) return;
            useStory.getState().setOverlay({ kind: "photo", memory, index, list: C.memories.items });
            audio.play("chime");
          }}
        >
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial ref={mat} map={map} transparent roughness={0.65} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.2} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export function MemoriesScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const items = C.memories.items;
  const n = items.length;
  const progress = useRef(0);
  const line = useRef<{ geometry: THREE.InstancedBufferGeometry } | null>(null);
  const lineMat = useRef<THREE.Material & { opacity: number }>(null);
  const spacing = fit > 1.3 ? 1.55 : 1.75;

  const layouts = useMemo<Layout[]>(() => {
    const r = rng(14);
    return items.map((_, i) => ({
      pin: new THREE.Vector3((i - (n - 1) / 2) * spacing, 1.15 + Math.sin(i * 1.25) * 0.55, Math.cos(i * 0.95) * 0.9 - 0.4),
      tilt: (r() - 0.5) * 0.22,
      yaw: (r() - 0.5) * 0.35,
      seed: r(),
      at: 0.12 + (i / Math.max(1, n - 1)) * 0.66,
    }));
  }, [items, n, spacing]);

  // golden thread: sagging between each pin, extending off both ends
  const threadPts = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const anchors = [
      layouts[0].pin.clone().add(new THREE.Vector3(-spacing * 1.2, 0.6, -0.5)),
      ...layouts.map((l) => l.pin),
      layouts[n - 1].pin.clone().add(new THREE.Vector3(spacing * 1.2, 0.6, -0.5)),
    ];
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      for (let k = 0; k < 16; k++) {
        const u = k / 16;
        const p = a.clone().lerp(b, u);
        p.y -= Math.sin(u * Math.PI) * 0.28;
        pts.push(p);
      }
    }
    pts.push(anchors[anchors.length - 1].clone());
    return pts;
  }, [layouts, n, spacing]);

  const xStart = layouts[0].pin.x - spacing * 0.6;
  const xEnd = layouts[n - 1].pin.x + spacing * 0.2;

  return (
    <SceneSlot
      index={index}
      background="#0a0c16"
      fog={["#0a0c16", 8, 24]}
      onFrame={(t, state, dt) => {
        progress.current = t;
        const travel = range(t, 0.02, 0.84);
        const up = easeInOut(range(t, 0.84, 1));
        const x = lerp(xStart, xEnd, travel);
        const z = 4.5 * (fit > 1.3 ? 1.2 : fit);
        placeCamera(state.camera, [lerp(x, 0, up), lerp(0.6, -0.5, up), lerp(z, z + 2, up)], [lerp(x + 0.4, 0, up), lerp(0.55, 6, up), lerp(-0.6, -1, up)], 0.4, dt);
        const g = line.current?.geometry;
        if (g) {
          const segs = threadPts.length - 1;
          g.instanceCount = Math.max(1, Math.floor(segs * range(t, -0.16, 0.66)));
        }
        if (lineMat.current) lineMat.current.opacity = 0.9 * (1 - range(t, 0.84, 0.94));
      }}
    >
      <ambientLight intensity={0.35} color="#ffe2c4" />
      <spotLight position={[0, 6, 6]} angle={1} penumbra={1} intensity={130} distance={30} color="#ffd9a6" />
      <directionalLight position={[-6, 3, 4]} intensity={0.6} color="#ffcf9a" />
      <pointLight position={[0, -2, 2]} intensity={6} distance={10} color="#682c45" />

      {/* warm bokeh backdrop */}
      <sprite position={[0, 1, -8]} scale={[30, 16, 1]}>
        <spriteMaterial map={glowSprite()} color="#7a3c3a" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <GoldDust count={120} box={[30, 10, 6]} position={[0, 1, -6]} size={420} opacity={0.18} rise={0.03} color="#ffcf9a" />
      <GoldDust count={500} box={[26, 10, 10]} position={[0, 1, 0]} size={50} />

      <Line
        ref={(l) => {
          if (!l) return;
          line.current = l as unknown as { geometry: THREE.InstancedBufferGeometry };
          lineMat.current = l.material;
        }}
        points={threadPts}
        color="#e9c98a"
        lineWidth={1.6}
        transparent
        opacity={0.9}
        toneMapped={false}
      />
      {items.map((m, i) => (
        <Polaroid key={i} memory={m} index={i} layout={layouts[i]} progress={progress} />
      ))}
    </SceneSlot>
  );
}
