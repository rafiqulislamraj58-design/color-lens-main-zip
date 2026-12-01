import type { Mat3 } from './machado'
import type { Mat45 } from '../types'

export const IDENTITY3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]

/** Rec.709 / sRGB luminance weights, applied in LINEAR RGB. */
export const LUMA: readonly [number, number, number] = [0.2126, 0.7152, 0.0722]

export function mul3(a: Mat3, b: Mat3): number[] {
  const out: number[] = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])
    }
  }
  return out
}

export function add3(a: Mat3, b: Mat3): number[] {
  return a.map((v, i) => v + b[i])
}

export function sub3(a: Mat3, b: Mat3): number[] {
  return a.map((v, i) => v - b[i])
}

/** Expands a 3x3 matrix to a 4x5 feColorMatrix matrix (alpha untouched, optional RGB offsets). */
export function to45(m: Mat3, offset: readonly [number, number, number] = [0, 0, 0]): number[] {
  return [
    m[0], m[1], m[2], 0, offset[0],
    m[3], m[4], m[5], 0, offset[1],
    m[6], m[7], m[8], 0, offset[2],
    0, 0, 0, 1, 0,
  ]
}

export const IDENTITY45: Mat45 = to45(IDENTITY3)

export function grayscale3(): number[] {
  return [...LUMA, ...LUMA, ...LUMA]
}

/** Saturation matrix: s=0 grayscale, s=1 identity, s>1 boosted. */
export function saturation3(s: number): number[] {
  const g = grayscale3()
  return IDENTITY3.map((v, i) => g[i] + s * (v - g[i]))
}
