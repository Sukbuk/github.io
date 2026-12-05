# The Spec Engine

This site is a template for a software or IT services business. Its behaviour, data and interaction are
dictated by JSON manifests and executed by small, pure, unit-tested TypeScript modules. React components
only render what the engine hands them.

The thesis: the business builds configurators and quoting systems, so the site is one. A visitor can
scope a project, see an itemised price and timeline, and book a call without a sales conversation. The
owner manages the resulting leads in a local-first CRM console.

## Layers

```
source/src/content/*.json     data and configuration (the "spec")
source/src/content/schemas/*.ts Zod contracts, loaded only by `npm run check:content`
source/src/content/index.ts   typed content API (no Zod in the browser bundle)
source/src/engine/*           pure logic: pricing, recommend, scheduling, leads, crm, routing, runtime, static
source/src/engine/react/*     the only engine code that touches React, storage or the network
source/src/pages, components  rendering only
tests/unit/**                 unit tests for the engine and the static emitter
```

Rule of thumb: if a behaviour can be expressed without a DOM, it lives in `engine/` and has a test.

## The manifest (`content/engine.json`)

| Key | What it controls |
| --- | --- |
| `features` | 14 on/off flags. A flag off removes the route, nav link, palette entries and homepage teasers. |
| `routes` | Path, page id, title, description, feature gate, `expand` (one URL per practice, track or article), `noindex`, sitemap `priority`. |
| `nav` | Primary links, footer groups, primary and secondary calls to action. |
| `capacity` | Status (`open`, `limited`, `waitlist`), label, detail and `nextStart`. Drives the capacity badge sitewide. |
| `scheduling` | Time zone, working days and hours, notice, horizon, blackout dates, meeting types. |
| `leads` | Transports (`local`, `mailto`, `webhook`, `github-issue`), response-time promise, qualifying questions. |
| `skins` | Accent skins; the neutral tokens never change. |

Other content files: `site` (identity, hero, practices), `services` (tracks and services), `pricing`,
`finder`, `assessment`, `process`, `radar`, `insights`, `trust`, `crm`, plus the original `experience`,
`projects`, `skills`, `credentials` and `faqs`.

`npm run check:content` validates every file against its schema and then runs cross-file checks
(`content/validate.ts`): every reference resolves, icon names exist, every route names a real page,
nav links resolve to routes, finder answers point at real packages, CRM seed data is consistent, and the
runtime feature list matches the schema's. `npm run build` runs it first, so bad content cannot ship.

## Engine modules

| Module | Responsibility |
| --- | --- |
| `routing` | Path matching, route expansion, specificity ranking, per-URL title, description and canonical. Shared by the router and the static emitter. |
| `runtime` | Feature flags, behaviour signals, skins, the command-palette search, storage and small stores. |
| `recommend` | Solution finder: scores packages from answers. Readiness scoring for the assessment. |
| `pricing` | Quote model, price and timeline, shareable quote tokens, ROI maths, formatting. See `PRICING.md`. |
| `scheduling` | Slot generation in the business time zone, ICS files, booking-request text. |
| `leads` | Validation, lead records, scoring, shareable tokens and transports. |
| `crm` | Reducer, undo history, selectors, import and export, seed data. See `CRM.md`. |
| `learn` | Helpers for the toolkit, radar and insights views. |
| `static` | Per-route HTML shells, JSON-LD, sitemap, robots, manifest and `llms.txt`. |
| `react` | Wiring: shared stores, the lead pipeline, palette state, search index. |

## Interaction model

- **Behaviour signals.** `track(signal)` records a closed set of actions (`pricing-viewed`, `quote-built`,
  `quote-shared`, `finder-used`, `readiness-completed`, `roi-calculated`, `article-read`, `book-viewed`,
  `return-visit`; see `runtime/signals.ts`). They are stored locally. Leads carry the active signals and the
  CRM scores them, so intent is visible without any third-party analytics.
- **Deep links.** A quote is a token in the URL (`/quote?q=q1.…`). Pasting it restores the exact
  configuration; so does `?pkg=<id>` for a package default.
- **Command palette.** `Cmd/Ctrl+K` or `/` opens search over routes, packages, services, articles and
  actions, built from the manifest at runtime.
- **Skins.** Four accent skins switch through `data-skin` on `<html>`; a pre-paint script applies the
  stored choice so there is no flash.
- **Capacity.** One value in `engine.json` updates the badge, the earliest start date in a quote's
  timeline, and the "Next start" figure on the home page.

## Lead flow

`submitLead` (engine/react/leadPipeline.ts) is the single entry point for the contact form, the quote
and the booking request:

1. Validate (`leads/validate.ts`); a hidden honeypot field returns a fake success and stores nothing.
2. Stamp the page and active behaviour signals; create and score the lead.
3. Store it in the local CRM (`ingestLocalLead`).
4. Hand it to the configured transports. With `local` and `mailto`, the outcome is **prepared**: the
   visitor sees an email draft to send, never a claim that anything was sent.

## Static emission

`vite build` produces the SPA bundle. `scripts/emit-static.mjs` then calls `buildStaticSite`
(`src/engine/static/site.ts`) and writes, for every enabled route: `<route>/index.html` with its own
title, description, canonical, Open Graph tags, JSON-LD and a `<noscript>` fallback. It also writes
`404.html`, `sitemap.xml`, `robots.txt`, `manifest.webmanifest` and `llms.txt`.

- Hosting: GitHub Pages serves each route as a real file, so crawlers and link previews see real
  metadata, and a direct hit on any route works without the SPA redirect trick.
- Canonical URLs carry a trailing slash, which is what GitHub Pages serves.
- Structured data describes only what the page shows. Prices appear in JSON-LD only when
  `pricing.status` is `approved`.
- `/crm` is emitted with `noindex` and disallowed in `robots.txt`.
- The script refuses to run twice on the same `dist/`.

## Extending

| To add | Do this |
| --- | --- |
| A page | Add a `PageId` in `content/schemas/engine.ts`, an entry in `engine/pages.ts`, a route in `engine.json`. |
| A package or add-on | Edit `pricing.json`; add the service in `services.json` if it is new. Run `check:content`. |
| A practice or track | Add it to `site.json` or `services.json`. Routes, nav, search and the sitemap pick it up. Set `draft: true` to hide a practice. |
| An article | Append to `insights.json`. The route, sitemap entry, JSON-LD and search entry follow. |
| A feature flag | Add the key to `content/schemas/engine.ts` and `engine/runtime/featureKeys.ts` (the validator checks they match). |
| A skin | Add the id to `engine.json` and a `:root[data-skin]` block in `globals.css`; `check:contrast` verifies it. |
| A lead transport | Implement it in `leads/transports.ts` and list it in `engine.json`. |

## Commands (run in `source/`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run check:content` | Schema and cross-reference validation |
| `npm run check:contrast` | WCAG contrast for every theme and skin pairing |
| `npm run typecheck` | TypeScript, including `../tests` |
| `npm run lint` | oxlint |
| `npm test` | Vitest (tests live in `../tests/unit`) |
| `npm run build` | Validate, bundle, emit static files |
| `npm run verify` | Everything above; what CI runs |

## Placeholders to replace before launch

This is a proof of concept. These values are plausible, not committed:

- All prices (`pricing.status` is `proposed`; the UI shows a notice until it is `approved`).
- Capacity date, response-time promise and availability hours.
- The seed CRM records (fictional, `.example` addresses; shown with a demo banner).
- Blackout dates only run to 2027-02-15; extend them. `capacity.nextStart` is not applied to slot generation.
- The `webhook` and `github-issue` lead transports are implemented and unit-tested, but have not been
  exercised against a real endpoint or repository.
- There is no social-share image; add one and an `og:image` tag in `index.html`.

## Production path

Leads currently live in the visitor's browser and in a prepared email. To receive them for real, add a
`webhook` transport to `engine.json` (Formspree, Web3Forms, n8n, Zapier or your own function). No code
changes; pages only call `submitLead`. A multi-user, multi-device CRM needs more: replace the browser
storage adapter that `engine/react/crmStore.ts` reads and writes (`runtime/storage.ts`) with a
server-backed one, keeping the reducer, selectors and import/export unchanged.
