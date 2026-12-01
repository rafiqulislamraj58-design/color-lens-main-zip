# Algorithms

All matrices operate on **linear-light RGB**. The SVG filter uses `color-interpolation-filters="linearRGB"`,
so the browser converts sRGB → linear → matrix → sRGB.

## Simulation (`src/core/simulation`)
| Profile | Method |
|---|---|
| Red-Blind / Green-Blind / Blue-Yellow Blind | Machado et al. 2009, severity 1.0 |
| Red-Weak / Green-Weak / Blue-Yellow Weak | Machado et al. 2009, severity 0.6 (a different matrix from dichromacy) |
| Complete Color Loss | Luminance only (Rec.709 weights), all channels equal |
| Partial Color Loss | 70% blend toward luminance (not Blue Cone Monochromacy) |
| Normal Vision | Identity (filter is not even installed) |

Known limitation: Machado's model is less accurate for tritan types; Brettel–Viénot–Mollon is piecewise and cannot be expressed as one matrix filter.
Tables were checked against the DaltonLens reference values.

## Correction (`src/core/correction`) — assistive, not medical
Daltonization, separate from simulation: `C = I + Shift · (I − Sim)` collapsed to one 3×3 matrix.
Red/green types shift lost red information into G and B; blue-yellow types shift lost blue information into R and G.
Achromatic profiles cannot be daltonized, so they use a luminance-contrast boost (complete) or saturation + contrast boost (partial). These two are heuristics.

## Strength (`src/core/interpolation.ts`)
`M(t) = I + t·(M_full − I)`, `t = strength/100`. 0% = identity (original), 100% = full. Steps of 5%, default 75%.
