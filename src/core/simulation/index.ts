import type { Mat45, ProfileId } from '../types'
import { MACHADO_2009 } from '../matrices/machado'
import type { Mat3 } from '../matrices/machado'
import { IDENTITY3, grayscale3, to45 } from '../matrices/linear'

/**
 * SIMULATION — shows how a page may look to someone with the selected condition.
 *
 *  - Dichromacy (protanopia/deuteranopia/tritanopia): Machado et al. 2009, severity 1.0
 *  - Anomalous trichromacy (-omaly): Machado et al. 2009, severity 0.6 (moderate).
 *    This is NOT the same matrix as dichromacy.
 *  - Achromatopsia: luminance-only path (Rec.709 weights in linear RGB).
 *  - Achromatomaly: partial move toward luminance (70% desaturation at full strength).
 *    Not Blue Cone Monochromacy.
 *
 * All matrices are for linear-light RGB; the SVG filter runs with
 * color-interpolation-filters="linearRGB".
 */
export const ANOMALY_SEVERITY_INDEX = 6   // 0.6
export const ACHROMATOMALY_DESATURATION = 0.7

export function simulationMatrix3(profile: ProfileId): Mat3 {
  switch (profile) {
    case 'protanopia': return MACHADO_2009.protan[10]
    case 'protanomaly': return MACHADO_2009.protan[ANOMALY_SEVERITY_INDEX]
    case 'deuteranopia': return MACHADO_2009.deutan[10]
    case 'deuteranomaly': return MACHADO_2009.deutan[ANOMALY_SEVERITY_INDEX]
    case 'tritanopia': return MACHADO_2009.tritan[10]
    case 'tritanomaly': return MACHADO_2009.tritan[ANOMALY_SEVERITY_INDEX]
    case 'achromatopsia': return grayscale3()
    case 'achromatomaly': {
      const g = grayscale3()
      const w = ACHROMATOMALY_DESATURATION
      return IDENTITY3.map((v, i) => v + w * (g[i] - v))
    }
    case 'normal':
    default: return IDENTITY3
  }
}

export function simulationMatrix(profile: ProfileId): Mat45 {
  return to45(simulationMatrix3(profile))
}
