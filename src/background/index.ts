import type { TabMessage, TabState } from '../core/messages'
import { loadSettings, resolveEffective, saveSettings, withSiteOverride } from '../core/settings'

async function activeTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  return tab?.id
}

async function sendToTab(tabId: number, msg: TabMessage): Promise<TabState | null> {
  try {
    return (await chrome.tabs.sendMessage(tabId, msg)) as TabState
  } catch {
    return null // restricted page or no content script yet: ignore quietly
  }
}

async function handle(command: string): Promise<void> {
  const settings = await loadSettings()

  if (command === 'toggle-colorlens') {
    await saveSettings({ ...settings, enabled: !settings.enabled })
    return
  }

  const tabId = await activeTabId()
  if (tabId === undefined) return

  if (command === 'switch-mode') {
    const state = await sendToTab(tabId, { type: 'CL_GET_STATE' })
    const next = (m: string) => (m === 'correction' ? 'simulation' : 'correction') as 'correction' | 'simulation'
    if (state?.host) {
      const eff = resolveEffective(settings, state.host)
      if (eff.hasOverride) {
        await saveSettings(withSiteOverride(settings, state.host, { mode: next(eff.mode) }))
        return
      }
    }
    await saveSettings({ ...settings, mode: next(settings.mode) })
    return
  }

  if (command === 'reset-tab') {
    await sendToTab(tabId, { type: 'CL_TAB_OFF' }) // toggles this tab only
  }
}

chrome.commands.onCommand.addListener(command => {
  handle(command).catch(err => console.warn('[ColorLens] command failed', err))
})
