"use client";

import { useMemo } from "react";
import * as THREE from "three";

const vert = /* glsl */ `
  varying float vY;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vY = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying float vY;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    // the normal vanishes at the apex and vY can interpolate below 0: either
    // would yield NaN, which bloom then smears over the whole frame
    vec3 n = vN / max(length(vN), 1e-4);
    float edge = pow(clamp(abs(dot(n, normalize(vView))), 0.0, 1.0), 1.6);
    float fall = pow(clamp(vY, 0.0, 1.0), 1.4);
    float dust = 0.85 + 0.15 * sin(vY * 40.0 - uTime * 1.5);
    gl_FragColor = vec4(uColor, edge * fall * uOpacity * dust);
  }
`;

/** Volumetric-looking spotlight beam (additive cone, brightest at the source). */
export function useLightCone(color = "#ffe2b0", opacity = 0.25) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color, opacity],
  );
}

export function LightCone({
  material,
  position,
  rotation,
  height = 10,
  radius = 2.5,
}: {
  material: THREE.ShaderMaterial;
  position: [number, number, number];
  rotation?: [number, number, number];
  height?: number;
  radius?: number;
}) {
  // Cone apex points up (+y); uv.y = 1 at the apex.
  return (
    <mesh position={position} rotation={rotation} material={material} renderOrder={5}>
      <coneGeometry args={[radius, height, 48, 1, true]} />
    </mesh>
  );
}
