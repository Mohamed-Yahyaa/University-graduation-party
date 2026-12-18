"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SceneSlot, placeCamera, useFrameFit } from "../core";
import { SkyDome, useSky } from "../effects/Sky";
import { GoldDust } from "../effects/GoldDust";
import { Confetti, Fireworks } from "../effects/Celebration";
import { GraduationCap } from "../props/GraduationCap";
import { useStory } from "@/lib/store";
import { audio } from "@/lib/audio";
import { glowSprite, pavingTexture, stoneTexture } from "@/lib/textures";
import { easeInOut, easeOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

function useArch() {
  return useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-5, 0);
    s.lineTo(-2.4, 0);
    s.lineTo(-2.4, 4.6);
    s.absarc(0, 4.6, 2.4, Math.PI, 0, true);
    s.lineTo(2.4, 0);
    s.lineTo(5, 0);
    s.lineTo(5, 9);
    s.lineTo(-5, 9);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 24 });
    g.translate(0, 0, -0.8);
    return g;
  }, []);
}

const _a = new THREE.Color();
function mix(out: THREE.Color, from: string, to: string, t: number) {
  out.set(from).lerp(_a.set(to), t);
}

export function NextChapterScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const arch = useArch();
  const sky = useSky({ top: "#2f6aa8", mid: "#f0b27e", horizon: "#ffe2ae", sun: "#fff0c8" });
  const celebrateCount = useStory((s) => s.celebrateCount);
  const autoFired = useRef(false);
  const lastBoom = useRef(0);
  const colonnade = useRef<THREE.Group>(null);
  const sunGlow = useRef<THREE.SpriteMaterial>(null);
  const lights = useRef<THREE.Group>(null);
  const cap = useRef<THREE.Group>(null);
  const capGlow = useRef<THREE.Sprite>(null);
  const stoneFade = useMemo(() => new THREE.MeshStandardMaterial({ map: stoneTexture(), color: "#f6ead6", roughness: 0.8, transparent: true }), []);

  const mats = useMemo(() => {
    const pv = pavingTexture().clone();
    pv.repeat.set(1, 70);
    pv.needsUpdate = true;
    const path = new THREE.MeshStandardMaterial({ map: pv, color: "#e8d6b8", roughness: 0.7 });
    const meadow = new THREE.MeshStandardMaterial({ color: "#6d6238", roughness: 1 });
    const goldLine = new THREE.MeshBasicMaterial({ color: "#ffd98f", toneMapped: false });
    const st = stoneTexture().clone();
    st.repeat.set(0.18, 0.18);
    st.needsUpdate = true;
    const stone = new THREE.MeshStandardMaterial({ map: st, color: "#f6ead6", roughness: 0.8 });
    return { path, meadow, goldLine, stone };
  }, []);

  const cols = useMemo(() => {
    const out: [number, number][] = [];
    for (let z = -6; z > -70; z -= 6) {
      out.push([-4.6, z]);
      out.push([4.6, z]);
    }
    return out;
  }, []);
  const lamps = useMemo(() => {
    const out: [number, number][] = [];
    for (let z = -3; z > -200; z -= 7) {
      out.push([-2.1, z]);
      out.push([2.1, z]);
    }
    return out;
  }, []);
  const hills = useMemo(() => {
    const r = rng(8);
    return Array.from({ length: 10 }, (_, i) => ({ x: -160 + i * 36 + r() * 10, z: -170 - r() * 40, s: 30 + r() * 30, h: 6 + r() * 10 }));
  }, []);

  return (
    <SceneSlot
      index={index}
      background="#f3c890"
      fog={["#f6cf98", 30, 210]}
      onFrame={(t, state, dt) => {
        const time = state.clock.elapsedTime;
        const a = easeInOut(range(t, 0, 0.7));
        const b = easeInOut(range(t, 0.7, 1));
        const z = lerp(14 * fit, -27, a) - b * 3;
        placeCamera(state.camera, [Math.sin(a * Math.PI * 2) * 0.4, lerp(2.2, 2.9, a), z], [0, lerp(3, lerp(4.2, 5.6, b), a), z - 14], 0.6, dt);

        const sun = easeOut(range(t, 0, 0.8));
        sky.uniforms.uTime.value = time;
        // for the celebration the zenith deepens to navy so gold reads against it,
        // while the horizon keeps burning
        const deep = easeInOut(range(t, 0.6, 0.8));
        sky.uniforms.uSun.value = lerp(0.5 + sun * 0.35, 0.3, deep);
        sky.uniforms.uSunDir.value.set(0, lerp(lerp(0.02, 0.1, sun), -0.01, deep), -1);
        mix(sky.uniforms.uTop.value, "#2f6aa8", "#050f22", deep);
        mix(sky.uniforms.uMid.value, "#eaa878", "#10244c", deep);
        mix(sky.uniforms.uHorizon.value, "#ffd498", "#d0743a", deep);
        sky.uniforms.uStars.value = deep * 0.7;
        const fog = state.scene.fog as THREE.Fog | null;
        if (fog) mix(fog.color, "#f2c48c", "#b06c40", deep);
        if (sunGlow.current) sunGlow.current.opacity = lerp(0.5, 0.07, deep);
        if (lights.current) lights.current.children.forEach((l) => ((l as THREE.Light).intensity = (l.userData.base as number) * lerp(1, 0.35, deep)));

        // the old architecture gives way to open horizon
        const vanish = range(t, 0.2, 0.65);
        stoneFade.opacity = 1 - vanish;
        stoneFade.depthWrite = vanish < 0.5;
        if (colonnade.current) {
          colonnade.current.position.y = -easeInOut(vanish) * 2;
          colonnade.current.visible = vanish < 1;
        }
        if (cap.current) {
          cap.current.position.set(0, 4.9 + b * 4.7 + Math.sin(time * 0.8) * 0.15 * dev.motion, -42);
          cap.current.rotation.set(0.35 + Math.sin(time * 0.5) * 0.05, time * 0.3, Math.sin(time * 0.6) * 0.06);
        }
        if (capGlow.current) {
          capGlow.current.position.y = 4.6 + b * 4.7;
          (capGlow.current.material as THREE.SpriteMaterial).opacity = 0.3 - range(t, 0.6, 0.8) * 0.16 + Math.sin(time * 1.4) * 0.05;
        }

        // finale: arrive, and the sky celebrates
        if (t > 0.8 && !autoFired.current) {
          autoFired.current = true;
          useStory.getState().celebrate();
          audio.play("celebrate");
        }
        if (t < 0.6) autoFired.current = false;
      }}
    >
      <SkyDome material={sky.material} />
      <group ref={lights}>
        <hemisphereLight args={["#ffe9c8", "#7a5a2a", 0.6]} userData={{ base: 0.6 }} />
        <directionalLight position={[0, 12, -80]} intensity={1.8} color="#ffdca0" userData={{ base: 1.8 }} />
        <directionalLight position={[-20, 20, 30]} intensity={0.7} color="#fff3e2" userData={{ base: 0.7 }} />
      </group>
      <sprite position={[0, 8, -190]} scale={[130, 130, 1]}>
        <spriteMaterial ref={sunGlow} map={glowSprite()} color="#ffcf8a" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>

      {/* landscape */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -100]} material={mats.meadow}>
        <planeGeometry args={[500, 300]} />
      </mesh>
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, -h.s * 0.82, h.z]} scale={[1, h.h / h.s + 0.15, 1]} material={mats.meadow}>
          <sphereGeometry args={[h.s, 24, 12]} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -95]} material={mats.path}>
        <planeGeometry args={[3.2, 220]} />
      </mesh>
      {[-1.65, 1.65].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, -95]} material={mats.goldLine}>
          <planeGeometry args={[0.07, 220]} />
        </mesh>
      ))}
      {lamps.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.45, 0]} material={mats.stone}>
            <boxGeometry args={[0.22, 0.9, 0.22]} />
          </mesh>
          <sprite position={[0, 1.05, 0]} scale={[1, 1, 1]}>
            <spriteMaterial map={glowSprite()} color="#ffd38a" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      ))}

      {/* the gate we leave through, and a colonnade that dissolves behind us */}
      <mesh geometry={arch} position={[0, 0, 0]} material={mats.stone} />
      <mesh position={[0, 9.2, 0]} material={mats.stone}>
        <boxGeometry args={[11, 0.5, 2]} />
      </mesh>
      <group ref={colonnade}>
        {cols.map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 2.6, 0]} material={stoneFade}>
              <cylinderGeometry args={[0.32, 0.36, 5.2, 20]} />
            </mesh>
            <mesh position={[0, 5.3, 0]} material={stoneFade}>
              <boxGeometry args={[0.9, 0.25, 0.9]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* the cap, suspended over the road ahead */}
      <group ref={cap} scale={0.85}>
        <GraduationCap />
      </group>
      <sprite ref={capGlow} position={[0, 4.6, -43]} scale={[9, 9, 1]}>
        <spriteMaterial map={glowSprite()} color="#e8a850" transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>

      <Fireworks
        trigger={celebrateCount}
        area={[-24, 24, 11, 20, -75, -62]}
        onBurst={() => {
          const now = performance.now();
          if (now - lastBoom.current > 280) {
            lastBoom.current = now;
            audio.play("firework");
          }
        }}
      />
      <Confetti trigger={celebrateCount} origin={[0, 10, -37]} spread={[12, 2, 8]} />
      <GoldDust count={700} box={[24, 12, 80]} position={[0, 5, -30]} size={70} color="#fff0c8" />
    </SceneSlot>
  );
}
