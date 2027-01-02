---
title: "Orbital's settings in Obsidian's settings search"
status: approved
version: "1.0"
---

# Solution Design Document

## Validation Checklist

### CRITICAL GATES (Must Pass)

- [x] All required sections are complete
- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Architecture pattern is clearly stated with rationale
- [x] **All architecture decisions confirmed by user**
- [x] Every interface has specification

### QUALITY CHECKS (Should Pass)

- [x] All context sources are listed with relevance ratings
- [x] Project commands are discovered from actual project files
- [x] Constraints → Strategy → Design → Implementation path is logical
- [x] Every component in diagram has directory mapping
- [x] Error handling covers all error types
- [x] Quality requirements are specific and measurable
- [x] Component names consistent across diagrams
- [x] A developer could implement from this design
- [x] Implementation examples use actual names from the code (there is no database)
- [x] Complex queries include traced walkthroughs (none; the number field is traced below)

---

## Output Schema

### SDD Status Report

| Field | Value |
|-------|-------|
| specId | 003-declarative-settings |
| pattern | Declarative definitions with one value adapter |
| keyComponents | SettingsTab, settingDefinitions, HeaderSection |
| externalIntegrations | Obsidian settings API (≥ 1.13.0) |
| adrs | 5, confirmed |

---

## Constraints

- **CON-1** `minAppVersion` is 1.13.0 and stays. Nothing marked `@since` later may be used,
  such as `id` on a definition (1.14.0) or `search.match` (1.13.1).
- **CON-2** The format of `data.json` (`OrbitalSettings`) does not change.
- **CON-3** No `display()`, no fallback (owner's decision, issue #38).
- **CON-4** `scripts/obsidian-live/` is delivered from Kouzou and is not edited here.
- **CON-5** A `render` callback returns a cleanup function or nothing. Any other value
  crashes Obsidian 1.13 on a page switch (issue #38).

## Implementation Context

### Required Context Sources

#### Documentation Context

| Source | Relevance | Why |
|---|---|---|
| `requirements.md` | HIGH | What to build |
| Issue #38 with its comment | HIGH | Decisions and target shape |
| `docs/settings-reference.md`, `docs/configuration.md` | MEDIUM | Describe each setting to users |
| `test/CLAUDE.md`, `docs/development.md` | MEDIUM | Rules for live tests and images |

#### Code Context

| Source | Relevance | Why |
|---|---|---|
| `src/settings/SettingsTab.ts` | HIGH | Is replaced |
| `src/types/index.ts` | HIGH | `OrbitalSettings`, `DEFAULT_SETTINGS` |
| `node_modules/obsidian/obsidian.d.ts` | HIGH | The API |
| Manabi `src/ui/settings/SettingsTab.ts` | HIGH | In-house reference |
| `test/obsidian/shots.mjs`, `plugin.test.ts` | HIGH | Rely on today's page structure |
| `test/__mocks__/obsidian.ts` | MEDIUM | Mock of `PluginSettingTab` |

#### External APIs (if applicable)

None.

### Implementation Boundaries

- **Must preserve:** names, descriptions, order and choices of the settings; the effects of
  `_refreshStatusBar`, `_refreshOrbitalPanels` and `_refreshFooterHosts`.
- **Can modify:** everything in `src/settings/`, its tests and styles, `shots.mjs`, the docs.
- **Must not touch:** `scripts/obsidian-live/`, `OrbitalSettings`, how settings are used.

### External Interfaces

#### System Context Diagram

```mermaid
graph LR
    User -->|searches, changes| Obsidian[Obsidian settings]
    Obsidian -->|getSettingDefinitions, getControlValue, setControlValue| Tab[SettingsTab]
    Tab -->|reads, writes| Settings[plugin.settings]
    Tab -->|saveSettings, refresh| Plugin[OrbitalPlugin]
```

#### Interface Specifications

Obsidian calls `SettingsTab`; see [Interface Specifications](#interface-specifications-1).

### Cross-Component Boundaries (if applicable)

Not applicable: one plugin, one team.

### Project Commands

```bash
npm run build        # type check and build
npm run typecheck    # also checks the types of the tests
npm test             # unit tests
npm run lint         # must no longer report prefer-setting-definitions
npm run live:test    # live tests in a real Obsidian
npm run live:shots   # documentation images
```

## Solution Strategy

- **Pattern:** the page is data. A pure function returns the definitions, and `SettingsTab`
  is the adapter between them and `plugin.settings`.
- **Integration:** Obsidian draws the page and fills its search from the same definitions, so
  the two cannot differ.
- **Rationale:** it is the shape decided for all own plugins, and it replaces about 350 lines
  of repeated UI code.

### Verified in a real Obsidian (1.16.2, 2027-01-02)

A throw-away live test gave Orbital's tab definitions at runtime:

| Question | Result |
|---|---|
| When is a number stored? | When the field is left or confirmed, not while typing |
| Number below `min` | Not stored; Obsidian shows "Value must be at least 1" |
| Number that is not whole | Not stored; the text from `validate` is shown |
| Number field emptied | `defaultValue` is stored and shown. Without one: 0, refused by `validate` |
| Stored number already invalid | Shown with the message, not changed |
| Text area | Stored on each change; the typed text stays as it is |
| `folder` control | A picker with search, a button to clear (stores `""`), and "Create folder …" for an unknown path |
| Stored folder that is missing, or has a `/` at its end | Shown, not changed |
| Settings search | Finds name, description and aliases; not a row with `searchable: false` |
| Structure of the page | One `.setting-group` per group. Rows without a group share the first one |

Obsidian 1.13.0 itself was not tested. In it the `folder` control may look different.

## Building Block View

### Components

```mermaid
graph TD
    Tab[SettingsTab] --> Defs[settingDefinitions]
    Tab --> Header[HeaderSection]
    Tab --> Plugin[OrbitalPlugin]
    Defs --> Types[types/index]
```

| Component | Responsibility | PRD features |
|---|---|---|
| `settingDefinitions` | What is on the page: names, descriptions, order, controls, number rules, search terms | 1, 2, 4, 5 |
| `SettingsTab` | Values: read, convert, store, trigger the effect; icon; header row | 3, 6 |
| `HeaderSection` | Draws the header; only its unused seal code is removed | 2 (header) |

### Directory Map

```
src/settings/
├── SettingsTab.ts          # MODIFY: adapter, no display()
├── settingDefinitions.ts   # NEW: the page as data
├── HeaderSection.ts        # MODIFY: remove the unused seal code
└── FolderSuggest.ts        # DELETE: replaced by the folder control
styles.css                  # MODIFY: header as a row; remove the rules for the seal
test/
├── __mocks__/obsidian.ts               # MODIFY: PluginSettingTab gets the 1.13 methods
├── settings/settingDefinitions.test.ts # NEW
├── settings/SettingsTab.test.ts        # REWRITE
├── settings/FolderSuggest.test.ts      # DELETE
├── settings/HeaderSection.test.ts      # MODIFY only if it covers the seal
├── integration/acceptance.test.ts      # MODIFY: two tests call display()
└── obsidian/
    ├── plugin.test.ts                  # MODIFY: header, number field; NEW: search
    └── shots.mjs                       # MODIFY: joinSettings()
docs/                                   # MODIFY: number rules, folder picker, images
```

### Interface Specifications

#### Interface Documentation References

`PluginSettingTab`, `SettingDefinitionItem` and `SettingControl` in `obsidian.d.ts`.

#### Data Storage Changes

None.

#### Internal API Changes

```ts
// settingDefinitions.ts
export type SettingKey = Exclude<keyof OrbitalSettings, "recentFiles">;
export function settingDefinitions(
	renderHeader: (setting: Setting) => void,
): SettingDefinitionItem<SettingKey>[];

// SettingsTab.ts
class SettingsTab extends PluginSettingTab {
	icon = "orbit";
	getSettingDefinitions(): SettingDefinitionItem[];
	getControlValue(key: string): unknown;
	setControlValue(key: string, value: unknown): Promise<void>;
}
```

`SettingKey` is typed, so a misspelled key does not compile.

#### Application Data Models

`OrbitalSettings` stays. Only two values are converted for the page:

| Key | Stored | On the page |
|---|---|---|
| `excludePathPatterns`, `excludeTagPatterns` | `string[]` | one per line; blank lines and outer spaces are dropped when storing |

#### Integration Points

Effects after storing, as today:

| Keys | Effect |
|---|---|
| `showStatusBar` | `_refreshStatusBar()` |
| `contextTabAmount`, `contextTabStyle`, `contextTabSort`, `contextTabCollapse` | `_refreshOrbitalPanels()` |
| `backlinkFooterEnabled` | `_refreshFooterHosts()` |
| all others | none |

### Implementation Examples

#### Example: a number setting and the adapter

```ts
const wholeNumber = (min: number) => (value: number) =>
	Number.isInteger(value) && value >= min ? undefined : `Enter a whole number, ${min} or higher.`;

{
	name: "Second-hop cap",
	desc: "Maximum number of second-hop links to display.",
	control: {
		type: "number", key: "secondHopCap", min: 1, step: 1,
		defaultValue: DEFAULT_SETTINGS.secondHopCap, validate: wholeNumber(1),
	},
}

async setControlValue(key: string, value: unknown): Promise<void> {
	if (!isSettingKey(key)) return;
	Object.assign(this.plugin.settings, { [key]: toStored(key, value) });
	await this.plugin.saveSettings();
	this.effects[key]?.();
}
```

Traced with a stored value of 50:

| Input | Stored | On the page |
|---|---|---|
| `7` | 7 | 7 |
| `0` | 50 | 0 and Obsidian's message |
| `1.5` | 50 | 1.5 and our message |
| empty | 50 (default) | 50 |

#### Test Examples as Interface Documentation

- `settingDefinitions`: every `SettingKey` occurs exactly once; order and headings; each
  number rule at its limit.
- `SettingsTab`: each conversion in both directions; each effect; an unknown key stores
  nothing.
- Live: each of the 22 names is found by the search; a description is found; the tagline is
  not.

## Runtime View

### Primary Flow

#### Primary Flow: change a setting

```mermaid
sequenceDiagram
    actor User
    participant Obsidian
    participant Tab as SettingsTab
    participant Plugin as OrbitalPlugin
    User->>Obsidian: changes a control
    Obsidian->>Obsidian: min, validate
    alt refused
        Obsidian-->>User: message at the setting
    else accepted
        Obsidian->>Tab: setControlValue(key, value)
        Tab->>Plugin: settings, saveSettings()
        Tab->>Plugin: effect of this key, if any
    end
```

### Error Handling

- **Invalid number:** refused by Obsidian, with a message.
- **Unknown key:** ignored; cannot happen with typed keys.
- **Saving fails:** the error goes to Obsidian, as today, and the effect does not run.

### Complex Logic (if applicable)

None beyond the traced example.

## Deployment View

### Single Application Deployment

Normal plugin release. No migration and no flag. Going back to 1.3.6 works, since the stored
format is the same.

### Multi-Component Coordination (if applicable)

Not applicable.

## Cross-Cutting Concepts

### Pattern Documentation

Shared target shape for all own plugins: issue #38, comment of 2026-11-27.

### User Interface & UX (if applicable)

```
Header (no search hit)        ┐ one group without a heading
Default tab · Show counts ·   │
Show status bar item          ┘
Context tab        4 settings
Relations          4 settings
In-note backlinks  3 settings
Dangling links     3 settings
Recent files       1 setting
Advanced           4 settings
```

- **Header:** drawn in the emptied row of a `render` item. If Obsidian's frame for a group
  looks wrong around it, `styles.css` removes it for this row only.
- **Search terms (could have):** "ignore" and "hide" for the two exclusion patterns,
  "history" for the recent list.

### System-Wide Patterns

- **Security, telemetry:** no change.
- **Logging:** no change; `debugLogging` stays a normal setting.
- **Accessibility:** comes from Obsidian's own controls.

### Multi-Component Patterns (if applicable)

Not applicable.

## Architecture Decisions

- [x] **ADR-1 The page as data in a module of its own**
  - Choice: `settingDefinitions.ts` holds the page, `SettingsTab.ts` the values.
  - Rationale: the page can be tested without Obsidian. Manabi splits by section, which is
    too much for 22 settings.
  - Trade-off: a new setting with an effect touches two files.
  - User confirmed: 2027-01-02

- [x] **ADR-2 One adapter for all values**
  - Choice: override `getControlValue` and `setControlValue`, with a small table for effects.
  - Rationale: the base class could store plain values by itself, but not convert patterns or
    trigger effects.
  - Trade-off: one place every change goes through.
  - User confirmed: 2027-01-02

- [x] **ADR-3 Obsidian's folder picker replaces `FolderSuggest`**
  - Choice: `control: { type: "folder" }`, delete `FolderSuggest.ts`.
  - Rationale: decided in issue #38; less own code; no mistyped paths.
  - Trade-off: the path is picked instead of typed. An unknown path is offered as
    "Create folder …".
  - User confirmed: 2027-01-02

- [x] **ADR-4 Obsidian's number field with our rule**
  - Choice: `type: "number"` with `min`, `validate` and the setting's default.
  - Rationale: messages and keyboard come from Obsidian; `validate` adds "whole number".
  - Trade-off: a number is stored when the field is left, no longer with each key. An emptied
    field goes back to the default.
  - User confirmed: 2027-01-02

- [x] **ADR-5 The mock does not draw the page**
  - Choice: unit tests check definitions and adapter; drawing and search are checked live.
  - Rationale: a copy of Obsidian's renderer in the mock would only test itself.
  - Trade-off: CI does not see the drawn page, since live tests do not run there.
  - User confirmed: 2027-01-02

## Quality Requirements

- 22 of 22 settings are found by name in the live test.
- `npm run lint` reports 0 problems.
- Statement coverage of `src/settings/` is at least 90 %.
- No runtime error in Obsidian while the page is opened, changed and left.

## Acceptance Criteria

| PRD | The system shall … | Component | Checked by |
|---|---|---|---|
| AC-1.1 | return each setting as a searchable definition with its name | settingDefinitions | unit, live |
| AC-1.2 | put each description into `desc` | settingDefinitions | unit, live |
| AC-1.3 | mark the header row `searchable: false` | settingDefinitions | unit, live |
| AC-2.1 | return header, general settings, then six groups in the given order | settingDefinitions | unit, image |
| AC-2.2 | keep names, order and choices | settingDefinitions | unit |
| AC-3.1 | show stored values unchanged | SettingsTab | unit |
| AC-3.2 | store each valid change | SettingsTab | unit, live |
| AC-3.3 | refresh open panes after a Context tab change | SettingsTab | unit |
| AC-3.4 | refresh status bar and footer after their change | SettingsTab | unit |
| AC-3.5 | store trimmed, non-empty patterns | SettingsTab | unit |
| AC-4.1 | refuse what is not a whole number from 1 | settingDefinitions | unit, live |
| AC-4.2 | refuse what is not a whole number from 0 | settingDefinitions | unit |
| AC-5.1 | use the folder control | settingDefinitions | unit |
| AC-5.2 | store `""` when the folder is cleared | SettingsTab | unit |
| AC-6.1 | set the icon `orbit`, as the pane has | SettingsTab | unit, image |

## Risks and Technical Debt

### Known Technical Issues

- Obsidian 1.13.0 is supported but not tested; only 1.16.2 was at hand.

### Technical Debt

Removed by this change: the repeated UI code, `FolderSuggest` and the unused seal code.

### Implementation Gotchas

- `joinSettings()` in `shots.mjs` takes the children of `.orbital-settings` as flat rows. In
  future they are groups, and the heading is inside its group.
- A live test that types a number must leave the field, or nothing is stored.
- `firstElementChild` of the page is in future the first group, not the header alone.
- The class `orbital-settings` must be set on `containerEl` in the constructor.
- After the change all images of the settings are new; look at each one.

## Glossary

### Domain Terms

| Term | Meaning |
|---|---|
| Second hop | A note linked by a note that the active note links to |
| Dangling link | A link to a note that does not exist |

### Technical Terms

| Term | Meaning |
|---|---|
| Definition | An object that describes one row, group or page of the settings |
| Control | The part of a definition that says which input it has and which key it stores |
| Effect | What the plugin refreshes at once after a change |

### API/Interface Terms

| Term | Meaning |
|---|---|
| `getSettingDefinitions()` | Obsidian asks the tab for its page, for drawing and for the search |
| `render` item | A row the plugin draws itself |
