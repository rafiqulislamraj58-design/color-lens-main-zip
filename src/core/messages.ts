export type TabMessage =
  | { type: 'CL_GET_STATE' }
  | { type: 'CL_TAB_OFF'; value?: boolean }   // value omitted = toggle

export interface TabState {
  host: string
  applied: boolean
  tabOff: boolean
}

export const RESTRICTED_PROTOCOLS = ['chrome:', 'chrome-extension:', 'chrome-search:', 'chrome-untrusted:', 'devtools:', 'edge:', 'about:', 'view-source:', 'moz-extension:']

export type RestrictedReason = 'browser-page' | 'web-store' | 'file' | null

export function getRestrictedReason(url: string | undefined): RestrictedReason {
  if (!url) return null
  try {
    const u = new URL(url)
    if (RESTRICTED_PROTOCOLS.includes(u.protocol)) return 'browser-page'
    if (u.hostname === 'chromewebstore.google.com') return 'web-store'
    if (u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore')) return 'web-store'
    if (u.protocol === 'file:') return 'file'
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'browser-page'
    return null
  } catch {
    return null
  }
}
