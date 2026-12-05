# suko.dev: a services site that runs on a spec

A static, interactive website for a software and IT services business, built as a proof of concept and
a template. Visitors can find the right service, price a project, read the guarantees and book a call
without a sales conversation. The owner manages the resulting leads in a local-first CRM console.

It is deployed to GitHub Pages and needs no server.

## What is in it

| Area | What it does |
| --- | --- |
| Solution finder | Four questions recommend a package, with reasons and alternatives. |
| Quote builder | Pick a package, set scope drivers, clarity, urgency and payment; get an itemised price range, a timeline, a share link and a printable summary. |
| Pricing hub | Every package, how scope moves the number, and the guarantees behind it. |
| Toolkit | ROI calculator, readiness assessment with a score and plan, and a technology radar. |
| Insights | Articles with reading progress and a table of contents. |
| Booking | Pick a slot in the business time zone and send a request; download a calendar file. |
| Trust | Commitments, ownership, sign-off gates and FAQ. |
| CRM console (`/crm`) | Dashboard, pipeline board, inbox, tasks, accounts and settings, stored in the browser, with import and export. |
| Command palette | `Cmd/Ctrl+K` or `/` searches pages, packages, articles and actions. |
| Skins | Four accent skins over the same neutral design tokens, light and dark. |

## How it works

JSON manifests dictate routes, features, pricing, the finder, scheduling and the CRM. Pure, unit-tested
TypeScript modules in `source/src/engine/` execute them. React only renders. Changing the business
(a price, a service, a route, a feature flag) means editing JSON; `npm run check:content` validates it
before anything ships.

Read [docs/engine/ENGINE.md](docs/engine/ENGINE.md) first, then:

- [docs/engine/PRICING.md](docs/engine/PRICING.md): the suggested pricing structure and why.
- [docs/engine/CRM.md](docs/engine/CRM.md): the CRM model, lead scoring and how to run it for real.

## Quick start

Requires Node 22.12 or newer (CI uses 24).

```bash
cd source
npm ci
npm run dev        # http://localhost:5173
npm run verify     # content check, contrast, types, lint, tests, build, static emission
```

Tests live in `tests/unit` and run through the Vitest config in `source/`.

## Layout

```
source/
  src/content/    JSON content and manifests, Zod schemas, cross-file validation
  src/engine/     pricing, recommend, scheduling, leads, crm, routing, runtime, static emission
  src/pages/      one component per page id
  src/components/ shared UI and feature components
  scripts/        content check, contrast check, static emission
tests/unit/       engine and emitter tests
docs/engine/      engine, pricing and CRM documentation
docs/plan/        original planning documents
docs/tasks/       working plan, lessons and review notes
.github/workflows/deploy.yml   verify, build and publish to GitHub Pages
```

## Deployment

Pushes to `main` run `npm run verify` and publish `source/dist` to the `gh-pages` branch. For this
repository name, GitHub Pages serves the site at `https://sukbuk.github.io/github.io/`. The build
uses that project path for assets, client-side routes, canonical URLs and the web manifest, and
writes one HTML file per route, a 404 fallback, `sitemap.xml`, `robots.txt` and `llms.txt`.

## Before using this as a real business site

This is a proof of concept. Prices, the capacity date, response-time promise and availability are
placeholders, and the seed CRM data is fictional. [docs/engine/ENGINE.md](docs/engine/ENGINE.md) lists
each one and describes how to connect real lead delivery.
