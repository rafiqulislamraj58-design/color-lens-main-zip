# ColorLens — See Colors. Understand Everyone.

Chrome Extension (Manifest V3) that helps people with Color Vision Deficiency (CVD) tell colors apart,
and previews how a page looks under 8 CVD profiles. Fully local: no account, no backend, no analytics.

## Install (developer mode)

```bash
npm install
npm run build        # type-checks, then builds into dist/
npm test             # unit tests (27)
```

1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. **Load unpacked** → choose the **`dist`** folder (not the project folder)
4. Open any website (`https://...`), click the ColorLens icon, pick a **Vision profile**.
   Note: the default profile is *Normal Vision*, which intentionally changes nothing.
5. After every rebuild press the reload icon on the extension card, then refresh the website.

## What each part does

| Part | File | Job |
|---|---|---|
| Popup UI | `src/App.tsx` | Controls, per-site saving, settings screen |
| Content script | `src/content/` | Applies ONE SVG filter to the page, updates its values, removes it cleanly |
| Background worker | `src/background/` | Keyboard shortcuts (Chrome Commands API) |
| Color engine | `src/core/` | Simulation, correction, interpolation, settings, validation, migration |

Settings are stored in `chrome.storage.local`; the content script reacts to storage changes, so slider
moves apply instantly without reloading the page.

## Keyboard shortcuts (customizable at `chrome://extensions/shortcuts`)

- `Alt+Shift+C` toggle ColorLens · `Alt+Shift+S` Enhance ↔ Simulate · `Alt+Shift+X` disable in this tab (press again to resume)

## Permissions

- `storage` — save preferences locally.
- `activeTab` — read the current tab's address when the popup or a shortcut is used.
- Content script on `http(s)://*/*` — required so saved per-site settings apply automatically on page load
  (`document_start`, no flash). It reads only the hostname and applies a local filter; it makes no network requests.

## Color engine

See `docs/ALGORITHMS.md`.  Restricted pages (`chrome://`, Chrome Web Store, `file://`) show a friendly message.
