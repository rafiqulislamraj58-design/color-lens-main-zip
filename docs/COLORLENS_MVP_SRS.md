# ColorLens — MVP Development Specification

**Product:** ColorLens  
**Tagline:** See Colors. Understand Everyone.  
**Version:** 1.2 — MVP Development Edition  
**Platform:** Google Chrome Extension  
**Manifest:** V3  
**Architecture:** Modular, Client-Side, Privacy-First  
**Technology:** React, TypeScript, Tailwind CSS, Vite, CRXJS

## 1. Product Goal

ColorLens is a lightweight Chrome Extension that helps people with Color Vision Deficiency (CVD) distinguish website colors more easily and allows users to preview how websites may appear under different color vision conditions.

**Core principle:** Complex engineering inside. Effortless simplicity outside.

All processing and settings remain local to the browser. No account, backend, analytics, or tracking is required for the MVP.

## 2. MVP Features — In Scope

1. Enhance Colors (Correction Mode).
2. Simulate Vision (Simulation Mode).
3. Nine selectable profiles, including Normal Vision.
4. Intensity control from 0% to 100%.
5. Minimal popup interface.
6. Light and Dark themes.
7. Pause on Current Site.
8. Automatic per-site settings.
9. Keyboard shortcuts.
10. Local settings storage.
11. Restricted-page detection and friendly messages.
12. Error handling and performance optimization.

## 3. Features Excluded from MVP

The following are intentionally postponed:

- Smart Color Namer.
- Hover color inspector.
- HEX/RGB/HSL tooltip.
- Before/After split-screen.
- Educational dot-plate test.
- WCAG contrast analyzer.
- Palette inspector.
- Accessibility report export.
- Developer dashboard.
- User accounts and backend.

These are not required to complete the first working release.

## 4. Vision Profiles

The MVP will retain the following nine selectable profiles:

| ID | Display name |
|---|---|
| normal | Normal Vision |
| protanopia | Red-Blind |
| protanomaly | Red-Weak |
| deuteranopia | Green-Blind |
| deuteranomaly | Green-Weak |
| tritanopia | Blue-Yellow Blind |
| tritanomaly | Blue-Yellow Weak |
| achromatopsia | Complete Color Loss |
| achromatomaly | Partial Color Loss |

Technical clinical names may appear in secondary information, but the main interface must use understandable labels.

**Scientific requirements:**
- Normal Vision must preserve original colors.
- Protan, Deutan, and Tritan simulation must use appropriate validated transformation methods.
- Dichromacy and anomalous trichromacy must not be treated as identical conditions.
- Achromatopsia requires a separate luminance/grayscale simulation path.
- Achromatomaly must not be mislabeled as Blue Cone Monochromacy.
- Every profile must have documented algorithm behavior and tests.
- Correction and simulation must use separate implementations.

Correction is an assistive color transformation, not a medical treatment or restoration of normal color vision.

## 5. Main User Interface

The popup must remain simple.

### Primary controls

1. Power On/Off.
2. Enhance Colors / Simulate Vision.
3. Vision Profile selector.
4. Strength slider.

### Secondary controls

- Current website name.
- Pause on this site.
- Settings.
- Keyboard shortcut hint.

### UX rules

- Default mode: Enhance Colors.
- Default intensity: 75%.
- Default profile: Normal Vision.
- Use plain-language profile names.
- Show a clear warning/helper label when Simulation Mode is active.
- Never use color alone to indicate active or inactive states.
- Keep advanced configuration outside the main popup.
- Support keyboard navigation and visible focus states.

## 6. Color Engine Architecture

Keep separate modules:

- `core/simulation/`
- `core/correction/`
- `core/matrices/`
- `core/interpolation.ts`

### Simulation

Use suitable published color-vision simulation methods, such as Machado et al. and Brettel–Viénot–Mollon, according to the profile and transformation requirements.

### Correction

Implement a separate Daltonization-based correction pipeline. Do not reuse simulation matrices as correction matrices.

### Intensity

- Minimum: 0%.
- Maximum: 100%.
- Default: 75%.
- Step: 5%.
- 0% must preserve original appearance.
- 100% applies the selected full transformation.
- Intermediate values use a documented interpolation method.

### Rendering

Use an SVG filter or another tested browser-compatible rendering strategy. Do not assume GPU acceleration without measurement.

Maintain one reusable filter instance per page. Update its values instead of repeatedly injecting new filters.

## 7. Performance and Stability Requirements

- No unnecessary page reloads.
- No repeated filter injection.
- No continuous full-page DOM scanning.
- Use efficient updates for slider changes.
- Avoid unnecessary MutationObserver work.
- Support common SPA navigation.
- Handle dynamically added page content.
- Cleanly restore the original page when disabled.
- Prevent duplicate listeners and observers.
- Handle invalid or missing settings safely.
- Avoid breaking page interactions and layout.
- Provide friendly errors for restricted pages.

Performance must be measured on representative websites and ordinary hardware. The target is responsive interaction, not an unverified universal latency guarantee.

## 8. Per-Site Settings

Store site-specific preferences locally.

Examples:
- youtube.com: Enhance Colors, 75%.
- github.com: Simulate Vision, Protanopia, 100%.
- example.com: Paused.

When a user revisits a site, restore its saved settings.

A global default configuration must remain available for websites without an override.

## 9. Keyboard Shortcuts

- `Alt + Shift + C`: Toggle ColorLens.
- `Alt + Shift + S`: Switch between Enhance and Simulate.
- `Alt + Shift + X`: Disable/reset the current tab.

Shortcuts must be registered through the Chrome Commands API and remain customizable through Chrome extension shortcut settings.

## 10. Storage

Use `chrome.storage.local`.

Settings must include:
- Schema version.
- Global enabled state.
- Default mode.
- Default profile.
- Default intensity.
- Per-site overrides.
- Theme preference.

Validate stored values before applying them. Include safe defaults and a migration strategy for future schema changes.

## 11. Privacy and Permissions

Required permissions must be minimal and justified.

- `storage`: Save local preferences.
- `commands`: Register shortcuts.
- `activeTab` and/or justified host access: Apply transformations to the active or configured websites.
- `scripting`: Only if required by the selected injection architecture.

Do not request `<all_urls>` automatically without confirming that the chosen architecture needs it. If broad host access is required for automatic per-site activation, explain its purpose clearly and document the permission for Chrome Web Store review.

No browsing history collection, external network requests, analytics, or tracking.

## 12. Testing Requirements

### Unit tests
- Color matrix calculations.
- Correction transformations.
- Simulation transformations.
- Intensity interpolation.
- Profile validation.
- Settings validation and migration.

### Integration tests
- Popup-to-content-script messaging.
- Filter injection and cleanup.
- Per-site settings restoration.
- Keyboard shortcut behavior.
- Restricted-page handling.

### Browser tests
Test representative websites:
- YouTube.
- GitHub.
- E-commerce websites.
- React/Next.js SPA websites.
- Pages with dynamically loaded content.

Also test:
- Enable/disable repeatedly.
- Switch modes repeatedly.
- Change profiles while enabled.
- Move the intensity slider quickly.
- Restart the browser.
- Open restricted browser pages.

## 13. Definition of Done

The MVP is ready for initial release when:

1. All nine profiles are selectable and their documented behavior is tested.
2. Correction and Simulation are independent.
3. Intensity changes work without page reload.
4. Turning the extension off restores the original page appearance.
5. Pause on this site works reliably.
6. Site settings persist after browser restart.
7. Keyboard shortcuts work.
8. Restricted pages show understandable messages.
9. No duplicate filters or listeners accumulate.
10. Unit, integration, and browser tests pass.
11. No critical console errors occur during normal operation.
12. The popup remains simple and usable on common display sizes.

## 14. Development Principle

Build only the agreed MVP features.

Prioritize:
1. Correct color-engine behavior.
2. Stable browser integration.
3. Smooth performance.
4. Simple user experience.
5. Privacy and reliability.

Do not add future-phase features during MVP development unless they are necessary to make an existing feature work correctly.

**Final principle: Build a small, reliable, genuinely useful ColorLens first. Expand only after the MVP is tested.**