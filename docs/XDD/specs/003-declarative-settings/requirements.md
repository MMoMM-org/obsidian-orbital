---
title: "Orbital's settings in Obsidian's settings search"
status: approved
version: "1.0"
---

# Product Requirements Document

## Validation Checklist

### CRITICAL GATES (Must Pass)

- [x] All required sections are complete
- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Problem statement is specific and measurable
- [x] Every feature has testable acceptance criteria (Gherkin format)
- [x] No contradictions between sections

### QUALITY CHECKS (Should Pass)

- [x] Problem is validated by evidence (not assumptions)
- [x] Context → Problem → Solution flow makes sense
- [x] Every persona has at least one user journey
- [x] All MoSCoW categories addressed (Must/Should/Could/Won't)
- [ ] Every metric has corresponding tracking events (not applicable: no telemetry)
- [x] No feature redundancy (check for duplicates)
- [x] No technical implementation details included
- [x] A new team member could understand this PRD

---

## Output Schema

### PRD Status Report

| Field | Value |
|-------|-------|
| specId | 003-declarative-settings |
| title | Orbital's settings in Obsidian's settings search |
| status | COMPLETE |
| clarificationsRemaining | 0 |
| acceptanceCriteria | 15 |

---

## Product Overview

### Vision
Every Orbital setting can be found by typing its name into Obsidian's settings search.

### Problem Statement
Since version 1.13.0, Obsidian has a search across all settings. None of Orbital's 22
settings appears in it. Someone who searches for "dangling" or "backlinks" gets no hit
from Orbital and has to know that the option is on Orbital's own page. The linter for
Obsidian plugins reports this as a warning (`prefer-setting-definitions`); see issue #38.

### Value Proposition
Settings are found where users already look for them. The page itself keeps its order, its
names and its stored values, so nobody has to relearn or reconfigure anything.

## User Personas

### Primary Persona: Orbital user
- **Demographics:** keeps a linked vault in Obsidian; no programming knowledge assumed.
- **Goals:** change how Orbital behaves without hunting for the option.
- **Pain Points:** the settings search finds options of Obsidian and of other plugins, but
  none of Orbital.

### Secondary Personas
- **Maintainer:** wants all own plugins to share one shape of settings page, and a lint run
  without the warning. Pain point: Orbital is built differently from Manabi.

## User Journey Maps

### Primary User Journey: find and change a setting by search
1. **Awareness:** the user wants, for example, fewer entries in the list of recent notes.
2. **Consideration:** searching the settings is quicker than reading through a page.
3. **Adoption:** the search shows the Orbital setting.
4. **Usage:** the user opens the hit, changes the value, and it takes effect as before.
5. **Retention:** the search is reliable for every Orbital setting.

### Secondary User Journeys
- **Browse the page:** the user opens **Settings → Orbital** and finds all sections in the
  known order on one page.
- **Update the plugin:** the user installs the new version; all values are as before.
- **Maintain:** the maintainer adds a setting in one place, and it is on the page and in
  the search.

## Feature Requirements

### Must Have Features

#### Feature 1: Every setting is in the settings search
- **User Story:** As an Orbital user, I want to find Orbital's settings by search so that I
  do not need to know where they are.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-1.1: Given Orbital is enabled, When the user searches the settings for the name
    of any of the 22 settings, Then that setting is among the hits.
  - [ ] AC-1.2: Given Orbital is enabled, When the user searches for a word that occurs
    only in a setting's description, Then that setting is among the hits.
  - [ ] AC-1.3: Given Orbital is enabled, When the user searches for the plugin's tagline,
    Then the header of the page is not among the hits.

#### Feature 2: The page keeps its content and order
- **User Story:** As an Orbital user, I want the page to look as I know it so that I still
  find everything on it.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-2.1: Given the settings page is open, When the user reads it from the top, Then
    it shows the header (name, version, author, documentation link, tagline), then the three
    general settings without a heading, then the sections Context tab, Relations, In-note
    backlinks, Dangling links, Recent files and Advanced, all on one page.
  - [ ] AC-2.2: Given the settings page is open, When the user looks at a section, Then
    it has the same settings in the same order, with the same names and choices as in 1.3.6.

#### Feature 3: Values are kept and take effect as before
- **User Story:** As an Orbital user, I want my configuration to survive the update so that
  I do not have to set anything again.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-3.1: Given settings stored by version 1.3.6, When the new version starts, Then
    every setting shows and uses the stored value, and the stored format is unchanged.
  - [ ] AC-3.2: Given the page is open, When the user changes any setting to a valid value,
    Then the value is stored and is still there after a restart of Obsidian.
  - [ ] AC-3.3: Given an open Orbital pane, When the user changes a Context tab setting,
    Then the pane shows the change at once.
  - [ ] AC-3.4: Given the page is open, When the user switches the status bar item or the
    backlinks footer on or off, Then it appears or disappears at once.
  - [ ] AC-3.5: Given the page is open, When the user enters exclusion patterns one per
    line with blank lines and spaces around them, Then only the trimmed, non-empty patterns
    are stored.

#### Feature 4: Invalid numbers are refused visibly
- **User Story:** As an Orbital user, I want to see when a number is not accepted so that I
  do not believe it was saved.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-4.1: Given the setting Second-hop cap or Recent notes list length, When the user
    enters a number below 1 or one that is not whole, Then a message at the setting says
    what is allowed, and the stored value stays.
  - [ ] AC-4.2: Given the setting Refresh debounce, When the user enters a negative number
    or one that is not whole, Then a message at the setting says what is allowed, and the
    stored value stays; 0 is accepted.

### Should Have Features

#### Feature 5: The new note folder offers the vault's folders
- **User Story:** As an Orbital user, I want to pick the folder from a list so that I do not
  mistype it.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-5.1: Given the setting New note folder, When the user types a part of a folder's
    path, Then matching folders of the vault are offered, and the chosen one is stored.
  - [ ] AC-5.2: Given a folder is set, When the user empties the field, Then new notes go to
    Obsidian's default location again.

#### Feature 6: Orbital's icon in the list of settings pages
- **User Story:** As an Orbital user, I want to recognise Orbital in the list so that I find
  its page faster.
- **Acceptance Criteria (Gherkin Format):**
  - [ ] AC-6.1: Given the settings are open, When the user searches them and Orbital has
    hits, Then its orbit icon is above these hits. (Obsidian 1.16.2 hides the icons of all
    community plugins in the list of pages.)

### Could Have Features
- Extra search terms for settings whose names lack an obvious word, such as "ignore" for the
  exclusion patterns.

### Won't Have (This Phase)
- New settings, renamed settings or other default values.
- Sub-pages: all sections stay on one page.
- Support for Obsidian older than 1.13.0, which Orbital already does not support.
- A seal image in the header; it is reserved for MiYo plugins.

## Detailed Feature Specifications

### Feature: Invalid numbers are refused visibly
**Description:** Today an invalid number stays in the field while the old value stays in
use, without a word. In future the page says so.

**User Flow:**
1. User enters a value into one of the three number fields.
2. System checks it, and stores it or shows a message at the setting.
3. User corrects the value, and the message disappears.

**Business Rules:**
- Rule 1: Second-hop cap and Recent notes list length accept whole numbers from 1.
- Rule 2: Refresh debounce accepts whole numbers from 0 (milliseconds).
- Rule 3: A refused value is never stored.

**Edge Cases:**
- The field is emptied → Expected: a valid value stays stored, either the previous one or
  the setting's default; never 0 or nothing for a setting that needs at least 1.
- A stored value is already invalid (edited by hand) → Expected: it is shown with the
  message and not changed silently.

## Success Metrics

### Key Performance Indicators

- **Adoption:** not measured; Orbital collects no usage data.
- **Engagement:** not measured, for the same reason.
- **Quality:** 22 of 22 settings are found by name (today: 0); the lint warning is gone; no
  regression reported after the release.
- **Business Impact:** the page has the same shape as those of the maintainer's other plugins.

### Tracking Requirements
None. Orbital sends no telemetry, and this feature does not change that. The quality
metrics are checked by automated tests and by a run in a real Obsidian.

---

## Constraints and Assumptions

### Constraints
- Obsidian 1.13.0 is the oldest supported version; nothing newer may be required.
- The stored settings format must not change.
- The documentation images of the settings must match the new page.

### Assumptions
- Obsidian's search finds what a plugin declares; how hits are ranked and shown is up to
  Obsidian.
- Small differences in spacing and looks, which come from Obsidian drawing the page, are
  accepted.

## Risks and Mitigations

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| A setting is stored but no longer takes effect at once | Medium | Medium | A test for each setting with an immediate effect |
| Obsidian behaves differently from what its documentation says | Medium | Medium | Check in a real Obsidian, not only in unit tests |
| Emptying a number field stores an unusable value | Medium | Medium | Explicit edge case, covered by tests |
| The scripts for the documentation images rely on today's page structure | Low | High | Adapt them as part of this work |

## Open Questions

None.

---

## Supporting Research

### Competitive Analysis
Manabi, by the same maintainer, already declares its settings this way and is the in-house
reference. Obsidian's own settings are found by the same search.

### User Research
None. The need was found by the linter for Obsidian plugins (issue #38).

### Market Data
None needed for this change.
