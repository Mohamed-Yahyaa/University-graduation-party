"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Html, Line } from "@react-three/drei";
import { SceneSlot, placeCamera, useFrameFit, useHoverCursor } from "../core";
import { SkyDome, useSky } from "../effects/Sky";
import { GoldDust } from "../effects/GoldDust";
import { graduationConfig as C } from "@/config/graduation.config";
import { live, useStory } from "@/lib/store";
import { bannerTexture, glowSprite, pavingTexture, starSprite, stoneTexture } from "@/lib/textures";
import { audio } from "@/lib/audio";
import { damp, easeIn, easeInOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

/** Arcade wall with arched openings, extruded from a 2D shape. */
function useArcade(length: number, bays: number) {
  return useMemo(() => {
    const h = 7;
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(length, 0);
    s.lineTo(length, h);
    s.lineTo(0, h);
    s.closePath();
    const bay = length / bays;
    for (let i = 0; i < bays; i++) {
      const cx = bay * (i + 0.5);
      const w = bay * 0.64;
      const hole = new THREE.Path();
      hole.moveTo(cx - w / 2, 0);
      hole.lineTo(cx - w / 2, 2.6);
      hole.absarc(cx, 2.6, w / 2, Math.PI, 0, true);
      hole.lineTo(cx + w / 2, 0);
      hole.closePath();
      s.holes.push(hole);
      const win = new THREE.Path();
      win.moveTo(cx - 0.35, 5);
      win.lineTo(cx + 0.35, 5);
      win.lineTo(cx + 0.35, 6.1);
      win.absarc(cx, 6.1, 0.35, 0, Math.PI, false);
      win.closePath();
      s.holes.push(win);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 16 });
    return g;
  }, [length, bays]);
}

/** A graduate seen from behind: gown, shoulders, head and mortarboard. */
function Figure({ position, scale = 1, pointing = false, lean = 0 }: { position: [number, number, number]; scale?: number; pointing?: boolean; lean?: number }) {
  const gown = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.36, 0.5),
      new THREE.Vector2(0.3, 1.0),
      new THREE.Vector2(0.27, 1.3),
      new THREE.Vector2(0.22, 1.42),
      new THREE.Vector2(0.08, 1.5),
      new THREE.Vector2(0, 1.5),
    ];
    return new THREE.LatheGeometry(pts, 20);
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#05070c", roughness: 0.8 }), []);
  return (
    <group position={position} scale={scale} rotation={[0, Math.PI, lean]}>
      <mesh geometry={gown} material={mat} />
      <mesh position={[0, 1.62, 0]} material={mat}>
        <sphereGeometry args={[0.13, 16, 12]} />
      </mesh>
      <mesh position={[0, 1.74, 0]} rotation={[0.08, 0.6, 0]} material={mat}>
        <boxGeometry args={[0.42, 0.025, 0.42]} />
      </mesh>
      <mesh position={[0, 1.7, 0]} material={mat}>
        <cylinderGeometry args={[0.13, 0.14, 0.08, 12]} />
      </mesh>
      {pointing && (
        <mesh position={[0.22, 1.6, -0.12]} rotation={[0.9, 0, -0.5]} material={mat}>
          <capsuleGeometry args={[0.045, 0.55, 4, 8]} />
        </mesh>
      )}
    </group>
  );
}

export function FriendshipScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const portrait = fit > 1.3;
  const dev = getDevice();
  const people = C.friendship.people;
  const sky = useSky({ top: "#060d22", mid: "#1b2550", horizon: "#5d3a5c", sun: "#ff9f7a" });
  const arcade = useArcade(26, 7);
  const progress = useRef(0);
  const starsGroup = useRef<THREE.Group>(null);
  const lights = useRef<THREE.Group>(null);
  const lineMats = useRef<(THREE.Material & { opacity: number })[]>([]);
  const banners = useRef<(THREE.Mesh | null)[]>([]);
  const pulses = useRef<THREE.Group>(null);
  const cursor = useHoverCursor();
  const hovered = useRef(-1);
  const sizes = useRef(people.map(() => 1));

  const stars = useMemo(() => {
    const r = rng(5);
    return people.map((_, i) => {
      const u = people.length === 1 ? 0.5 : i / (people.length - 1);
      return new THREE.Vector3(lerp(-1, 1, u) * (portrait ? 5.6 : 11) + (r() - 0.5) * (portrait ? 0.5 : 1.4), 10.8 + (i % 2 ? (portrait ? 4.4 : 2.6) : 0.4) + Math.sin(u * Math.PI) * 1.2 + (r() - 0.5), -17 + (r() - 0.5) * 3);
    });
  }, [people, portrait]);

  const edges = useMemo(() => {
    const e: [number, number][] = [];
    for (let i = 0; i < stars.length - 1; i++) e.push([i, i + 1]);
    for (let i = 0; i < stars.length - 2; i += 2) e.push([i, i + 2]);
    return e;
  }, [stars]);

  const mats = useMemo(() => {
    const st = stoneTexture().clone();
    st.repeat.set(0.3, 0.3);
    st.needsUpdate = true;
    const stone = new THREE.MeshStandardMaterial({ map: st, color: "#c9bda8", roughness: 0.9 });
    const pv = pavingTexture().clone();
    pv.repeat.set(6, 8);
    pv.needsUpdate = true;
    const ground = new THREE.MeshStandardMaterial({ map: pv, color: "#8a7f70", roughness: 0.85 });
    const glowWin = new THREE.MeshBasicMaterial({ color: "#d98f45" });
    const roof = new THREE.MeshStandardMaterial({ color: "#2a2a3d", roughness: 0.8 });
    return { stone, ground, glowWin, roof };
  }, []);

  const facade = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(22, 0), new THREE.Vector2(22, 7), new THREE.Vector2(0, 7)]);
    for (let i = 0; i < 9; i++)
      for (const [y, h, w] of [
        [0.9, 1.5, 0.5],
        [4.3, 1.5, 0.42],
      ]) {
        const cx = 11 + (i - 4) * 2.35;
        const p = new THREE.Path();
        p.moveTo(cx - w, y);
        p.lineTo(cx - w, y + h);
        p.absarc(cx, y + h, w, Math.PI, 0, true);
        p.lineTo(cx + w, y);
        p.closePath();
        s.holes.push(p);
      }
    return new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 14 });
  }, []);
  const roofGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1.45, 1.6, 4);
    g.rotateY(Math.PI / 4);
    g.scale(10.9, 1, 1.4);
    g.translate(0, 0.8, 0);
    return g;
  }, []);

  const bannerGeo = useMemo(() => Array.from({ length: 10 }, () => new THREE.PlaneGeometry(1.1, 3.2, 6, 16)), []);
  const bannerBase = useMemo(() => bannerGeo[0].attributes.position.array.slice(), [bannerGeo]);

  const centre = new THREE.Vector3(0, 12.5, -17);

  return (
    <SceneSlot
      index={index}
      background="#060d22"
      fog={["#1a1a35", 14, 60]}
      onFrame={(t, state, dt) => {
        progress.current = t;
        const time = state.clock.elapsedTime;
        // camera: from the sky (where the memories became stars) down to the courtyard
        const a = easeInOut(range(t, 0, 0.28));
        const b = easeInOut(range(t, 0.28, 0.82));
        const c = easeInOut(range(t, 0.82, 1));
        const z = lerp(16 * fit, 9 * fit, b);
        const y = lerp(4.5, 2.2, a) + b * 0.4;
        const ty = lerp(14, 6.1, a) + c * 6;
        placeCamera(state.camera, [Math.sin(b * Math.PI) * 1.5, y, z + c * 2], [0, ty, -10], 0.6, dt);

        sky.uniforms.uTime.value = time;
        sky.uniforms.uStars.value = 1;
        sky.uniforms.uSun.value = 0.35;
        sky.uniforms.uSunDir.value.set(-0.6, -0.04, -1);

        // stars: appear one by one, breathe, then collapse into a single light
        const collapse = easeIn(range(t, 0.86, 0.99));
        const g = starsGroup.current;
        if (g) {
          const visited = useStory.getState().visitedStars;
          g.children.forEach((child, i) => {
            const appear = range(t, 0.05 + i * 0.05, 0.12 + i * 0.05);
            child.position.copy(stars[i]).lerp(centre, collapse);
            const target = hovered.current === i ? 1.5 : 1;
            sizes.current[i] += (target - sizes.current[i]) * damp(8, dt);
            const breathe = 1 + Math.sin(time * 1.6 + i * 1.3) * 0.12;
            const vis = visited.includes(i) ? 1.25 : 1;
            child.scale.setScalar(Math.max(0.001, appear * breathe * sizes.current[i] * vis * (1 + collapse * 0.6)));
          });
        }
        const lineAlpha = range(t, 0.2, 0.45) * (1 - range(t, 0.86, 0.93));
        lineMats.current.forEach((m) => m && (m.opacity = lineAlpha * 0.85));
        if (pulses.current) {
          pulses.current.children.forEach((p, k) => {
            const [i, j] = edges[k];
            const u = (time * 0.25 + k * 0.37) % 1;
            p.position.copy(stars[i]).lerp(stars[j], u);
            ((p as THREE.Sprite).material as THREE.SpriteMaterial).opacity = lineAlpha * Math.sin(u * Math.PI);
          });
        }
        if (lights.current) lights.current.children.forEach((l) => ((l as THREE.PointLight).intensity = 8 * (1 - c)));

        // banners breathe in the evening breeze
        banners.current.forEach((m, k) => {
          if (!m) return;
          const p = m.geometry.attributes.position as THREE.BufferAttribute;
          for (let v = 0; v < p.count; v++) {
            const x = bannerBase[v * 3];
            const y = bannerBase[v * 3 + 1];
            const hang = (1.6 - y) / 3.2;
            p.setZ(v, Math.sin(time * 1.7 + y * 1.4 + k + x * 1.5) * 0.12 * hang * dev.motion);
          }
          p.needsUpdate = true;
        });
      }}
    >
      <SkyDome material={sky.material} />
      <hemisphereLight args={["#6d7fc2", "#1a1020", 0.45]} />
      <directionalLight position={[-10, 8, -20]} intensity={0.8} color="#ff9f7a" />
      <group ref={lights}>
        <pointLight position={[-5, 3, 2]} intensity={8} distance={14} color="#ffb36b" />
        <pointLight position={[5, 3, -4]} intensity={8} distance={14} color="#ffb36b" />
        <pointLight position={[0, 3, -12]} intensity={8} distance={16} color="#ffb36b" />
      </group>

      {/* courtyard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]} material={mats.ground}>
        <planeGeometry args={[60, 70]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s > 0 ? 7.5 : -8.7, 0, 10]} rotation={[0, (s * -Math.PI) / 2, 0]}>
          <mesh geometry={arcade} material={mats.stone} position={[s > 0 ? -26 : 0, 0, s > 0 ? -1.2 : 0]} />
        </group>
      ))}
      {/* far hall: arched windows, cornice, hipped roof and a clock tower */}
      <group position={[0, 0, -22]}>
        <mesh geometry={facade} position={[-11, 0, 0]} material={mats.stone} />
        <mesh position={[0, 3.4, -0.1]} material={mats.glowWin}>
          <planeGeometry args={[21, 6]} />
        </mesh>
        {[3.55, 7.1].map((y) => (
          <mesh key={y} position={[0, y, 0.75]} material={mats.stone}>
            <boxGeometry args={[22.6, 0.28, 1.9]} />
          </mesh>
        ))}
        <mesh geometry={roofGeo} position={[0, 7.2, 0]} material={mats.roof} />
        <mesh position={[0, 8.2, 0.2]} material={mats.stone}>
          <boxGeometry args={[2.3, 3, 2.3]} />
        </mesh>
        <mesh position={[0, 9.75, 0.2]} material={mats.stone}>
          <boxGeometry args={[2.7, 0.2, 2.7]} />
        </mesh>
        <mesh position={[0, 10.7, 0.2]} rotation={[0, Math.PI / 4, 0]} material={mats.roof}>
          <coneGeometry args={[1.75, 1.8, 4]} />
        </mesh>
        <mesh position={[0, 8.7, 1.37]}>
          <circleGeometry args={[0.62, 40]} />
          <meshBasicMaterial color="#e8b878" />
        </mesh>
        {[
          [0, 0.2, 0.42],
          [-1.1, 0.14, 0.3],
        ].map(([rz, o, l]) => (
          <mesh key={rz} position={[-Math.sin(rz) * o, 8.7 + Math.cos(rz) * o, 1.39]} rotation={[0, 0, rz]}>
            <planeGeometry args={[0.05, l]} />
            <meshBasicMaterial color="#1a1020" />
          </mesh>
        ))}
      </group>
      {/* shadowed cloister walls behind the arches */}
      {[-1, 1].map((s) => (
        <mesh key={`bk${s}`} position={[s * 11.5, 3.5, -3]} rotation={[0, (-s * Math.PI) / 2, 0]}>
          <planeGeometry args={[26, 7]} />
          <meshStandardMaterial color="#54392c" roughness={1} />
        </mesh>
      ))}

      {/* banners and lanterns along the arcades */}
      {Array.from({ length: 10 }, (_, k) => {
        const side = k % 2 ? 1 : -1;
        const z = 10 - (26 / 7) * (Math.floor(k / 2) + 1);
        return (
          <mesh
            key={k}
            ref={(m) => {
              banners.current[k] = m;
            }}
            geometry={bannerGeo[k]}
            position={[side * 7.35, 4.5, z]}
            rotation={[0, side * -Math.PI / 2, 0]}
          >
            <meshStandardMaterial map={bannerTexture(k)} side={THREE.DoubleSide} transparent alphaTest={0.5} roughness={0.8} />
          </mesh>
        );
      })}
      {Array.from({ length: 8 }, (_, k) => {
        const side = k % 2 ? 1 : -1;
        const z = 10 - (26 / 7) * (Math.floor(k / 2) + 1.5);
        return (
          <group key={`lan${k}`} position={[side * 7.1, 2.9, z]}>
            <mesh>
              <sphereGeometry args={[0.14, 12, 10]} />
              <meshBasicMaterial color="#ffd08a" toneMapped={false} />
            </mesh>
            <sprite scale={[2, 2, 1]}>
              <spriteMaterial map={glowSprite()} color="#ffb36b" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </group>
        );
      })}

      {/* friends looking up at the sky */}
      <Figure position={[-3.9, 0, -2.6]} />
      <Figure position={[-3.15, 0, -3]} scale={0.94} pointing />
      <Figure position={[-2.3, 0, -2.7]} scale={1.04} />
      <Figure position={[2.5, 0, -3.1]} scale={0.94} lean={0.05} />
      <Figure position={[3.3, 0, -2.8]} scale={1.02} />

      {/* the constellation of people who made the journey */}
      {edges.map(([i, j], k) => (
        <Line
          key={k}
          points={[stars[i], stars[j]]}
          color="#e9c98a"
          lineWidth={1.2}
          transparent
          opacity={0}
          toneMapped={false}
          ref={(l) => {
            if (l) lineMats.current[k] = l.material;
          }}
        />
      ))}
      <group ref={pulses}>
        {edges.map((_, k) => (
          <sprite key={k} scale={[0.6, 0.6, 1]}>
            <spriteMaterial map={starSprite()} color="#fff0c8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        ))}
      </group>
      <group ref={starsGroup}>
        {stars.map((p, i) => (
          <group
            key={i}
            position={p}
            onPointerOver={(e) => {
              e.stopPropagation();
              hovered.current = i;
              cursor.onPointerOver("Read");
            }}
            onPointerOut={() => {
              hovered.current = -1;
              cursor.onPointerOut();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (progress.current < 0.08 + i * 0.05) return;
              const s = useStory.getState();
              s.setOverlay({ kind: "friend", friend: people[i], index: i });
              s.markStar(i);
              audio.play("sparkle");
            }}
          >
            <sprite scale={[2.4, 2.4, 1]}>
              <spriteMaterial map={starSprite()} color="#ffe6b0" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </sprite>
            <mesh>
              <sphereGeometry args={[0.75, 8, 8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <Html center position={[0, -1.05, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
              <StarLabel i={i} name={people[i].name} sceneIndex={index} />
            </Html>
          </group>
        ))}
      </group>
      <GoldDust count={500} box={[30, 14, 30]} position={[0, 6, -6]} size={60} color="#ffd9a0" />
    </SceneSlot>
  );
}

function StarLabel({ i, name, sceneIndex }: { i: number; name: string; sceneIndex: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const visited = useStory((s) => s.visitedStars.includes(i));
  // <Html> renders into its own DOM root, outside the R3F context, so this uses the GSAP clock.
  useEffect(() => {
    const tick = () => {
      const t = live.progress - sceneIndex;
      const o = t < 0 || t >= 1 ? 0 : range(t, 0.22 + i * 0.03, 0.3 + i * 0.03) * (1 - range(t, 0.84, 0.88));
      if (ref.current) ref.current.style.opacity = String(o);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [i, sceneIndex]);
  return (
    <div ref={ref} className={`star-label ${visited ? "is-visited" : ""}`} style={{ opacity: 0 }}>
      {name}
    </div>
  );
}
