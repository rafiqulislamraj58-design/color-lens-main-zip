import type { TabMessage, TabState } from '../core/messages'
import { getRestrictedReason } from '../core/messages'
import type { RestrictedReason } from '../core/messages'
import { normalizeHost } from '../core/settings'

export interface TabInfo {
  id?: number
  url?: string
  host: string
  restricted: RestrictedReason
  /** page can be controlled (http/https and content script answered) */
  reachable: boolean
  tabOff: boolean
  /** http(s) page but content script is missing: page was open before install/update */
  needsReload: boolean
}

export const hasChromeTabs = (): boolean =>
  typeof chrome !== 'undefined' && !!chrome.tabs && !!chrome.runtime?.id

export async function readTab(): Promise<TabInfo> {
  if (!hasChromeTabs()) {
    // plain browser preview (vite dev)
    return { url: 'https://example.com', host: 'example.com', restricted: null, reachable: true, tabOff: false, needsReload: false }
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const url = tab?.url
  // With only activeTab, Chrome hides the address of its own pages, so a missing URL means a restricted page.
  const restricted = url ? getRestrictedReason(url) : 'browser-page'
  let host = ''
  try { host = url ? normalizeHost(new URL(url).hostname) : '' } catch { host = '' }
  if (restricted || !tab?.id) {
    return { id: tab?.id, url, host: restricted ? '' : host, restricted, reachable: false, tabOff: false, needsReload: false }
  }
  const state = await sendToTab(tab.id, { type: 'CL_GET_STATE' })
  return {
    id: tab.id, url, host: state?.host || host, restricted: null,
    reachable: !!state, tabOff: !!state?.tabOff, needsReload: !state,
  }
}

export async function sendToTab(tabId: number, msg: TabMessage): Promise<TabState | null> {
  try { return (await chrome.tabs.sendMessage(tabId, msg)) as TabState } catch { return null }
}

export function openShortcutSettings(): void {
  if (hasChromeTabs()) chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
}

export function reloadTab(id?: number): void {
  if (hasChromeTabs() && id !== undefined) chrome.tabs.reload(id)
}
