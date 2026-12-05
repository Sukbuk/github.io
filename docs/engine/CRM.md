# Local-first CRM

The CRM at `/crm` is a browser-local proof of concept, not a hosted, multi-user CRM. It demonstrates
how a small services business can manage leads and delivery from the same data-driven site. Each
browser has its own data; nothing synchronizes to the site owner or another device unless a configured
lead transport is used.

## What is included

- **Dashboard:** pipeline and forecast KPIs, stale-deal and response-time attention lists, and trends.
- **Pipeline:** deals grouped by the stages in `source/src/content/crm.json`, with search, filters,
  score ordering, stage changes and a deal drawer.
- **Inbox:** leads captured by the public forms on this browser, with import-to-deal and dismiss actions.
- **Accounts and contacts:** editable customer records linked to deals.
- **Tasks and activities:** dated follow-ups and a per-deal record of notes, email, calls, meetings,
  quotes and system events.
- **Settings:** demo reset/clear, data import and export, and local persistence status.

The stage ladder, lead sources, scoring thresholds, service-level thresholds and fictional seed data
are configuration in `crm.json`. The reducer and selectors do not hardcode the sample business.

## State and editing

The state model is in `source/src/engine/crm/types.ts`; pure actions are handled by
`source/src/engine/crm/actions.ts`. `reduce(state, action, context)` returns a new state and leaves
the old state unchanged. Invalid input and unknown ids are no-ops. The UI sends all edits through
`dispatch`, which persists the new state and records up to 50 undo snapshots. Undo history is only
in memory and does not survive a reload. A lead arriving from a public form clears that history, so
undo cannot silently erase an enquiry.

The browser store uses the `sk:crm` key and validates persisted data when it is read. A newer change
from another tab reloads the state and clears the local undo history. If browser storage is
unavailable, the storage adapter falls back to memory for that tab; those changes will not survive
closing it. The seed records are fictional and are marked as demo data in the console.

## Metrics

Selectors in `source/src/engine/crm/selectors.ts` are pure functions with an injected `now` for
time-dependent calculations. The dashboard includes:

- open pipeline value and stage-probability-weighted forecast;
- MRR and ARR from won deals;
- win rate from deals closed in the previous 90 days;
- average won-deal size over 365 days and average time to close;
- current-quarter wins, new leads over 30 days, and forecast buckets;
- stale open deals, due tasks, first-reply SLA breaches, source/track breakdowns and lost reasons.

The funnel conversion is an estimate: the CRM stores a deal's current stage, not its full stage
history, so a lost deal is only counted as having reached the first stage.

## Import, export and lead handling

JSON export has a `kind` and versioned envelope. Import validates the version, record shape,
relationships and configured stage ids before replacing state; invalid files are rejected with an
error rather than silently repaired. The console can also export deals and activities as CSV. CSV
cells are quoted and values beginning with spreadsheet formula characters are escaped.

In the local demo, public forms store a lead in this browser's CRM and prepare the configured email
draft. A prepared email has not been sent. On a real site, visitors' browser storage is not shared
with the owner's browser; configure a webhook or another real lead-delivery path if leads must arrive
remotely. The sample seed data and all browser-local leads remain on that device unless exported.

## Verification and production boundary

Run `cd source && npm run verify` for content validation, contrast, type checking, lint, unit tests,
the production build and static-site emission. CRM reducer, persistence, history, selectors and
import/export behavior are covered under `tests/unit/crm/`.

Before using this as an operational CRM, replace the fictional seed data, export and back up any
records you need to keep, and connect an authenticated server-side store and lead endpoint. Local
storage is neither a backup nor a shared database.
