import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowLeft, Check, Eye, EyeOff, Globe, Info, Keyboard, Lock, Moon, Pause, Play, Power,
  RefreshCw, RotateCcw, Settings as SettingsIcon, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Trash2,
} from 'lucide-react'
import './App.css'
import type { Mode, ProfileId, Settings } from './core/types'
import { PROFILES, getProfile } from './core/profiles'
import { INTENSITY_STEP } from './core/interpolation'
import {
  DEFAULT_SETTINGS, STORAGE_KEY, clearSiteOverride, loadSettings, migrateSettings,
  resolveEffective, saveSettings, withSiteOverride,
} from './core/settings'
import { hasChromeTabs, openShortcutSettings, readTab, reloadTab, sendToTab } from './popup/chromeTab'
import type { TabInfo } from './popup/chromeTab'

type Scope = 'site' | 'all'
type View = 'main' | 'settings'

const EMPTY_TAB: TabInfo = { host: '', restricted: null, reachable: false, tabOff: false, needsReload: false }

function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [tab, setTab] = useState<TabInfo>(EMPTY_TAB)
  const [ready, setReady] = useState(false)
  const [scope, setScope] = useState<Scope>('all')
  const [view, setView] = useState<View>('main')
  const [saved, setSaved] = useState(false)
  const latest = useRef(settings)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const scopeInit = useRef(false)

  useEffect(() => {
    let alive = true
    Promise.all([loadSettings(), readTab()]).then(([s, t]) => {
      if (!alive) return
      latest.current = s
      setSettings(s)
      setTab(t)
      setReady(true)
    })
    // stay in sync when a keyboard shortcut changes settings while the popup is open
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[STORAGE_KEY]) {
        const s = migrateSettings(changes[STORAGE_KEY].newValue)
        latest.current = s
        setSettings(s)
      }
    }
    if (hasChromeTabs()) chrome.storage.onChanged.addListener(onChange)
    return () => {
      alive = false
      if (hasChromeTabs()) chrome.storage.onChanged.removeListener(onChange)
    }
  }, [])

  const eff = resolveEffective(settings, tab.host)
  const siteControllable = !!tab.host && !tab.restricted

  useEffect(() => {
    if (ready && !scopeInit.current) {
      scopeInit.current = true
      setScope(siteControllable && eff.hasOverride ? 'site' : 'all')
    }
  }, [ready, siteControllable, eff.hasOverride])

  const commit = useCallback((next: Settings) => {
    latest.current = next
    setSettings(next)
    queue.current = queue.current
      .then(() => saveSettings(next))
      .then(() => {
        setSaved(true)
        window.setTimeout(() => setSaved(false), 1200)
      })
      .catch(() => setSaved(false))
  }, [])

  const patchEffective = (patch: Partial<{ mode: Mode; profile: ProfileId; intensity: number }>) => {
    const s = latest.current
    if (scope === 'site' && siteControllable) {
      const e = resolveEffective(s, tab.host)
      commit(withSiteOverride(s, tab.host, { mode: e.mode, profile: e.profile, intensity: e.intensity, ...patch }))
    } else {
      commit({ ...s, ...patch })
    }
  }

  const togglePause = () => {
    if (!siteControllable) return
    const s = latest.current
    const paused = resolveEffective(s, tab.host).paused
    const sites = { ...s.sites }
    const cur = sites[tab.host] ?? {}
    if (paused) {
      const rest = { ...cur }
      delete rest.paused
      if (Object.keys(rest).length) sites[tab.host] = rest
      else delete sites[tab.host]
      commit({ ...s, sites })
    } else {
      commit(withSiteOverride(s, tab.host, { paused: true }))
    }
  }

  const resumeTab = async () => {
    if (tab.id === undefined) return
    const st = await sendToTab(tab.id, { type: 'CL_TAB_OFF', value: false })
    setTab(t => ({ ...t, tabOff: !!st?.tabOff }))
  }

  const removeSite = (host: string) => {
    const sites = { ...latest.current.sites }
    delete sites[host]
    commit({ ...latest.current, sites })
  }

  const profile = getProfile(eff.profile)
  const isNormalCorrection = eff.profile === 'normal'
  const siteEntries = Object.entries(settings.sites).sort(([a], [b]) => a.localeCompare(b))
  const toggleTheme = () => commit({ ...latest.current, theme: latest.current.theme === 'dark' ? 'light' : 'dark' })

  const header = (
    <header className="topbar">
      <div className="brand">
        <img src="/icons/colorlens.svg" className="brand-logo" alt="" />
        <div>
          <h1>ColorLens</h1>
          <p>See Colors. Understand Everyone.</p>
        </div>
      </div>
      <div className="top-actions">
        <button className="icon-button" aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
          title="Switch theme" onClick={toggleTheme}>
          {settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <button className="icon-button" aria-label="Settings" title="Settings" onClick={() => setView('settings')}>
          <SettingsIcon size={17} />
        </button>
      </div>
    </header>
  )

  if (view === 'settings') {
    return (
      <main className={`popup ${settings.theme}`}>
        <header className="topbar">
          <button className="back-button" onClick={() => setView('main')}><ArrowLeft size={16} /> Back</button>
          <h2 className="view-title">Settings</h2>
        </header>

        <section className="card">
          <h3 className="card-title">Appearance</h3>
          <div className="seg" role="group" aria-label="Theme">
            {(['light', 'dark'] as const).map(t => (
              <button key={t} className={settings.theme === t ? 'on' : ''} aria-pressed={settings.theme === t}
                onClick={() => commit({ ...latest.current, theme: t })}>
                {t === 'light' ? <Sun size={14} /> : <Moon size={14} />} {t === 'light' ? 'Light' : 'Dark'}
                {settings.theme === t && <Check size={13} />}
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h3 className="card-title">Keyboard shortcuts</h3>
          <ul className="shortcuts">
            <li><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd><span>Turn ColorLens on/off</span></li>
            <li><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd><span>Enhance ↔ Simulate</span></li>
            <li><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd><span>Disable in this tab</span></li>
          </ul>
          <button className="link-button" onClick={openShortcutSettings}><Keyboard size={14} /> Customize shortcuts in Chrome</button>
        </section>

        <section className="card">
          <h3 className="card-title">Saved websites <span className="count">{siteEntries.length}</span></h3>
          {siteEntries.length === 0 ? (
            <p className="muted">No site-specific settings yet. Choose “This site” on the main screen to save one.</p>
          ) : (
            <ul className="site-list">
              {siteEntries.map(([host, o]) => (
                <li key={host}>
                  <div>
                    <strong>{host}</strong>
                    <span>
                      {o.paused ? 'Paused' : `${o.mode === 'simulation' ? 'Simulate' : 'Enhance'} · ${getProfile(o.profile ?? settings.profile).label} · ${o.intensity ?? settings.intensity}%`}
                    </span>
                  </div>
                  <button className="icon-button small" aria-label={`Remove settings for ${host}`} onClick={() => removeSite(host)}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button className="reset-button wide" onClick={() => commit({ ...DEFAULT_SETTINGS, theme: settings.theme })}>
          <RotateCcw size={14} /> Reset all settings
        </button>
        <div className="bottom-note"><ShieldCheck size={13} /> Everything stays on this device. No account. No tracking.</div>
      </main>
    )
  }

  return (
    <main className={`popup ${settings.theme}`}>
      {header}

      {tab.restricted ? (
        <section className="banner info" role="status">
          <Lock size={18} />
          <div>
            <strong>ColorLens can’t change this page</strong>
            <span>
              {tab.restricted === 'web-store' && 'Chrome does not allow extensions to modify the Chrome Web Store.'}
              {tab.restricted === 'browser-page' && 'Chrome keeps its own pages (like chrome:// and new tab) off-limits to extensions.'}
              {tab.restricted === 'file' && 'To use ColorLens on local files, enable “Allow access to file URLs” in the extension details.'}
              {' '}Open a regular website to try it.
            </span>
          </div>
        </section>
      ) : tab.needsReload ? (
        <section className="banner warn" role="status">
          <RefreshCw size={18} />
          <div>
            <strong>Reload this page to start</strong>
            <span>This tab was open before ColorLens was installed or updated.</span>
            <button className="link-button" onClick={() => reloadTab(tab.id)}><RefreshCw size={13} /> Reload page</button>
          </div>
        </section>
      ) : (
        <section className="site-row">
          <div className="site-name" title={tab.host}>
            <Globe size={15} />
            <span>{tab.host || 'This website'}</span>
          </div>
          <button className={`pause-btn ${eff.paused ? 'is-paused' : ''}`} onClick={togglePause} aria-pressed={eff.paused}
            title="Pause ColorLens on this site only">
            {eff.paused ? <><Play size={13} /> Resume on this site</> : <><Pause size={13} /> Pause on this site</>}
          </button>
        </section>
      )}

      {tab.tabOff && (
        <section className="banner info" role="status">
          <EyeOff size={18} />
          <div>
            <strong>Turned off in this tab</strong>
            <span>You pressed Alt+Shift+X. Reloading the page also restores it.</span>
            <button className="link-button" onClick={resumeTab}><Play size={13} /> Resume in this tab</button>
          </div>
        </section>
      )}

      <section className={`status-card ${settings.enabled ? 'is-on' : 'is-off'}`}>
        <div className="status-copy">
          <span className="eyebrow">
            {settings.enabled ? <Check size={13} /> : <Pause size={13} />}
            {settings.enabled ? 'ON' : 'OFF'}
          </span>
          <strong>{settings.enabled ? (eff.paused ? 'Paused on this site' : 'ColorLens is active') : 'ColorLens is off'}</strong>
          <span className="status-sub">
            {!settings.enabled ? 'Turn on to apply your settings'
              : eff.paused ? 'Resume to apply it on this site again'
              : isNormalCorrection ? 'Pick a vision profile below to begin'
              : eff.mode === 'simulation' ? 'Previewing how others may see this page'
              : 'Enhancing colors for you'}
          </span>
        </div>
        <button className={`power-button ${settings.enabled ? 'active' : ''}`} role="switch" aria-checked={settings.enabled}
          aria-label="ColorLens power" onClick={() => commit({ ...latest.current, enabled: !latest.current.enabled })}>
          <Power size={22} strokeWidth={2.3} />
        </button>
      </section>

      <section className="section">
        <div className="section-heading">
          <span className="section-icon"><SlidersHorizontal size={15} /></span>
          <div><h2>Mode</h2><p>Choose how colors are processed</p></div>
        </div>
        <div className="mode-grid" role="radiogroup" aria-label="Mode">
          <button role="radio" aria-checked={eff.mode === 'correction'} className={`mode-card ${eff.mode === 'correction' ? 'selected' : ''}`}
            onClick={() => patchEffective({ mode: 'correction' })}>
            <span className="mode-art correction-art"><Eye size={22} /></span>
            <span className="mode-title">Enhance Colors</span>
            <span className="mode-description">Make colors easier to tell apart</span>
            {eff.mode === 'correction' && <span className="selected-check"><Check size={12} /></span>}
          </button>
          <button role="radio" aria-checked={eff.mode === 'simulation'} className={`mode-card ${eff.mode === 'simulation' ? 'selected' : ''}`}
            onClick={() => patchEffective({ mode: 'simulation' })}>
            <span className="mode-art simulation-art"><EyeOff size={22} /></span>
            <span className="mode-title">Simulate Vision</span>
            <span className="mode-description">See it like someone with CVD</span>
            {eff.mode === 'simulation' && <span className="selected-check"><Check size={12} /></span>}
          </button>
        </div>
        {eff.mode === 'simulation' && (
          <div className="notice" role="status">
            <Info size={15} />
            <span><b>Simulation active.</b> Colors on this page are changed to preview another person’s vision. It is an approximation, not a diagnosis.</span>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <span className="section-icon"><Eye size={15} /></span>
          <div><h2>Vision profile</h2><p>{profile.hint}</p></div>
        </div>
        <label className="select-wrap">
          <span className="sr-only">Vision profile</span>
          <select value={eff.profile} onChange={e => patchEffective({ profile: e.target.value as ProfileId })}>
            {PROFILES.map(p => (
              <option key={p.id} value={p.id}>{p.label}{p.id === 'normal' ? '' : ` — ${p.clinical}`}</option>
            ))}
          </select>
          <span className="select-chevron" aria-hidden="true">⌄</span>
        </label>
      </section>

      <section className="section last">
        <div className="intensity-heading">
          <div className="section-heading compact">
            <span className="section-icon"><Sparkles size={15} /></span>
            <div><h2>Strength</h2><p>0% = original · 100% = full effect</p></div>
          </div>
          <strong className="intensity-value" aria-live="polite">{eff.intensity}%</strong>
        </div>
        <input className="intensity-slider" type="range" min={0} max={100} step={INTENSITY_STEP} value={eff.intensity}
          onChange={e => patchEffective({ intensity: Number(e.target.value) })}
          style={{ '--range-progress': `${eff.intensity}%` } as CSSProperties}
          aria-label="Strength" aria-valuetext={`${eff.intensity} percent`} />
        <div className="range-labels"><span>Original</span><span>Full strength</span></div>
      </section>

      {siteControllable && (
        <section className="scope-row">
          <span id="scope-label">Save these choices for</span>
          <div className="seg small" role="group" aria-labelledby="scope-label">
            <button className={scope === 'site' ? 'on' : ''} aria-pressed={scope === 'site'} onClick={() => setScope('site')}>
              {scope === 'site' && <Check size={12} />} This site
            </button>
            <button className={scope === 'all' ? 'on' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>
              {scope === 'all' && <Check size={12} />} All sites
            </button>
          </div>
          {eff.hasOverride && (
            <button className="link-button" onClick={() => { commit(clearSiteOverride(latest.current, tab.host)); setScope('all') }}>
              <RotateCcw size={12} /> Use defaults on {tab.host}
            </button>
          )}
        </section>
      )}

      <footer className="footer">
        <div className="hint"><Keyboard size={13} /> <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> toggles</div>
        <div className="save-state" aria-live="polite"><span className="save-dot" />{saved ? 'Saved' : 'On device only'}</div>
      </footer>

      {!ready && <div className="loading-overlay">Loading your preferences…</div>}
    </main>
  )
}

export default App
