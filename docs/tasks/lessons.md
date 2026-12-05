# Lessons

Patterns to avoid repeating. Add an entry after any correction or any slip that cost time.

## Tooling

- **Write files only with the create and edit tools.** Never with shell redirection, heredocs or a script that
  rewrites a file. To replace a file wholesale: `rm` it, then `create` it. Shell is for running programs.
- **`edit` replaces exactly `old_str`.** Include every line that must survive, or it disappears. A dropped
  `email` line in `site.json` was only caught by re-reading the diff.
- **`create` needs `path` and the parent directory must already exist.** Run `mkdir` in one step and `create`
  in the next; calling them in the same batch races.
- **Tests under `../tests` are type-checked with the app.** Do not `import ... from 'vitest'` there (it will not
  resolve from outside `source/`); use the globals enabled in `tsconfig.json`.

## Process

- **Give each parallel subagent a strict list of files it owns,** and do not edit them while it runs. Shared
  files (registries, schemas) stay with the parent so integration errors have one owner.
- **Expect typecheck errors in files a subagent is still writing.** Filter them out when checking your own
  work, and re-run the full check once the subagent reports.
- **Narrow before you read a discriminated union.** Copy `r.when` to a local `const` before testing `.on`,
  otherwise TypeScript will not narrow the property accesses that follow.

## Content and honesty

- Anything invented for the template (prices, capacity dates, response times, seed CRM records) must be
  labelled as a placeholder in the UI and in `docs/engine/ENGINE.md`.
- A prepared `mailto:` draft is not "sent". The UI says so, and the lead pipeline reports `prepared`.
- Structured data may describe only what the page shows, and must not include prices until pricing is
  `approved`.
