---
title: "Orbital's settings in Obsidian's settings search"
status: approved
version: "1.0"
---

# Implementation Plan

## Validation Checklist

### CRITICAL GATES (Must Pass)

- [x] All `[NEEDS CLARIFICATION: ...]` markers have been addressed
- [x] All specification file paths are correct and exist
- [x] Each phase follows TDD: Prime → Test → Implement → Validate
- [x] Every task has verifiable success criteria
- [x] A developer could follow this plan independently

### QUALITY CHECKS (Should Pass)

- [x] Context priming section is complete
- [x] All implementation phases are defined with linked phase files
- [x] Dependencies between phases are clear (no circular dependencies)
- [x] Parallel work is properly tagged with `[parallel: true]`
- [x] Activity hints provided for specialist selection `[activity: type]`
- [x] Every phase references relevant SDD sections
- [x] Every test references PRD acceptance criteria
- [x] Integration & E2E tests defined in final phase
- [x] Project commands match actual project setup

---

## Output Schema

### PLAN Status Report

| Field | Value |
|-------|-------|
| specId | 003-declarative-settings |
| status | COMPLETE |
| phases | 2 |
| totalTasks | 8 (2 of them validate a phase) |
| parallelTasks | 1 |
| clarificationsRemaining | 0 |

---

## Specification Compliance Guidelines

### Deviation Protocol

When implementation requires changes from the specification:
1. Document the deviation with clear rationale
2. Obtain approval before proceeding
3. Update SDD when the deviation improves the design
4. Record all deviations in this plan for traceability

## Metadata Reference

- `[parallel: true]` - Tasks that can run concurrently
- `[ref: document/section]` - Links to specifications
- `[activity: type]` - Activity hint for specialist agent selection
- `[model: routine|hard|frontier]` - Overrides the spec's model tier (`hard`) for this task

---

## Context Priming

*GATE: Read all files in this section before starting any implementation.*

**Specification**:

- `docs/XDD/specs/003-declarative-settings/requirements.md` - Product Requirements
- `docs/XDD/specs/003-declarative-settings/solution.md` - Solution Design
- `test/CLAUDE.md` - Rules for unit tests, live tests and images

**Key Design Decisions**:

- **ADR-1**: The page is data in `settingDefinitions.ts`; `SettingsTab.ts` handles the values.
- **ADR-2**: All values go through `getControlValue` / `setControlValue`, with a table of effects.
- **ADR-3**: Obsidian's folder picker replaces `FolderSuggest`.
- **ADR-4**: Obsidian's number field with `min`, `validate` and the default value.
- **ADR-5**: The mock does not draw the page; drawing and search are checked live.

**Implementation Context**:

```bash
npm test                    # unit tests
npm run typecheck           # src/ and tests
npm run lint                # lint
npm run build               # type check and build
npm run live:test           # tests in a real Obsidian
npm run live:shots          # documentation images; -- --only <name>,<name> for some
```

Work on the branch `feature/declarative-settings`; one commit per task.

---

## Implementation Phases

Each phase is defined in a separate file. Tasks follow red-green-refactor: **Prime** (understand context), **Test** (red), **Implement** (green), **Validate** (refactor + verify).

> **Tracking Principle**: Track logical units that produce verifiable outcomes. The TDD cycle is the method, not separate tracked items.

- [x] [Phase 1: The declarative page](phase-1.md)
- [ ] [Phase 2: Live tests, images and docs](phase-2.md)

---

## Coverage

| Acceptance criteria | Tasks |
|---|---|
| AC-1.1, AC-1.2, AC-1.3 | T1.1, T2.1 |
| AC-2.1 | T1.1, T2.2 |
| AC-2.2 | T1.1 |
| AC-3.1, AC-3.3, AC-3.4, AC-3.5 | T1.2 |
| AC-3.2 | T1.2, T2.1 |
| AC-4.1 | T1.1, T2.1 |
| AC-4.2 | T1.1 |
| AC-5.1 | T1.1 |
| AC-5.2 | T1.2 |
| AC-6.1 | T1.2, T2.1 |

| SDD component | Tasks |
|---|---|
| `settingDefinitions` | T1.1 |
| `SettingsTab` | T1.2 |
| `HeaderSection`, `styles.css` | T1.3, T2.2 |

## Plan Verification

| Criterion | Status |
|-----------|--------|
| A developer can follow this plan without additional clarification | ✅ |
| Every task produces a verifiable deliverable | ✅ |
| All PRD acceptance criteria map to specific tasks | ✅ |
| All SDD components have implementation tasks | ✅ |
| Dependencies are explicit with no circular references | ✅ |
| Parallel opportunities are marked with `[parallel: true]` | ✅ |
| Each task has specification references `[ref: ...]` | ✅ |
| Project commands in Context Priming are accurate | ✅ |
| All phase files exist and are linked from this manifest as `[Phase N: Title](phase-N.md)` | ✅ |
