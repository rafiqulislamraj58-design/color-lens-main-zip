export type Mode = 'correction' | 'simulation'
export type Theme = 'light' | 'dark'

export type ProfileId =
  | 'normal'
  | 'protanopia' | 'protanomaly'
  | 'deuteranopia' | 'deuteranomaly'
  | 'tritanopia' | 'tritanomaly'
  | 'achromatopsia' | 'achromatomaly'

/** 4x5 colour matrix for SVG feColorMatrix, row-major (20 numbers). */
export type Mat45 = readonly number[]

export interface SiteOverride {
  paused?: boolean
  mode?: Mode
  profile?: ProfileId
  intensity?: number
}

export interface Settings {
  schemaVersion: number
  enabled: boolean
  mode: Mode
  profile: ProfileId
  intensity: number
  theme: Theme
  sites: Record<string, SiteOverride>
}
