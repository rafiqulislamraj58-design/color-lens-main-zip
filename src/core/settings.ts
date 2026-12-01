import type { Mode, ProfileId, Settings, SiteOverride, Theme } from './types'
import { isProfileId } from './profiles'
import { INTENSITY_DEFAULT, clampIntensity } from './interpolation'

export const SCHEMA_VERSION = 1
export const STORAGE_KEY = 'colorlens:settings'
export const LEGACY_STORAGE_KEY = 'colorlens_settings'
const MAX_SITES = 500

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SCHEMA_VERSION,
  enabled: true,
  mode: 'correction',
  profile: 'normal',
  intensity: INTENSITY_DEFAULT,
  theme: 'dark',
  sites: {},
}

export const isMode = (v: unknown): v is Mode => v === 'correction' || v === 'simulation'
export const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

export function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^www\./, '')
}

export function validateSite(raw: unknown): SiteOverride | null {
  if (!isRecord(raw)) return null
  const site: SiteOverride = {}
  if (raw.paused === true) site.paused = true
  if (isMode(raw.mode)) site.mode = raw.mode
  if (isProfileId(raw.profile)) site.profile = raw.profile
  if (raw.intensity !== undefined) site.intensity = clampIntensity(raw.intensity)
  return Object.keys(site).length ? site : null
}

/** Always returns a complete, safe Settings object, whatever was stored. */
export function validateSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return structuredClone(DEFAULT_SETTINGS)
  const d = DEFAULT_SETTINGS
  const sites: Record<string, SiteOverride> = {}
  if (isRecord(raw.sites)) {
    for (const [host, value] of Object.entries(raw.sites).slice(0, MAX_SITES)) {
      const key = normalizeHost(host)
      const site = validateSite(value)
      if (key && key.length <= 253 && site) sites[key] = site
    }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : d.enabled,
    mode: isMode(raw.mode) ? raw.mode : d.mode,
    profile: isProfileId(raw.profile) ? raw.profile : d.profile,
    intensity: raw.intensity === undefined ? d.intensity : clampIntensity(raw.intensity, d.intensity),
    theme: isTheme(raw.theme) ? raw.theme : d.theme,
    sites,
  }
}

/**
 * Migration strategy: each step upgrades one schema version.
 * v0 = the early flat popup-only object (no schemaVersion, no per-site data).
 */
export function migrateSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return structuredClone(DEFAULT_SETTINGS)
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0
  let current: Record<string, unknown> = raw
  if (version < 1) {
    current = { ...current, schemaVersion: 1, sites: isRecord(current.sites) ? current.sites : {} }
  }
  // future: if (version < 2) { ... }
  return validateSettings(current)
}

export interface EffectiveSettings {
  host: string
  enabled: boolean
  paused: boolean
  mode: Mode
  profile: ProfileId
  intensity: number
  hasOverride: boolean
  /** true when a filter should actually be applied. */
  active: boolean
}

export function resolveEffective(settings: Settings, host: string): EffectiveSettings {
  const key = normalizeHost(host)
  const site = settings.sites[key]
  const paused = site?.paused === true
  const mode = site?.mode ?? settings.mode
  const profile = site?.profile ?? settings.profile
  const intensity = site?.intensity ?? settings.intensity
  return {
    host: key,
    enabled: settings.enabled,
    paused,
    mode,
    profile,
    intensity,
    hasOverride: !!site && (site.mode !== undefined || site.profile !== undefined || site.intensity !== undefined),
    active: settings.enabled && !paused && profile !== 'normal' && intensity > 0,
  }
}

type Store = {
  get(key: string | string[]): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove?(key: string | string[]): Promise<void>
}

function getStore(): Store | null {
  const c = (globalThis as { chrome?: { storage?: { local?: Store } } }).chrome
  return c?.storage?.local ?? null
}

export async function loadSettings(): Promise<Settings> {
  try {
    const store = getStore()
    if (store) {
      const data = await store.get([STORAGE_KEY, LEGACY_STORAGE_KEY])
      if (data[STORAGE_KEY] !== undefined) return migrateSettings(data[STORAGE_KEY])
      if (data[LEGACY_STORAGE_KEY] !== undefined) return migrateSettings(data[LEGACY_STORAGE_KEY])
      return structuredClone(DEFAULT_SETTINGS)
    }
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? migrateSettings(JSON.parse(saved)) : structuredClone(DEFAULT_SETTINGS)
  } catch {
    return structuredClone(DEFAULT_SETTINGS)
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const clean = validateSettings(settings)
  const store = getStore()
  if (store) await store.set({ [STORAGE_KEY]: clean })
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
}

/** Immutable helpers used by popup and background. */
export function withSiteOverride(s: Settings, host: string, patch: SiteOverride): Settings {
  const key = normalizeHost(host)
  const merged = validateSite({ ...s.sites[key], ...patch })
  const sites = { ...s.sites }
  if (merged) sites[key] = merged
  else delete sites[key]
  return { ...s, sites }
}

export function clearSiteOverride(s: Settings, host: string): Settings {
  const key = normalizeHost(host)
  const sites = { ...s.sites }
  const old = sites[key]
  // keep the pause flag, drop the custom mode/profile/intensity
  if (old?.paused) sites[key] = { paused: true }
  else delete sites[key]
  return { ...s, sites }
}
