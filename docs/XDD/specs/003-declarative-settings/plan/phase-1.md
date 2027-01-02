---
title: "Phase 1: The declarative page"
status: in_progress
version: "1.0"
phase: 1
---

# Phase 1: The declarative page

## Phase Context

**GATE**: Read all referenced files before starting this phase.

**Specification References**:
- `[ref: SDD/Internal API Changes]` — signatures
- `[ref: SDD/Integration Points]` — which key has which effect
- `[ref: SDD/Implementation Examples]` — number setting and adapter, traced
- `[ref: SDD/Implementation Gotchas]`

**Key Decisions**: ADR-1 to ADR-5.

**Dependencies**: none. T1.2 needs T1.1. T1.3 is independent of both.

---

## Tasks

After this phase the page is declarative, `display()` and `FolderSuggest` are gone, and all
unit tests pass.

- [ ] **T1.1 The page as data (`settingDefinitions`)** `[activity: frontend-ui]`

  1. Prime: Read `src/settings/SettingsTab.ts` (names, descriptions, options, order),
     `[ref: SDD/Internal API Changes]` and `[ref: SDD/User Interface & UX]`.
  2. Test (RED), in `test/settings/settingDefinitions.test.ts`:
     - each `SettingKey` occurs exactly once; `recentFiles` does not occur
     - header first with `searchable: false`, then three settings without a group, then the
       six groups with their headings, in the order of the PRD
     - names, descriptions and dropdown options are the ones of 1.3.6 (written out in the
       test as a table, not taken from the code)
     - every setting but the header can be found by search and has a description
     - number rules: 1 accepted, 0, -1 and 1.5 refused for `secondHopCap` and
       `recentListLength`; 0 accepted, -1 and 0.5 refused for `refreshDebounceMs`; each has
       its default as `defaultValue`
     - `newNoteFolder` uses the `folder` control
     - nothing newer than 1.13.0 is used: no `id`, no `search`
  3. Implement (GREEN): Create `src/settings/settingDefinitions.ts` with
     `settingDefinitions(renderHeader)` and the type `SettingKey`. Add `aliases` "ignore" and
     "hide" to both exclusion settings and "history" to the recent list.
  4. Validate: unit tests pass; lint clean; types check.
  5. Success:
     - [ ] All 22 settings are defined once, searchable, with their texts `[ref: PRD/AC-1.1, AC-1.2, AC-2.2]`
     - [ ] Header is excluded from the search; order is right `[ref: PRD/AC-1.3, AC-2.1]`
     - [ ] Number rules and folder control `[ref: PRD/AC-4.1, AC-4.2, AC-5.1]`

- [ ] **T1.2 The values (`SettingsTab`)** `[activity: frontend-ui]`

  1. Prime: Read `[ref: SDD/Application Data Models]`, `[ref: SDD/Integration Points]`,
     `[ref: SDD/Error Handling]`, and the two tests AC6.1 and AC6.2 in
     `test/integration/acceptance.test.ts`.
  2. Test (RED), rewrite `test/settings/SettingsTab.test.ts`:
     - each key: `getControlValue` returns the stored value; patterns come as lines
     - each key: `setControlValue` stores and calls `saveSettings` once
     - patterns: spaces and blank lines are dropped; an empty text gives `[]`
     - an empty `newNoteFolder` is stored as `""`
     - each effect runs after saving, only for its keys; none runs if saving fails
     - an unknown key and `recentFiles` change nothing and do not save
     - `icon` is `orbit`; the header row draws the header, returns nothing, and has the
       class `orbital-settings-header`
     - AC6.1 and AC6.2 use the definitions and `setControlValue` instead of `display()`
  3. Implement (GREEN): `SettingsTab` overrides `getSettingDefinitions`, `getControlValue`
     and `setControlValue`. Set the class `orbital-settings` in the constructor. Delete
     `display()`, `src/settings/FolderSuggest.ts` and its test. Give the mock's
     `PluginSettingTab` `icon`, `update()` and the three methods, without drawing. Remove mock
     parts that nothing uses any more, such as `AbstractInputSuggest`, only after a search.
  4. Validate: all unit tests pass; types check; lint no longer reports
     `prefer-setting-definitions`.
  5. Success:
     - [ ] Stored data is read and written in the old format `[ref: PRD/AC-3.1, AC-3.2, AC-3.5, AC-5.2]`
     - [ ] Immediate effects as before `[ref: PRD/AC-3.3, AC-3.4]`
     - [ ] Icon `[ref: PRD/AC-6.1]`

- [ ] **T1.3 Header without the seal** `[activity: frontend-ui]` `[parallel: true]` `[model: routine]`

  1. Prime: Read `src/settings/HeaderSection.ts`, its test and `.orbital-header-hanko` in
     `styles.css`.
  2. Test (RED): the header has name, version, author, documentation link and tagline, and no
     `img`. This is a removal: the tests that stay must pass before and after.
  3. Implement (GREEN): Remove the seal code, its CSS rule and the comments about it.
  4. Validate: unit tests pass; lint clean.
  5. Success: [ ] Nothing in `src/`, `styles.css` or `test/` mentions a hanko `[ref: SDD/Directory Map]`

- [ ] **T1.4 Phase Validation** `[activity: validate]`

  - `npm run build`, `npm run typecheck`, `npm test` and `npm run lint` pass, lint with 0
    problems. Coverage of `src/settings/` is at least 90 % of statements
    `[ref: SDD/Quality Requirements]`.
