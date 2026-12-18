"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SceneSlot, placeCamera, useFrameFit } from "../core";
import { GraduationCap, BOARD, useCapMaterials } from "../props/GraduationCap";
import { LightCone, useLightCone } from "../effects/LightCone";
import { GoldDust } from "../effects/GoldDust";
import { crestTexture, glowSprite } from "@/lib/textures";
import { easeIn, easeInOut, easeOut, lerp, range, rng } from "@/lib/math";
import { getDevice } from "@/lib/device";
import { live } from "@/lib/store";

const vert = /* glsl */ `
  uniform float uExplode;
  uniform float uForm;
  uniform float uDisperse;
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec3 aCloud;
  attribute vec3 aTarget;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = mix(position, aCloud, uExplode);
    // swirl while gathering
    float sw = (1.0 - uForm) * uExplode;
    float ang = uTime * 0.4 * (0.5 + aSeed) * sw;
    p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
    p = mix(p, aTarget, smoothstep(aSeed * 0.35, 0.65 + aSeed * 0.35, uForm));
    vec3 out_ = normalize(aTarget + vec3(0.0001)) * (1.2 + aSeed * 3.0);
    p += out_ * uDisperse + vec3(sin(uTime + aSeed * 30.0), cos(uTime * 0.7 + aSeed * 20.0), sin(uTime * 0.5 + aSeed * 10.0)) * 0.25 * uDisperse;
    vAlpha = (0.55 + 0.45 * sin(uTime * 3.0 + aSeed * 50.0)) * (1.0 - uDisperse * 0.75);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (22.0 + aSeed * 30.0) * uPixelRatio / -mv.z;
  }
`;
const frag = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = pow(smoothstep(0.5, 0.0, d), 2.0);
    gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * 2.2, a * vAlpha * uOpacity);
  }
`;

/** Sample points on the mortarboard: board top/edges, skullcap, cord, tassel. */
function sampleCap(n: number) {
  const r = rng(99);
  const out = new Float32Array(n * 3);
  const h = BOARD / 2;
  for (let i = 0; i < n; i++) {
    const k = r();
    let x = 0,
      y = 0,
      z = 0;
    if (k < 0.5) {
      x = (r() - 0.5) * BOARD;
      z = (r() - 0.5) * BOARD;
      y = 0.03;
    } else if (k < 0.62) {
      const e = Math.floor(r() * 4);
      const u = (r() - 0.5) * BOARD;
      x = e < 2 ? u : e === 2 ? h : -h;
      z = e < 2 ? (e === 0 ? h : -h) : u;
      y = (r() - 0.5) * 0.06;
    } else if (k < 0.9) {
      const a = r() * Math.PI * 2;
      const v = r();
      x = Math.cos(a) * 0.8;
      z = Math.sin(a) * 0.8;
      y = -v * 0.62;
    } else {
      const u = r();
      x = Math.min(u * 1.8, h);
      z = x * 0.35;
      y = 0.06 - Math.max(0, u * 1.8 - h) * 1.0;
    }
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

export function RevealScene({ index }: { index: number }) {
  const fit = useFrameFit();
  const dev = getDevice();
  const capGroup = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const emblem = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.Sprite>(null);
  const point = useRef<THREE.Sprite>(null);
  const capMats = useCapMaterials(0.999);
  const beam = useLightCone("#ffe2b0", 0.0);
  const spotTarget = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    const n = Math.round(5000 * Math.max(0.35, dev.density));
    const r = rng(12);
    const start = new Float32Array(n * 3);
    const cloud = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      start[i * 3] = (r() - 0.5) * 0.3;
      start[i * 3 + 1] = 3.2 + (r() - 0.5) * 0.3;
      start[i * 3 + 2] = (r() - 0.5) * 0.3;
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      const rad = 1.5 + Math.cbrt(r()) * 3.5;
      cloud[i * 3] = Math.sin(ph) * Math.cos(th) * rad;
      cloud[i * 3 + 1] = Math.cos(ph) * rad * 0.7 + 0.5;
      cloud[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * rad;
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(start, 3));
    g.setAttribute("aCloud", new THREE.BufferAttribute(cloud, 3));
    g.setAttribute("aTarget", new THREE.BufferAttribute(sampleCap(n), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uExplode: { value: 0 },
        uForm: { value: 0 },
        uDisperse: { value: 0 },
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { g, m };
  }, [dev.density]);

  return (
    <SceneSlot
      index={index}
      background="#02050b"
      fog={["#02050b", 8, 30]}
      onFrame={(t, state, dt) => {
        const time = state.clock.elapsedTime;
        const explode = easeOut(range(t, 0.0, 0.12));
        const form = easeInOut(range(t, 0.1, 0.32));
        const solid = range(t, 0.28, 0.38);
        const disperse = easeOut(range(t, 0.34, 0.6));
        const u = particles.m.uniforms;
        u.uExplode.value = explode;
        u.uForm.value = form;
        u.uDisperse.value = disperse;
        u.uTime.value = time;
        u.uOpacity.value = 1 - range(t, 0.9, 1) * 0.6;

        for (const m of Object.values(capMats)) {
          m.opacity = solid;
          m.visible = solid > 0;
          m.depthWrite = solid > 0.5;
        }

        // cap choreography: present → rotate → rise
        const spin = easeInOut(range(t, 0.3, 0.62));
        const rise = easeInOut(range(t, 0.58, 0.85));
        const fly = easeIn(range(t, 0.85, 1));
        const g = capGroup.current;
        if (g) {
          g.position.set(0, rise * 1.9 + fly * 7 + Math.sin(time * 0.9) * 0.05 * dev.motion, 0);
          g.rotation.set(0.42 - rise * 0.25 + Math.sin(time * 0.7) * 0.03, -0.6 + spin * Math.PI * 1.6 + live.pointer.x * 0.2, 0.06 * Math.sin(time * 0.5));
        }
        const z = lerp(11 * fit, 6.4 * fit, easeInOut(range(t, 0, 0.35))) + rise * 1.4 * fit;
        placeCamera(state.camera, [Math.sin(spin * Math.PI) * 0.8, 0.35 + rise * 0.6 + fly * 1.5, z], [0, rise * 1.35 + fly * 4.5 - 0.75 * range(t, 0.2, 0.34) * (1 - fly), 0], 0.4, dt);

        const light = range(t, 0.25, 0.75);
        if (spot.current) spot.current.intensity = 20 + light * 120 + fly * 200;
        spotTarget.position.set(0, rise * 1.9 + fly * 7, 0);
        beam.uniforms.uOpacity.value = 0.08 + light * 0.22;
        beam.uniforms.uTime.value = time;
        if (emblem.current) emblem.current.opacity = range(t, 0.35, 0.7) * 0.22 * (1 - fly);
        if (halo.current) {
          const m = halo.current.material as THREE.SpriteMaterial;
          m.opacity = light * 0.55 + fly * 0.8;
          halo.current.position.y = rise * 1.9 + fly * 7;
          halo.current.scale.setScalar(6 + light * 3 + fly * 10);
        }
        if (point.current) {
          const m = point.current.material as THREE.SpriteMaterial;
          m.opacity = 1 - range(t, 0, 0.1);
        }
      }}
    >
      <ambientLight intensity={0.08} color="#5a6fa0" />
      <spotLight ref={spot} position={[0, 9, 3]} target={spotTarget} angle={0.38} penumbra={0.8} intensity={20} distance={30} decay={1.2} color="#fff0d2" />
      <primitive object={spotTarget} />
      <directionalLight position={[-6, 2, -4]} intensity={1.2} color="#5a7fd6" />
      <directionalLight position={[6, 1, -4]} intensity={1.4} color="#d8b56d" />
      <directionalLight position={[0, 4, 8]} intensity={0.4} color="#fff2dd" />

      <LightCone material={beam} position={[0, 4.5, 1.2]} rotation={[-0.25, 0, 0]} height={10} radius={2.8} />

      <mesh position={[0, 1.4, -7]}>
        <planeGeometry args={[11, 11]} />
        <meshBasicMaterial ref={emblem} map={crestTexture()} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <sprite ref={halo} position={[0, 0, -1.5]} scale={[6, 6, 1]}>
        <spriteMaterial map={glowSprite()} color="#d8b56d" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <group ref={capGroup}>
        <sprite ref={point} position={[0, 3.2, 0]} scale={[3, 3, 1]}>
          <spriteMaterial map={glowSprite()} color="#fff0c8" transparent opacity={1} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <GraduationCap materials={capMats} />
        <points geometry={particles.g} material={particles.m} frustumCulled={false} />
      </group>
      <GoldDust count={500} box={[20, 14, 16]} position={[0, 2, -2]} size={45} />
    </SceneSlot>
  );
}
