# UI/UX rebuild—implementation plan

**Status:** UI rebuild, content layer, coaching pivot and Spec Engine all complete.
**Branch:** `feat/ui-updates`
**Date:** 2026-11-15

Design direction approved: **dark-first with a true dual theme**, and a **configurator hero + BOM project rows** as the signature interaction.

Design tokens are adapted from `docs/project-references/aps-configurator-inventor`—specifically `WebApplication/ClientApp/src/components/ui/tokens.css`, a hand-vendored flattening of Autodesk HIG's `lightGrayMediumDensityTheme`.

---

## 1. Why this direction

Suko architects 3D product configurators, Revit add-ins, and APS integrations. A conventional consultant portfolio describes that work; this one demonstrates it. The project list *is* a configurator—visitors set parameters, the result set reconfigures. The medium carries the message.

The reference project supplies the visual grammar to make that credible: Autodesk APS blue as the single accent, 2px radii, 8/12/16/24 spacing, and spread-only interaction halos. The result reads as a precision engineering tool rather than a marketing page, which is the correct register for this audience.

---

## 2. Audit of current state

Verified against the working tree. Build currently succeeds (291 kB JS / 34 kB CSS gzip 89.88 / 5.95).

| # | Severity | Issue | Evidence |
|---|---|---|---|
| 1 | Blocker | **The entire design system is dead code.** `tailwind.config.js` is Tailwind v3 syntax; the project runs Tailwind v4, which ignores it. There is no `@config` or `@theme` anywhere. The custom type scale, spacing scale, and `primary`/`secondary` tokens never reach the browser. | `source/tailwind.config.js`; `source/src/styles/globals.css:1` |
| 2 | Blocker | **Light mode does not exist.** `useTheme` toggles `.dark` on `<html>`, but every surface is hardcoded (`bg-slate-950`, `text-slate-100`) and there is not one `dark:` variant in the codebase. The toggle is a no-op. | `source/src/hooks/useTheme.ts`; `source/src/App.tsx:16` |
| 3 | Blocker | **Deploy path is wrong.** `base: '/github.io/'` and `basename="/github.io"` versus `cname: suko.dev`. On a custom apex domain the site serves from root, so every asset 404s. | `source/vite.config.js:7`; `source/src/App.tsx:14`; `.github/workflows/deploy.yml:36` |
| 4 | High | **Dead duplicate entrypoints.** `App.jsx`, `main.jsx`, `index.css`, `App.css` are leftover Vite template files carrying an unrelated purple `#aa3bff` theme. `index.css` is the only consumer of `public/icons.svg`. | `source/src/` |
| 5 | High | **Contrast failure.** `.btn-ghost` renders `#1E40AF` on `#020617` at **2.31:1**. Fails WCAG AA by a wide margin. | `source/src/styles/globals.css` (`.btn-ghost`); `Button.tsx` ghost variant |
| 6 | Medium | **Emoji used as icons**—`☀️ 🌙 ✕ ☰` in the nav, `✓` as list bullets throughout. | `Navigation.tsx:47,55`; `Portfolio.tsx:60`; `Services.tsx:35` |
| 7 | Medium | **framer-motion is installed and never imported.** Zero animation ships; the dependency is pure bundle cost. | `source/package.json:14` |
| 8 | Medium | **No SEO or social metadata.** Title is literally `source`. No description, canonical, OG, or `theme-color`. | `source/index.html:6` |
| 9 | Medium | **Hover causes layout shift.** `Card` uses `hover:-translate-y-1`. | `source/src/components/Card.tsx:17` |
| 10 | Low | Fonts declared but never loaded. `Inter` and `Fira Code` are named in config with no `@font-face`, no link, no preload—so the site renders in `system-ui`. | `tailwind.config.js`; `globals.css` |
| 11 | Low | No skip link, no landmark roles, no visible `focus-visible` styling. | `App.tsx` |

Content quality is not a problem. The case studies (Amazon EV chargers, SPX Flow CPQ, Autodesk engagements) are specific and outcome-led. They are let down by generic stacked-card presentation.

---

## 3. Token system

### 3.1 Approach

Delete `tailwind.config.js`. Define everything in `globals.css` using Tailwind v4's `@theme inline`, with raw values swapped under a `.dark` selector. `@theme inline` makes generated utilities reference the variable rather than inlining its value, which is what makes a single class like `bg-panel` resolve correctly in both themes—no `dark:` prefix on every element.

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme inline {
  --color-canvas:      var(--canvas);
  --color-panel:       var(--panel);
  --color-panel-alt:   var(--panel-alt);
  --color-ink:         var(--ink);
  --color-ink-muted:   var(--ink-muted);
  --color-icon:        var(--icon);
  --color-accent:      var(--accent);
  --color-accent-ink:  var(--accent-ink);
  --color-on-accent:   var(--on-accent);
  --color-rule:        var(--rule);
  --color-rule-strong: var(--rule-strong);
  /* … */
}

:root  { --canvas:#f5f5f5; --panel:#ffffff; /* … */ }
.dark  { --canvas:#0b0f14; --panel:#121820; /* … */ }
```

### 3.2 Palette—all ratios computed, not estimated

Verification script: `scripts/check-contrast.mjs` (to be committed, see §8).

**Light mode**—a faithful port of the reference.

| Semantic | Value | Source | Contrast |
|---|---|---|---|
| `canvas` | `#f5f5f5` | `--ui-surface-200` |—|
| `panel` | `#ffffff` | `--ui-surface` |—|
| `panel-alt` | `#eeeeee` | `drawingsContainer.css:91` |—|
| `ink` | `#3c3c3c` | `--ui-text` | 11.03 on panel ✓ AAA |
| `ink-muted` | `#6b6b6b` | derived from `rgba(60,60,60,.7)` | 5.33 on panel ✓ AA |
| `icon` | `#808080` | `--ui-icon` | 3.95—non-text only |
| `accent` | `#0696d7` | `--ui-accent` | 3.31—**fills and rules only, never small text** |
| `accent-ink` | `#006eaf` | `projectAccountSwitcher.css:109` | 5.46 on panel ✓ AA |
| `rule` | `rgba(128,128,128,.2)` | `--ui-border-light` | decorative only |
| `rule-strong` | `#767676` |—| 3:1 vs white, for input boundaries |

**Dark mode**—derived, since the reference has none.

| Semantic | Value | Contrast on `panel` |
|---|---|---|
| `canvas` | `#0b0f14` |—|
| `panel` | `#121820` |—|
| `panel-alt` | `#1a222c` |—|
| `ink` | `#e8edf2` | 15.14 ✓ AAA |
| `ink-muted` | `#9aa7b4` | 7.27 ✓ AAA |
| `icon` | `#8b98a5` | 6.06 ✓ AA |
| `accent` | `#0696d7` | 5.40 ✓ AA—usable as text here |
| `accent-ink` | `#38abdf` (from `progressBar.css:43`) | 6.85 ✓ AA |

**Primary button.** The reference's own primary button—white on `#0696d7`—measures **3.31:1 and fails AA**. Do not copy it. Instead:

- Light: fill `#006eaf`, label `#ffffff` → **5.46 ✓**. Hover `#005b91` → 7.23 ✓.
- Dark: fill `#0696d7`, label `#0b0f14` → **5.81 ✓**. Hover `#38abdf` → 7.38 ✓.

The dark-mode treatment—bright accent fill with a near-black label—reads as an illuminated instrument control and suits the concept better than white-on-blue anyway.

**Semantic colors.** The reference's raw values are only safe as fills and icons; as text they fail badly in light mode (`#87b340` success = 2.46, `#FAA21B` warning = 2.05). Split them:

| Role | Light fill | Light text | Dark (both) |
|---|---|---|---|
| success | `#87b340` | `#4f6e24` (5.37 ✓) | `#87b340` (7.26 ✓) |
| warning | `#FAA21B` | `#8a5600` (5.65 ✓) | `#FAA21B` (8.71 ✓) |
| error | `#ec4a41` | `#c0261d` (5.45 ✓) | `#f4756d` (5.81 ✓—raw `#ec4a41` is 4.29 and fails) |

**Categorical palette.** The 15-colour avatar ramp from `ui/avatar.js:23-25` is adopted wholesale for technology tags and any future charts. All fifteen are dark enough to carry white text.

### 3.3 Shape, spacing, motion

Taken from the reference unchanged—these are what make it read as an engineering tool.

- **Radii:** `2px` default (buttons, chips, inputs), `4px` on large surfaces (modals, panels), `9999px` only for avatars. No large radii anywhere.
- **Spacing:** `8 / 12 / 16 / 24` as the primary scale, extended with `32 / 48 / 64 / 96` for page sections.
- **Halos**—the signature move. Interaction state is a spread-only `box-shadow` at zero blur, so nothing ever shifts:
  - hover `0 0 0 2px rgba(128,128,128,.15)`
  - press `0 0 0 4px rgba(128,128,128,.25)`
  - focus `0 0 0 2px rgba(6,150,215,.35)` plus a `2px` solid accent ring for `:focus-visible`
  This replaces `Card`'s current `hover:-translate-y-1`.
- **Easing:** `--ease-standard: cubic-bezier(.4,0,.2,1)`; `300ms` for surfaces, `100ms` for input feedback (the reference deliberately runs typing feedback faster).
- **Elevation:** the downward-only nav shadow `0 4px 4px -4px rgba(0,0,0,.25)` is worth keeping verbatim.
- **Z-index scale:** replace the reference's ad-hoc `1001/9996/9998/9999/10001` with a clean `10 / 20 / 30 / 40 / 50`.

### 3.4 Typography

Artifakt Element is licensed to Autodesk and loaded from `fonts.autodesk.com`. It cannot be used on a personal site. Substitutes:

- **Inter** (400/500/600/700)—UI and body. Closest free neo-grotesk to Artifakt's proportions.
- **JetBrains Mono** (400/500)—spec labels, parameter values, technical annotations. The configurator metaphor needs a mono face and the reference has none, so this is the one deliberate addition.

Self-hosted via `@fontsource-variable/inter` and `@fontsource/jetbrains-mono` so Vite fingerprints and bundles them—no third-party CDN round-trip, no privacy exposure, and `font-display: swap` stays under our control.

Ramp: the reference's 14px base is too small for a marketing page. Scale to a 16px/26px base while preserving its character, and keep the authentic `11px` uppercase micro-label with tracking for the spec chrome.

| Role | Size / line | Weight | Face |
|---|---|---|---|
| Display | `clamp(2.5rem, 6vw, 4rem)` / 1.05 | 700 | Inter |
| H2 | `clamp(1.75rem, 3.5vw, 2.5rem)` / 1.15 | 700 | Inter |
| H3 | `1.375rem` / 1.3 | 600 | Inter |
| Body | `1rem` / 1.625 | 400 | Inter |
| Small | `0.875rem` / 1.5 | 400 | Inter |
| Spec label | `0.6875rem` / 1.45, `0.08em` tracking, uppercase | 500 | JetBrains Mono |
| Spec value | `0.8125rem` / 1.45 | 500 | JetBrains Mono |

---

## 4. Signature concept

### 4.1 Configurator hero

A 296px parameter panel—the reference's exact sidebar width—paired with a live result list.

- Facets: **Industry**, **Platform**, **Engagement type**. Derived from `projects.json`, which needs new fields (§5).
- Selection state lives in URL `searchParams`, so any configuration is a shareable link. This is a product-thinking signal as much as a technical one.
- The result list animates with framer-motion `layout`; the count renders as a live readout (`3 of 5 configurations`).
- Empty state is a real designed state, not a bare string.
- The panel collapses to a sheet below `768px`, triggered by a filter button showing the active-facet count.
- Fully keyboard operable; each facet group is a `fieldset` with a `legend`.

### 4.2 BOM project rows

`Portfolio` moves from stacked cards to bill-of-materials rows.

- Collapsed: title, client, impact metric, technology chips.
- Expanded: Challenge / Solution / Outcome / Highlights rendered as a spec table with mono labels.
- A `button` with `aria-expanded` and `aria-controls` driving a framer-motion height transition—not `<details>`, because we need the motion and the styling control.
- Media, where present, gets the reference's 8px mat treatment (`#D9D9D9` light, `#1f2937` dark)—the device that separates viewer content from app chrome.

### 4.3 Details worth stealing verbatim

- **Zero-height bold ghost** (`ui/tabs.css`)—`::before { content: attr(data-label); font-weight:700; height:0; visibility:hidden }` reserves the bold width so active tabs never reflow. Applies to nav and any tab set.
- **Animated underline halo** (`ui/input.css`)—a separate element animating `height: 0 → 4px` in 100ms, grey on hover, accent at 25% on focus. Richer than a border-color swap.
- **Progress comet** (`progressBar.css`)—a 200px gradient sliding across a 4px track. Reused as the route-transition indicator.
- **SVG mask recolouring** (`forgePdfView.css`)—recolour an icon on hover with `mask-image` and `background-color`, no second asset.

---

## 5. Work breakdown

### Phase 0—Cleanup and correctness
- [x] Delete `App.jsx`, `main.jsx`, `index.css`, `App.css`, `assets/react.svg`, `assets/vite.svg`
- [x] Set `base: '/'` in `vite.config.js` and `basename="/"` in `App.tsx` (CNAME is `suko.dev`)
- [x] Delete `tailwind.config.js`
- [x] Write real `index.html` head: title, description, canonical, OG + Twitter cards, `theme-color` per scheme, font preload
- [x] Add `public/CNAME` so the custom domain survives a `peaceiris` redeploy
- [x] Verify: `npm run build`, confirm asset URLs are root-relative

### Phase 1—Token foundation
- [x] Rewrite `globals.css` with `@theme inline`, `@custom-variant dark`, and the `:root` / `.dark` raw-value blocks from §3.2
- [x] Install and wire `@fontsource-variable/inter`, `@fontsource/jetbrains-mono`
- [x] Add halo, easing, radius, z-index, and spacing tokens
- [x] Rewrite `useTheme`—read `prefers-color-scheme` as the initial value instead of forcing dark, apply the class pre-paint to stop the flash, listen for OS changes, persist only an explicit user override
- [x] Verify: both themes render; run the contrast script

### Phase 2—Primitives
- [x] `Icon.tsx` + a local sprite on the reference's two-size system (16 inline, 24 action), Lucide paths. Removes every emoji.
- [x] `Button.tsx`—rebuild on tokens; fix the ghost-variant contrast failure; add `cursor-pointer`, halos, `:focus-visible`, a loading state that disables
- [x] `Panel.tsx` (replaces `Card`)—levels 100/200, halo hover, no transform
- [x] `Chip.tsx` (replaces `SkillBadge`)—categorical palette, 2px radius
- [x] `SpecRow.tsx`—the mono label/value pair used across every page
- [x] `Tabs.tsx`—underline tabs with the bold-ghost trick
- [x] `Field.tsx`—input with the animated underline halo, label, error text, `aria-describedby`

### Phase 3—Shell
- [x] `Navigation`—56px bar, downward-only shadow, real SVG icons, bold-ghost active state, accessible mobile disclosure with Escape, outside-click close and focus return (a disclosure, not a modal, so no focus trap)
- [x] Skip-to-content link
- [x] `Footer` on tokens
- [x] Landmarks (`header` / `nav` / `main` / `footer`), route-change focus management and a live-region announcement

### Phase 4—Signature (the differentiator)
- [x] Extend `projects.json` with `industry`, `platform`, `engagementType`, `metric: {value, unit, label}`
- [x] `ParameterPanel.tsx`—296px, facet groups, counts, reset, URL sync
- [x] `useConfigurator.ts`—facet state in `searchParams`
- [x] `ResultList.tsx`—layout-animated, live count, designed empty state
- [x] `BomRow.tsx`—collapsed/expanded spec view
- [x] Rebuild `Home` hero and `Portfolio` around these

### Phase 5—Remaining pages
- [x] `Resume`—timeline on spec rows, print stylesheet, "Print or save as PDF" (no PDF asset exists to link)
- [x] `Services`—tier panels, accessible FAQ disclosures
- [x] `Contact`—rebuild on `Field`, inline validation, real error states; submits by composing a `mailto:` (no backend yet), with honest status text. Honeypot dropped: pointless without a backend
- [x] Impact metrics as instrument readouts (mono, unit-separated). Counter animation deliberately dropped: static readouts avoid needless motion

### Phase 6—Motion
- [x] `MotionConfig reducedMotion="user"` at the root plus the global CSS reduced-motion rule; no animation bypasses it
- [x] `Reveal` (useInView + CSS transitions) on three below-the-fold Home blocks only, so a failed animation chunk can never hide content
- [x] Route progress comet, replayed per navigation
- [x] Blueprint grid background, static under reduced motion

### Phase 7—Verification (see §8)

---

## 6. Risks

| Risk | Mitigation |
|---|---|
| Tailwind v4 `@theme inline` behaves differently than expected | Phase 1 ships a throwaway probe page first; confirm a single `bg-panel` resolves in both themes before building on it |
| Configurator is over-engineered for five projects | Facets are generated from data—with fewer than three projects in a facet it collapses to a simple list. Degradation is designed in, not an afterthought |
| framer-motion adds bundle weight | Import only `motion`, `AnimatePresence`, `useInView`, `useReducedMotion`. Measure before and after; budget 120 kB gzip total |
| Self-hosted fonts increase first load | Variable Inter subset to `latin`, preload one weight, `font-display: swap` |
| Dark palette is invented rather than sourced | Already verified numerically; every value in §3.2 has a measured ratio |

---

## 7. Out of scope

Blog or CMS; i18n; analytics; a real contact-form backend (the form will validate and compose a `mailto:` until a backend is chosen); embedding a live APS viewer (licensing and key management—revisit separately).

---

## 8. Definition of done

No phase is marked complete without evidence.

- [x] `npm run build` clean; `npm run lint` clean
- [x] `scripts/check-contrast.mjs` committed and passing—every token pair at 4.5:1 for text, 3:1 for non-text UI
- [x] Playwright screenshots at 375 / 768 / 1024 / 1440 in both themes, attached to the review section
- [x] Keyboard-only pass: every route reachable and operable, focus always visible, no traps
- [x] `prefers-reduced-motion: reduce` verified via emulation—all animation suppressed
- [x] Zero emoji in rendered output (grep-verified)
- [x] No horizontal scroll at 375px
- [x] Bundle budget: ≤ 120 kB gzip JS, ≤ 15 kB gzip CSS (measured on the initial load; see review)
- [x] Before/after screenshots diffed against `main`

---

## 9. Review

**Outcome:** all eight phases shipped on `feat/ui-updates`. Nothing is committed beyond the plan commit; the working tree holds the implementation.

### Evidence

| Check | Result |
|---|---|
| `npm run typecheck` | clean (first time the project has had a typecheck: added `tsconfig.json`) |
| `npm run lint` | 0 warnings (was 4) |
| `npm run check:contrast` | all 54 token pairs pass, both themes |
| `npm run build` | clean |
| Initial JS | 112.9 kB gzip (budget 120). A further 33 kB of animation features loads asynchronously after first paint, so total transfer is about 146 kB |
| CSS | 7.4 kB gzip (budget 15) |
| Screenshot matrix | 5 routes × 4 widths (375/768/1024/1440) × 2 themes = 40 captures; no horizontal scroll, no emoji or symbol glyphs, no content stuck hidden |
| Keyboard-only | every route walked by Tab; every stop shows a focus indicator; focus is never trapped |
| Reduced motion | emulated: comet, transitions and smooth scroll all collapse; nothing stays hidden |
| Console | zero errors or warnings across all runs |
| Before/after vs `main` | on `main` the light and dark themes computed an identical body background (toggle was a no-op) and `Inter` computed as the font but was never loaded; on this branch both are fixed |

### What changed against the audit (§2)

1. Dead design system: `tailwind.config.js` deleted; tokens now live in `globals.css` via `@theme inline`.
2. Light mode now exists and is real.
3. Deploy path: `base: '/'`, no router basename, `public/CNAME` added.
4. Template leftovers deleted.
5. Contrast failures fixed, including the reference's own primary button (3.31:1).
6. Zero emoji icons.
7. framer-motion now used, via `LazyMotion` so it costs nothing on first paint.
8. Real title, description, canonical, Open Graph and per-scheme `theme-color`.
9. Hover no longer moves layout (halos instead of `translateY`).
10. Fonts self-hosted and actually loaded (latin subset only).
11. Skip link, landmarks, route focus management and a live region.

### Deviations from the plan, and why

- **Mobile nav has no focus trap.** It is a disclosure, not a modal. Escape, outside-click close and focus return are implemented instead.
- **Contact form composes a `mailto:`.** The original only `console.log`ged, then showed "Thank you! I'll be in touch soon", a false success. The new form validates and says plainly that it opens the visitor's email app. Honeypot dropped as pointless without a backend.
- **No PDF download.** No PDF asset exists in the site; replaced by print-to-PDF with a print stylesheet.
- **Counter animation dropped** from the readouts.
- **Facets are shallow with three projects.** Platform and Engagement overlap meaningfully; Industry is one project per value. It will earn its keep as projects are added.
- **`Reveal` uses `useInView` plus CSS**, not `whileInView`, after finding that the latter depends on the lazily loaded chunk.

### Content decisions that need your eye

- Removed the Home stat **"50+ enterprise clients served"** and **"3 major platforms mastered"**. Neither appears anywhere in your data files; "50+" occurs only as a visitor target in the planning docs. Replaced by figures derived from `experience.json` and `projects.json`: 12 years of experience, 3 case studies, 2 core platforms.
- The stat is now labelled **"Years of experience"**, not "in enterprise software": the career starts with a test-engineer role.
- Added `industry`, `platform`, `engagement` and `metric` to each project. The metrics use only figures already in your data (80%, 40%) or a status word ("Live"). **Please confirm the industry and engagement labels.**
- `services.json` has two entries with `tier: 2`; the page shows "Tier 02" twice. I left the data as is.
- Kept your existing claims "Typically within 24 hours" and "Available for engagements" on Contact; I could not verify them.
- Project titles and subtitles converted to sentence case to match Autodesk editorial style.

### Not done

- No commit or push (not requested).
- `docs/plan/DESIGN_SYSTEM.md` still describes the superseded palette and type scale; a pointer note was added at its top. `globals.css` is the source of truth.
- Autodesk brand-site conventions beyond the editorial rules were not applied (e.g. official logo lockups), since this is a personal portfolio.

### Environment notes

- Patched `~/AI/skills/ui-ux-pro-max/scripts/design_system.py` (f-string backslash, needs Python 3.12; this machine has 3.11). Backup at `design_system.py.bak`. Outside this repo.
- A process on port 5173 (not mine) was left alone; my servers used 5198/5199 and are stopped.


---

# Round 2 — content layer and the coaching pivot

**Date:** 2026-11-17

Two asks: refresh the content against the latest LinkedIn profile with the coaching pivot foregrounded, and introduce a sane way to manage the site's variable data.

Approved direction: **dual practice, co-equal** (consulting and coaching as peers) and **split collections validated by Zod**.

## 10. Content layer (the CMS)

### Shape

```
src/content/
  site.json         identity, contact, social, SEO, strengths, practices, pillars
  taxonomy.json     controlled vocabulary for the configurator facets
  experience.json   roles
  projects.json     case studies
  services.json     offerings, tagged by practice
  skills.json       skill categories
  credentials.json  education and certifications
  faqs.json         shared FAQ
  schema.ts         Zod schemas; every TypeScript type derives from these
  validate.ts       full validation, build-time only
  index.ts          typed access and derived values, imported by every page
```

Pages import one thing: `import { content } from '../content'`. Nothing imports a JSON file directly. `src/data/` and the hand-written `src/types.ts` are deleted.

### Why Zod lives outside the bundle

Validation is real but costs nothing at runtime. `schema.ts` and `validate.ts` are loaded only by `npm run check:content`, which `npm run build` runs first. `index.ts` imports **types only**, so the Zod import is erased at compile time. Measured: including Zod in the runtime path cost 139.3 kB gzip; the split brings it back to 114.9 kB, and `grep` confirms zero Zod strings in the production bundle.

### What the validator catches

Verified by deliberately breaking each one:

| Broken input | Message |
|---|---|
| `platform: ["Revitt"]` | `projects.amazon-ev-chargers: platform "Revitt" is not in taxonomy.json` |
| `level: "exspert"` | `skills.0.skills.0.level: Invalid option: expected one of "expert"\|"proficient"\|"familiar"` |
| two services sharing a tier | `services: duplicate tier within practice "consulting"` |

It also enforces `YYYY-MM` dates, kebab-case ids, non-empty strings, valid email and URL, unique ids per collection, and that every `practice` reference resolves.

### Derived values

`content.derived` computes years of experience, the current role, education and certification splits, and the platform count from the data, so no page can state a figure the data does not support.

## 11. Dual practice

`site.json` holds a `practices` array. Each practice has a `draft` flag.

**A draft practice is invisible**: no nav entry, no footer entry, no route, no section. Verified both ways — with `draft: true` the word "coaching" appears nowhere in the rendered HTML and `/coaching` returns the 404 page; flipping to `false` adds the nav and footer links and renders `/coaching` with its services, proof and FAQ sections. Publishing is a one-line change once the copy exists.

Services and projects carry a `practice` tag, so coaching offerings and coaching case studies slot in as data.

## 12. Content added from the resume PDF

Sourced from `docs/project-references/SukoSulaimon - 8-13-26.pdf`, which the site was not using:

- **Education:** B.S. Mechanical Engineering, University of Rhode Island.
- **Certifications:** eCornell HAME501 *Becoming a Powerful Leader* (Jan 2022); AMA *Management Skills for New Supervisors* (Dec 2020); Autodesk *Revit: Certified in Mechanical System Design* (Nov 2019).
- **Four pillars** (Processes, Development, Data, Technology) as a new home-page section.
- **ASC Engineered Solutions** now shows "Formerly Anvil International".
- Service summaries, and duplicate service tiers renumbered 1–4.

## 13. Two deployment bugs fixed

1. **No SPA fallback.** GitHub Pages serves static files, so a direct hit on `/resume`, a refresh, or a shared configurator link returned GitHub's 404. The build now emits `404.html` as a copy of `index.html`. This broke every deep link in production.
2. **No catch-all route.** Unknown URLs rendered an empty page while the title said "Page not found". There is now a real 404 page showing the requested path.

## 14. Verification

| Check | Result |
|---|---|
| `npm run verify` | content, contrast, typecheck, lint, build — all clean |
| `npm run check:content` | passes; proven to fail on typos, bad enums and duplicate tiers |
| Lint | 0 warnings |
| Initial JS | 114.9 kB gzip (budget 120); zero Zod in bundle |
| CSS | 7.5 kB gzip (budget 15) |
| Matrix | 40 captures, no horizontal scroll, no emoji, nothing stuck hidden |
| Keyboard | every route walked, focus indicator at every stop, no traps |
| Reduced motion | all animation suppressed, nothing hidden |
| Draft gate | verified in both states |

## 15. Coaching pivot — published

The LinkedIn profile arrived as a PDF export, which unblocked this. The coaching practice is live (`draft: false`).

**What the coaching actually is:** customer enablement, not life or career coaching. Per the profile, coaching enterprise and business plan customers on best practices, emerging capabilities, and business insights across AECO technologies, to raise their adoption maturity. The site says exactly that.

### Corrections the profile forced

The site was materially wrong in several places. All of these were fixed:

| Field | Was | Now |
|---|---|---|
| Location | San Francisco, CA | Greater Boston, MA |
| Current title | Senior Technical Consultant | Sr. Applications Systems Engineer |
| Career start | 2014-06 | 2011-11, so the readout moved from 12 to **15 years** |
| Roles listed | 3 | **8** |
| Autodesk | one role since 2022-05 | three: Technical Consultant (2022-05), Senior Technology Consultant (2024-04), Sr. Applications Systems Engineer (2026-10) |
| ASC / Anvil | one combined role, 2018-08 to 2022-04 | two: Anvil Sr. Revit Designer / BIM Coordinator (2018-08), ASC BIM and Digital Solutions Supervisor (2021-04) |
| Schneider Electric | 2014-06 to 2018-07 | 2016-06 to 2018-07, with Invensys Manufacturing Engineer (2013-08) split out |
| Missing entirely | — | Seaside Casual / Arnold Lumber CNC Programmer (2011-11) |

### Positioning

Home headline is now **"Turning Autodesk technology into measurable value"**, taken from the profile summary because it spans both practices. A "Build it, then make it stick" section presents consulting and coaching as peers.

Information architecture changed to one page per practice: nav is now Home, Consulting, Coaching, Portfolio, Resume, Contact. The combined `/services` page is retired and redirects to `/consulting`, so existing links keep working.

### Also added

- Three coaching offerings derived from the profile: adoption and enablement coaching, Autodesk Forma enablement, APS and automation enablement.
- A "Coaching & Enablement" skill category, and Autodesk Forma under enterprise platforms.
- `site.focus` (Forma, APS, custom automation) driving the home title block.
- Degree years 2005–2011.

### Needs your confirmation

1. **Two roles were both marked "Present"** on the profile — Senior Technology Consultant (from 2024-04) and Sr. Applications Systems Engineer (from 2026-10). The three Autodesk durations sum to the stated "4 years 7 months" total, so I treated it as a progression and closed the consultant role at 2026-10. Correct if you hold both.
2. **Coaching prices all say "On request."** I would not invent figures. Set real ranges or tell me to drop pricing from coaching entirely.
3. **Invensys and Seaside Casual descriptions and highlights are written from role titles**, since the profile gives no detail for them. Please review or replace.
4. **Anvil role description** likewise inferred from the title and the adjacent ASC role.
5. The profile lists no degree subject; **B.S. Mechanical Engineering** is carried over from your Aug 2026 resume PDF.
6. "Typically within 24 hours" and "Available for engagements" on Contact remain unverified.

## 16. Round 2 verification

| Check | Result |
|---|---|
| `npm run verify` | content, contrast, typecheck, lint, build — all clean |
| Lint | 0 warnings |
| Initial JS | 116.3 kB gzip (budget 120); zero Zod in bundle |
| CSS | 7.5 kB gzip (budget 15) |
| Matrix | 6 routes x 4 widths x 2 themes = 48 captures; no horizontal scroll, no emoji, nothing stuck hidden |
| Keyboard | all six routes walked, focus indicator at every stop, no traps |
| Reduced motion | all animation suppressed, nothing hidden |
| Stale content | no "San Francisco" and no "TODO" anywhere in rendered output |
| `/services` | redirects to `/consulting` |
| Draft gate | verified in both states before publishing |


---

# Round 3 — the Spec Engine: a services hub, CPQ and CRM

**Date:** 2026-11-30
**Prompt:** make the site cutting-edge, interactive, responsive and a hub; build a static engine that dictates behaviour, data and interaction; keep the tokens but expand them; serve as a proof of concept and template for a software/IT services business; suggest a pricing structure and CRM management.

## 17. Intent and thesis

Suko builds CPQ configurators for a living (SPX Flow E-Sales). The strongest proof of that skill is a services site that *is* a CPQ: a visitor can scope, price, and book without a sales call, and the owner manages the result in a pipeline console. Everything is driven by data, so the same code is a template for any software/IT services firm.

What buyers of IT services care about, and the feature that answers each:

| Buyer concern | Answer on the site |
|---|---|
| "What will this cost?" | Public pricing, live estimate band, rate card, how price is built (`/pricing`, `/quote`) |
| "Is this the right kind of help?" | Solution finder in the hero, readiness assessment with a scored radar |
| "Will it ship on time?" | Phase-by-phase timeline and estimated launch date computed from capacity |
| "Is it risky?" | Fixed-price milestones, acceptance criteria, discovery credit, security and ownership commitments (`/trust`) |
| "Have you done it before?" | Case-study configurator with sourced metrics |
| "What happens after launch?" | Care plans with stated response times |
| "Justify it to my CFO" | ROI calculator with payback period |
| "How do I reach you?" | Booking with real availability, ⌘K palette, contact, every flow converts to a lead |

## 18. Architecture: the Spec Engine

Principle: **manifests dictate, the engine executes, components only render.** A new business is a new set of JSON files.

```
src/content/            data (the "specs"), validated by Zod at build time only
  engine.json           features, routes, nav, capacity, scheduling, lead transports, skins
  pricing.json          rate card, packages, drivers, add-ons, multipliers, terms
  services.json         tracks and service copy (links to pricing packages)
  finder.json  assessment.json  process.json  radar.json  insights.json  trust.json
  crm.json              stages, sources, scoring rules, demo seed
src/engine/             behaviour, framework-free where possible, unit-tested
  runtime/              store (persisted, cross-tab), events, flags, actions, search, skins
  pricing/              price(), quote codec, timeline
  recommend/            solution finder + readiness scoring
  scheduling/           slot generation, .ics
  leads/                token codec, scoring, transports (local, mailto, webhook, GitHub issue)
  crm/                  model, mutations with undo, selectors (KPIs, funnel, forecast), seed, import/export
  routes.ts             manifest route table -> lazy page registry
scripts/emit-static.mjs sitemap, robots, per-route HTML shells with meta + JSON-LD, manifest, llms.txt
```

Key decisions:

1. **Local-first, honest about it.** A static site has no server, so the CRM lives in the browser (`localStorage`, versioned, cross-tab synced, JSON/CSV export and import). In the demo the public forms and the console share an origin, so a submitted lead appears in the console immediately. In production a lead travels by a configured transport (mailto, webhook, GitHub issue with a pasted token) into the owner's console. The UI says which mode it is in; nothing pretends to be a server.
2. **Pure core.** Pricing, recommendation, scoring, scheduling and CRM selectors are pure functions with unit tests in `tests/unit`. UI is a thin layer.
3. **Route-level code splitting.** The console, quote builder and tools are lazy chunks, so the first-load budget holds.
4. **Zod stays out of the browser** (as in round 2): schemas run in `check:content`.
5. **Skins.** Theme presets are CSS variable sets (`[data-skin]`), each verified by `check:contrast`, so re-branding the template is a config change.
6. **Accessibility is not optional:** native `<dialog>` for palette and drawers, keyboard alternatives to drag-and-drop, reduced-motion respected by every new effect.

## 19. Suggested pricing structure

Five tracks, three billing models, one price engine. Figures are **proposed** (see `docs/engine/PRICING.md`) and need the owner's sign-off before publishing; `pricing.json` carries `status: "proposed"`.

| Track | Packages | Billing | Anchor |
|---|---|---|---|
| Advise | Discovery sprint, Architecture review | Fixed | from $5,000 |
| Build | Launchpad, Automation and integration, Custom platform | Scoped (base + drivers x clarity x urgency) | from $15,000 |
| Run | Care plans (Essential, Growth, Scale) | Monthly, term discounts | from $1,200/mo |
| Embed | Fractional lead, Embedded senior | Monthly | from $12,500/mo |
| Enable | Workshop, Adoption sprint, Enablement retainer | Fixed, monthly | from $2,400 |

## 20. Work breakdown

### Phase A: Foundation (sequential, mine)
- [x] A1 Dependencies (vitest, playwright) and test harness in `tests/`
- [x] A2 Content schemas split into `content/schemas/*` and new JSON files
- [x] A3 Engine runtime: store, events, flags, actions, search, skins
- [x] A4 Pricing engine, quote codec, timeline (+ tests)
- [x] A5 Recommend, readiness, scheduling, leads (+ tests)
- [x] A6 CRM model, mutations/undo, selectors, seed, io (+ tests)
- [x] A7 Design tokens expansion and shared primitives
- [x] A8 Shell: manifest routes, nav, palette, footer, mobile bar, page stubs

### Phase B: Experiences (parallel where files are disjoint)
- [x] B1 Home hub with live solution finder
- [x] B2 Services hub and track pages, practice pages on the new catalog
- [x] B3 Pricing page and quote builder (CPQ)
- [x] B4 Toolkit: ROI calculator, readiness assessment, tech radar
- [x] B5 Insights list and article, booking, trust, contact on the lead pipeline
- [x] B6 CRM console: dashboard, pipeline, inbox, accounts, deal drawer, tasks, analytics, settings

### Phase C: Static output, docs, verification
- [x] C1 `emit-static.mjs`: sitemap, robots, route shells, JSON-LD, manifest, llms.txt
- [x] C2 Docs: ENGINE.md, PRICING.md, CRM.md, README, PROMPT_HISTORY
- [x] C3 `npm run verify` incl. unit tests; contrast for every skin
- [x] C4 Playwright matrix (375/768/1024/1440, light/dark), keyboard pass, reduced motion, console clean, bundle budgets
- [x] C5 Review section with evidence

## 21. Spec Engine review (2026-12-02)

**Outcome:** Round 3 is complete. Schema modules now live under `source/src/content/schemas/`; the
local-first CRM and its production boundary are documented in `docs/engine/CRM.md`. The 375px
responsive check exposed a mobile navigation overflow: the CTA's `hidden` utility was overridden by
the `Button` component's base `inline-flex`. Wrapping it in a responsive block fixed the overflow
without changing the desktop CTA.

**Bundle budget decision:** the prior UI-only target was 120 kB gzip JS. For the expanded Spec Engine,
the approved C4 cap is **200 kB gzip JS for the initial page, with CSS at 15 kB**. This measures all
JavaScript assets requested on the home route before first contentful paint, not only the Vite entry
chunk.

| Check | Result |
|---|---|
| `cd source && npm run verify` | Pass: content validation, contrast, typecheck, lint, unit tests, production build and static emission |
| Unit tests | 31 files, 553 tests passed |
| Contrast | All light/dark and four-skin token pairs passed |
| Lint | Exit 0; seven non-fatal oxlint warnings remain (three fast-refresh export warnings and four set-state-in-effect warnings) |
| Static output | 27 HTML shells and 4 support files |
| Browser matrix | Chromium 156: 26 routes × 4 widths (375/768/1024/1440) × 2 themes = 208 checks; no failed routes, theme mismatches, horizontal overflow, console errors or page errors |
| Keyboard | Skip link receives visible focus and moves focus to main; mobile menu opens, Escape closes and returns focus; command palette opens and Escape closes |
| Reduced motion | Emulated: scroll behavior is `auto`; transition and animation durations are `0.01ms` |
| Bundle budget | Initial route JS 190,597 bytes gzip; CSS 13,579 bytes gzip—within the approved 200 kB / 15 kB caps |
| Whitespace | `git diff --check` clean |
