import { graduationConfig } from "@/config/graduation.config";

export interface DeviceProfile {
  mobile: boolean;
  touch: boolean;
  reducedMotion: boolean;
  /** 0 low, 1 mid, 2 high */
  tier: 0 | 1 | 2;
  /** Multiplier for particle counts (also scaled by animationIntensity). */
  density: number;
  /** Multiplier for float/sway amplitudes. */
  motion: number;
}

let cached: DeviceProfile | null = null;

export function getDevice(): DeviceProfile {
  if (cached) return cached;
  if (typeof window === "undefined") {
    return { mobile: false, touch: false, reducedMotion: false, tier: 1, density: 1, motion: 1 };
  }
  const mobile = window.matchMedia("(max-width: 767px)").matches;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const tier: 0 | 1 | 2 = mobile || cores <= 4 ? (mobile && cores <= 4 ? 0 : 1) : 2;
  const intensity = graduationConfig.experience.animationIntensity;
  cached = {
    mobile,
    touch,
    reducedMotion,
    tier,
    density: (tier === 2 ? 1 : tier === 1 ? 0.6 : 0.35) * (0.4 + 0.6 * intensity),
    motion: (reducedMotion ? 0.15 : 1) * (0.3 + 0.7 * intensity),
  };
  return cached;
}
