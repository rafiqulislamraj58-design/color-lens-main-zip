import type { Mat45, ProfileId } from '../types'
import type { Mat3 } from '../matrices/machado'
import { IDENTITY3, add3, mul3, saturation3, sub3, to45 } from '../matrices/linear'
import { simulationMatrix3 } from '../simulation'

/**
 * CORRECTION — assistive Daltonization. NOT a medical treatment and it does not
 * restore normal colour vision; it moves information that is lost to the
 * viewer into channels they can still discriminate.
 *
 * Pipeline (all in linear RGB, collapsed into ONE 3x3 matrix so it can run as an SVG filter):
 *   1. S = Sim(c)               estimate how the colour is perceived
 *   2. E = c - S                colour information that is lost
 *   3. c' = c + Shift * E       re-inject lost information into visible channels
 *   => C = I + Shift * (I - Sim)
 *
 * The result C is a correction matrix; it is never a simulation matrix.
 * The simulation model is used only to estimate the error.
 *
 * Achromatic profiles cannot be Daltonized (no hue information is perceived).
 * They use separate contrast / saturation heuristics.
 */

// Lost red information is shifted into G and B (Fidaner et al. style error redistribution).
const SHIFT_RED_GREEN: Mat3 = [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1]
// Lost blue information is shifted into R and G.
const SHIFT_BLUE_YELLOW: Mat3 = [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0]

const MID_GRAY_LINEAR = 0.214 // sRGB 0.5 in linear light

function contrast45(slope: number, base: Mat3 = IDENTITY3): number[] {
  const m = base.map(v => v * slope)
  const off = MID_GRAY_LINEAR * (1 - slope)
  return to45(m, [off, off, off])
}

export function daltonize3(profile: ProfileId): Mat3 {
  const sim = simulationMatrix3(profile)
  const shift =
    profile === 'tritanopia' || profile === 'tritanomaly' ? SHIFT_BLUE_YELLOW : SHIFT_RED_GREEN
  const error = sub3(IDENTITY3, sim)
  return add3(IDENTITY3, mul3(shift, error))
}

export function correctionMatrix(profile: ProfileId): Mat45 {
  switch (profile) {
    case 'normal':
      return to45(IDENTITY3)
    case 'achromatopsia':
      // No hue perception: strengthen luminance contrast only.
      return contrast45(1.3)
    case 'achromatomaly':
      // Weak colour perception: boost saturation and a little contrast.
      return contrast45(1.15, saturation3(1.6))
    default:
      return to45(daltonize3(profile))
  }
}
