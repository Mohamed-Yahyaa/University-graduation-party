"use client";

import { useMemo } from "react";
import * as THREE from "three";

const vert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSun;      // sun intensity
  uniform float uStars;    // star visibility
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.25, h));
    col = mix(col, uTop, smoothstep(0.2, 0.85, h));
    col = mix(col, uHorizon * 0.6, smoothstep(0.0, -0.3, h));
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * (pow(s, 6.0) * 0.45 + pow(s, 64.0) * 0.9 + pow(s, 900.0) * 3.0) * uSun;
    col += uSunColor * smoothstep(0.25, -0.05, abs(h)) * 0.18 * uSun;
    if (uStars > 0.0) {
      vec3 g = floor(d * 420.0);
      float r = hash(g);
      float tw = 0.6 + 0.4 * sin(uTime * 2.0 + r * 40.0);
      float st = step(0.9982, r) * smoothstep(0.0, 0.3, h) * tw;
      col += vec3(1.0, 0.95, 0.85) * st * uStars;
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface SkyColors {
  top: string;
  mid: string;
  horizon: string;
  sun: string;
}

/** Gradient sky dome with sun glow and twinkling stars. Mutate `uniforms` to animate. */
export function useSky(c: SkyColors) {
  return useMemo(() => {
    const uniforms = {
      uTop: { value: new THREE.Color(c.top) },
      uMid: { value: new THREE.Color(c.mid) },
      uHorizon: { value: new THREE.Color(c.horizon) },
      uSunColor: { value: new THREE.Color(c.sun) },
      uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
      uSun: { value: 1 },
      uStars: { value: 0 },
      uTime: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    return { uniforms, material };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function SkyDome({ material }: { material: THREE.ShaderMaterial }) {
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[300, 48, 24]} />
    </mesh>
  );
}
