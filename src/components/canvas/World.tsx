"use client";

import { Canvas, events as createPointerEvents, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode, type DepthOfFieldEffect } from "postprocessing";
import { useEffect, useRef, useState, type ComponentType } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SCENES } from "@/lib/scenes";
import { useStory } from "@/lib/store";
import { getDevice } from "@/lib/device";
import { graduationConfig as C, type SceneId } from "@/config/graduation.config";
import { focus } from "./core";
import { InvitationScene } from "./scenes/InvitationScene";
import { JourneyScene } from "./scenes/JourneyScene";
import { HardWorkScene } from "./scenes/HardWorkScene";
import { MemoriesScene } from "./scenes/MemoriesScene";
import { FriendshipScene } from "./scenes/FriendshipScene";
import { RevealScene } from "./scenes/RevealScene";
import { CeremonyScene } from "./scenes/CeremonyScene";
import { NextChapterScene } from "./scenes/NextChapterScene";

// A single NaN pixel (e.g. degenerate bump normals at grazing angles) would be spread
// across the whole frame by bloom's mip chain, so lit materials are sanitized.
const GUARD = "/* nan-guard */";
if (!THREE.ShaderChunk.opaque_fragment.includes(GUARD)) {
  THREE.ShaderChunk.opaque_fragment += `
${GUARD}
if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0.0, 0.0, 0.0, diffuseColor.a);
gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 40.0);
`;
}

const REGISTRY: Record<SceneId, ComponentType<{ index: number }>> = {
  invitation: InvitationScene,
  journey: JourneyScene,
  hardwork: HardWorkScene,
  memories: MemoriesScene,
  friendship: FriendshipScene,
  reveal: RevealScene,
  ceremony: CeremonyScene,
  nextchapter: NextChapterScene,
};

function isShown(o: THREE.Object3D | null) {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

/** Portrait screens get a wider lens. */
function Lens() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    cam.fov = aspect < 0.8 ? 54 : aspect < 1.2 ? 46 : 40;
    cam.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

/**
 * Compile every chapter's shaders up front, one chapter at a time so each
 * program is built with that chapter's exact light setup. This removes the
 * hitch that would otherwise happen on the first frame of each scene.
 */
function Warmup() {
  const { gl, scene, camera } = useThree();
  const setReady = useStory((s) => s.setReady);
  useEffect(() => {
    let cancelled = false;
    const slots = scene.children.filter((c) => c.userData.slot !== undefined);
    let i = 0;
    const step = () => {
      if (cancelled) return;
      if (i < slots.length) {
        slots.forEach((s, k) => (s.visible = k === i));
        try {
          gl.compile(scene, camera);
          gl.render(scene, camera);
        } catch {
          /* a failed warmup is not fatal */
        }
        i++;
        requestAnimationFrame(step);
      } else {
        slots.forEach((s) => (s.visible = false));
        scene.userData.owner = -1;
        setReady(true);
      }
    };
    const id = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [gl, scene, camera, setReady]);
  return null;
}

function Effects({ dof }: { dof: boolean }) {
  const dofRef = useRef<DepthOfFieldEffect>(null);
  useFrame(() => {
    if (dofRef.current?.target) dofRef.current.target.copy(focus);
  });
  const dev = getDevice();
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.82} luminanceSmoothing={0.25} radius={0.75} />
      {dof ? <DepthOfField ref={dofRef} target={[0, 0, 0]} worldFocusRange={9} bokehScale={2.2} resolutionScale={0.5} /> : <></>}
      <Vignette offset={0.28} darkness={0.62} />
      <Noise opacity={dev.mobile ? 0.02 : 0.035} premultiply />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

export default function World() {
  const dev = getDevice();
  const [dpr, setDpr] = useState<number>(dev.tier === 2 ? Math.min(window.devicePixelRatio, 1.75) : Math.min(window.devicePixelRatio, 1.4));
  const dof = C.experience.depthOfField && dev.tier === 2 && !dev.reducedMotion;

  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false, alpha: false }}
      camera={{ fov: 40, near: 0.05, far: 600, position: [0, 0, 8] }}
      events={(store) => ({
        ...createPointerEvents(store),
        filter: (items) => items.filter((it) => isShown(it.object)),
      })}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.05;
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.85, d * 0.8))} onIncline={() => setDpr((d) => Math.min(dev.tier === 2 ? 1.75 : 1.4, d * 1.1))} />
      <Lens />
      <Environment resolution={256} frames={1} background={false}>
        <Lightformer intensity={2.5} color="#fff1d6" position={[0, 6, 4]} scale={[10, 3, 1]} form="rect" />
        <Lightformer intensity={1.6} color="#d8b56d" position={[-6, 1, 2]} scale={[3, 8, 1]} rotation-y={Math.PI / 3} />
        <Lightformer intensity={1.2} color="#7fa0e0" position={[6, 2, -2]} scale={[3, 8, 1]} rotation-y={-Math.PI / 3} />
        <Lightformer intensity={0.8} color="#ffffff" position={[0, -4, 3]} scale={[8, 2, 1]} rotation-x={Math.PI / 2} />
      </Environment>
      {SCENES.map((s, i) => {
        const Scene = REGISTRY[s.id];
        return <Scene key={s.id} index={i} />;
      })}
      <Warmup />
      <Effects dof={dof} />
    </Canvas>
  );
}
