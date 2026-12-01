import type { Mat45 } from './types'
import { IDENTITY45 } from './matrices/linear'

export const INTENSITY_MIN = 0
export const INTENSITY_MAX = 100
export const INTENSITY_STEP = 5
export const INTENSITY_DEFAULT = 75

export function clampIntensity(value: unknown, fallback = INTENSITY_DEFAULT): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  const stepped = Math.round(n / INTENSITY_STEP) * INTENSITY_STEP
  return Math.min(INTENSITY_MAX, Math.max(INTENSITY_MIN, stepped))
}

/**
 * Documented interpolation: M(t) = I + t * (M_full - I), t = intensity / 100.
 * Applied element-wise to the 4x5 matrix (including offsets).
 *  - 0%   -> identity (original appearance, exactly)
 *  - 100% -> the full transformation
 * Linear blending in linear-light RGB is a physically meaningful mix of
 * original and transformed light.
 */
export function interpolateMatrix(full: Mat45, intensity: number): number[] {
  const t = Math.min(1, Math.max(0, intensity / 100))
  return full.map((v, i) => IDENTITY45[i] + t * (v - IDENTITY45[i]))
}

export function matrixToValues(m: Mat45): string {
  return m.map(v => (Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(6)))).join(' ')
}
