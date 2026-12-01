import type { Mat45, Mode, ProfileId } from './types'
import { correctionMatrix } from './correction'
import { simulationMatrix } from './simulation'
import { clampIntensity, interpolateMatrix, matrixToValues } from './interpolation'

export function fullMatrix(mode: Mode, profile: ProfileId): Mat45 {
  return mode === 'simulation' ? simulationMatrix(profile) : correctionMatrix(profile)
}

export function computeMatrix(mode: Mode, profile: ProfileId, intensity: number): number[] {
  return interpolateMatrix(fullMatrix(mode, profile), clampIntensity(intensity))
}

/** Value string for <feColorMatrix type="matrix" values="...">. */
export function computeFilterValues(mode: Mode, profile: ProfileId, intensity: number): string {
  return matrixToValues(computeMatrix(mode, profile, intensity))
}
