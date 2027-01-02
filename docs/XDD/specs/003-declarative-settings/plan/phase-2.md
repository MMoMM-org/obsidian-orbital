---
title: "Phase 2: Live tests, images and docs"
status: in_progress
version: "1.0"
phase: 2
---

# Phase 2: Live tests, images and docs

## Phase Context

**GATE**: Read all referenced files before starting this phase.

**Specification References**:
- `[ref: SDD/Verified in a real Obsidian]` — how Obsidian behaves
- `[ref: SDD/Implementation Gotchas]` — what in the scripts breaks
- `test/CLAUDE.md`, `docs/development.md`

**Key Decisions**: ADR-5: what the mock does not draw is checked here.

**Dependencies**: Phase 1. Do the tasks in order: T2.2 may change styles, and T2.3 describes the result.

---

## Tasks

After this phase the page is checked in a real Obsidian, and docs and images match it.

- [x] **T2.1 Live tests of the page and the search** `[activity: e2e-testing]`

  1. Prime: Read `test/obsidian/plugin.test.ts` and `[ref: SDD/Verified in a real Obsidian]`.
     The hits are in `.setting-search-results`, the field is the `input[type="search"]` of
     the settings.
  2. Test, in `test/obsidian/plugin.test.ts`:
     - adapt "starts with the brand header" (the header is a row of the first group; remove
       the comment about `display()`) and "a changed setting is saved" (leave the field)
     - new: the search finds each of the 22 names; it finds a setting by a word that is only
       in its description; it does not find the tagline
     - new: 0 in Second-hop cap shows a message and is not saved
     - new: Orbital has an icon in the list of pages
     - no runtime errors after the page was opened, changed and left
  3. Implement: fix what the tests find in `src/settings/`.
  4. Validate: `npm run live:test` passes.
  5. Success:
     - [x] 22 of 22 names are found `[ref: PRD/AC-1.1, AC-1.2, AC-1.3]`
     - [x] Values are saved or refused `[ref: PRD/AC-3.2, AC-4.1]`; icon `[ref: PRD/AC-6.1]`

- [ ] **T2.2 Look of the page and its images** `[activity: frontend-ui]`

  1. Prime: Read `joinSettings()` and the five settings shots in `test/obsidian/shots.mjs`, and
     the `.orbital-settings*` rules in `styles.css`.
  2. Test: the five shots fail or show the wrong part with the old `joinSettings()`.
  3. Implement: `joinSettings()` joins whole groups (`.setting-group`), found by their
     headings. Adjust `styles.css` so that the header looks as before, and remove rules that
     Obsidian's own styles make needless. Do not edit `scripts/obsidian-live/`.
  4. Validate: make the five images with `npm run live:shots -- --only …` while working, then
     run all once. Look at every changed image, and compare it with the old one. Commit only
     images that really changed.
  5. Success: [ ] Images show header, order and all sections, with nothing cut off `[ref: PRD/AC-2.1]`

- [x] **T2.3 Documentation** `[activity: documentation]` `[model: routine]`

  1. Prime: Read `docs/settings-reference.md`, `docs/configuration.md`, `docs/troubleshooting.md`.
  2. Test: each statement about a number field, the folder and the search matches the page.
  3. Implement:
     - settings reference: folder picker instead of "type a path freely"; allowed numbers,
       saved on leaving the field, empty means default; settings can be found by search
     - `docs/ai/memory/`: where to change a setting's text (`general.md` names `setDesc()`),
       the decision (`decisions.md`), live findings about the settings API (`tools.md`), and
       remove what is long merged from `context.md`
  4. Validate: links work; no mention of `display()` or `FolderSuggest` outside old specs.
  5. Success: [x] Docs describe the new behaviour `[ref: PRD/Constraints]`

- [ ] **T2.4 Final Validation** `[activity: validate]`

  - Run build, type check, unit tests, lint and `npm run live:test` again on the final state.
  - Check each row of the SDD's table of acceptance criteria.
  - Open the pull request with `Closes #38`.
