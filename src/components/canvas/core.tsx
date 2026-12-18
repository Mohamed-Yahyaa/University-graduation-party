"use client";

import { useFrame, useThree, type RootState } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { live } from "@/lib/store";
import { SCENES } from "@/lib/scenes";
import { clamp, damp } from "@/lib/math";

export const N_SCENES = SCENES.length;

/** Shared mutable focus target for depth of field. */
export const focus = new THREE.Vector3(0, 0, 0);

export function ownerOf(p: number) {
  return clamp(Math.floor(p), 0, N_SCENES - 1);
}

interface SlotProps {
  index: number;
  background: string;
  fog?: [string, number, number];
  children: ReactNode;
  onFrame?: (t: number, state: RootState, dt: number) => void;
}

/**
 * A chapter of the film. Only the owning chapter is visible, so every scene
 * can live at the origin and own the camera. Each slot sets its own
 * background / fog when it takes over.
 */
export function SceneSlot({ index, background, fog, children, onFrame }: SlotProps) {
  const group = useRef<THREE.Group>(null);
  const bg = useRef(new THREE.Color(background));
  const fogObj = useRef(fog ? new THREE.Fog(fog[0], fog[1], fog[2]) : null);
  const cb = useRef(onFrame);
  cb.current = onFrame;

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const p = live.progress;
    const vis = ownerOf(p) === index;
    g.visible = vis;
    if (!vis) return;
    if (state.scene.userData.owner !== index) {
      state.scene.userData.owner = index;
      state.scene.background = bg.current;
      state.scene.fog = fogObj.current;
    }
    cb.current?.(clamp(p - index, 0, 1), state, Math.min(dt, 0.05));
  });

  return (
    <group ref={group} visible={false} userData={{ slot: index }}>
      {children}
    </group>
  );
}

const _target = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _smoothPointer = { x: 0, y: 0 };

/** Place the camera, with subtle cursor parallax. */
export function placeCamera(
  cam: THREE.Camera,
  pos: [number, number, number],
  target: [number, number, number],
  parallax = 0.25,
  dt = 0.016,
  roll = 0,
) {
  const k = damp(3, dt);
  _smoothPointer.x += (live.pointer.x - _smoothPointer.x) * k;
  _smoothPointer.y += (live.pointer.y - _smoothPointer.y) * k;
  _pos.set(pos[0] + _smoothPointer.x * parallax, pos[1] + _smoothPointer.y * parallax * 0.6, pos[2]);
  _target.set(target[0], target[1], target[2]);
  cam.position.copy(_pos);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(_target);
  focus.copy(_target);
}

/** Camera distance multiplier: portrait screens need the camera further back. */
export function useFrameFit() {
  const aspect = useThree((s) => s.size.width / s.size.height);
  return aspect < 0.8 ? 1.55 : aspect < 1.2 ? 1.25 : 1;
}

/** Sets a hover cursor label while pointer is over an interactive object. */
export function useHoverCursor() {
  useEffect(
    () => () => {
      document.body.dataset.cursor = "";
    },
    [],
  );
  return {
    onPointerOver: (label: string) => {
      document.body.dataset.cursor = label;
    },
    onPointerOut: () => {
      document.body.dataset.cursor = "";
    },
  };
}

/** Subscribe a child to the frame loop without its own component boilerplate. */
export function Tick({ onFrame }: { onFrame: (time: number, dt: number, state: RootState) => void }) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  useFrame((s, dt) => cb.current(s.clock.elapsedTime, Math.min(dt, 0.05), s));
  return null;
}
