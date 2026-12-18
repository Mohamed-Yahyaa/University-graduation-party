"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { SceneSlot, placeCamera, useFrameFit, useHoverCursor } from "../core";
import { GoldDust } from "../effects/GoldDust";
import { useBurst } from "../effects/Celebration";
import { live, useStory } from "@/lib/store";
import { invitationCover, invitationInner, paperTexture, sealBump, glowSprite, type Layered } from "@/lib/textures";
import { easeInOut, easeOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

const W = 3;
const H = 4.2;

function halfLayer(l: Layered, side: 0 | 1) {
  const out = {} as Layered;
  (Object.keys(l) as (keyof Layered)[]).forEach((k) => {
    const t = l[k].clone();
    t.repeat.set(0.5, 1);
    t.offset.set(side * 0.5, 0);
    t.needsUpdate = true;
    out[k] = t;
  });
  return out;
}

function coverMaterial(l: Layered) {
  return new THREE.MeshStandardMaterial({
    map: l.map,
    metalnessMap: l.metal,
    metalness: 1,
    roughnessMap: l.rough,
    roughness: 1,
    bumpMap: l.bump,
    bumpScale: 2.2,
    envMapIntensity: 1.4,
  });
}

/** Distant neoclassical skyline: columns, domes and a tower in the mist. */
function Skyline() {
  const { columns, blocks } = useMemo(() => {
    const r = rng(9);
    const columns: [number, number, number, number][] = [];
    const blocks: [number, number, number, number, number][] = [];
    for (let i = 0; i < 26; i++) {
      const x = -36 + i * 2.9 + (r() - 0.5);
      if (Math.abs(x) < 7) continue;
      columns.push([x, 4.5 + r() * 2, -42 - r() * 6, 0.35 + r() * 0.1]);
    }
    for (let i = 0; i < 9; i++) blocks.push([-40 + i * 10 + r() * 3, 3 + r() * 6, -52 - r() * 10, 6 + r() * 6, 4 + r() * 4]);
    return { columns, blocks };
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1a3157", roughness: 1, metalness: 0 }), []);
  return (
    <group>
      {columns.map(([x, h, z, rad], i) => (
        <mesh key={i} position={[x, h / 2 - 4, z]} material={mat}>
          <cylinderGeometry args={[rad, rad * 1.1, h, 10]} />
        </mesh>
      ))}
      {blocks.map(([x, h, z, w, d], i) => (
        <mesh key={`b${i}`} position={[x, h / 2 - 4, z]} material={mat}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
      {/* central dome and tower */}
      <mesh position={[0, 6, -60]} material={mat}>
        <sphereGeometry args={[8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, 2, -60]} material={mat}>
        <cylinderGeometry args={[8.4, 8.4, 8, 32]} />
      </mesh>
      <mesh position={[0, 15.5, -60]} material={mat}>
        <cylinderGeometry args={[0.9, 1.1, 3, 12]} />
      </mesh>
      <mesh position={[-22, 9, -58]} material={mat}>
        <boxGeometry args={[3.2, 26, 3.2]} />
      </mesh>
      <mesh position={[-22, 23.5, -58]} material={mat}>
        <coneGeometry args={[2.6, 5, 4]} />
      </mesh>
      {/* moonlit haze behind the skyline */}
      <sprite position={[6, 10, -75]} scale={[90, 50, 1]}>
        <spriteMaterial map={glowSprite()} color="#2b4f86" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

export function InvitationScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const card = useRef<THREE.Group>(null);
  const flapL = useRef<THREE.Group>(null);
  const flapR = useRef<THREE.Group>(null);
  const sealL = useRef<THREE.Mesh>(null);
  const sealR = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.MeshStandardMaterial>(null);
  const rim = useRef<THREE.PointLight>(null);
  const halo = useRef<THREE.Sprite>(null);
  const hover = useRef(0);
  const hovered = useRef(false);
  const cursor = useHoverCursor();

  const mats = useMemo(() => {
    const cover = invitationCover();
    const paper = paperTexture();
    const back = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.95, color: "#d9d2c4", envMapIntensity: 0.5 });
    const edge = new THREE.MeshStandardMaterial({ color: "#d8b56d", metalness: 1, roughness: 0.3 });
    const left = coverMaterial(halfLayer(cover, 0));
    const right = coverMaterial(halfLayer(cover, 1));
    const innerL = invitationInner();
    const seal = new THREE.MeshPhysicalMaterial({
      color: "#6e1f37",
      roughness: 0.38,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25,
      bumpMap: sealBump(),
      bumpScale: 6,
      sheen: 0.4,
      sheenColor: new THREE.Color("#ff9db5"),
    });
    return {
      // box face order: +x, -x, +y, -y, +z (front), -z (back)
      flapL: [edge, edge, edge, edge, left, back],
      flapR: [edge, edge, edge, edge, right, back],
      innerL,
      seal,
    };
  }, []);

  const burst = useBurst(900, [3.4, 4.2, 4.5], [2.6, 3.6, 0.1]);

  const openInvitation = () => {
    window.dispatchEvent(new CustomEvent("grad:open-invitation"));
  };

  return (
    <SceneSlot
      index={index}
      background="#050d1a"
      fog={["#050d1a", 18, 90]}
      onFrame={(t, state, dt) => {
        const open = live.inviteOpen;
        const time = state.clock.elapsedTime;
        const opened = useStory.getState().opened;
        hover.current = lerp(hover.current, hovered.current && !opened ? 1 : 0, 1 - Math.exp(-6 * dt));

        // camera: hold on the card, then fly through it as the visitor scrolls
        const fly = easeInOut(range(t, 0.05, 1));
        const z0 = 8.2 * fit;
        const z = lerp(z0, 0.35, fly);
        placeCamera(state.camera, [0, lerp(-0.35, 0, fly), z], [0, lerp(-0.45, 0, fly), -2], lerp(0.5, 0.05, fly), dt);

        // card float + cursor parallax
        if (card.current) {
          const m = dev.motion * (1 - open * 0.7);
          card.current.position.y = Math.sin(time * 0.8) * 0.12 * m;
          card.current.rotation.x = -live.pointer.y * 0.22 * (1 - open * 0.8) + Math.sin(time * 0.6) * 0.03 * m;
          card.current.rotation.y = live.pointer.x * 0.32 * (1 - open * 0.8) + Math.sin(time * 0.4) * 0.05 * m;
          card.current.rotation.z = Math.sin(time * 0.5) * 0.015 * m;
          const s = 1 + hover.current * 0.025;
          card.current.scale.setScalar(s);
        }

        // seal cracks & falls (0 → 0.2)
        const crack = range(open, 0, 0.2);
        const fall = easeOut(range(open, 0.04, 0.45));
        if (sealL.current && sealR.current) {
          sealL.current.position.set(0 - crack * 0.08 - fall * 0.5, -fall * 2.4, 0.06 + fall * 0.8);
          sealR.current.position.set(0 + crack * 0.08 + fall * 0.5, -fall * 2.2, 0.06 + fall * 0.9);
          sealL.current.rotation.set(Math.PI / 2 + fall * 1.2, 0, fall * 1.4);
          sealR.current.rotation.set(Math.PI / 2 + fall * 1.5, 0, -fall * 1.7);
          const vis = 1 - range(open, 0.35, 0.5);
          sealL.current.scale.setScalar(Math.max(vis, 0.001));
          sealR.current.scale.setScalar(Math.max(vis, 0.001));
        }

        // gatefold opens (0.12 → 0.7)
        const unfold = easeInOut(range(open, 0.12, 0.7));
        if (flapL.current) flapL.current.rotation.y = -unfold * Math.PI * 0.93;
        if (flapR.current) flapR.current.rotation.y = unfold * Math.PI * 0.93;

        // light from within
        const glow = range(open, 0.25, 0.8);
        if (inner.current) inner.current.emissiveIntensity = 0.04 + glow * 0.1 + fly * 0.5;
        if (rim.current) rim.current.intensity = 5 + hover.current * 18 - glow * 3;
        if (halo.current) {
          const mat = halo.current.material as THREE.SpriteMaterial;
          mat.opacity = 0.14 + hover.current * 0.25 + glow * 0.3 * (1 - fly);
          halo.current.scale.setScalar(8 + glow * 4 + Math.sin(time) * 0.2);
        }
        burst.material.uniforms.uT.value = range(open, 0.2, 1);
        burst.material.uniforms.uTime.value = time;
      }}
    >
      <ambientLight intensity={0.35} color="#8aa4d6" />
      <directionalLight position={[-4, 6, 8]} intensity={0.95} color="#fff1d6" />
      <directionalLight position={[6, -2, 3]} intensity={0.5} color="#5b7fc2" />
      <pointLight ref={rim} position={[0, 1.5, 3]} intensity={6} distance={14} color="#ffd79a" />

      <Skyline />
      <GoldDust count={900} box={[30, 16, 30]} position={[0, 0, -4]} size={55} />

      <sprite ref={halo} position={[0, 0, -1.5]} scale={[8, 8, 1]}>
        <spriteMaterial map={glowSprite()} color="#d8b56d" transparent opacity={0.15} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>

      <group
        ref={card}
        onPointerOver={(e) => {
          e.stopPropagation();
          hovered.current = true;
          if (!useStory.getState().opened) cursor.onPointerOver("Open");
        }}
        onPointerOut={() => {
          hovered.current = false;
          cursor.onPointerOut();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!useStory.getState().opened && live.inviteOpen === 0) openInvitation();
        }}
      >
        {/* inner panel revealed when the gatefold opens */}
        <mesh position={[0, 0, -0.012]}>
          <planeGeometry args={[W, H]} />
          <meshStandardMaterial
            ref={inner}
            map={mats.innerL.map}
            metalnessMap={mats.innerL.metal}
            metalness={1}
            roughnessMap={mats.innerL.rough}
            roughness={1}
            bumpMap={mats.innerL.bump}
            bumpScale={1.5}
            emissive="#fff3dd"
            emissiveMap={mats.innerL.map}
            emissiveIntensity={0.05}
            envMapIntensity={0.55}
          />
        </mesh>
        <RoundedBox args={[W + 0.04, H + 0.04, 0.02]} radius={0.01} position={[0, 0, -0.03]}>
          <meshStandardMaterial color="#d8b56d" metalness={1} roughness={0.35} />
        </RoundedBox>

        <group ref={flapL} position={[-W / 2, 0, 0]}>
          <mesh position={[W / 4, 0, 0.004]} material={mats.flapL}>
            <boxGeometry args={[W / 2, H, 0.008]} />
          </mesh>
        </group>
        <group ref={flapR} position={[W / 2, 0, 0]}>
          <mesh position={[-W / 4, 0, 0.004]} material={mats.flapR}>
            <boxGeometry args={[W / 2, H, 0.008]} />
          </mesh>
        </group>

        {/* wax seal in two halves, with a subtly irregular rim */}
        <mesh ref={sealL} position={[-0.02, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={mats.seal}>
          <cylinderGeometry args={[0.36, 0.38, 0.07, 40, 1, false, Math.PI, Math.PI]} />
        </mesh>
        <mesh ref={sealR} position={[0.02, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={mats.seal}>
          <cylinderGeometry args={[0.36, 0.38, 0.07, 40, 1, false, 0, Math.PI]} />
        </mesh>

        <points geometry={burst.geometry} material={burst.material} position={[0, 0, 0.05]} frustumCulled={false} />
      </group>
    </SceneSlot>
  );
}
