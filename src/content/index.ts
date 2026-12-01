import type { Settings } from '../core/types'
import type { TabMessage, TabState } from '../core/messages'
import { DEFAULT_SETTINGS, STORAGE_KEY, loadSettings, migrateSettings, normalizeHost, resolveEffective } from '../core/settings'
import { computeFilterValues } from '../core/engine'
import { applyFilter, isFilterApplied, removeFilter } from './filter'

const host = normalizeHost(location.hostname)
let settings: Settings = structuredClone(DEFAULT_SETTINGS)
let tabOff = false
let frame = 0

function render(): void {
  frame = 0
  try {
    const eff = resolveEffective(settings, host)
    if (tabOff || !eff.active) {
      removeFilter()
      return
    }
    applyFilter(computeFilterValues(eff.mode, eff.profile, eff.intensity))
  } catch (err) {
    console.warn('[ColorLens] render failed', err)
    removeFilter()
  }
}

// Coalesce rapid updates (e.g. slider dragging) into one render per frame.
function scheduleRender(): void {
  if (frame) return
  frame = requestAnimationFrame(render)
}

function alive(): boolean {
  try { return !!chrome.runtime?.id } catch { return false }
}

function init(): void {
  if (!alive()) return
  loadSettings().then(s => {
    settings = s
    render()
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !alive()) return
    if (changes[STORAGE_KEY]) {
      settings = migrateSettings(changes[STORAGE_KEY].newValue)
      scheduleRender()
    }
  })

  chrome.runtime.onMessage.addListener((msg: TabMessage, _sender, sendResponse) => {
    if (msg?.type === 'CL_GET_STATE') {
      const state: TabState = { host, applied: isFilterApplied(), tabOff }
      sendResponse(state)
    } else if (msg?.type === 'CL_TAB_OFF') {
      tabOff = msg.value ?? !tabOff
      render()
      const state: TabState = { host, applied: isFilterApplied(), tabOff }
      sendResponse(state)
    }
    return false
  })
}

// Guard against double-injection in the same document (prevents duplicate listeners).
const GUARD = '__colorlensLoaded__'
const w = window as unknown as Record<string, unknown>
if (!w[GUARD]) {
  w[GUARD] = true
  init()
}
