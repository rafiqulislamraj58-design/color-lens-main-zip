import { describe, expect, it } from 'vitest'
import { PROFILE_IDS } from '../profiles'
import { simulationMatrix, simulationMatrix3 } from '../simulation'
import { correctionMatrix } from '../correction'
import { computeMatrix, computeFilterValues } from '../engine'
import { IDENTITY45 } from '../matrices/linear'
import { MACHADO_2009 } from '../matrices/machado'
import { clampIntensity, interpolateMatrix } from '../interpolation'
import type { Mat45, ProfileId } from '../types'

const srgbToLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const linToSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

function apply(m: Mat45, rgb: [number, number, number]): [number, number, number] {
  const lin = rgb.map(v => srgbToLin(v / 255))
  const out = [0, 1, 2].map(r =>
    Math.min(1, Math.max(0, m[r * 5] * lin[0] + m[r * 5 + 1] * lin[1] + m[r * 5 + 2] * lin[2] + m[r * 5 + 4])),
  )
  return out.map(v => linToSrgb(v) * 255) as [number, number, number]
}
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const close = (a: readonly number[], b: readonly number[], eps = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < eps)

describe('Machado tables', () => {
  it('severity 0 is identity and rows sum to ~1 for dichromacy (white preserved)', () => {
    for (const k of ['protan', 'deutan', 'tritan'] as const) {
      expect(close(MACHADO_2009[k][0], [1, 0, 0, 0, 1, 0, 0, 0, 1])).toBe(true)
      const m = MACHADO_2009[k][10]
      for (let r = 0; r < 3; r++) expect(m[r * 3] + m[r * 3 + 1] + m[r * 3 + 2]).toBeCloseTo(1, 2)
    }
  })
})

describe('profiles', () => {
  it('has nine profiles', () => expect(PROFILE_IDS).toHaveLength(9))

  it('Normal Vision preserves colours in both modes', () => {
    expect(close(simulationMatrix('normal'), IDENTITY45)).toBe(true)
    expect(close(correctionMatrix('normal'), IDENTITY45)).toBe(true)
  })

  it('dichromacy and anomalous trichromacy are different transformations', () => {
    const pairs: [ProfileId, ProfileId][] = [
      ['protanopia', 'protanomaly'], ['deuteranopia', 'deuteranomaly'],
      ['tritanopia', 'tritanomaly'], ['achromatopsia', 'achromatomaly'],
    ]
    for (const [full, weak] of pairs) {
      expect(close(simulationMatrix(full), simulationMatrix(weak))).toBe(false)
      expect(close(correctionMatrix(full), correctionMatrix(weak))).toBe(false)
    }
  })

  it('achromatopsia is pure luminance: output channels equal, grey stays grey', () => {
    const out = apply(simulationMatrix('achromatopsia'), [220, 40, 40])
    expect(out[0]).toBeCloseTo(out[1], 6)
    expect(out[1]).toBeCloseTo(out[2], 6)
    const grey = apply(simulationMatrix('achromatopsia'), [128, 128, 128])
    expect(grey[0]).toBeCloseTo(128, 0)
  })

  it('achromatomaly keeps some colour (not blue-cone monochromacy / not full grey)', () => {
    const out = apply(simulationMatrix('achromatomaly'), [220, 40, 40])
    expect(Math.abs(out[0] - out[2])).toBeGreaterThan(10)
  })

  it('simulation of dichromacy collapses the confusion axis', () => {
    // pure red and a dark olive green look much closer to a protanope than to normal vision
    const red: [number, number, number] = [200, 60, 40]
    const green: [number, number, number] = [110, 130, 40]
    const normal = dist(red, green)
    const sim = dist(apply(simulationMatrix('protanopia'), red), apply(simulationMatrix('protanopia'), green))
    expect(sim).toBeLessThan(normal)
  })

  it('white and black are preserved by every simulation', () => {
    for (const id of PROFILE_IDS) {
      const w = apply(simulationMatrix(id), [255, 255, 255])
      const k = apply(simulationMatrix(id), [0, 0, 0])
      expect(w.every(v => Math.abs(v - 255) < 5)).toBe(true)
      expect(k.every(v => v < 1e-3)).toBe(true)
    }
  })
})

describe('correction vs simulation', () => {
  it('are independent implementations (different matrices for every non-normal profile)', () => {
    for (const id of PROFILE_IDS.filter(p => p !== 'normal')) {
      expect(close(correctionMatrix(id), simulationMatrix(id))).toBe(false)
    }
  })

  it('daltonization makes red/green confusion pairs more distinguishable when seen through the deficiency', () => {
    const cases: [ProfileId, [number, number, number], [number, number, number]][] = [
      ['protanopia', [200, 60, 40], [110, 130, 40]],
      ['deuteranopia', [200, 60, 40], [110, 130, 40]],
    ]
    for (const [id, a, b] of cases) {
      const before = dist(apply(simulationMatrix(id), a), apply(simulationMatrix(id), b))
      const corr = correctionMatrix(id)
      const after = dist(
        apply(simulationMatrix(id), apply(corr, a)),
        apply(simulationMatrix(id), apply(corr, b)),
      )
      expect(after).toBeGreaterThan(before)
    }
  })

  it('keeps white white', () => {
    for (const id of PROFILE_IDS) {
      const w = apply(correctionMatrix(id), [255, 255, 255])
      expect(w.every(v => v > 247)).toBe(true)
    }
  })
})

describe('intensity interpolation', () => {
  it('0% is exactly identity, 100% is the full matrix', () => {
    for (const id of PROFILE_IDS) {
      expect(close(computeMatrix('simulation', id, 0), IDENTITY45)).toBe(true)
      expect(close(computeMatrix('simulation', id, 100), simulationMatrix(id))).toBe(true)
      expect(close(computeMatrix('correction', id, 100), correctionMatrix(id))).toBe(true)
    }
  })
  it('is linear in between', () => {
    const full = simulationMatrix('deuteranopia')
    const half = interpolateMatrix(full, 50)
    expect(half[0]).toBeCloseTo((1 + full[0]) / 2, 9)
  })
  it('clamps and steps to 5%', () => {
    expect(clampIntensity(-10)).toBe(0)
    expect(clampIntensity(250)).toBe(100)
    expect(clampIntensity(72)).toBe(70)
    expect(clampIntensity('abc')).toBe(75)
    expect(clampIntensity(NaN, 50)).toBe(50)
  })
  it('produces a 20-number filter value string', () => {
    expect(computeFilterValues('correction', 'deuteranomaly', 75).split(' ')).toHaveLength(20)
  })
  it('simulationMatrix3 for unknown profile falls back to identity', () => {
    expect(simulationMatrix3('bogus' as ProfileId)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1])
  })
})
