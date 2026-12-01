import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS, SCHEMA_VERSION, clearSiteOverride, migrateSettings,
  normalizeHost, resolveEffective, validateSettings, withSiteOverride,
} from '../settings'
import { getRestrictedReason } from '../messages'

describe('settings validation', () => {
  it('returns defaults for garbage', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}]) {
      const s = validateSettings(bad)
      expect(s.mode).toBe('correction')
      expect(s.profile).toBe('normal')
      expect(s.intensity).toBe(75)
      expect(s.schemaVersion).toBe(SCHEMA_VERSION)
    }
  })
  it('sanitises invalid fields individually', () => {
    const s = validateSettings({ enabled: 'yes', mode: 'x', profile: 'nope', intensity: 999, theme: 'blue',
      sites: { 'WWW.Example.com': { profile: 'protanopia', intensity: 33, mode: 'zzz' }, 'bad': 5 } })
    expect(s.enabled).toBe(true)
    expect(s.mode).toBe('correction')
    expect(s.profile).toBe('normal')
    expect(s.intensity).toBe(100)
    expect(s.theme).toBe('dark')
    expect(s.sites['example.com']).toEqual({ profile: 'protanopia', intensity: 35 })
    expect(s.sites.bad).toBeUndefined()
  })
})

describe('migration', () => {
  it('migrates the legacy flat v0 object', () => {
    const s = migrateSettings({ enabled: false, mode: 'simulation', profile: 'deuteranomaly', intensity: 60, theme: 'light' })
    expect(s).toMatchObject({ schemaVersion: 1, enabled: false, mode: 'simulation', profile: 'deuteranomaly', intensity: 60, theme: 'light', sites: {} })
  })
  it('keeps v1 data', () => {
    const v1 = { ...DEFAULT_SETTINGS, sites: { 'github.com': { profile: 'protanopia', mode: 'simulation', intensity: 100 } } }
    expect(migrateSettings(v1)).toEqual(v1)
  })
})

describe('per-site resolution', () => {
  const base = { ...DEFAULT_SETTINGS, profile: 'deuteranomaly' as const }
  it('uses global defaults when no override exists', () => {
    const e = resolveEffective(base, 'youtube.com')
    expect(e).toMatchObject({ mode: 'correction', profile: 'deuteranomaly', intensity: 75, active: true, hasOverride: false })
  })
  it('applies site override and www normalisation', () => {
    const s = withSiteOverride(base, 'www.github.com', { mode: 'simulation', profile: 'protanopia', intensity: 100 })
    const e = resolveEffective(s, 'github.com')
    expect(e).toMatchObject({ mode: 'simulation', profile: 'protanopia', intensity: 100, hasOverride: true, active: true })
    expect(resolveEffective(s, 'other.com').profile).toBe('deuteranomaly')
  })
  it('pause disables only that site', () => {
    const s = withSiteOverride(base, 'example.com', { paused: true })
    expect(resolveEffective(s, 'example.com').active).toBe(false)
    expect(resolveEffective(s, 'youtube.com').active).toBe(true)
  })
  it('global off, normal profile and 0% are all inactive', () => {
    expect(resolveEffective({ ...base, enabled: false }, 'a.com').active).toBe(false)
    expect(resolveEffective(DEFAULT_SETTINGS, 'a.com').active).toBe(false)
    expect(resolveEffective({ ...base, intensity: 0 }, 'a.com').active).toBe(false)
  })
  it('clearing an override keeps the pause flag', () => {
    let s = withSiteOverride(base, 'a.com', { paused: true, profile: 'protanopia' })
    s = clearSiteOverride(s, 'a.com')
    expect(s.sites['a.com']).toEqual({ paused: true })
    s = clearSiteOverride(withSiteOverride(base, 'b.com', { profile: 'protanopia' }), 'b.com')
    expect(s.sites['b.com']).toBeUndefined()
  })
  it('normalizeHost', () => expect(normalizeHost(' WWW.Foo.COM ')).toBe('foo.com'))
})

describe('restricted pages', () => {
  it('detects browser, store and file pages', () => {
    expect(getRestrictedReason('chrome://extensions')).toBe('browser-page')
    expect(getRestrictedReason('chrome-extension://abc/x.html')).toBe('browser-page')
    expect(getRestrictedReason('https://chromewebstore.google.com/detail/x')).toBe('web-store')
    expect(getRestrictedReason('file:///C:/a.html')).toBe('file')
    expect(getRestrictedReason('https://github.com')).toBeNull()
    expect(getRestrictedReason(undefined)).toBeNull()
  })
})
