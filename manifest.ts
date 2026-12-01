import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'ColorLens',
  version: '1.1.0',
  description: 'See Colors. Understand Everyone. Privacy-first color accessibility tools.',
  action: {
    default_popup: 'index.html',
    default_title: 'ColorLens',
    default_icon: {
      '16': 'icons/icon16.png',
      '32': 'icons/icon32.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
  },
  icons: {
    '16': 'icons/icon16.png',
    '32': 'icons/icon32.png',
    '48': 'icons/icon48.png',
    '128': 'icons/icon128.png',
  },
  // storage: local preferences. activeTab: read the current tab's address when the popup or a shortcut is used.
  // commands: keyboard shortcuts.
  permissions: ['storage', 'activeTab'],
  // Automatic per-site restore needs a content script on every page (document_start avoids a color flash).
  // It only reads the hostname and applies a local CSS/SVG filter. No network requests, no page data collected.
  content_scripts: [
    {
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/index.ts'],
      run_at: 'document_start',
    },
  ],
  background: { service_worker: 'src/background/index.ts', type: 'module' },
  commands: {
    'toggle-colorlens': {
      suggested_key: { default: 'Alt+Shift+C' },
      description: 'Toggle ColorLens on/off',
    },
    'switch-mode': {
      suggested_key: { default: 'Alt+Shift+S' },
      description: 'Switch between Enhance Colors and Simulate Vision',
    },
    'reset-tab': {
      suggested_key: { default: 'Alt+Shift+X' },
      description: 'Disable / reset ColorLens in the current tab',
    },
  },
});
