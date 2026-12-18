"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { SceneSlot, Tick, placeCamera, useFrameFit, useHoverCursor } from "../core";
import { GraduationCap, useCapMaterials } from "../props/GraduationCap";
import { LightCone, useLightCone } from "../effects/LightCone";
import { Confetti, useBurst } from "../effects/Celebration";
import { GoldDust } from "../effects/GoldDust";
import { live, useStory } from "@/lib/store";
import { crestTexture, curtainTexture, diplomaTexture, glowSprite, paperTexture, screenTexture, sealTopTexture, woodTexture } from "@/lib/textures";
import { easeInOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

const DW = 2.8;
const DH = 2.0;
const R0 = 0.1;
const SEGS = 90;

function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Diploma sheet that rolls/unrolls as a real scroll (CPU-deformed plane). */
function Diploma({ onReveal }: { onReveal: () => void }) {
  const group = useRef<THREE.Group>(null);
  const ribbon = useRef<THREE.Mesh>(null);
  const seal = useRef<THREE.Group>(null);
  const hovered = useRef(false);
  const last = useRef(-1);
  const cursor = useHoverCursor();
  const geo = useMemo(() => new THREE.PlaneGeometry(DW, DH, SEGS, 1), []);
  const base = useMemo(() => geo.attributes.position.array.slice(), [geo]);
  const sealMats = useMemo(() => {
    const l = sealTopTexture();
    const face = new THREE.MeshStandardMaterial({ map: l.map, metalnessMap: l.metal, metalness: 1, roughnessMap: l.rough, roughness: 1, bumpMap: l.bump, bumpScale: 3, transparent: true });
    const rim = new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 1, roughness: 0.3, transparent: true });
    return { face, rim };
  }, []);
  const burst = useBurst(500, [2.2, 2.2, 1.2], [0.1, 0.1, 0.05]);

  const deform = (f: number) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const flat = f * DW;
    const off = (DW - flat) / 2;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const y = base[i * 3 + 1];
      const s = x + DW / 2;
      if (s <= flat) p.setXYZ(i, -DW / 2 + s + off, y, 0);
      else {
        const arc = s - flat;
        const r = Math.max(0.035, R0 - arc * 0.012);
        const th = arc / r;
        p.setXYZ(i, -DW / 2 + flat + Math.sin(th) * r + off, y, -(1 - Math.cos(th)) * r);
      }
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };

  return (
    <>
      <Tick
        onFrame={(time) => {
          const d = live.diploma;
          const lift = easeInOut(range(d, 0, 0.35));
          const unroll = easeInOut(range(d, 0.3, 1));
          if (Math.abs(unroll - last.current) > 1e-4) {
            deform(unroll);
            last.current = unroll;
          }
          const g = group.current;
          if (g) {
            const hov = hovered.current && d === 0 ? 0.12 : 0;
            g.position.set(0, lerp(2.38 + hov, 2.95, lift) + Math.sin(time * 0.8) * 0.03 * lift, lerp(-6, -3.2, lift));
            g.rotation.set(lerp(-Math.PI / 2 + 0.2, -0.04, lift), 0, lerp(Math.PI / 2, 0, lift));
          }
          if (ribbon.current) ribbon.current.scale.setScalar(Math.max(0.001, 1 - range(d, 0.28, 0.34)));
          const sd = live.diplomaSeal;
          if (seal.current) {
            const k = easeOutBack(range(sd, 0, 0.6));
            seal.current.visible = sd > 0;
            seal.current.position.set(0, -0.74, 0.04 + (1 - range(sd, 0, 0.5)) * 1.4);
            seal.current.scale.setScalar(Math.max(0.001, lerp(2.2, 0.85, k)));
            seal.current.rotation.set(Math.PI / 2, 0, (1 - range(sd, 0, 0.6)) * 2);
            sealMats.face.opacity = sealMats.rim.opacity = range(sd, 0, 0.25);
          }
          burst.material.uniforms.uT.value = range(sd, 0.38, 1);
          burst.material.uniforms.uTime.value = time;
        }}
      />
      <group
        ref={group}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (live.diploma > 0) return;
          hovered.current = true;
          cursor.onPointerOver("Reveal");
        }}
        onPointerOut={() => {
          hovered.current = false;
          cursor.onPointerOut();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (live.diploma === 0) onReveal();
        }}
      >
        <mesh geometry={geo}>
          <meshStandardMaterial map={diplomaTexture()} color="#d8d0c0" envMapIntensity={0.4} roughness={0.75} emissive="#fff4dc" emissiveMap={diplomaTexture()} emissiveIntensity={0.06} />
        </mesh>
        <mesh geometry={geo}>
          <meshStandardMaterial map={paperTexture()} color="#b9ac92" side={THREE.BackSide} roughness={0.8} />
        </mesh>
        <mesh ref={ribbon} position={[0, 0, -R0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R0 + 0.012, 0.022, 10, 40]} />
          <meshStandardMaterial color="#682c45" roughness={0.45} />
        </mesh>
        <group ref={seal} visible={false}>
          <mesh material={[sealMats.rim, sealMats.face, sealMats.rim]}>
            <cylinderGeometry args={[0.26, 0.27, 0.04, 48]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.09, -0.03, 0.34]} rotation={[-Math.PI / 2, 0, s * 0.25]}>
              <planeGeometry args={[0.12, 0.42]} />
              <meshStandardMaterial color="#682c45" side={THREE.DoubleSide} roughness={0.5} />
            </mesh>
          ))}
        </group>
        <points geometry={burst.geometry} material={burst.material} position={[0, -0.74, 0.06]} frustumCulled={false} />
      </group>
    </>
  );
}

/** A dozen caps thrown into the air by the audience. */
function CapToss() {
  const tossed = useStory((s) => s.tossCount);
  const start = useRef(-1);
  const caps = useRef<(THREE.Group | null)[]>([]);
  const mats = useCapMaterials();
  const data = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 14 }, () => ({
      p: new THREE.Vector3((r() - 0.5) * 12, 1.6, 1 + r() * 9),
      v: new THREE.Vector3((r() - 0.5) * 2.5, 9 + r() * 4.5, -1.5 - r() * 2),
      spin: new THREE.Vector3((r() - 0.5) * 8, (r() - 0.5) * 10, (r() - 0.5) * 8),
      delay: r() * 0.5,
    }));
  }, []);
  useEffect(() => {
    start.current = tossed ? performance.now() : -1;
  }, [tossed]);
  return (
    <>
      <Tick
        onFrame={() => {
          const age = start.current < 0 ? -1 : (performance.now() - start.current) / 1000;
          caps.current.forEach((c, i) => {
            if (!c) return;
            const d = data[i];
            const t = age - d.delay;
            c.visible = t > 0 && t < 3.2;
            if (!c.visible) return;
            c.position.set(d.p.x + d.v.x * t, d.p.y + d.v.y * t - 4.9 * t * t * 0.9, d.p.z + d.v.z * t);
            c.rotation.set(d.spin.x * t, d.spin.y * t, d.spin.z * t);
          });
        }}
      />
      {data.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            caps.current[i] = g;
          }}
          visible={false}
          scale={0.42}
        >
          <GraduationCap tassel={false} materials={mats} />
        </group>
      ))}
    </>
  );
}

export function CeremonyScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const heroCap = useRef<THREE.Group>(null);
  const stageLights = useRef<THREE.Group>(null);
  const ceilingGlow = useRef<THREE.Group>(null);
  const beamA = useLightCone("#ffe6bb", 0.16);
  const beamB = useLightCone("#ffe6bb", 0.16);
  const spotTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.5, -6);
    return o;
  }, []);
  const sealed = useStory((s) => s.diplomaRevealed);
  const tossed = useStory((s) => s.tossCount);

  const mats = useMemo(() => {
    const wood = woodTexture().clone();
    wood.repeat.set(8, 8);
    wood.needsUpdate = true;
    const floor = new THREE.MeshStandardMaterial({ map: wood, color: "#6a4a34", roughness: 0.45, metalness: 0.05 });
    const stage = new THREE.MeshStandardMaterial({ map: woodTexture(), color: "#8a6446", roughness: 0.4 });
    const gold = new THREE.MeshStandardMaterial({ color: "#d8b56d", metalness: 1, roughness: 0.28 });
    const wall = new THREE.MeshStandardMaterial({ color: "#0d1b31", roughness: 0.9 });
    const velvet = new THREE.MeshPhysicalMaterial({ color: "#571a30", roughness: 0.85, sheen: 0.5, sheenColor: new THREE.Color("#a04868"), sheenRoughness: 0.5 });
    const curtTex = curtainTexture().clone();
    curtTex.repeat.set(6, 1);
    curtTex.needsUpdate = true;
    const curtain = new THREE.MeshPhysicalMaterial({ map: curtTex, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color("#d06c8c"), sheenRoughness: 0.45 });
    const lectern = new THREE.MeshStandardMaterial({ map: woodTexture(), color: "#b07a50", roughness: 0.45 });
    return { floor, stage, gold, wall, velvet, curtain, lectern };
  }, []);

  const curtainGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(19, 9.4, 160, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.3) * 0.2 + Math.sin(p.getX(i) * 1.1) * 0.1);
    g.computeVertexNormals();
    return g;
  }, []);
  const drapeGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.6, 9.4, 40, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.15);
    g.computeVertexNormals();
    return g;
  }, []);

  const seats = useMemo(() => {
    const rows = dev.tier === 0 ? 7 : 10;
    const out: { p: THREE.Vector3; ry: number }[] = [];
    for (let r = 0; r < rows; r++) {
      const radius = 14 + r * 1.25;
      const count = 18 + r * 2;
      for (let k = 0; k < count; k++) {
        const a = (k / (count - 1) - 0.5) * 1.15;
        if (Math.abs(a) < 0.05) continue; // centre aisle
        out.push({ p: new THREE.Vector3(Math.sin(a) * radius, r * 0.22, -10 + Math.cos(a) * radius), ry: a });
      }
    }
    return out;
  }, [dev.tier]);
  const seatRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const d = new THREE.Object3D();
    seats.forEach((s, i) => {
      d.position.set(s.p.x, s.p.y + 0.45, s.p.z);
      d.rotation.set(0, s.ry, 0);
      d.updateMatrix();
      seatRef.current?.setMatrixAt(i, d.matrix);
      d.position.set(s.p.x + Math.sin(s.ry) * 0.28, s.p.y + 0.85, s.p.z + Math.cos(s.ry) * 0.28);
      d.rotation.set(-0.12, s.ry, 0);
      d.updateMatrix();
      backRef.current?.setMatrixAt(i, d.matrix);
    });
    if (seatRef.current) seatRef.current.instanceMatrix.needsUpdate = true;
    if (backRef.current) backRef.current.instanceMatrix.needsUpdate = true;
  }, [seats]);

  const reveal = () => window.dispatchEvent(new CustomEvent("grad:reveal-diploma"));

  return (
    <SceneSlot
      index={index}
      background="#040811"
      fog={["#040811", 14, 48]}
      onFrame={(t, state, dt) => {
        const time = state.clock.elapsedTime;
        const a = easeInOut(range(t, 0, 0.22));
        const b = easeInOut(range(t, 0.22, 0.36));
        const c = easeInOut(range(t, 0.84, 1));
        const present = easeInOut(range(live.diploma, 0.05, 0.5));
        const holdZ = -3.2 + 4.9 * fit;
        let pos: [number, number, number];
        let tgt: [number, number, number];
        if (t < 0.22) {
          pos = [0, lerp(15, 4.9, a), lerp(-2, 14.5, a)];
          tgt = [0, lerp(0, 3, a), -6];
        } else if (t < 0.84) {
          pos = [0, lerp(4.9, 3.1, b), lerp(14.5, holdZ, b)];
          tgt = [0, lerp(3, lerp(2.4, 2.3, present), b), lerp(-6, lerp(-6, -3.2, present), b)];
        } else {
          pos = [0, lerp(3.1, 8, c), lerp(holdZ, holdZ + 2, c)];
          tgt = [0, lerp(lerp(2.4, 2.3, present), 15, c), lerp(lerp(-6, -3.2, present), -6, c)];
        }
        placeCamera(state.camera, pos, tgt, 0.3, dt);

        // house lights dip so the parchment is lit, not bleached
        if (stageLights.current) stageLights.current.children.forEach((l) => ((l as THREE.Light).intensity = (l.userData.base as number) * lerp(1, 0.2, present)));

        beamA.uniforms.uTime.value = beamB.uniforms.uTime.value = time;
        const g = heroCap.current;
        if (g) {
          // leaves the stage, then flies ahead of the lens all the way up
          const join = easeInOut(range(t, 0.84, 0.92));
          const up = range(t, 0.84, 1);
          g.visible = t > 0.83;
          g.position.set(0, lerp(1.6, lerp(pos[1], tgt[1], 0.55), join), lerp(-2, lerp(pos[2], tgt[2], 0.55), join));
          g.rotation.set(0.5 + up * 2, time * 0.8, 0.2);
        }
        if (ceilingGlow.current) {
          ceilingGlow.current.children.forEach((s, i) => {
            const m = (s as THREE.Sprite).material as THREE.SpriteMaterial;
            m.opacity = 0.35 + 0.08 * Math.sin(time * 2 + i) + c * 0.65;
            s.scale.setScalar(3 + c * 8);
          });
        }
      }}
    >
      <ambientLight intensity={0.5} color="#6c7fb0" />
      <hemisphereLight args={["#ffe0b0", "#0a0f1c", 0.35]} />
      <group ref={stageLights}>
      <spotLight userData={{ base: 75 }} position={[-5, 13, 5]} target={spotTarget} angle={0.42} penumbra={0.7} intensity={75} distance={40} decay={1.3} color="#fff1d6" />
      <spotLight userData={{ base: 75 }} position={[5, 13, 5]} target={spotTarget} angle={0.42} penumbra={0.7} intensity={75} distance={40} decay={1.3} color="#ffe2b8" />
      <pointLight userData={{ base: 10 }} position={[0, 4, -2]} intensity={10} distance={10} color="#ffd9a0" />
      </group>
      <primitive object={spotTarget} />
      <LightCone material={beamA} position={[-2.6, 7.6, -0.4]} rotation={[-0.45, 0, -0.42]} height={13} radius={2.8} />
      <LightCone material={beamB} position={[2.6, 7.6, -0.4]} rotation={[-0.45, 0, 0.42]} height={13} radius={2.8} />

      {/* hall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.floor}>
        <planeGeometry args={[60, 60]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 17, 8, 0]} rotation={[0, -s * Math.PI / 2, 0]} material={mats.wall}>
            <planeGeometry args={[50, 16]} />
          </mesh>
          {Array.from({ length: 6 }, (_, k) => (
            <group key={k} position={[s * 16.7, 0, -8 + k * 4.5]}>
              <mesh position={[0, 7, 0]} material={mats.gold}>
                <boxGeometry args={[0.3, 14, 0.5]} />
              </mesh>
              <sprite position={[-s * 0.4, 5, 2.2]} scale={[2.2, 2.2, 1]}>
                <spriteMaterial map={glowSprite()} color="#ffc27a" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
              </sprite>
            </group>
          ))}
        </group>
      ))}
      <group ref={ceilingGlow}>
        {[-6, 0, 6].map((x) => (
          <sprite key={x} position={[x, 13.5, -5]} scale={[3, 3, 1]}>
            <spriteMaterial map={glowSprite()} color="#fff0d0" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        ))}
      </group>
      {[-6, 0, 6].map((x) => (
        <mesh key={x} position={[x, 13.2, -5]} rotation={[Math.PI / 2, 0, 0]} material={mats.gold}>
          <torusGeometry args={[0.8, 0.05, 8, 40]} />
        </mesh>
      ))}

      {/* stage */}
      <mesh position={[0, 0.6, -8]} material={mats.stage}>
        <boxGeometry args={[19, 1.2, 7]} />
      </mesh>
      <mesh position={[0, 1.15, -4.48]} material={mats.gold}>
        <boxGeometry args={[19, 0.08, 0.06]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.2 + i * 0.4, -3.6 - i * 0.3]} material={mats.stage}>
          <boxGeometry args={[4, 0.4, 0.6]} />
        </mesh>
      ))}
      {/* proscenium */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 10, 6, -4.7]} material={mats.wall}>
            <boxGeometry args={[1.6, 12, 1]} />
          </mesh>
          <mesh position={[s * 9.2, 6, -4.15]} material={mats.gold}>
            <boxGeometry args={[0.12, 12, 0.1]} />
          </mesh>
          <mesh geometry={drapeGeo} position={[s * 8.2, 5.9, -5.2]} material={mats.curtain} />
        </group>
      ))}
      <mesh position={[0, 11.4, -4.7]} material={mats.wall}>
        <boxGeometry args={[21.6, 1.8, 1]} />
      </mesh>
      <mesh position={[0, 10.5, -4.15]} material={mats.gold}>
        <boxGeometry args={[18.4, 0.12, 0.1]} />
      </mesh>
      <mesh position={[0, 11.4, -4.1]}>
        <planeGeometry args={[1.6, 1.6]} />
        <meshStandardMaterial map={crestTexture()} transparent metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh geometry={curtainGeo} position={[0, 5.9, -11.3]} material={mats.curtain} />

      {/* graduation screen */}
      <group position={[0, 6.8, -11]}>
        <mesh position={[0, 0, -0.05]} material={mats.gold}>
          <boxGeometry args={[7.5, 4.3, 0.08]} />
        </mesh>
        <mesh>
          <planeGeometry args={[7.2, 4.05]} />
          <meshBasicMaterial map={screenTexture()} toneMapped={false} />
        </mesh>
      </group>

      {/* lectern with university crest */}
      <group position={[-5.2, 1.2, -6.4]} rotation={[0, 0.35, 0]}>
        <RoundedBox args={[1.3, 1.6, 0.8]} radius={0.04} position={[0, 0.8, 0]} material={mats.lectern} />
        <mesh position={[0, 1.68, 0.05]} rotation={[0.3, 0, 0]} material={mats.lectern}>
          <boxGeometry args={[1.5, 0.08, 1]} />
        </mesh>
        <mesh position={[0, 0.9, 0.41]}>
          <planeGeometry args={[0.8, 0.8]} />
          <meshStandardMaterial map={crestTexture()} transparent metalness={1} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.6, 0.405]} material={mats.gold}>
          <boxGeometry args={[1.3, 0.04, 0.02]} />
        </mesh>
      </group>

      {/* pedestal with velvet cloth, home of the diploma */}
      <group position={[0, 1.2, -6]}>
        <mesh position={[0, 0.45, 0]} material={mats.gold}>
          <cylinderGeometry args={[0.12, 0.2, 0.9, 24]} />
        </mesh>
        <mesh position={[0, 0.94, 0]} material={mats.velvet}>
          <cylinderGeometry args={[0.95, 0.75, 0.12, 40]} />
        </mesh>
      </group>
      <Diploma onReveal={reveal} />

      {/* audience */}
      <instancedMesh ref={seatRef} args={[undefined, undefined, seats.length]} material={mats.velvet}>
        <boxGeometry args={[0.55, 0.14, 0.5]} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[undefined, undefined, seats.length]} material={mats.velvet}>
        <boxGeometry args={[0.55, 0.7, 0.1]} />
      </instancedMesh>

      <CapToss />
      <group ref={heroCap} visible={false} scale={0.55}>
        <GraduationCap />
      </group>
      <Confetti trigger={(sealed ? 1 : 0) + tossed} origin={[0, 11, -3]} spread={[16, 2, 10]} />
      <GoldDust count={500} box={[30, 14, 24]} position={[0, 6, -2]} size={50} />
    </SceneSlot>
  );
}
