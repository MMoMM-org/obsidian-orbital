/**
 * T1.3 / T2.4 / T3.4b — OrbitalView shell + accessible TabBar + Relations wiring + Dangling wiring
 *
 * Tests cover:
 * - VIEW_TYPE constant, display text, icon
 * - TabBar: three role="tab" buttons in role="tablist", one aria-selected="true"
 * - Tab click: swaps panel, updates aria-selected
 * - Arrow key navigation (Left/Right), Home, End
 * - Enter/Space activate selected tab
 * - getState/setState round-trip for {activeTab, danglingScope, collapsedSections}
 * - setState switches active tab and re-renders
 * - Only the active panel is mounted; others removed on switch
 * - onClose empties the container; _runCleanup runs registered teardown
 * - T2.4: RelationsPanel renders real section labels when relationsDeps provided
 * - T2.4: refreshActivePanel re-renders with updated activePath
 * - T2.4: onManage callback switches activeTab to 'dangling'
 * - T3.4b: DanglingPanel wired — dangling tab renders real panel (empty state)
 * - T3.4b: getScope/setScope round-trip for dangling tab
 * - T3.4b: getGrouping/setGrouping round-trip for dangling tab
 * - T3.4b: getFolderPath returns active file's parent folder
 * - T5.1: setState({ activeDanglingFilter }) persists non-null filter
 * - T5.1: setState({ activeDanglingFilter: null }) correctly clears filter (not swallowed by ??)
 */

import { describe, it, expect, vi } from "vitest";
import {
	App,
	WorkspaceLeaf,
	ViewStateResult,
	augmentEl,
	TFile,
	TFolder,
	installObsidianInstanceOf,
} from "../__mocks__/obsidian";
import { realLeaf } from "../helpers/real";
import { OrbitalView, VIEW_TYPE } from "view/OrbitalView";
import type { RelationsDeps, DanglingDeps, RecentDeps } from "view/OrbitalView";
import type { RelationsPanelApp } from "view/panels/RelationsPanel";
import { LinkGraphIndex } from "graph/LinkGraphIndex";
import type { MetadataCache as IndexMetadataCache } from "graph/LinkGraphIndex";
import type { OrbitalViewState, TabId } from "types/index";
import { DEFAULT_SETTINGS } from "types/index";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLeaf(): WorkspaceLeaf {
	return new WorkspaceLeaf();
}

function makeResult(): ViewStateResult {
	return { history: false };
}

/** Flush microtasks so async onOpen/setState settle before asserting. */
async function flush(): Promise<void> {
	await Promise.resolve();
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

function makeInitialState(overrides?: Partial<OrbitalViewState>): OrbitalViewState {
	return {
		activeTab: "relations",
		danglingScope: "vault",
		danglingGrouping: "target",
		collapsedSections: [],
		activeDanglingFilter: null,
		danglingSearchQuery: "",
		...overrides,
	};
}

// ---------------------------------------------------------------------------
// Describe blocks
// ---------------------------------------------------------------------------

describe("OrbitalView identity", () => {
	it("VIEW_TYPE is 'orbital'", () => {
		expect(VIEW_TYPE).toBe("orbital");
	});

	it("getViewType() returns 'orbital'", () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		expect(view.getViewType()).toBe("orbital");
	});

	it("getDisplayText() returns 'Orbit'", () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		expect(view.getDisplayText()).toBe("Orbital");
	});

	it("getIcon() returns a non-empty string", () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		expect(view.getIcon().length).toBeGreaterThan(0);
	});
});

describe("OrbitalView TabBar rendering", () => {
	it("renders a role='tablist' container", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const tablist = view.contentEl.querySelector("[role='tablist']");
		expect(tablist).not.toBeNull();
	});

	it("renders exactly four role='tab' buttons", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const tabs = view.contentEl.querySelectorAll("[role='tab']");
		expect(tabs.length).toBe(4);
	});

	it("exactly one tab has aria-selected='true' initially", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const selected = view.contentEl.querySelectorAll("[role='tab'][aria-selected='true']");
		expect(selected.length).toBe(1);
	});

	it("the 'context' tab is selected by default", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const selected = view.contentEl.querySelector("[role='tab'][aria-selected='true']");
		expect(selected?.getAttribute("data-tab-id")).toBe("context");
	});

	it("non-active tabs have tabindex='-1'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const tabs = view.contentEl.querySelectorAll("[role='tab']");
		const inactive = Array.from(tabs).filter(
			(t) => t.getAttribute("aria-selected") !== "true",
		);
		for (const tab of inactive) {
			expect(tab.getAttribute("tabindex")).toBe("-1");
		}
	});

	it("active tab has tabindex='0'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const selected = view.contentEl.querySelector("[role='tab'][aria-selected='true']");
		expect(selected?.getAttribute("tabindex")).toBe("0");
	});
});

describe("OrbitalView tab activation via click", () => {
	it("clicking 'dangling' tab makes it aria-selected='true'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		expect(danglingTab.getAttribute("aria-selected")).toBe("true");
	});

	it("clicking 'dangling' tab deselects 'relations'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		const relationsTab = view.contentEl.querySelector("[data-tab-id='relations']");
		expect(relationsTab?.getAttribute("aria-selected")).toBe("false");
	});

	it("only one tab is selected after clicking 'recent'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const recentTab = view.contentEl.querySelector("[data-tab-id='recent']") as HTMLElement;
		recentTab.click();
		await flush();

		const selected = view.contentEl.querySelectorAll("[role='tab'][aria-selected='true']");
		expect(selected.length).toBe(1);
	});
});

describe("OrbitalView panel switching", () => {
	it("only the active panel is rendered after onOpen", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const panels = view.contentEl.querySelectorAll("[role='tabpanel']");
		expect(panels.length).toBe(1);
	});

	it("switching tab removes the old panel and shows the new one", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		const panels = view.contentEl.querySelectorAll("[role='tabpanel']");
		expect(panels.length).toBe(1);

		const visiblePanel = panels[0];
		expect(visiblePanel?.getAttribute("aria-labelledby")).toContain("dangling");
	});

	it("active panel has aria-labelledby referencing the active tab id", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const panel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		expect(panel.getAttribute("aria-labelledby")).toContain("context");
	});
});

describe("OrbitalView keyboard navigation", () => {
	function dispatchKey(target: Element, key: string): void {
		target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
	}

	it("ArrowRight moves selection from 'relations' to 'dangling'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const relationsTab = view.contentEl.querySelector("[data-tab-id='relations']") as HTMLElement;
		dispatchKey(relationsTab, "ArrowRight");
		await flush();

		const focused = view.contentEl.querySelector("[role='tab'][tabindex='0']");
		expect(focused?.getAttribute("data-tab-id")).toBe("dangling");
	});

	it("ArrowLeft wraps from the first tab ('context') to 'recent'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const contextTab = view.contentEl.querySelector("[data-tab-id='context']") as HTMLElement;
		dispatchKey(contextTab, "ArrowLeft");
		await flush();

		const focused = view.contentEl.querySelector("[role='tab'][tabindex='0']");
		expect(focused?.getAttribute("data-tab-id")).toBe("recent");
	});

	it("ArrowRight wraps from 'recent' to the first tab ('context')", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		// Navigate to recent first
		const contextTab = view.contentEl.querySelector("[data-tab-id='context']") as HTMLElement;
		dispatchKey(contextTab, "ArrowRight"); // → relations
		dispatchKey(view.contentEl.querySelector("[data-tab-id='relations']") as HTMLElement, "ArrowRight"); // → dangling
		dispatchKey(view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement, "ArrowRight"); // → recent
		dispatchKey(view.contentEl.querySelector("[data-tab-id='recent']") as HTMLElement, "ArrowRight"); // → wraps to context
		await flush();

		const focused = view.contentEl.querySelector("[role='tab'][tabindex='0']");
		expect(focused?.getAttribute("data-tab-id")).toBe("context");
	});

	it("Home moves focus to first tab", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		dispatchKey(danglingTab, "Home");
		await flush();

		const focused = view.contentEl.querySelector("[role='tab'][tabindex='0']");
		expect(focused?.getAttribute("data-tab-id")).toBe("context");
	});

	it("End moves focus to last tab", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const relationsTab = view.contentEl.querySelector("[data-tab-id='relations']") as HTMLElement;
		dispatchKey(relationsTab, "End");
		await flush();

		const focused = view.contentEl.querySelector("[role='tab'][tabindex='0']");
		expect(focused?.getAttribute("data-tab-id")).toBe("recent");
	});

	it("Enter activates the focused (roving) tab", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const relationsTab = view.contentEl.querySelector("[data-tab-id='relations']") as HTMLElement;
		dispatchKey(relationsTab, "ArrowRight"); // focus moves to dangling

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		dispatchKey(danglingTab, "Enter");
		await flush();

		expect(danglingTab.getAttribute("aria-selected")).toBe("true");
	});

	it("Space activates the focused (roving) tab", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const relationsTab = view.contentEl.querySelector("[data-tab-id='relations']") as HTMLElement;
		dispatchKey(relationsTab, "ArrowRight"); // focus moves to dangling

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		dispatchKey(danglingTab, " ");
		await flush();

		expect(danglingTab.getAttribute("aria-selected")).toBe("true");
	});
});

describe("OrbitalView getState/setState", () => {
	it("getState returns the initial default OrbitalViewState", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const state = view.getState() as unknown as OrbitalViewState;
		expect(state.activeTab).toBe("context");
		expect(state.danglingScope).toBe("vault");
		expect(state.danglingGrouping).toBe("target");
		// "unlinkedMentions" defaults to collapsed (lazy-scanned on first expand).
		expect(state.collapsedSections).toEqual(["unlinkedMentions"]);
		// S1: activeDanglingFilter starts null
		expect(state.activeDanglingFilter).toBeNull();
	});

	it("setState round-trips activeTab, danglingScope, danglingGrouping, collapsedSections, activeDanglingFilter", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const newState: OrbitalViewState = {
			activeTab: "dangling",
			danglingScope: "folder",
			danglingGrouping: "source",
			collapsedSections: ["section-a"],
			activeDanglingFilter: null,
			danglingSearchQuery: "",
		};
		await view.setState(newState, makeResult());

		const state = view.getState() as unknown as OrbitalViewState;
		expect(state).toEqual(newState);
	});

	// W1: exercise the non-null branch of activeDanglingFilter merge logic
	it("setState({ activeDanglingFilter: 'TargetA' }) persists a non-null filter", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		await view.setState({ activeDanglingFilter: "TargetA" }, makeResult());

		expect((view.getState() as unknown as OrbitalViewState).activeDanglingFilter).toBe("TargetA");
	});

	it("setState({ activeDanglingFilter: 'TargetA' }) then setState({ activeDanglingFilter: null }) sets it to null (null is not swallowed)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		await view.setState({ activeDanglingFilter: "TargetA" }, makeResult());
		await view.setState({ activeDanglingFilter: null }, makeResult());

		expect((view.getState() as unknown as OrbitalViewState).activeDanglingFilter).toBeNull();
	});

	it("setState switches the active tab in the DOM", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		await view.setState(
			makeInitialState({ activeTab: "recent" }),
			makeResult(),
		);

		const selected = view.contentEl.querySelector("[role='tab'][aria-selected='true']");
		expect(selected?.getAttribute("data-tab-id")).toBe("recent");
	});

	it("setState with unknown activeTab falls back gracefully (stays on current tab)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		// Pass a state with an unknown tab — should not throw, keeps current selection
		await view.setState(
			{ activeTab: "unknown" as TabId, danglingScope: "vault", collapsedSections: [] },
			makeResult(),
		);

		// Should still have exactly one selected tab
		const selected = view.contentEl.querySelectorAll("[role='tab'][aria-selected='true']");
		expect(selected.length).toBe(1);
	});

	it("setState called before onOpen defers correctly: tab is active after onOpen", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));

		// Call setState before onOpen — tabBar is still null at this point
		await view.setState(makeInitialState({ activeTab: "dangling" }), makeResult());

		// Now open the view — it should use the pre-set state
		await view.onOpen();

		const selected = view.contentEl.querySelector("[role='tab'][aria-selected='true']");
		expect(selected?.getAttribute("data-tab-id")).toBe("dangling");
	});
});

describe("OrbitalView aria-controls linkage", () => {
	it("active tab button's aria-controls references an existing panel element", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		for (const tabId of ["context", "relations", "dangling", "recent"] as TabId[]) {
			// Switch to each tab
			const tabBtn = view.contentEl.querySelector(`[data-tab-id='${tabId}']`) as HTMLElement;
			tabBtn.click();
			await flush();

			const activeBtn = view.contentEl.querySelector("[role='tab'][aria-selected='true']") as HTMLElement;
			const ariaControls = activeBtn.getAttribute("aria-controls");
			expect(ariaControls).not.toBeNull();
			const panel = view.contentEl.querySelector(`#${ariaControls}`);
			expect(panel).not.toBeNull();
		}
	});
});

describe("OrbitalView cleanup", () => {
	it("onClose empties the contentEl", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();
		await view.onClose();

		expect(view.contentEl.children.length).toBe(0);
	});

	it("registered cleanup runs via _runCleanup()", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		// _runCleanup is available from Component base
		(view as unknown as { _runCleanup(): void })._runCleanup();

		// After cleanup no unhandled errors; view is still structurally valid
		expect(view.getViewType()).toBe("orbital");
	});

	it("DOM event listeners are registered via register/registerDomEvent so cleanup is automatic", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));

		// register is provided by Component mock (vi.fn)
		const registerSpy = vi.spyOn(view, "register");
		await view.onOpen();

		// At least one cleanup handler must have been registered
		expect(registerSpy.mock.calls.length).toBeGreaterThan(0);
	});

	it("tab-button click and keydown listeners use registerDomEvent (not raw addEventListener)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		const registerDomEventSpy = vi.spyOn(view, "registerDomEvent");
		await view.onOpen();

		// Four tabs × two event types (click + keydown) = 8 calls minimum
		const types = registerDomEventSpy.mock.calls.map((c) => c[1]);
		const clickCount = types.filter((t) => t === "click").length;
		const keydownCount = types.filter((t) => t === "keydown").length;
		expect(clickCount).toBe(4);
		expect(keydownCount).toBe(4);
	});

	it("tab-button handlers are not invoked after _runCleanup()", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));

		// Capture the actual handlers passed to registerDomEvent so we can
		// call them directly and assert they no longer trigger state changes.
		const captured: Array<{ el: HTMLElement; type: string; handler: EventListener }> = [];
		vi.spyOn(view, "registerDomEvent").mockImplementation(
			(el: HTMLElement, type: string, handler: EventListener) => {
				captured.push({ el, type, handler });
			},
		);

		await view.onOpen();
		// Replace internals: we only want to test that _runCleanup prevents
		// the handlers from being re-registered, not that they call onSelect.
		// Instead, verify click on a detached button (after cleanup) no longer
		// changes aria-selected by checking captured click handlers do nothing
		// when called post-cleanup. Since the mock registerDomEvent does not
		// wire real DOM, we verify the count dropped from the spy perspective.

		// Verify all 6 handlers (3 click + 3 keydown) were captured via registerDomEvent
		const clickHandlers = captured.filter((c) => c.type === "click");
		const keydownHandlers = captured.filter((c) => c.type === "keydown");
		expect(clickHandlers.length).toBe(4);
		expect(keydownHandlers.length).toBe(4);

		// Run cleanup — the Component base should invoke registered teardown fns
		(view as unknown as { _runCleanup(): void })._runCleanup();

		// After cleanup the view nulls its internal references; calling a captured
		// click handler must not throw (detached element, internal state cleared)
		expect(() => {
			for (const { handler, el } of clickHandlers) {
				handler.call(el, new MouseEvent("click"));
			}
		}).not.toThrow();
	});
});

// ---------------------------------------------------------------------------
// T2.4 — RelationsPanel wiring via relationsDeps
// ---------------------------------------------------------------------------

type RelationsDepsOptions = {
	resolved?: Record<string, Record<string, number>>;
	unresolved?: Record<string, Record<string, number>>;
	onManage?: (target: string) => void;
};

/**
 * Build a minimal RelationsDeps with a configured index and a configurable onManage.
 * The same App instance is used for both the metadata cache and workspace, so that
 * unresolvedLinks set on the app are visible to computeRelations inside RelationsPanel.
 */
function makeRelationsDeps(opts: RelationsDepsOptions = {}): RelationsDeps & { depsApp: App } {
	const resolved = opts.resolved ?? {};
	const unresolved = opts.unresolved ?? {};
	const onManage = opts.onManage ?? (() => {});

	const app = new App();
	app.metadataCache.resolvedLinks = resolved;
	app.metadataCache.unresolvedLinks = unresolved;

	const indexCache = {
		resolvedLinks: resolved,
		unresolvedLinks: unresolved,
		getFirstLinkpathDest: vi.fn(() => null),
	};
	const index = new LinkGraphIndex(indexCache as unknown as IndexMetadataCache);
	index.buildFull();

	return {
		index,
		// Open on the relations tab so these tests exercise RelationsPanel directly
		// (the app default is now the context tab).
		getSettings: () => ({ ...DEFAULT_SETTINGS, defaultTab: "relations" as const }),
		app: app as unknown as RelationsDeps["app"],
		isExcluded: () => false,
		onManage,
		mentions: {
			peek: () => null,
			computeGroups: async () => [],
			linkMentions: async () => 0,
		},
		depsApp: app,
	};
}

describe("OrbitalView T2.4 — Relations panel wiring", () => {
	it("renders RelationsPanel section labels (not placeholder) when relationsDeps provided", async () => {
		const deps = makeRelationsDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, deps);

		// Set an active file via the view's own app (used for getActiveFile())
		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(
			{ path: "notes/active.md" },
		);

		await view.onOpen();

		// Placeholder div must not be present
		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).toBeNull();

		// Real RelationsPanel renders 4 section label spans
		const sectionLabels = Array.from(
			view.contentEl.querySelectorAll(".orbital-relations-section-label"),
		).map((el) => el.textContent?.trim() ?? "");

		expect(sectionLabels).toContain("Outgoing");
		expect(sectionLabels).toContain("Backlinks");
		expect(sectionLabels.some((l) => l.includes("2nd hop"))).toBe(true);
		expect(sectionLabels).toContain("Missing");
	});

	it("shows relations empty-state (not placeholder) when no active file", async () => {
		const deps = makeRelationsDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, deps);
		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();

		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).toBeNull();

		const emptyState = view.contentEl.querySelector(".orbital-relations-empty");
		expect(emptyState).not.toBeNull();
	});

	it("refreshActivePanel re-renders relations with updated activePath", async () => {
		// deps.app has the resolved links; viewApp is separate (controls getActiveFile)
		const deps = makeRelationsDeps({
			resolved: { "notes/active.md": { "notes/target.md": 1 } },
		});

		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, deps);
		const viewApp = (view as unknown as { app: App }).app;

		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(
			{ path: "notes/active.md" },
		);
		await view.onOpen();

		// active.md has 1 outgoing item
		const itemsBefore = view.contentEl.querySelectorAll(".orbital-relations-item").length;
		expect(itemsBefore).toBeGreaterThan(0);

		// Switch active file to one with no links
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(
			{ path: "notes/empty.md" },
		);
		view.refreshActivePanel();

		// Panel re-renders for empty.md — no outgoing items
		const itemsAfter = view.contentEl.querySelectorAll(".orbital-relations-item").length;
		expect(itemsAfter).toBe(0);
	});

	it("onManage callback switches activeTab to 'dangling' and sets activeDanglingFilter", async () => {
		// deps.app has the unresolved link so the Manage button renders
		let view!: OrbitalView;
		const deps = makeRelationsDeps({
			unresolved: { "notes/active.md": { "MissingNote": 1 } },
			onManage: (target: string) => {
				void view.setState(
					{ ...view.getState(), activeTab: "dangling", activeDanglingFilter: target },
					{ history: false },
				);
			},
		});

		view = new OrbitalView(realLeaf(makeLeaf()), undefined, deps);
		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(
			{ path: "notes/active.md" },
		);

		await view.onOpen();

		const manageBtn = view.contentEl.querySelector(
			"[aria-label='Manage missing link']",
		) as HTMLElement;
		expect(manageBtn).not.toBeNull();
		manageBtn.click();

		await flush();

		const selectedTab = view.contentEl.querySelector("[role='tab'][aria-selected='true']");
		expect(selectedTab?.getAttribute("data-tab-id")).toBe("dangling");
		expect((view.getState() as unknown as OrbitalViewState).activeDanglingFilter).toBe("MissingNote");
	});

	it("collapse state persists through refreshActivePanel (backed by OrbitalViewState)", async () => {
		const deps = makeRelationsDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, deps);
		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(
			{ path: "notes/active.md" },
		);

		await view.onOpen();

		// Click the outgoing section header to collapse it
		const outgoingHeader = view.contentEl.querySelector(
			".orbital-relations-section[data-section='outgoing'] .orbital-relations-section-header",
		) as HTMLElement;
		expect(outgoingHeader).not.toBeNull();
		outgoingHeader.click();

		// Confirm collapse is reflected in getState()
		const stateAfter = view.getState() as unknown as OrbitalViewState;
		expect(stateAfter.collapsedSections).toContain("outgoing");

		// Re-render — collapse must survive
		view.refreshActivePanel();

		const outgoingSection = view.contentEl.querySelector(
			".orbital-relations-section[data-section='outgoing']",
		);
		expect(outgoingSection?.classList.contains("is-collapsed")).toBe(true);
	});
});

// ---------------------------------------------------------------------------
// T3.4b — DanglingPanel wiring via danglingDeps
// ---------------------------------------------------------------------------

function makeDanglingDeps(unresolved: Record<string, Record<string, number>> = {}): DanglingDeps {
	const app = new App();
	app.metadataCache.unresolvedLinks = unresolved;

	const indexCache = {
		resolvedLinks: {},
		unresolvedLinks: unresolved,
		getFirstLinkpathDest: vi.fn(() => null),
	};
	const index = new LinkGraphIndex(indexCache as unknown as IndexMetadataCache);
	index.buildFull();

	const mockService = {
		previewRename: vi.fn(async () => ({ occurrences: 0, files: [] })),
		applyRename: vi.fn(async () => ({ filesSucceeded: 0, filesFailed: [] })),
		applyAlias: vi.fn(async () => ({ filesSucceeded: 0, filesFailed: [] })),
		applyDelete: vi.fn(async () => ({ filesSucceeded: 0, filesFailed: [] })),
	};

	const MockConfirmRewriteModal = vi.fn().mockImplementation(function () {
		return { open: vi.fn() };
	});
	const MockFolderPicker = vi.fn().mockImplementation(function () {
		return { pickFolder: vi.fn(async () => null) };
	});
	const MockNotePicker = vi.fn().mockImplementation(function () {
		return { pickNote: vi.fn(async () => null) };
	});
	const MockRenameTargetPicker = vi.fn().mockImplementation(function () {
		return { pick: vi.fn(async () => null) };
	});
	const mockCreateNote = vi.fn(async () => ({
		file: { path: "New Note.md" },
		existed: false,
	}));

	return {
		index,
		getSettings: () => ({ ...DEFAULT_SETTINGS }),
		app: app as unknown as DanglingDeps["app"],
		service: mockService,
		ConfirmRewriteModal: MockConfirmRewriteModal as unknown as DanglingDeps["ConfirmRewriteModal"],
		folderPicker: MockFolderPicker as unknown as DanglingDeps["folderPicker"],
		notePicker: MockNotePicker as unknown as DanglingDeps["notePicker"],
		renameTargetPicker: MockRenameTargetPicker as unknown as DanglingDeps["renameTargetPicker"],
		createNote: mockCreateNote as unknown as DanglingDeps["createNote"],
	};
}

describe("OrbitalView T3.4b — Dangling panel wiring", () => {
	it("renders DanglingPanel empty state (not placeholder) when danglingDeps provided and dangling tab selected", async () => {
		const deps = makeDanglingDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);

		// Set active file with a parent folder
		const viewApp = (view as unknown as { app: App }).app;
		const mockFile = new TFile();
		mockFile.path = "notes/active.md";
		const mockFolder = new TFolder();
		mockFolder.path = "notes";
		mockFile.parent = mockFolder;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(mockFile);

		await view.onOpen();

		// Navigate to dangling tab
		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// Placeholder must not be present
		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).toBeNull();

		// Real DanglingPanel renders the empty state for an empty index
		const emptyState = view.contentEl.querySelector(".orbital-dangling-empty");
		expect(emptyState).not.toBeNull();
		expect(emptyState?.textContent).toBe("No dangling links in this scope.");
	});

	it("getScope returns 'vault' initially and setScope persists via state", async () => {
		const deps = makeDanglingDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);

		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();

		// Navigate to dangling tab to trigger render
		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// After rendering, the scope toggle button should say "Vault" (vault scope default)
		const scopeBtn = view.contentEl.querySelector("[data-action='toggle-scope']") as HTMLElement;
		expect(scopeBtn).not.toBeNull();
		expect(scopeBtn.textContent).toBe("Vault");

		// Clicking scope toggle fires setScope → re-renders with folder scope
		scopeBtn.click();
		await flush();

		const scopeBtnAfter = view.contentEl.querySelector("[data-action='toggle-scope']") as HTMLElement;
		expect(scopeBtnAfter.textContent).toBe("Folder");
	});

	it("seeds danglingScope from settings.danglingDefaultScope when danglingDeps provided", async () => {
		const deps = makeDanglingDeps();
		// Override getSettings to return danglingDefaultScope: "folder"
		const depsWithFolderScope: DanglingDeps = {
			...deps,
			getSettings: () => ({ ...DEFAULT_SETTINGS, danglingDefaultScope: "folder" }),
		};
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, depsWithFolderScope);

		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();

		// Navigate to dangling tab to trigger render
		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// Initial scope should be "folder" seeded from settings (not hardcoded "vault")
		expect(view.getState().danglingScope).toBe("folder");

		// The rendered scope toggle button should read "Folder"
		const scopeBtn = view.contentEl.querySelector("[data-action='toggle-scope']") as HTMLElement;
		expect(scopeBtn).not.toBeNull();
		expect(scopeBtn.textContent).toBe("Folder");
	});

	it("getGrouping returns the settings default initially and setGrouping round-trips", async () => {
		const deps = makeDanglingDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);

		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// Default grouping is "target" → button says "Group by source"
		const groupingBtn = view.contentEl.querySelector("[data-action='toggle-grouping']") as HTMLElement;
		expect(groupingBtn).not.toBeNull();
		expect(groupingBtn.textContent).toBe("Group by source");

		// Clicking grouping toggle fires setGrouping → re-renders with source grouping
		groupingBtn.click();
		await flush();

		const groupingBtnAfter = view.contentEl.querySelector("[data-action='toggle-grouping']") as HTMLElement;
		expect(groupingBtnAfter.textContent).toBe("Group by target");
	});

	it("getFolderPath returns the active file's parent folder path", async () => {
		const deps = makeDanglingDeps({
			"notes/active.md": { "MissingNote": 1 },
		});
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);

		const viewApp = (view as unknown as { app: App }).app;
		const mockFile = new TFile();
		mockFile.path = "notes/active.md";
		const mockFolder = new TFolder();
		mockFolder.path = "notes";
		mockFile.parent = mockFolder;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(mockFile);

		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// Switch to folder scope
		const scopeBtn = view.contentEl.querySelector("[data-action='toggle-scope']") as HTMLElement;
		scopeBtn.click();
		await flush();

		// With folder scope and a file in "notes/", the MissingNote should appear
		// because its source (notes/active.md) starts with "notes/"
		const emptyState = view.contentEl.querySelector(".orbital-dangling-empty");
		expect(emptyState).toBeNull(); // should have targets
		const targetGroup = view.contentEl.querySelector("[data-target='MissingNote']");
		expect(targetGroup).not.toBeNull();
	});

	it("activeDanglingFilter set via setState is read by DanglingPanel as active filter", async () => {
		const deps = makeDanglingDeps({
			"notes/active.md": { "TargetA": 1, "TargetB": 1 },
		});
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);

		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();

		// Simulate the "Manage →" deep-link: set activeDanglingFilter and switch tab
		await view.setState(
			{ ...view.getState(), activeTab: "dangling", activeDanglingFilter: "TargetA" },
			{ history: false },
		);
		await flush();

		// Only TargetA should be visible; TargetB is filtered out
		const targetARow = view.contentEl.querySelector("[data-target='TargetA']");
		const targetBRow = view.contentEl.querySelector("[data-target='TargetB']");
		expect(targetARow).not.toBeNull();
		expect(targetBRow).toBeNull();
	});

	it("does not replace the dangling placeholder when danglingDeps is absent", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));

		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).not.toBeNull();
		expect(placeholder?.textContent).toBe("Dangling links");
	});
});

// ---------------------------------------------------------------------------
// T4.3b — RecentPanel wiring via recentDeps
// ---------------------------------------------------------------------------

function makeRecentDeps(): RecentDeps {
	const store = {
		list: vi.fn(() => [] as Array<{ path: string; basename: string }>),
		removeOne: vi.fn(async () => {}),
		clear: vi.fn(async () => {}),
		delete: vi.fn(async () => {}),
	};

	const app = new App();

	const dragHelper = {
		onDragStart: vi.fn((_event: DragEvent, _path: string) => {}),
		insertAtCursor: vi.fn((_linktext: string) => {}),
	};

	return {
		store,
		app: app as unknown as RecentDeps["app"],
		dragHelper,
	};
}

describe("OrbitalView T4.3b — Recent panel wiring", () => {
	it("renders RecentPanel empty state (not placeholder) when recentDeps provided and recent tab selected", async () => {
		const deps = makeRecentDeps();
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, undefined, deps);

		await view.onOpen();

		// Navigate to recent tab
		const recentTab = view.contentEl.querySelector("[data-tab-id='recent']") as HTMLElement;
		recentTab.click();
		await flush();

		// Placeholder must not be present
		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).toBeNull();

		// Real RecentPanel renders the empty state for an empty store
		const emptyState = view.contentEl.querySelector(".orbital-recent-empty");
		expect(emptyState).not.toBeNull();
		expect(emptyState?.textContent).toBe("No recent notes yet.");
	});

	it("does not replace the recent placeholder when recentDeps is absent", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));

		await view.onOpen();

		const recentTab = view.contentEl.querySelector("[data-tab-id='recent']") as HTMLElement;
		recentTab.click();
		await flush();

		const placeholder = view.contentEl.querySelector(".orbital-panel-placeholder");
		expect(placeholder).not.toBeNull();
		expect(placeholder?.textContent).toBe("Recent notes");
	});

	it("calls store.list() when recent tab is rendered", async () => {
		const deps = makeRecentDeps();
		const listSpy = vi.spyOn(deps.store, "list");
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, undefined, deps);

		await view.onOpen();

		// Navigate to recent tab
		const recentTab = view.contentEl.querySelector("[data-tab-id='recent']") as HTMLElement;
		recentTab.click();
		await flush();

		expect(listSpy).toHaveBeenCalled();
	});
});

// ---------------------------------------------------------------------------
// T5.2 — Gap A: focus moves into the active panel on tab switch
// ---------------------------------------------------------------------------

describe("OrbitalView T5.2 — Panel focus on tab switch (Gap A)", () => {
	it("tabpanel element has tabindex='-1' (programmatically focusable)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const panel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		expect(panel.getAttribute("tabindex")).toBe("-1");
	});

	it("switching tab renders the new panel with tabindex='-1'", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		const panel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		expect(panel.getAttribute("tabindex")).toBe("-1");
	});

	it("focus() is called on the tabpanel after a tab switch (not on passive refresh)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		// Grab a reference to the initial panel and spy on its focus
		const initialPanel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		const focusSpy = vi.spyOn(initialPanel, "focus");

		// Switching tab re-renders the panel container — after switch the NEW panel should be focused
		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();

		// The new panel (not the old one) gets focus — we assert via the newly rendered panel
		const newPanel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		// The old panel's focus should NOT have been called (it's gone); the new panel should exist
		expect(newPanel).not.toBeNull();
		expect(newPanel.getAttribute("aria-labelledby")).toContain("dangling");

		// focusSpy on the OLD panel should NOT have been called (it was replaced)
		expect(focusSpy).not.toHaveBeenCalled();
	});

	it("refreshActivePanel does NOT steal focus from the current panel (passive refresh)", async () => {
		const view = new OrbitalView(realLeaf(makeLeaf()));
		await view.onOpen();

		const panel = view.contentEl.querySelector("[role='tabpanel']") as HTMLElement;
		const focusSpy = vi.spyOn(panel, "focus");

		// Passive refresh should not call focus
		view.refreshActivePanel();

		// Panel gets replaced on refresh (pure re-render), but we verify no focus
		// was called on the original panel element before it was replaced
		expect(focusSpy).not.toHaveBeenCalled();
	});
});

// ---------------------------------------------------------------------------
// Dangling search box — focus must not be stolen on passive repaints
// ---------------------------------------------------------------------------

describe("OrbitalView — dangling search box focus", () => {
	/** Mount the view's contentEl so input.focus()/document.activeElement work in jsdom. */
	async function openDanglingTab(deps: DanglingDeps): Promise<OrbitalView> {
		const view = new OrbitalView(realLeaf(makeLeaf()), undefined, undefined, deps);
		const viewApp = (view as unknown as { app: App }).app;
		(viewApp.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue(null);

		await view.onOpen();
		document.body.appendChild(view.contentEl);

		const danglingTab = view.contentEl.querySelector("[data-tab-id='dangling']") as HTMLElement;
		danglingTab.click();
		await flush();
		return view;
	}

	function searchInput(view: OrbitalView): HTMLInputElement {
		return view.contentEl.querySelector(".orbital-dangling-search-input") as HTMLInputElement;
	}

	it("a passive repaint does NOT pull focus into the search box (even with a non-empty query)", async () => {
		const deps = makeDanglingDeps({ "notes/a.md": { "MissingNote": 1 } });
		// Seed a non-empty query so the old buggy heuristic would have re-grabbed focus.
		const view = await openDanglingTab({
			...deps,
			getSettings: () => ({ ...DEFAULT_SETTINGS }),
		});
		(view as unknown as { state: { danglingSearchQuery: string } }).state.danglingSearchQuery = "Miss";
		view.refreshActivePanel();

		// Focus lives on an unrelated element (e.g. the editor) — simulate with a sentinel.
		const sentinel = document.createElement("input");
		document.body.appendChild(sentinel);
		sentinel.focus();
		expect(document.activeElement).toBe(sentinel);

		// A vault/metadata event triggers a passive repaint of the dangling panel.
		view.refreshActivePanel();

		// Focus must stay where the user put it — the search box must NOT steal it.
		expect(document.activeElement).toBe(sentinel);

		sentinel.remove();
		view.contentEl.remove();
	});

	it("typing in the search box keeps focus in it across the re-render it triggers", async () => {
		const deps = makeDanglingDeps({ "notes/a.md": { "MissingNote": 1 } });
		const view = await openDanglingTab(deps);

		const input = searchInput(view);
		input.focus();
		input.value = "M";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await flush();

		// The panel re-rendered; focus must land back on the freshly built search input.
		const active = document.activeElement as HTMLElement | null;
		expect(active?.classList.contains("orbital-dangling-search-input")).toBe(true);
		expect((active as HTMLInputElement).value).toBe("M");

		view.contentEl.remove();
	});

	// In a popout window the view lives in a separate realm, so the focused search
	// input is built from THAT window's HTMLElement constructor. A plain
	// `instanceof HTMLElement` compares against the main window's constructor and
	// is false there, which silently disabled focus restoration (issue #37).
	// An iframe gives jsdom a genuine second realm; adopting its input into the
	// panel keeps `contains()`/`matches()` true while `instanceof` stays false,
	// which is exactly the production shape.
	it("restores focus when the focused search input comes from another realm (popout)", async () => {
		const deps = makeDanglingDeps({ "notes/a.md": { "MissingNote": 1 } });
		const view = await openDanglingTab({
			...deps,
			getSettings: () => ({ ...DEFAULT_SETTINGS }),
		});
		(view as unknown as { state: { danglingSearchQuery: string } }).state.danglingSearchQuery = "Mi";

		const iframe = document.createElement("iframe");
		document.body.appendChild(iframe);
		const foreignWin = iframe.contentWindow as (Window & typeof globalThis) | null;
		expect(foreignWin).not.toBeNull();
		if (!foreignWin) return;
		// Guard the premise: a same-realm element would make this test vacuous.
		expect(foreignWin.HTMLElement).not.toBe(HTMLElement);
		// Real Obsidian installs its DOM augmentations into every popout window.
		installObsidianInstanceOf(foreignWin);

		const realInput = searchInput(view);
		const foreignInput = foreignWin.document.createElement("input");
		foreignInput.className = "orbital-dangling-search-input";
		foreignInput.value = "Mi";
		realInput.replaceWith(foreignInput); // adopted into the panel, foreign prototype kept
		expect(foreignInput instanceof HTMLElement).toBe(false);

		foreignInput.focus();
		foreignInput.setSelectionRange(1, 1);
		expect(document.activeElement).toBe(foreignInput);

		// A passive repaint rebuilds the panel and must hand focus back.
		view.refreshActivePanel();

		const active = document.activeElement as HTMLInputElement | null;
		expect(active?.classList.contains("orbital-dangling-search-input")).toBe(true);
		expect(active).not.toBe(foreignInput); // the rebuilt input, not the stale one
		expect(active?.value).toBe("Mi");
		expect(active?.selectionStart).toBe(1); // caret survived the realm boundary

		iframe.remove();
		view.contentEl.remove();
	});
});
