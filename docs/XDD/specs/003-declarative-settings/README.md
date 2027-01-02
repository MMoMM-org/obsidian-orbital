# Specification: 003-declarative-settings

## Status

| Field | Value |
|-------|-------|
| **Created** | 2027-01-02 |
| **Current Phase** | Ready |
| **Decomposition tier** | Incremental |
| **Model tier** | hard |
| **Last Updated** | 2027-01-02 |

## Documents

| Document | Status | Notes |
|----------|--------|-------|
| requirements.md | completed | Approved 2027-01-02 |
| solution.md | completed | Approved 2027-01-02, 5 decisions confirmed |
| plan/ | completed | Approved 2027-01-02; 2 phases, 8 tasks |

**Status values**: `pending` | `in_progress` | `completed` | `skipped`

**Decomposition tier**: `Direct` (no plan) | `Incremental` (phase plan). Set by the classifier at the decomposition step and confirmed by the user; leave the placeholder until then. Read back by `spec.py --read`, which treats anything it does not recognise as absent.

**Model tier**: `routine` | `hard` | `frontier`. The classifier recommends it at the decomposition step and the user confirms it; leave the placeholder until then. `spec.py --read` treats anything it does not recognise as absent.

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-11-27 | Declarative only: `getSettingDefinitions()`, no `display()` fallback, `minAppVersion` ≥ 1.13.0 | Owner's decision in the comment on issue #38 |
| 2026-11-27 | Header is the first `render` row with `searchable: false`; no hanko; set a sidebar icon | Owner's shared target shape for all plugins, issue #38 |
| 2027-01-02 | Start with a short PRD | Goal and frame are already set in issue #38 |
| 2027-01-02 | No research agents | Settings code, API types and the Manabi reference were already read |
| 2027-01-02 | All sections stay on one page, each as a group | Keeps the page as users know it; docs and images stay mostly valid |
| 2027-01-02 | PRD approved, continue with SDD | Owner confirmed it without changes |
| 2027-01-02 | SDD approved with ADR-1 to ADR-5 | Owner confirmed; open questions were checked in Obsidian 1.16.2 |
| 2027-01-02 | Also remove the unused seal code of the header | Fits "no hanko" in issue #38; not in the PRD |
| 2027-01-02 | Decomposition tier: Incremental | Classifier recommended Incremental (4 Must-Have features, 15 criteria, 1 new component, no parallel work). Accepted. |
| 2027-01-02 | Model tier: hard | Classifier recommended hard (adr_count=5; no High risks; no new patterns). Accepted. |
| 2027-01-02 | Plan approved, start the implementation | Owner confirmed it without changes |

## Context

Issue #38: Orbital's settings do not appear in Obsidian's settings search, because
`SettingsTab` builds them in `display()`. `manifest.json` already has
`minAppVersion` 1.13.0. Reference implementation: `src/ui/settings/SettingsTab.ts` in
MMoMM-org/obsidian-manabi.

Also affected: `joinSettings()` in `test/obsidian/shots.mjs` (relies on the flat DOM of
`.orbital-settings`), the settings tests and the Obsidian mock, `styles.css`, and the
documentation images of the settings.

---
*This file is managed by the xdd-meta skill.*
