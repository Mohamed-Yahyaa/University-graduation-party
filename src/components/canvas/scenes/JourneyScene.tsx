"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SceneSlot, placeCamera, useFrameFit } from "../core";
import { SkyDome, useSky } from "../effects/Sky";
import { GoldDust } from "../effects/GoldDust";
import { cloudTexture, crestTexture, glowSprite, inscriptionTexture, pavingTexture, stoneTexture, paperTexture } from "@/lib/textures";
import { easeInOut, easeOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

/** Fluted classical column: base, entasis-tapered shaft with 20 flutes, capital. */
function useColumnGeometry() {
  return useMemo(() => {
    const H = 7;
    const R = 0.42;
    const pts: THREE.Vector2[] = [];
    // base (plinth + torus)
    pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(R * 1.45, 0), new THREE.Vector2(R * 1.45, 0.18));
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      pts.push(new THREE.Vector2(R * 1.18 + Math.sin(a) * 0.12, 0.18 + (i / 6) * 0.24));
    }
    // shaft with entasis
    for (let i = 0; i <= 24; i++) {
      const v = i / 24;
      const r = R * (1 - 0.13 * Math.pow(v, 1.6)) * (1 + 0.025 * Math.sin(v * Math.PI));
      pts.push(new THREE.Vector2(r, 0.45 + v * (H - 1.15)));
    }
    // capital: echinus + abacus
    const top = H - 0.7;
    for (let i = 0; i <= 6; i++) {
      const a = i / 6;
      pts.push(new THREE.Vector2(R * 0.9 + Math.sin(a * Math.PI * 0.5) * R * 0.55, top + a * 0.35));
    }
    pts.push(new THREE.Vector2(R * 1.55, top + 0.36), new THREE.Vector2(R * 1.55, H), new THREE.Vector2(0, H));
    const g = new THREE.LatheGeometry(pts, 80);
    // carve flutes into the shaft
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (v.y > 0.5 && v.y < top - 0.05) {
        const a = Math.atan2(v.z, v.x);
        const k = 1 - 0.045 * Math.pow(Math.abs(Math.sin(a * 10)), 0.6);
        v.x *= k;
        v.z *= k;
        p.setXYZ(i, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    return g;
  }, []);
}

function usePediment() {
  return useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-11.8, 0);
    s.lineTo(11.8, 0);
    s.lineTo(0, 3.3);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 });
    g.translate(0, 0, -3.2);
    return g;
  }, []);
}

const COLS = 8;
const SPACING = 2.75;

export function JourneyScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const column = useColumnGeometry();
  const pediment = usePediment();
  const sky = useSky({ top: "#071426", mid: "#1d2c52", horizon: "#6a3550", sun: "#ffc27a" });

  const columns = useRef<(THREE.Mesh | null)[]>([]);
  const roof = useRef<THREE.Group>(null);
  const sunLight = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sunSprite = useRef<THREE.Sprite>(null);
  const clouds = useRef<THREE.Group>(null);
  const papers = useRef<THREE.InstancedMesh>(null);
  const doorGlow = useRef<THREE.SpriteMaterial>(null);
  const windows = useRef<THREE.MeshStandardMaterial>(null);

  // cypress: a tapered, clumped spindle rather than a plain cone
  const cypress = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 28, 40);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = (y > 0 ? 1 - y * 0.35 : 1) * (1 + 0.13 * Math.sin(a * 7 + y * 9) * Math.sin(y * 17 + a * 3));
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const mats = useMemo(() => {
    const st = stoneTexture();
    const stone = new THREE.MeshStandardMaterial({ map: st, color: "#efe6d6", roughness: 0.82, metalness: 0 });
    const paving = pavingTexture().clone();
    paving.repeat.set(3, 30);
    paving.needsUpdate = true;
    const path = new THREE.MeshStandardMaterial({ map: paving, roughness: 0.9 });
    const lawn = new THREE.MeshStandardMaterial({ color: "#1b2a1e", roughness: 1 });
    const cypress = new THREE.MeshStandardMaterial({ color: "#22382a", roughness: 1 });
    const gold = new THREE.MeshStandardMaterial({ color: "#d8b56d", metalness: 1, roughness: 0.3 });
    const dark = new THREE.MeshBasicMaterial({ color: "#020408", side: THREE.BackSide });
    const insc = new THREE.MeshStandardMaterial({ map: inscriptionTexture(), bumpMap: inscriptionTexture(), bumpScale: -3, roughness: 0.9 });
    const crest = new THREE.MeshStandardMaterial({ map: crestTexture(), transparent: true, metalness: 0.9, roughness: 0.35, emissive: "#d8b56d", emissiveIntensity: 0.15, emissiveMap: crestTexture() });
    return { stone, path, lawn, cypress, gold, dark, insc, crest };
  }, []);

  const scatter = useMemo(() => {
    const r = rng(42);
    const trees: [number, number, number][] = [];
    for (let z = 8; z < 70; z += 7) {
      trees.push([-6.5 - r() * 2, z, 3 + r() * 1.5]);
      trees.push([6.5 + r() * 2, z + 3, 3 + r() * 1.5]);
    }
    const lamps: [number, number][] = [];
    for (let z = 6; z < 70; z += 9) {
      lamps.push([-3.7, z]);
      lamps.push([3.7, z]);
    }
    const cloud = Array.from({ length: 12 }, (_, i) => ({
      x: -120 + r() * 240,
      y: 18 + r() * 40,
      z: -90 - r() * 70,
      s: 40 + r() * 50,
      speed: 0.6 + r() * 1.2,
      tex: cloudTexture(i % 4),
    }));
    const windowsPos: [number, number, number][] = [];
    for (const side of [-1, 1])
      for (let row = 0; row < 2; row++)
        for (let col = 0; col < 4; col++) windowsPos.push([side * (14 + col * 3), 3 + row * 3.4, -0.96]);
    const books = Array.from({ length: 9 }, () => ({
      p: [(r() - 0.5) * 18, 2.5 + r() * 6, 4 + r() * 40] as [number, number, number],
      c: ["#5c2238", "#14304f", "#1f3d33", "#5e4630"][Math.floor(r() * 4)],
      s: r(),
    }));
    return { trees, lamps, cloud, windowsPos, books };
  }, []);

  const paperCount = Math.round(40 * Math.max(0.5, dev.density));
  const paperData = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: paperCount }, () => ({
      p: new THREE.Vector3((r() - 0.5) * 20, 2 + r() * 9, 2 + r() * 45),
      s: r(),
    }));
  }, [paperCount]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const books = useRef<(THREE.Group | null)[]>([]);

  const order = useMemo(
    () => Array.from({ length: COLS }, (_, i) => Math.abs(i - (COLS - 1) / 2) / ((COLS - 1) / 2)),
    [],
  );

  return (
    <SceneSlot
      index={index}
      background="#0a1428"
      fog={["#2a2238", 10, 60]}
      onFrame={(t, state, dt) => {
        const time = state.clock.elapsedTime;
        const sunrise = easeOut(range(t, 0, 0.75));

        // camera choreography: distant approach → stairs → through the doors
        const a = easeInOut(range(t, 0, 0.55));
        const b = easeInOut(range(t, 0.55, 0.82));
        const c = easeInOut(range(t, 0.82, 1));
        const z = t < 0.55 ? lerp(78 * fit, 26 * fit, a) : t < 0.82 ? lerp(26 * fit, 7, b) : lerp(7, -7, c);
        const y = t < 0.55 ? lerp(6, 4.3, a) : t < 0.82 ? lerp(4.3, 3.8, b) : lerp(3.8, 4.3, c);
        const ty = t < 0.55 ? lerp(17, 10.5, a) : t < 0.82 ? lerp(10.5, 4.8, b) : 4.3;
        const tz = t < 0.82 ? lerp(0, -4, b) : lerp(-4, -30, c);
        placeCamera(state.camera, [0, y, z], [0, ty, tz], t < 0.8 ? 1.2 : 0.2, dt);

        // architecture rises out of the mist, centre first
        columns.current.forEach((m, i) => {
          if (!m) return;
          const k = easeOut(range(t, 0.02 + order[i] * 0.12, 0.16 + order[i] * 0.12));
          m.scale.set(1, Math.max(0.001, k), 1);
        });
        if (roof.current) roof.current.position.y = (1 - easeOut(range(t, 0.12, 0.3))) * 7;

        if (doorGlow.current) doorGlow.current.opacity = 0.25 * (1 - range(t, 0.78, 0.9));

        // sunrise
        sky.uniforms.uTime.value = time;
        sky.uniforms.uSun.value = 0.4 + sunrise * 1.2;
        sky.uniforms.uSunDir.value.set(0.05, lerp(-0.06, 0.16, sunrise), -1);
        sky.uniforms.uStars.value = 1 - sunrise;
        sky.uniforms.uTop.value.set("#071426").lerp(new THREE.Color("#2b5c93"), sunrise);
        sky.uniforms.uMid.value.set("#1d2c52").lerp(new THREE.Color("#c98a6a"), sunrise);
        sky.uniforms.uHorizon.value.set("#4a2a45").lerp(new THREE.Color("#ffcf8a"), sunrise);
        const fog = state.scene.fog as THREE.Fog | null;
        if (fog) {
          fog.color.set("#2a2238").lerp(new THREE.Color("#e8b88f"), sunrise);
          fog.near = lerp(10, 40, sunrise);
          fog.far = lerp(55, 220, easeOut(range(t, 0, 0.35)));
        }
        if (sunLight.current) {
          sunLight.current.position.set(10, lerp(-4, 30, sunrise), -60);
          sunLight.current.intensity = 0.5 + sunrise * 3.5;
        }
        if (fill.current) fill.current.intensity = 0.25 + sunrise * 1.6;
        if (hemi.current) hemi.current.intensity = 0.25 + sunrise * 0.6;
        if (sunSprite.current) {
          sunSprite.current.position.set(8, lerp(-8, 26, sunrise), -140);
          (sunSprite.current.material as THREE.SpriteMaterial).opacity = 0.4 + sunrise * 0.6;
        }
        if (windows.current) windows.current.emissiveIntensity = 1.4 * (1 - sunrise * 0.6);
        if (clouds.current) {
          clouds.current.children.forEach((cl, i) => {
            const d = scatter.cloud[i];
            cl.position.x = ((d.x + time * d.speed * dev.motion + 140) % 280) - 140;
            const m = (cl as THREE.Sprite).material as THREE.SpriteMaterial;
            m.color.set("#5a4366").lerp(new THREE.Color("#ffe0b8"), sunrise);
          });
        }

        // floating papers flutter in the morning air
        const pm = papers.current;
        if (pm) {
          paperData.forEach((d, i) => {
            const s = d.s;
            dummy.position.set(
              d.p.x + Math.sin(time * 0.3 + s * 10) * 0.8,
              d.p.y + Math.sin(time * (0.5 + s * 0.4) + s * 20) * 0.6 * dev.motion,
              d.p.z,
            );
            dummy.rotation.set(Math.sin(time * 0.7 + s * 9) * 0.9, time * 0.3 * (s - 0.5) + s * 6, Math.cos(time * 0.5 + s * 4) * 0.6);
            dummy.updateMatrix();
            pm.setMatrixAt(i, dummy.matrix);
          });
          pm.instanceMatrix.needsUpdate = true;
        }
        books.current.forEach((g, i) => {
          if (!g) return;
          const d = scatter.books[i];
          g.position.set(d.p[0], d.p[1] + Math.sin(time * 0.6 + d.s * 9) * 0.4 * dev.motion, d.p[2]);
          g.rotation.set(Math.sin(time * 0.4 + d.s * 5) * 0.4, time * 0.25 + d.s * 6, Math.cos(time * 0.3 + d.s) * 0.3);
        });
      }}
    >
      <SkyDome material={sky.material} />
      <hemisphereLight ref={hemi} args={["#ffd9b0", "#1a2238", 0.3]} />
      <directionalLight ref={sunLight} position={[10, 10, -60]} intensity={1} color="#ffcc88" />
      <directionalLight ref={fill} position={[-14, 18, 40]} intensity={0.6} color="#ffe6c8" />
      <sprite ref={sunSprite} position={[8, 0, -140]} scale={[110, 110, 1]}>
        <spriteMaterial map={glowSprite()} color="#ffcf8a" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
      <group ref={clouds}>
        {scatter.cloud.map((c, i) => (
          <sprite key={i} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.5, 1]}>
            <spriteMaterial map={c.tex} transparent opacity={0.85} depthWrite={false} fog={false} />
          </sprite>
        ))}
      </group>

      {/* ground, path, lawns */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} material={mats.lawn}>
        <planeGeometry args={[400, 400]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 40]} material={mats.path}>
        <planeGeometry args={[6, 72]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 1]} material={mats.path}>
        <planeGeometry args={[52, 14]} />
      </mesh>
      {scatter.trees.map(([x, z, h], i) => (
        <mesh key={i} geometry={cypress} position={[x, h * 0.62, z]} rotation={[0, i * 1.7, 0]} scale={[0.8, h * 0.66, 0.8]} material={mats.cypress} />
      ))}
      {scatter.lamps.map(([x, z], i) => (
        <group key={`l${i}`} position={[x, 0, z]}>
          <mesh position={[0, 1.4, 0]} material={mats.gold}>
            <cylinderGeometry args={[0.05, 0.08, 2.8, 8]} />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <sphereGeometry args={[0.16, 12, 8]} />
            <meshBasicMaterial color="#ffe2a8" toneMapped={false} />
          </mesh>
          <sprite position={[0, 2.95, 0]} scale={[1.8, 1.8, 1]}>
            <spriteMaterial map={glowSprite()} color="#ffcf8a" transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      ))}

      {/* stairs */}
      {Array.from({ length: 7 }, (_, i) => {
        const depth = (7 - i) * 0.55;
        return (
          <mesh key={`s${i}`} position={[0, 0.125 + i * 0.25, depth / 2]} material={mats.stone}>
            <boxGeometry args={[25 - i * 0.2, 0.25, depth]} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.875, -2.2]} material={mats.stone}>
        <boxGeometry args={[25, 1.75, 4.4]} />
      </mesh>

      {/* colonnade */}
      {Array.from({ length: COLS }, (_, i) => (
        <mesh
          key={`c${i}`}
          ref={(m) => {
            columns.current[i] = m;
          }}
          geometry={column}
          material={mats.stone}
          position={[(i - (COLS - 1) / 2) * SPACING, 1.75, -0.9]}
        />
      ))}

      {/* entablature, frieze inscription, pediment with gilded crest */}
      <group ref={roof}>
        <mesh position={[0, 9.5, -1.7]} material={mats.stone}>
          <boxGeometry args={[23, 1.5, 3]} />
        </mesh>
        <mesh position={[0, 9.35, -0.19]} material={mats.insc}>
          <planeGeometry args={[19, 1.15]} />
        </mesh>
        <mesh position={[0, 10.4, -1.7]} material={mats.stone}>
          <boxGeometry args={[24, 0.32, 3.5]} />
        </mesh>
        <mesh position={[0, 10.56, 0]} geometry={pediment} material={mats.stone} />
        <mesh position={[0, 11.75, -0.05]} material={mats.crest}>
          <planeGeometry args={[2.6, 2.6]} />
        </mesh>
      </group>

      {/* great hall, dome, wings */}
      <mesh position={[0, 6, -12]} material={mats.stone}>
        <boxGeometry args={[22, 12, 16]} />
      </mesh>
      <mesh position={[0, 13.5, -12]} material={mats.stone}>
        <cylinderGeometry args={[6.2, 6.4, 3, 48]} />
      </mesh>
      <mesh position={[0, 15, -12]} material={mats.stone}>
        <sphereGeometry args={[6, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, 21.6, -12]} material={mats.gold}>
        <cylinderGeometry args={[0.7, 0.9, 1.6, 16]} />
      </mesh>
      <mesh position={[0, 22.8, -12]} material={mats.gold}>
        <coneGeometry args={[0.8, 1.2, 16]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`w${s}`} position={[s * 19.5, 4.5, -6]} material={mats.stone}>
          <boxGeometry args={[15, 9, 10]} />
        </mesh>
      ))}
      <group position={[0, 0, -1]}>
        {scatter.windowsPos.map(([x, y], i) => (
          <mesh key={`win${i}`} position={[x, y, 0.02]}>
            <planeGeometry args={[1.1, 2]} />
            <meshStandardMaterial ref={i === 0 ? windows : undefined} color="#1a1208" emissive="#ffb766" emissiveIntensity={1.4} />
          </mesh>
        ))}
      </group>

      {/* doorway into the story */}
      <group position={[0, 1.75, -3.99]}>
        <mesh position={[0, 2.7, 0]}>
          <planeGeometry args={[3.2, 5.4]} />
          <meshBasicMaterial color="#020408" />
        </mesh>
        <mesh position={[0, 5.55, 0.05]} material={mats.gold}>
          <boxGeometry args={[3.8, 0.25, 0.1]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.75, 2.7, 0.05]} material={mats.gold}>
            <boxGeometry args={[0.18, 5.4, 0.1]} />
          </mesh>
        ))}
        <sprite position={[0, 2.7, 0.3]} scale={[7, 7, 1]}>
          <spriteMaterial ref={doorGlow} map={glowSprite()} color="#ffcf8a" transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
      <mesh position={[0, 4.45, -9]} material={mats.dark}>
        <boxGeometry args={[3.1, 5.3, 10]} />
      </mesh>

      {/* floating academic papers and books */}
      <instancedMesh ref={papers} args={[undefined, undefined, paperCount]} frustumCulled={false}>
        <planeGeometry args={[0.42, 0.56]} />
        <meshStandardMaterial map={paperTexture()} side={THREE.DoubleSide} roughness={0.9} emissive="#fff1d8" emissiveIntensity={0.15} />
      </instancedMesh>
      {scatter.books.map((b, i) => (
        <group
          key={`bk${i}`}
          ref={(g) => {
            books.current[i] = g;
          }}
        >
          {[0.05, -0.05].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[0.72, 0.02, 0.96]} />
              <meshStandardMaterial color={b.c} roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[-0.36, 0, 0]}>
            <boxGeometry args={[0.025, 0.12, 0.96]} />
            <meshStandardMaterial color={b.c} roughness={0.6} />
          </mesh>
          <mesh position={[0.005, 0, 0]}>
            <boxGeometry args={[0.68, 0.08, 0.92]} />
            <meshStandardMaterial color="#f3ead6" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <GoldDust count={500} box={[40, 16, 60]} position={[0, 8, 20]} size={70} color="#ffe2b0" />
    </SceneSlot>
  );
}
