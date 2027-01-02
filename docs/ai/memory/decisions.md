# Decisions Memory

## Dangling delete scope is source-note based, not active-editor based

`LinkRewriteService.applyDelete(target, scope, restrictToSource?)` scopes by an
explicit source path, not by `workspace.getActiveFile()`. The old
`onlyInActiveNote` flag (and the service's `workspace` dependency) was removed:
the Dangling tab has no relationship to whichever note is open in the editor —
that coupling is Relations' job.

UX: the "Only in note: ‹name›" checkbox in `ConfirmRewriteModal` (delete kind)
renders only when the panel passes `deleteSourceNote` — i.e. in **by-source**
grouping, where the delete was triggered from a specific source row. It is
pre-checked there (scopes the delete to that note; uncheck = scope-wide). In
**by-target** grouping there is no single source, so the checkbox is omitted and
the delete spans every source in scope.

## Alias drops the link subpath (heading/block) — intentional, not a bug

`toAlias` (`src/links/wikilink.ts`) deliberately omits `link.subpath` when
rewriting a dangling link to an existing note, e.g.
`[[Fleeting Notes#Capture]]` → `[[Evergreen Notes|Fleeting Notes]]` (the
`#Capture` is dropped). Locked in by `test/links/wikilink.test.ts` ("uses target
only (not subpath) as display text").

Rationale: the anchor pointed into the *non-existent* original target; carrying
it to a different real note would likely produce a dead anchor. The data is
available (`ParsedLink.subpath` is parsed correctly) and `rewriteTarget` keeps
it — so preserving it in alias is a ~1-line change if we ever revisit. Decided
2026-06-20 to keep dropping it; no GitHub issue filed. Do not re-raise without
new input.

Reinforcing point: the Dangling panel groups by bare target name (Obsidian's
`unresolvedLinks` keys carry no subpath), so the anchor is never shown in the UI
anyway — users see "Fleeting Notes", never "Fleeting Notes#Capture". Dropping it
on alias is consistent with what the panel already presents.

## Unlinked mentions: separate async service + lazy scan (not the pure/sync path)

Added 2026-06-20. Unlinked mentions need note *contents* (`vault.cachedRead`,
async) and plain-text offsets, which don't fit `computeRelations()` (pure,
sync, metadata-only) or `LinkRewriteService` (locates links via metadataCache
positions). So:
- `graph/unlinkedMentions.ts` — pure scanner (no obsidian import), unit-tested.
- `links/MentionLinkService.ts` — plugin-scoped async orchestrator, memoized per
  active path (`peek`/`computeGroups`/`invalidate`). main.ts calls `invalidate()`
  on metadataCache 'changed', vault create/delete/rename, and the 'resolved'
  rebuild.

The RelationsPanel section is **default-collapsed** and scans only on expand:
collapsed → no scan; expanded + cached → render synchronously from `peek`;
expanded + uncached → "Scanning…" placeholder, kick `computeGroups`, then
`requestRefresh` re-renders from the now-warm cache (service de-dupes in-flight
scans so it terminates in one round-trip). Default-collapsed is seeded in
`OrbitalView` initial `collapsedSections: ["unlinkedMentions"]`.

Deliberate v1 limits: no global "Link all" (only per-note / per-occurrence);
click opens the file but does not jump to the match offset; match options
(whole-word, case) are hardcoded to Obsidian defaults (no setting).

### Native styling (2026-06-20 follow-up)
The mention section reuses Obsidian's core search-result/tree-item class names
(`tree-item search-result`, `tree-item-self search-result-file-title`,
`collapse-icon` + `setIcon(el,"right-triangle")`, `tree-item-inner`,
`tree-item-flair`, `search-result-file-matches`, `search-result-file-match`,
`search-result-file-matched-text`, `search-result-file-match-replace-button`)
so it inherits the exact look of the core Backlinks pane and the user's theme.
orbital-prefixed classes are kept alongside as stable test/style hooks. Groups
render expanded by default (like the native pane). We omit the native
"Show more context" hover buttons.

## Coverage is a local tool, not a gate

Decided 2026-11-22 (#44, PR #45). `@vitest/coverage-v8` is declared so
`npm run test:coverage` works, but there are **deliberately no thresholds in
`vitest.config.ts` and no coverage step in CI**.

Rationale: coverage is useful when you go looking at a specific module, and
misleading as a merge gate — a threshold rewards touching easy lines and makes
unrelated PRs fail for lowering a percentage. This matches the existing stance
that noisy metrics never gate a build.

Baseline when the command was first made to run: statements 92.7%, branches
80.7%, functions 90.6%, lines 94% over 33 files. The one real gap is
`src/footer/BacklinkFooterManager.ts` (53% stmts, 39% branches) — the
CodeMirror footer, which is also the trickiest file in the repo (see the
StateField/block-decoration entry in troubleshooting.md). If that bothers us,
the answer is tests for that file, not a global threshold.

Considered and rejected: thresholds pinned just under current numbers. Do not
re-raise without new input — e.g. an actual regression that tests missed and
coverage would have caught.

## npm audit: overrides for what is reachable, the vendored npm tree is accepted

Decided 2026-11-22 (#40, PR #52). `package.json` carries `overrides` pinning
handlebars, browserslist, brace-expansion (per major) and undici (per major) to
fixed patch versions. Result: critical 1 → 0, high 3 → 2, total 48 → 45.

**The remaining findings are structurally unfixable from here.** They live inside
`node_modules/npm`, which `@semantic-release/npm` vendors; that package declares
**65 `bundleDependencies`**, and bundled deps are extracted from the tarball
rather than re-resolved, so `overrides` never touch them. This is also why
`npm audit fix` is a no-op. Verified copy by copy — every affected package
*outside* the npm bundle is on a fixed version. They clear when
`@semantic-release/npm` bumps its vendored npm, not before.

So: a non-zero `npm audit` is the expected steady state here. Do not chase it to
zero, and do not reach for the forcing variant of `npm audit fix` — that means
breaking majors of the semantic-release toolchain.

Exposure is build/release tooling only: `package.json` has **no runtime
`dependencies`**, so nothing in the audit output ships to a user's vault. Weigh
any future finding against that before treating a "critical" label as urgent.

When bumping an override, keep it inside the same major as the version the
consumer was built against, and re-run the checks that actually exercise it:
`npm run lint` covers browserslist (via the stylelint browser-features rule), and
handlebars sits in the release-notes path — see the `generateNotes` recipe in
troubleshooting.md.

## Settings page: declarative only, no `display()` fallback

Decided 2026-11-27 (#38, spec 003). The page is data returned by
`getSettingDefinitions()`, so Obsidian draws it and lists it in its settings search.
`minAppVersion` is 1.13.0, and there is no `display()` for older versions and no mixed
approach. The folder field is Obsidian's `folder` control, which replaced the own
`FolderSuggest`. Details and the other choices: ADR-1 to ADR-5 in
`docs/XDD/specs/003-declarative-settings/solution.md`.
