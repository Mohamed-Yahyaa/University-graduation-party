"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { live } from "@/lib/store";
import { getDevice } from "@/lib/device";
import { rng } from "@/lib/math";

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uRise;
  uniform vec2 uPointer;
  uniform float uPixelRatio;
  uniform vec3 uBox;
  uniform float uMotion;
  attribute float aSeed;
  attribute float aScale;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime * (0.25 + aSeed * 0.35) * uMotion;
    p.y = mod(p.y + uTime * uRise * (0.4 + aSeed) + uBox.y * 0.5, uBox.y) - uBox.y * 0.5;
    p.x += sin(t + aSeed * 31.0) * 0.35;
    p.z += cos(t * 0.8 + aSeed * 17.0) * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    // cursor-responsive: drift away from the pointer in screen space
    vec2 ndc = clip.xy / clip.w;
    vec2 diff = ndc - uPointer;
    float d = length(diff);
    float push = smoothstep(0.35, 0.0, d) * 0.12;
    clip.xy += normalize(diff + 1e-5) * push * clip.w;
    gl_Position = clip;
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 60.0);
    vAlpha = tw;
    gl_PointSize = uSize * aScale * uPixelRatio * (1.0 / -mv.z) * (1.0 + push * 6.0);
  }
`;

const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 2.2);
    gl_FragColor = vec4(uColor * (1.0 + a), a * vAlpha * uOpacity);
  }
`;

interface Props {
  count?: number;
  box?: [number, number, number];
  position?: [number, number, number];
  size?: number;
  color?: string;
  opacity?: number;
  rise?: number;
  /** Optional live multiplier (0..1) for fading the dust from scene code. */
  opacityRef?: { current: number };
}

/** Floating, twinkling gold dust that parts around the cursor. */
export function GoldDust({ count = 800, box = [24, 14, 24], position, size = 60, color = "#f3d9a0", opacity = 0.9, rise = 0.12, opacityRef }: Props) {
  const ref = useRef<THREE.Points>(null);
  const dev = getDevice();
  const n = Math.max(40, Math.round(count * dev.density));
  const { geometry, material } = useMemo(() => {
    const r = rng(count + box[0]);
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const scale = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * box[0];
      pos[i * 3 + 1] = (r() - 0.5) * box[1];
      pos[i * 3 + 2] = (r() - 0.5) * box[2];
      seed[i] = r();
      scale[i] = 0.3 + Math.pow(r(), 3) * 1.6;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geometry.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(...box));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: size },
        uRise: { value: rise * dev.motion },
        uPointer: { value: new THREE.Vector2() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
        uBox: { value: new THREE.Vector3(...box) },
        uMotion: { value: dev.motion },
      },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry, material };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  useFrame((s) => {
    material.uniforms.uTime.value = s.clock.elapsedTime;
    material.uniforms.uPointer.value.set(live.pointer.x, live.pointer.y);
    if (opacityRef) material.uniforms.uOpacity.value = opacity * opacityRef.current;
  });

  return <points ref={ref} geometry={geometry} material={material} position={position} frustumCulled={false} />;
}
