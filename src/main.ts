import { Plugin, addIcon, setIcon, setTooltip, TFile, TAbstractFile, MarkdownView } from "obsidian";
import type { WorkspaceLeaf } from "obsidian";
import { computeRelations } from "graph/relations";
import { SettingsTab } from "settings/SettingsTab";
import { DEFAULT_SETTINGS, type OrbitalSettings } from "types/index";
import { OrbitalView, VIEW_TYPE } from "view/OrbitalView";
import type { RelationsDeps, DanglingDeps, RecentDeps, ContextDeps } from "view/OrbitalView";
import { LinkGraphIndex } from "graph/LinkGraphIndex";
import { BacklinkCodeBlock } from "codeblock/BacklinkCodeBlock";
import type { BacklinkDeps } from "codeblock/BacklinkCodeBlock";
import { BacklinkFooterManager } from "footer/BacklinkFooterManager";
import { ExclusionMatcher } from "shared/ExclusionMatcher";
import { LinkRewriteService } from "links/LinkRewriteService";
import { MentionLinkService } from "links/MentionLinkService";
import { NotePickerModal, NoteFilePicker } from "modals/NotePickerModal";
import { RenameTargetPicker } from "modals/RenameTargetPicker";
import { ConfirmRewriteModal } from "modals/ConfirmRewriteModal";
import { createNote } from "links/createNote";
import { RecentFilesStore } from "recent/RecentFilesStore";
import { DragInsertHelper } from "recent/DragInsertHelper";
import { createLogger } from "shared/logger";
import type { Logger } from "shared/logger";
import { createRefreshDebouncer, type RefreshDebouncer } from "shared/refreshDebouncer";

/**
 * Custom "orbit" icon — a central body, a tilted orbit ring, and a satellite.
 * Inner SVG markup for a 0 0 100 100 viewBox; uses currentColor so it adopts
 * Obsidian's icon theming. Registered via addIcon() and used as the view icon.
 */
const ORBIT_ICON_ID = "orbital";
const ORBIT_ICON_SVG =
	'<circle cx="50" cy="50" r="12" fill="currentColor"/>' +
	'<ellipse cx="50" cy="50" rx="42" ry="20" fill="none" stroke="currentColor" stroke-width="7" transform="rotate(-25 50 50)"/>' +
	'<circle cx="84" cy="33" r="8" fill="currentColor"/>';

export default class OrbitalPlugin extends Plugin {
	settings: OrbitalSettings = DEFAULT_SETTINGS;

	/** Plugin-scoped link graph index — survives view open/close. */
	_index: LinkGraphIndex = new LinkGraphIndex(
		{ resolvedLinks: {}, unresolvedLinks: {} },
	);

	/** Plugin-scoped unlinked-mentions service — survives view open/close. */
	_mentionService!: MentionLinkService;

	/** Status-bar item showing backlink/2nd-hop counts; null when disabled. */
	_statusBarItem: HTMLElement | null = null;

	/** Plugin-scoped recent-files store — survives view open/close. */
	_recentStore: RecentFilesStore = new RecentFilesStore({
		getSettings: () => this.settings,
		saveSettings: () => this.saveSettings(),
		isExcluded: (path: string) => this._isExcluded(path),
	});

	/** Debounced handler for active-leaf-change events (trailing). */
	_refreshDebouncer: RefreshDebouncer | null = null;

	/** Auto-footer manager — renders backlink footers in reading view + live preview. */
	_footerManager: BacklinkFooterManager | null = null;

	/** Debounced footer content refresh for edits/structural changes. */
	_footerRefreshDebouncer: RefreshDebouncer | null = null;

	/** True once the index has been built (at layout-ready). */
	private _indexBuilt = false;

	/**
	 * Set when a file is created/deleted/renamed AFTER the initial build. These
	 * structural changes alter OTHER files' link resolution (e.g. creating a note
	 * clears danglings that referenced it) — a cross-file effect the per-file
	 * 'resolve' handler can't see. The next 'resolved' (fired once the cache has
	 * re-resolved) consumes this flag to trigger a single debounced rebuild, so
	 * plain edits never pay for a full rebuild.
	 */
	private _structuralChange = false;

	/** Debug logger — gated by the debugLogging setting (read live). */
	_log: Logger = createLogger(() => this.settings.debugLogging);

	async onload(): Promise<void> {
		await this.loadSettings();

		addIcon(ORBIT_ICON_ID, ORBIT_ICON_SVG);

		this._index = new LinkGraphIndex(this.app.metadataCache);

		this._mentionService = new MentionLinkService(
			this.app.vault,
			this.app.fileManager,
			this.app.metadataCache,
			this._index,
			(path: string) => this._isExcluded(path),
		);

		this.registerView(VIEW_TYPE, (leaf) => new OrbitalView(
			leaf,
			undefined,
			this._buildRelationsDeps(),
			this._buildDanglingDeps(),
			this._buildRecentDeps(),
			this._buildContextDeps(),
		));

		this.addCommand({
			id: "open",
			name: "Open",
			callback: () => this.activateView(),
		});

		this.addSettingTab(new SettingsTab(this.app, this));

		this.registerMarkdownCodeBlockProcessor("orbital-backlinks", (source, el, ctx) => {
			ctx.addChild(
				new BacklinkCodeBlock(el, source, ctx.sourcePath, this._buildBacklinkDeps()),
			);
		});

		this._footerManager = new BacklinkFooterManager(this._buildBacklinkDeps());
		this.registerMarkdownPostProcessor(this._footerManager.readingPostProcessor);
		this.registerEditorExtension(this._footerManager.editorExtension());
		this.register(() => this._footerManager?.destroy());

		this._wireEvents();
		this._buildStatusBar();

		console.debug(`${this.manifest.name} loaded (v${this.manifest.version})`);
		this._log.debug("onload complete", {
			debugLogging: this.settings.debugLogging,
			defaultTab: this.settings.defaultTab,
		});
	}

	onunload(): void {
		// Intentionally do NOT detach leaves — Obsidian restores them from layout.
		console.debug(`${this.manifest.name} unloaded`);
	}

	async onExternalSettingsChange(): Promise<void> {
		await this.loadSettings();
	}

	async loadSettings(): Promise<void> {
		const stored = (await this.loadData()) as Partial<OrbitalSettings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	// ---------------------------------------------------------------------------
	// Private — Relations deps factory
	// ---------------------------------------------------------------------------

	/**
	 * Build the RelationsDeps bundle the relations panel needs.
	 *
	 * isExcluded: delegates to _isExcluded (single source of truth).
	 *
	 * onManage: (target) → void
	 *   Switches the active OrbitalView to the 'dangling' tab and stashes the
	 *   target for T5.1 deep-link wiring. Uses dynamic view lookup so it works
	 *   regardless of how many leaves are open.
	 */
	private _buildRelationsDeps(): RelationsDeps {
		return {
			index: this._index,
			getSettings: () => this.settings,
			// Cast: RelationsPanelApp is a structural subset of Obsidian App; the
			// overloaded getLeaf signatures are compatible at runtime but not
			// assignable without this cast.
			app: this.app as unknown as RelationsDeps["app"],
			isExcluded: (path: string): boolean => this._isExcluded(path),
			mentions: this._mentionService,
			onManage: (target: string): void => {
				const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
				for (const leaf of leaves) {
					const view = leaf.view;
					if (view instanceof OrbitalView) {
						// setState sets activeDanglingFilter, which DanglingPanel reads
						// directly via getActiveFilter() on each render.
						void view.setState(
							{ ...view.getState(), activeTab: "dangling", activeDanglingFilter: target },
							{ history: false },
						);
					}
				}
			},
		};
	}

	// ---------------------------------------------------------------------------
	// Private — Dangling deps factory
	// ---------------------------------------------------------------------------

	/**
	 * Build the DanglingDeps bundle the dangling panel needs.
	 *
	 * service: LinkRewriteService constructed with the real vault, fileManager,
	 *   metadataCache, index, and workspace. Cast structurally to avoid the
	 *   overloaded-signature incompatibility (same pattern as relations app cast).
	 * ConfirmRewriteModal, folderPicker, notePicker: constructor references cast
	 *   structurally — the real App is a superset of DanglingPanelApp so the
	 *   constructors are runtime-compatible despite the nominal type mismatch.
	 * createNote: passed directly (its AppMinimal structural type accepts the
	 *   real App at runtime).
	 */
	private _buildDanglingDeps(): DanglingDeps {
		// Cast the real Obsidian MetadataCache to the structural subset expected
		// by LinkRewriteService (getFileCache signature differs nominally).
		type McArg = ConstructorParameters<typeof LinkRewriteService>[2];

		return {
			index: this._index,
			getSettings: () => this.settings,
			// Cast: DanglingPanelApp is a structural subset of Obsidian App; the
			// overloaded getLeaf signatures are runtime-compatible but not
			// nominally assignable (same pattern as RelationsDeps.app).
			app: this.app as unknown as DanglingDeps["app"],
			service: new LinkRewriteService(
				this.app.vault,
				this.app.fileManager,
				this.app.metadataCache as unknown as McArg,
				this._index,
			),
			// Cast: real App constructors are supersets of DanglingPanelApp —
			// runtime-compatible but not nominally assignable.
			ConfirmRewriteModal: ConfirmRewriteModal as unknown as DanglingDeps["ConfirmRewriteModal"],
			folderPicker: NotePickerModal as unknown as DanglingDeps["folderPicker"],
			notePicker: NoteFilePicker as unknown as DanglingDeps["notePicker"],
			renameTargetPicker: RenameTargetPicker as unknown as DanglingDeps["renameTargetPicker"],
			createNote,
			log: (...args: unknown[]): void => this._log.debug(...args),
			// A bulk rewrite (alias/rename/delete) edits file content, which changes
			// link resolution across the affected sources. The cache's resolved/
			// unresolved maps are stale until the next 'resolved' event, so flag a
			// rebuild the same way file create/delete/rename do — the 'resolved'
			// handler then rebuilds the index and repaints the dangling list.
			requestRebuild: (): void => { this._structuralChange = true; },
		};
	}

	// ---------------------------------------------------------------------------
	// Private — Backlink codeblock deps factory
	// ---------------------------------------------------------------------------

	/**
	 * Build the BacklinkDeps bundle each `orbital-backlinks` block needs.
	 * Mirrors _buildRelationsDeps: reuses the plugin-scoped index, live settings,
	 * and the single _isExcluded source of truth. No cast needed — BacklinkDeps.app
	 * is the real Obsidian App.
	 */
	private _buildBacklinkDeps(): BacklinkDeps {
		return {
			index: this._index,
			app: this.app,
			getSettings: () => this.settings,
			isExcluded: (path: string): boolean => this._isExcluded(path),
		};
	}

	/**
	 * Build the ContextDeps bundle the Context tab needs. Same shape as the
	 * backlink deps (index, app, live settings, single _isExcluded source);
	 * OrbitalView layers on the view-owned toolbar state.
	 */
	private _buildContextDeps(): ContextDeps {
		return {
			index: this._index,
			app: this.app,
			getSettings: () => this.settings,
			isExcluded: (path: string): boolean => this._isExcluded(path),
		};
	}

	// ---------------------------------------------------------------------------
	// Private — Recent deps factory
	// ---------------------------------------------------------------------------

	/**
	 * Returns true when a file at the given path should be excluded from recents.
	 * Resolves the path to a TFile via vault (for tag exclusion); falls back to
	 * path-only exclusion for unresolved paths.
	 */
	private _isExcluded(path: string): boolean {
		const s = this.settings;
		const matcher = new ExclusionMatcher(s.excludePathPatterns, s.excludeTagPatterns);
		const abstract = this.app.vault.getAbstractFileByPath(path);
		if (abstract instanceof TFile) {
			return matcher.isExcluded(abstract, this.app.metadataCache);
		}
		return matcher.isPathExcluded(path);
	}

	/** Build the RecentDeps bundle the recent panel needs. */
	private _buildRecentDeps(): RecentDeps {
		const dragHelper = new DragInsertHelper({
			getFirstLinkpathDest: (lp, sp) => this.app.metadataCache.getFirstLinkpathDest(lp, sp),
			getActiveMarkdownView: () => this.app.workspace.getActiveViewOfType(MarkdownView),
			dragManager: this.app.dragManager,
		});

		return {
			store: this._recentStore,
			app: this.app as unknown as RecentDeps["app"],
			dragHelper,
		};
	}

	// ---------------------------------------------------------------------------
	// Private — event wiring
	// ---------------------------------------------------------------------------

	private _wireEvents(): void {
		this._wireDebouncedLeafChange();
		this._wireVaultEvents();
		this._wireMetadataCacheEvents();
		this._wireFooterEvents();
	}

	/**
	 * Footer wiring. Footer creation/placement is owned by the reading-view
	 * post-processor and the live-preview CodeMirror widget (registered in
	 * onload); here we only refresh footer CONTENTS when backlinks change
	 * (debounced, driven by the metadata/vault handlers) and once after the
	 * index is built at layout-ready (footers that painted against an empty
	 * index would otherwise read "Backlinks: 0").
	 */
	private _wireFooterEvents(): void {
		const debounced = createRefreshDebouncer(
			() => this._footerManager?.refreshAll(),
			() => this.settings.refreshDebounceMs,
		);
		this._footerRefreshDebouncer = debounced;
		this.register(() => this._footerRefreshDebouncer?.cancel());

		this.app.workspace.onLayoutReady(() => this._footerManager?.refreshAll());
	}

	/** Rebuild footers across open notes after the setting toggles (settings tab). */
	_refreshFooterHosts(): void {
		this._footerManager?.refreshHosts();
	}

	private _wireDebouncedLeafChange(): void {
		const refreshFn = (): void => {
			this._repaintActivePanel();
		};

		const debounced = createRefreshDebouncer(refreshFn, () => this.settings.refreshDebounceMs);
		this._refreshDebouncer = debounced;

		// Register cleanup so _runCleanup() cancels the timer.
		this.register(() => {
			this._refreshDebouncer?.cancel();
		});

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", () => {
				debounced();
			}),
		);
	}

	private _wireVaultEvents(): void {
		// A new file changes other files' resolution (links to it stop dangling).
		// The file's own (empty) edges are handled by 'resolve'; here we only flag
		// the structural change for the next 'resolved' rebuild. Guarded by
		// _indexBuilt so the flood of 'create' events during initial load is ignored.
		this.registerEvent(
			this.app.vault.on("create", () => {
				if (this._indexBuilt) this._structuralChange = true;
			}),
		);

		this.registerEvent(
			this.app.vault.on("rename", (file: TAbstractFile, oldPath: string) => {
				this._index.renameFile(oldPath, file.path);
				if (file instanceof TFile) {
					void this._recentStore.rename(oldPath, file.path, file.basename);
				}
				this._mentionService.invalidate();
				if (this._indexBuilt) this._structuralChange = true;
				this._repaintActivePanel();
				this._footerRefreshDebouncer?.();
			}),
		);

		this.registerEvent(
			this.app.vault.on("delete", (file: { path: string }) => {
				this._index.removeFile(file.path);
				void this._recentStore.delete(file.path);
				this._mentionService.invalidate();
				if (this._indexBuilt) this._structuralChange = true;
				this._repaintActivePanel();
				this._footerRefreshDebouncer?.();
			}),
		);

		this.registerEvent(
			this.app.workspace.on("file-open", (file: TFile | null) => {
				if (file instanceof TFile && file.extension === "md") {
					void this._recentStore.onFileOpen(file.path, file.basename);
					this._repaintActivePanel();
				}
			}),
		);
	}

	private _wireMetadataCacheEvents(): void {
		// Both are registered eagerly (not inside onLayoutReady) so they fire
		// for all cache updates from the start.
		//
		// 'changed' means that the file's text was read. Its links in resolvedLinks/
		// unresolvedLinks are still the OLD ones, so the index must not be updated here.
		this.registerEvent(
			this.app.metadataCache.on("changed", () => {
				this._mentionService.invalidate();
				this._repaintActivePanel();
				this._footerRefreshDebouncer?.();
			}),
		);

		// 'resolve' follows for each file once its links are up to date. In a vault that
		// Obsidian has not indexed yet, this is also what brings in the links that were
		// missing at layout-ready. 'resolved' is no substitute: it fires several times
		// during the first indexing, before all files are done. Repaints are debounced,
		// since one indexing run resolves many files.
		this.registerEvent(
			this.app.metadataCache.on("resolve", (file: { path: string }) => {
				this._index.updateFile(file.path);
				this._mentionService.invalidate();
				this._refreshDebouncer?.();
				this._footerRefreshDebouncer?.();
			}),
		);

		// Build the index at layout-ready. The metadata cache is already populated
		// at this point, and 'resolved' may have ALREADY fired (e.g. the plugin was
		// enabled while the vault was open) — so we must not wait for it, or the
		// index would stay empty and Relations/Dangling would show 0.
		this.app.workspace.onLayoutReady(() => {
			if (!this._indexBuilt) {
				this._index.buildFull();
				this._indexBuilt = true;
				this._log.debug("index built at onLayoutReady", {
					resolvedFiles: Object.keys(this.app.metadataCache.resolvedLinks ?? {}).length,
					unresolvedFiles: Object.keys(this.app.metadataCache.unresolvedLinks ?? {}).length,
				});
				// An Orbital pane opened before this point rendered against an empty
				// index; repaint so its counts update from 0 to the real values.
				this._repaintActivePanel();
			}

			// Rebuild (debounced) only when a structural change (file create/delete/
			// rename) has happened since the last build. 'resolved' fires after the
			// cache finishes re-resolving — the correct moment to rebuild, since at
			// vault-event time the cache is still stale. Plain edits also fire
			// 'resolved' but are already handled incrementally by 'resolve', so we
			// skip the expensive full rebuild for them.
			const rebuildOnResolved = createRefreshDebouncer((): void => {
				this._index.buildFull();
				this._mentionService.invalidate();
				this._repaintActivePanel();
				this._footerManager?.refreshAll();
				this._log.debug("index rebuilt after structural change");
			}, () => this.settings.refreshDebounceMs);
			this.register(() => rebuildOnResolved.cancel());

			this.registerEvent(
				this.app.metadataCache.on("resolved", () => {
					if (!this._structuralChange) return;
					this._structuralChange = false;
					this._log.debug("resolved + structural change → debounced rebuild");
					rebuildOnResolved();
				}),
			);
		});
	}

	/** Repaint open Orbital panels — called by settings that affect a live panel. */
	_refreshOrbitalPanels(): void {
		this._repaintActivePanel();
	}

	/** Repaint the active OrbitalView panel if a view is open, and refresh the status bar. */
	private _repaintActivePanel(): void {
		this._updateStatusBar();
		const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
		for (const leaf of leaves) {
			const view = leaf.view;
			if (view instanceof OrbitalView) {
				view.refreshActivePanel();
			}
		}
	}

	// ---------------------------------------------------------------------------
	// Private — status bar
	// ---------------------------------------------------------------------------

	/** Create the status-bar item if enabled and not already present. */
	private _buildStatusBar(): void {
		if (!this.settings.showStatusBar || this._statusBarItem !== null) return;
		const item = this.addStatusBarItem();
		item.addClass("orbital-statusbar", "mod-clickable");
		this.registerDomEvent(item, "click", () => {
			void this._openOrbital();
		});
		this._statusBarItem = item;
		this._updateStatusBar();
	}

	/**
	 * Create or remove the status-bar item to match the current setting.
	 * Called from the settings toggle.
	 */
	_refreshStatusBar(): void {
		if (this.settings.showStatusBar) {
			this._buildStatusBar();
		} else if (this._statusBarItem !== null) {
			this._statusBarItem.remove();
			this._statusBarItem = null;
		}
	}

	/** Re-render the status-bar item's icon + "backlinks/2nd-hop" counts. */
	private _updateStatusBar(): void {
		const item = this._statusBarItem;
		if (item === null) return;
		item.empty();

		const icon = item.createSpan({ cls: "orbital-statusbar-icon" });
		setIcon(icon, ORBIT_ICON_ID);

		const activePath = this.app.workspace.getActiveFile()?.path ?? null;
		let label: string;
		let tooltip: string;

		if (activePath === null) {
			label = "–";
			tooltip = "Orbital — no note open";
		} else {
			const result = computeRelations(
				this._index,
				activePath,
				this.settings,
				(p: string) => this._isExcluded(p),
				this.app.metadataCache,
			);
			const backlinks = result.backlinks.length;
			const secondHop = result.secondHop.reduce((sum, g) => sum + g.items.length, 0);
			label = `${backlinks}/${secondHop}`;
			tooltip =
				`Orbital — ${backlinks} backlink${backlinks === 1 ? "" : "s"}, ` +
				`${secondHop} 2nd-hop note${secondHop === 1 ? "" : "s"}.\nClick to open Orbital.`;
		}

		item.createSpan({ cls: "orbital-statusbar-text", text: label });
		setTooltip(item, tooltip);
	}

	/**
	 * Open (or focus) the Orbital view, keeping its current/default tab
	 * (Context by default) rather than forcing a specific one.
	 */
	private async _openOrbital(): Promise<void> {
		await this.activateView();
	}

	private async activateView(): Promise<void> {
		const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE);
		const first = existing[0];
		if (first !== undefined) {
			await this._showLeaf(first);
			return;
		}

		const leaf = this.app.workspace.getRightLeaf(false);
		if (!leaf) return;

		await leaf.setViewState({ type: VIEW_TYPE, active: true });
		await this._showLeaf(leaf);
	}

	/** Bring a leaf to the front and focus it; revealLeaf also opens a closed sidebar. */
	private async _showLeaf(leaf: WorkspaceLeaf): Promise<void> {
		await this.app.workspace.revealLeaf(leaf);
		this.app.workspace.setActiveLeaf(leaf, { focus: true });
	}
}
