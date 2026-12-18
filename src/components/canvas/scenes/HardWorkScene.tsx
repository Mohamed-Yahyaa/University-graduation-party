"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { SceneSlot, Tick, placeCamera, useFrameFit, useHoverCursor } from "../core";
import { GoldDust } from "../effects/GoldDust";
import { useImage } from "./MemoriesScene";
import { graduationConfig as C, type BookStory, type DeskPhoto } from "@/config/graduation.config";
import { live, useStory } from "@/lib/store";
import {
  bookCoverTexture,
  cityWindowTexture,
  formulaTexture,
  glowSprite,
  laptopScreenTexture,
  notebookTexture,
  paperTexture,
  polaroidTexture,
  woodTexture,
} from "@/lib/textures";
import { audio } from "@/lib/audio";
import { damp, easeInOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";

const BOOK_W = 0.62;
const BOOK_H = 0.86;
const BOOK_T = 0.14;

function HeroBook({ book, index, position, rotation }: { book: BookStory; index: number; position: [number, number, number]; rotation: number }) {
  const group = useRef<THREE.Group>(null);
  const cover = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const hovered = useRef(false);
  const hoverV = useRef(0);
  const openV = useRef(0);
  const cursor = useHoverCursor();
  const dev = getDevice();

  const mats = useMemo(() => {
    const l = bookCoverTexture(index, book.title, book.spine, book.year);
    const coverColor = ["#5c2238", "#14304f", "#1f3d33"][index % 3];
    const leather = new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.55 });
    const front = new THREE.MeshStandardMaterial({
      map: l.map,
      metalnessMap: l.metal,
      metalness: 1,
      roughnessMap: l.rough,
      roughness: 1,
      bumpMap: l.bump,
      bumpScale: 2,
    });
    const paper = new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.9, emissive: "#fff1d0", emissiveIntensity: 0 });
    const pages = new THREE.MeshStandardMaterial({ color: "#efe4cc", roughness: 0.95 });
    return { leather, front, paper, pages };
  }, [book, index]);

  const open = () => {
    const s = useStory.getState();
    s.setOverlay({ kind: "book", book, index });
    s.markBook(index);
    audio.play("book");
  };

  return (
    <group
      ref={group}
      position={position}
      rotation={[0.08, rotation, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        hovered.current = true;
        cursor.onPointerOver("Open");
      }}
      onPointerOut={() => {
        hovered.current = false;
        cursor.onPointerOut();
      }}
      onClick={(e) => {
        e.stopPropagation();
        open();
      }}
    >
      <Tick
        onFrame={(time, dt) => {
          const st = useStory.getState();
          const isOpen = st.overlay?.kind === "book" && st.overlay.index === index;
          const visited = st.openedBooks.includes(index);
          hoverV.current += ((hovered.current ? 1 : 0) - hoverV.current) * damp(8, dt);
          openV.current += ((isOpen ? 1 : visited ? 0.18 : 0) - openV.current) * damp(5, dt);
          const g = group.current;
          if (g) {
            g.position.y = position[1] + Math.sin(time * 0.9 + index * 2) * 0.06 * dev.motion + hoverV.current * 0.08;
            g.rotation.y = rotation + Math.sin(time * 0.5 + index) * 0.08 * dev.motion + live.pointer.x * 0.1;
            g.scale.setScalar(1 + hoverV.current * 0.06);
          }
          if (cover.current) cover.current.rotation.y = -openV.current * 2.3;
          mats.paper.emissiveIntensity = openV.current * 0.6;
          if (halo.current) {
            (halo.current.material as THREE.SpriteMaterial).opacity = 0.18 + hoverV.current * 0.5 + openV.current * 0.4 + (visited ? 0 : Math.sin(time * 2 + index) * 0.08);
          }
        }}
      />
      {/* not raycastable: the glow is far larger than the book and would steal clicks */}
      <sprite ref={halo} position={[0, 0, -0.2]} scale={[2.2, 2.2, 1]} raycast={() => null}>
        <spriteMaterial map={glowSprite()} color="#d8b56d" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {/* back cover */}
      <mesh position={[0, 0, -BOOK_T / 2]} material={mats.leather}>
        <boxGeometry args={[BOOK_W, BOOK_H, 0.02]} />
      </mesh>
      {/* spine */}
      <mesh position={[-BOOK_W / 2, 0, 0]} material={mats.leather}>
        <boxGeometry args={[0.025, BOOK_H, BOOK_T + 0.02]} />
      </mesh>
      {/* page block */}
      <mesh position={[0.01, 0, 0]} material={mats.pages}>
        <boxGeometry args={[BOOK_W - 0.04, BOOK_H - 0.04, BOOK_T - 0.02]} />
      </mesh>
      <mesh position={[0.01, 0, BOOK_T / 2 - 0.009]} material={mats.paper}>
        <planeGeometry args={[BOOK_W - 0.05, BOOK_H - 0.05]} />
      </mesh>
      {/* front cover, hinged at the spine */}
      <group ref={cover} position={[-BOOK_W / 2, 0, BOOK_T / 2]}>
        <mesh position={[BOOK_W / 2, 0, 0]} material={[mats.leather, mats.leather, mats.leather, mats.leather, mats.front, mats.paper]}>
          <boxGeometry args={[BOOK_W, BOOK_H, 0.02]} />
        </mesh>
      </group>
    </group>
  );
}

function DeskPolaroid({ i, position, rotation }: { i: number; position: [number, number, number]; rotation: [number, number, number] }) {
  const photo: DeskPhoto = C.hardWork.deskPhotos[i];
  const img = useImage(photo.src);
  const cursor = useHoverCursor();
  const ref = useRef<THREE.Group>(null);
  const hovered = useRef(false);
  const map = useMemo(() => polaroidTexture(100 + i, photo.title, "", img), [i, photo.title, img]);
  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      onPointerOver={(e) => {
        e.stopPropagation();
        hovered.current = true;
        cursor.onPointerOver("View");
      }}
      onPointerOut={() => {
        hovered.current = false;
        cursor.onPointerOut();
      }}
      onClick={(e) => {
        e.stopPropagation();
        useStory.getState().setOverlay({ kind: "desk", photo });
        audio.play("chime");
      }}
    >
      <Tick
        onFrame={(_, dt) => {
          if (!ref.current) return;
          const s = ref.current.scale.x + ((hovered.current ? 1.12 : 1) - ref.current.scale.x) * damp(10, dt);
          ref.current.scale.setScalar(s);
        }}
      />
      <mesh>
        <planeGeometry args={[0.42, 0.5]} />
        <meshStandardMaterial map={map} roughness={0.7} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.12} />
      </mesh>
    </group>
  );
}

const FORMULAS = ["∫ f(x) dx", "E = mc²", "Σ aₙ", "∇ × B", "eⁱᵖ + 1 = 0", "λ", "∂y/∂t", "π", "√2", "Δx Δp ≥ ħ/2", "f′(x)", "∞"];

export function HardWorkScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const lampSpot = useRef<THREE.SpotLight>(null);
  const lampBulb = useRef<THREE.MeshBasicMaterial>(null);
  const lampGlow = useRef<THREE.Sprite>(null);
  const screenLight = useRef<THREE.PointLight>(null);
  const formulas = useRef<THREE.Group>(null);
  const steam = useRef<THREE.Group>(null);
  const papers = useRef<THREE.InstancedMesh>(null);
  const spotTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.4, 0, 0.1);
    return o;
  }, []);

  const mats = useMemo(() => {
    const w = woodTexture();
    const desk = new THREE.MeshStandardMaterial({ map: w, roughness: 0.55, metalness: 0.05, color: "#a9876a" });
    const floorTex = woodTexture().clone();
    floorTex.repeat.set(6, 6);
    floorTex.needsUpdate = true;
    const floor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, color: "#5a4636" });
    const wall = new THREE.MeshStandardMaterial({ color: "#0f1e35", roughness: 0.95 });
    const alu = new THREE.MeshStandardMaterial({ color: "#a7adb8", metalness: 0.9, roughness: 0.3 });
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 1, roughness: 0.28 });
    const ceramic = new THREE.MeshPhysicalMaterial({ color: "#f4efe6", roughness: 0.25, clearcoat: 0.8 });
    const frame = new THREE.MeshStandardMaterial({ color: "#2a1d14", roughness: 0.6 });
    return { desk, floor, wall, alu, brass, ceramic, frame };
  }, []);

  const mugGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.15, 0),
      new THREE.Vector2(0.165, 0.02),
      new THREE.Vector2(0.17, 0.3),
      new THREE.Vector2(0.155, 0.31),
      new THREE.Vector2(0.15, 0.04),
      new THREE.Vector2(0, 0.04),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const shadeGeo = useMemo(() => new THREE.ConeGeometry(0.26, 0.34, 32, 1, true), []);

  const formulaData = useMemo(() => {
    const r = rng(3);
    return FORMULAS.map((f, i) => ({
      tex: formulaTexture(f),
      a: (i / FORMULAS.length) * Math.PI * 2,
      y: 0.55 + Math.floor(i / 2) * 0.3,
      rad: 2.1 + r() * 1.1,
      s: 0.5 + r() * 0.4,
    }));
  }, []);
  const paperCount = Math.round(10 * Math.max(0.6, dev.density));
  const paperData = useMemo(() => {
    const r = rng(15);
    return Array.from({ length: paperCount }, () => ({ a: r() * Math.PI * 2, rad: 2 + r() * 1.6, y: 0.5 + r() * 1.5, s: r() }));
  }, [paperCount]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const books = C.hardWork.books;
  const bookSlots: { p: [number, number, number]; r: number }[] = [
    { p: [-0.95, 1.12, -0.35], r: 0.3 },
    { p: [0, 1.28, -0.6], r: 0 },
    { p: [0.95, 1.12, -0.35], r: -0.3 },
  ];

  return (
    <SceneSlot
      index={index}
      background="#040912"
      fog={["#040912", 6, 22]}
      onFrame={(t, state, dt) => {
        const time = state.clock.elapsedTime;
        // lamp switches on with a filament flicker
        const on = range(t, 0.02, 0.09);
        const flicker = on > 0 && on < 1 ? (Math.sin(time * 90) > 0.2 ? 1 : 0.3) : 1;
        const lamp = on * flicker;
        if (lampSpot.current) lampSpot.current.intensity = lamp * 17;
        if (lampBulb.current) lampBulb.current.color.setScalar(0.2 + lamp * 0.8).multiply(new THREE.Color("#ffe3b0"));
        if (lampGlow.current) (lampGlow.current.material as THREE.SpriteMaterial).opacity = lamp * 0.9;
        if (screenLight.current) screenLight.current.intensity = 1.5 + range(t, 0.06, 0.15) * 2.5 + Math.sin(time * 3) * 0.15;

        // camera: lamp close-up → reveal desk → slow arc → dive into the notebook
        const a = easeInOut(range(t, 0.06, 0.3));
        const b = easeInOut(range(t, 0.3, 0.8));
        const c = easeInOut(range(t, 0.8, 1));
        let pos: [number, number, number];
        let tgt: [number, number, number];
        if (t < 0.3) {
          pos = [lerp(-0.5, -0.8, a), lerp(0.75, 1.75, a), lerp(1.3, 4.7 * fit, a)];
          tgt = [lerp(-1.5, -0.1, a), lerp(0.55, 1.12, a), lerp(-1.1, -0.6, a)];
        } else if (t < 0.8) {
          pos = [lerp(-0.8, 0.8, b), 1.75 + Math.sin(b * Math.PI) * 0.15, 4.7 * fit - Math.sin(b * Math.PI) * 0.3];
          tgt = [lerp(-0.1, 0.1, b), 1.12, -0.6];
        } else {
          pos = [lerp(0.8, -0.2, c), lerp(1.75, 0.16, c), lerp(4.7 * fit, 0.34, c)];
          tgt = [lerp(0.1, -0.2, c), lerp(1.12, 0, c), lerp(-0.6, 0.18, c)];
        }
        placeCamera(state.camera, pos, tgt, t < 0.8 ? 0.35 : 0.05, dt);

        if (formulas.current) {
          formulas.current.children.forEach((sp, i) => {
            const d = formulaData[i];
            // two drifting columns either side, clear of the books and headlines
            const side = i % 2 ? 1 : -1;
            sp.position.set(side * (d.rad + Math.sin(time * 0.15 * dev.motion + d.a) * 0.25), d.y + Math.sin(time * 0.6 + i) * 0.1, -1.3);
            const m = (sp as THREE.Sprite).material as THREE.SpriteMaterial;
            m.opacity = (0.35 + 0.35 * Math.sin(time * 0.8 + i * 1.7)) * range(t, 0.1, 0.25) * (1 - range(t, 0.82, 0.92));
          });
        }
        if (steam.current) {
          steam.current.children.forEach((sp, i) => {
            const k = (time * 0.25 + i / 4) % 1;
            sp.position.set(Math.sin(time + i * 2) * 0.05 * k, 0.32 + k * 0.7, 0);
            sp.scale.setScalar(0.15 + k * 0.35);
            ((sp as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.06 * on;
          });
        }
        const pm = papers.current;
        if (pm) {
          paperData.forEach((d, i) => {
            const ang = d.a + time * 0.04 * dev.motion;
            dummy.position.set(Math.cos(ang) * d.rad, d.y + Math.sin(time * 0.5 + d.s * 10) * 0.15, Math.sin(ang) * 0.55 - 1.45);
            dummy.rotation.set(Math.sin(time * 0.4 + d.s * 6) * 0.6, ang + d.s, Math.cos(time * 0.3 + d.s * 3) * 0.4);
            dummy.updateMatrix();
            pm.setMatrixAt(i, dummy.matrix);
          });
          pm.instanceMatrix.needsUpdate = true;
        }
      }}
    >
      <ambientLight intensity={0.18} color="#3a4f7a" />
      <directionalLight position={[0, 3, -6]} intensity={0.6} color="#8fb0ff" />
      <spotLight
        ref={lampSpot}
        position={[-1.7, 1.05, -1.05]}
        target={spotTarget}
        angle={0.85}
        penumbra={0.7}
        intensity={0}
        distance={7}
        decay={1.6}
        color="#ffcf8f"
      />
      <primitive object={spotTarget} />
      <pointLight ref={screenLight} position={[0.85, 0.5, -0.3]} intensity={1.5} distance={3} color="#7fa8ff" />

      {/* room */}
      <mesh position={[0, 1.5, -2.3]} material={mats.wall}>
        <planeGeometry args={[16, 8]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]} material={mats.floor}>
        <planeGeometry args={[16, 16]} />
      </mesh>
      {/* window onto the sleeping city */}
      <group position={[0, 1.55, -2.25]}>
        <mesh>
          <planeGeometry args={[3.6, 2.3]} />
          <meshBasicMaterial map={cityWindowTexture()} toneMapped={false} />
        </mesh>
        {[
          [0, 1.2, 3.8, 0.1],
          [0, -1.2, 3.9, 0.14],
          [0, 0, 3.6, 0.05],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.04]} material={mats.frame}>
            <boxGeometry args={[w, h, 0.08]} />
          </mesh>
        ))}
        {[-1.85, 0, 1.85].map((x) => (
          <mesh key={x} position={[x, 0, 0.04]} material={mats.frame}>
            <boxGeometry args={[x === 0 ? 0.05 : 0.1, 2.4, 0.08]} />
          </mesh>
        ))}
      </group>

      {/* desk */}
      <RoundedBox args={[4.6, 0.1, 2.3]} radius={0.03} position={[0, -0.05, -0.65]} material={mats.desk} />
      {[
        [-2.15, -1.65],
        [2.15, -1.65],
        [-2.15, 0.35],
        [2.15, 0.35],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, -0.42, z]} material={mats.desk}>
          <boxGeometry args={[0.1, 0.72, 0.1]} />
        </mesh>
      ))}

      {/* laptop */}
      <group position={[0.95, 0, -0.75]} rotation={[0, -0.35, 0]}>
        <RoundedBox args={[1.3, 0.035, 0.9]} radius={0.012} position={[0, 0.018, 0]} material={mats.alu} />
        <group position={[0, 0.035, -0.45]} rotation={[-0.32, 0, 0]}>
          <RoundedBox args={[1.3, 0.86, 0.025]} radius={0.012} position={[0, 0.43, 0]} material={mats.alu} />
          <mesh position={[0, 0.44, 0.014]}>
            <planeGeometry args={[1.2, 0.75]} />
            <meshBasicMaterial map={laptopScreenTexture()} toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* brass desk lamp */}
      <group position={[-1.9, 0, -1.25]}>
        <mesh position={[0, 0.03, 0]} material={mats.brass}>
          <cylinderGeometry args={[0.22, 0.25, 0.06, 32]} />
        </mesh>
        <mesh position={[0, 0.45, 0]} rotation={[0, 0, -0.12]} material={mats.brass}>
          <cylinderGeometry args={[0.02, 0.02, 0.85, 8]} />
        </mesh>
        <mesh position={[0.18, 0.95, 0.1]} rotation={[0.5, 0, -1.0]} material={mats.brass}>
          <cylinderGeometry args={[0.018, 0.018, 0.55, 8]} />
        </mesh>
        <group position={[0.24, 1.08, 0.24]} rotation={[0.55, 0, -0.35]}>
          <mesh geometry={shadeGeo} material={mats.brass} />
          <mesh position={[0, -0.08, 0]}>
            <sphereGeometry args={[0.07, 16, 12]} />
            <meshBasicMaterial ref={lampBulb} color="#332b20" toneMapped={false} />
          </mesh>
          <sprite ref={lampGlow} position={[0, -0.2, 0]} scale={[1.6, 1.6, 1]}>
            <spriteMaterial map={glowSprite()} color="#ffd38f" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      </group>

      {/* coffee */}
      <group position={[-1.12, 0, 0.2]}>
        <mesh geometry={mugGeo} material={mats.ceramic} />
        <mesh position={[0.2, 0.16, 0]} material={mats.ceramic}>
          <torusGeometry args={[0.07, 0.018, 12, 24, Math.PI * 1.2]} />
        </mesh>
        <mesh position={[0, 0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.152, 32]} />
          <meshStandardMaterial color="#2a160c" roughness={0.15} />
        </mesh>
        <group ref={steam}>
          {[0, 1, 2, 3].map((i) => (
            <sprite key={i}>
              <spriteMaterial map={glowSprite()} color="#ffffff" transparent opacity={0} depthWrite={false} />
            </sprite>
          ))}
        </group>
      </group>

      {/* open notebooks, pencil, a stack of textbooks */}
      <mesh position={[-0.2, 0.004, 0.2]} rotation={[-Math.PI / 2, 0, 0.04]}>
        <planeGeometry args={[1.5, 1.02]} />
        <meshStandardMaterial map={notebookTexture(0)} roughness={0.9} />
      </mesh>
      <mesh position={[1.55, 0.004, 0.25]} rotation={[-Math.PI / 2, 0, 0.45]}>
        <planeGeometry args={[1.0, 0.68]} />
        <meshStandardMaterial map={notebookTexture(1)} roughness={0.9} />
      </mesh>
      <mesh position={[0.45, 0.015, 0.35]} rotation={[0, 0.6, Math.PI / 2]} material={mats.brass}>
        <cylinderGeometry args={[0.012, 0.012, 0.6, 6]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-1.75, 0.06 + i * 0.12, 0]} rotation={[0, 0.1 * (i % 2 ? 1 : -1), 0]}>
          <boxGeometry args={[0.8 - i * 0.05, 0.11, 0.6]} />
          <meshStandardMaterial color={["#5c2238", "#14304f", "#1f3d33", "#5e4630"][i]} roughness={0.6} />
        </mesh>
      ))}

      {/* desk photographs propped against the window */}
      {C.hardWork.deskPhotos.slice(0, 2).map((_, i) => (
        <DeskPolaroid key={i} i={i} position={[-0.55 + i * 0.6, 0.25, -1.62]} rotation={[-0.15, (i - 0.5) * 0.3, (i - 0.5) * 0.12]} />
      ))}

      {/* the three volumes of the journey */}
      {books.slice(0, 3).map((b, i) => (
        <HeroBook key={i} book={b} index={i} position={bookSlots[i].p} rotation={bookSlots[i].r} />
      ))}

      <group ref={formulas}>
        {formulaData.map((f, i) => (
          <sprite key={i} scale={[f.s * 1.6, f.s * 0.5, 1]}>
            <spriteMaterial map={f.tex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        ))}
      </group>
      <instancedMesh ref={papers} args={[undefined, undefined, paperCount]} frustumCulled={false}>
        <planeGeometry args={[0.3, 0.4]} />
        <meshStandardMaterial map={paperTexture()} side={THREE.DoubleSide} roughness={0.9} />
      </instancedMesh>
      <GoldDust count={260} box={[3, 2, 3]} position={[-0.9, 0.8, -0.6]} size={26} rise={0.05} />
    </SceneSlot>
  );
}
