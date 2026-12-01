import type { ProfileId } from './types'

export interface ProfileInfo {
  id: ProfileId
  label: string      // plain-language name (primary UI)
  clinical: string   // clinical name (secondary information)
  hint: string
}

export const PROFILES: readonly ProfileInfo[] = [
  { id: 'normal', label: 'Normal Vision', clinical: 'Trichromacy', hint: 'No change to colors' },
  { id: 'protanopia', label: 'Red-Blind', clinical: 'Protanopia', hint: 'No working red cones' },
  { id: 'protanomaly', label: 'Red-Weak', clinical: 'Protanomaly', hint: 'Red cones shifted' },
  { id: 'deuteranopia', label: 'Green-Blind', clinical: 'Deuteranopia', hint: 'No working green cones' },
  { id: 'deuteranomaly', label: 'Green-Weak', clinical: 'Deuteranomaly', hint: 'Green cones shifted (most common)' },
  { id: 'tritanopia', label: 'Blue-Yellow Blind', clinical: 'Tritanopia', hint: 'No working blue cones' },
  { id: 'tritanomaly', label: 'Blue-Yellow Weak', clinical: 'Tritanomaly', hint: 'Blue cones shifted' },
  { id: 'achromatopsia', label: 'Complete Color Loss', clinical: 'Achromatopsia', hint: 'Luminance only' },
  { id: 'achromatomaly', label: 'Partial Color Loss', clinical: 'Achromatomaly', hint: 'Strongly reduced color' },
]

export const PROFILE_IDS: readonly ProfileId[] = PROFILES.map(p => p.id)

export function isProfileId(v: unknown): v is ProfileId {
  return typeof v === 'string' && (PROFILE_IDS as readonly string[]).includes(v)
}

export function getProfile(id: ProfileId): ProfileInfo {
  return PROFILES.find(p => p.id === id) ?? PROFILES[0]
}
