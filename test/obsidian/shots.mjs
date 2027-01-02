/**
 * The documentation images, made in a real Obsidian: npm run live:shots, or only
 * some of them: npm run live:shots -- --only orbital-recent.
 *
 * For all images:  outDir ("assets"; on macOS the images always go to
 *                  .obsidian-live/), vault (the only one below test/), data (the
 *                  plugin's data to start with; none)
 * For each shot:   name (the file, without .png), region ("settings", "dialog",
 *                  "window", { section: "Heading" } or { selector: ".css" }),
 *                  width (1100), height (800), theme ("light"), language ("en"),
 *                  scene (brings Obsidian into the state to show)
 * A scene gets:    settings() opens the plugin's settings, run("code") runs code in
 *                  Obsidian's page, waitFor("condition") waits until it is true.
 *                  Write "await" before each. run gives back the value of the code,
 *                  which must be plain data, as in JSON: "app" is an error. If
 *                  you do not need the value, end the code with "; true", or with
 *                  ".then(() => true)" if run is to wait for a promise.
 */

const PANE = { selector: ".workspace-split.mod-right-split" };

/** Code that clicks the one element a selector finds. */
const click = (selector) => `(() => {
	const found = document.querySelectorAll(${JSON.stringify(selector)});
	if (found.length !== 1) throw new Error(found.length + " elements match " + ${JSON.stringify(selector)});
	found[0].click();
	return true;
})()`;

/**
 * Waits until Obsidian has read all notes of the new vault, and puts their links in the
 * order of their paths: Orbital lists links in the order in which Obsidian has read the
 * notes, which is another one each time. Orbital takes the new order when it starts again.
 */
async function startWithAllLinks({ run, waitFor }) {
	await waitFor("app.vault.getMarkdownFiles().every(({ path }) => path in app.metadataCache.resolvedLinks && path in app.metadataCache.unresolvedLinks)");
	await run(`for (const links of [app.metadataCache.resolvedLinks, app.metadataCache.unresolvedLinks]) {
		for (const path of Object.keys(links).sort()) {
			const own = links[path];
			delete links[path];
			links[path] = own;
		}
	} true`);
	await run('app.plugins.disablePlugin("orbital").then(() => app.plugins.enablePlugin("orbital")).then(() => true)');
	await waitFor("app.plugins.plugins.orbital._index");
}

/** Opens a note in the main area and waits until Orbital has it in its list of recent notes. */
async function openNote({ run, waitFor }, path) {
	await run(`app.workspace.getMostRecentLeaf().openFile(app.vault.getFileByPath(${JSON.stringify(path)})).then(() => true)`);
	await waitFor(`app.plugins.plugins.orbital._recentStore.list()[0]?.path === ${JSON.stringify(path)}`);
}

/** Opens the Orbital pane beside a note, on one of its tabs: context, relations, dangling or recent. */
async function openPane(tools, { note, tab }) {
	const { run, waitFor } = tools;
	await openNote(tools, note);
	// The sidebar is closed in a new vault, and takes its width when the command opens it.
	// This one has room for the names of all tabs.
	await run("app.workspace.rightSplit.setSize(560); true");
	await run('app.commands.executeCommandById("orbital:open")');
	await waitFor('document.querySelector(".orbital-tab-bar")');
	await waitFor("app.workspace.rightSplit.containerEl.offsetWidth === 560");
	await run("app.workspace.requestResize(); true");
	await waitFor('document.querySelector(".orbital-tab-bar:not(.is-narrow)")');
	await run(click(`.orbital-tab-bar [data-tab-id="${tab}"]`));
	// The pane has the focus, but Obsidian's commands and the status bar go by the note.
	await run("app.workspace.setActiveLeaf(app.workspace.getMostRecentLeaf(), { focus: false }); true");
	// Obsidian lights up the icon of the pane for a moment when a command opens it.
	await waitFor('!document.querySelector(".is-flashing")');
	// The words are counted a moment after the note was opened.
	await waitFor('/\\d words[^]*\\d\\/\\d/.test(document.querySelector(".status-bar").innerText)');
}

const NOTE = { selector: ".markdown-reading-view .markdown-preview-sizer" };

/** Opens a note in reading view and waits until it shows the backlinks of this many notes. */
async function readNote({ run, waitFor }, path, { within, sources }) {
	// The notes have their title as a heading. And Obsidian keeps room below the last line,
	// which grows with the window, so the image would always be cut off.
	await run(`app.vault.setConfig("showInlineTitle", false);
		document.head.createEl("style", { text: "${NOTE.selector} { min-height: 0 !important; padding: 24px !important; }" });
		true`);
	await run(`app.workspace.getMostRecentLeaf().openFile(app.vault.getFileByPath(${JSON.stringify(path)}), { state: { mode: "preview" } }).then(() => true)`);
	// The lines around the links come a moment after the names of the notes.
	const groups = `[...document.querySelectorAll("${NOTE.selector} ${within} .orbital-backlink-group")]`;
	await waitFor(`${groups}.length === ${sources} && ${groups}.every((group) => group.querySelector(".orbital-backlink-match"))`);
}

/** Opens the Dangling links tab, grouped by "target" or "source". */
async function openDangling(tools, grouping) {
	const { run, waitFor } = tools;
	await startWithAllLinks(tools);
	await openPane(tools, { note: "Bidirectional Links.md", tab: "dangling" });
	if (grouping === "source") await run(click('[data-action="toggle-grouping"]'));
	await waitFor(`document.querySelectorAll(".orbital-dangling-group[data-${grouping}]").length > 5`);
}

/** Hides what is behind a dialog: parts of its letters would show at the round corners and edges. */
const hideBehindDialog = ({ run }) => run('document.querySelector(".app-container").style.visibility = "hidden"; true');

/** Clicks an action of the missing note Inbox, which two notes link to. */
const clickInboxAction = (label) => click(`[data-target="Inbox"] [aria-label="${label}"]`);

/**
 * Puts the groups of settings from one heading to the next into one element, so that an
 * image can show more than one. Without `from` it starts at the top of the page, with the
 * group that has the brand header and no heading.
 *
 * The element is a group itself, so Obsidian keeps its space to the groups around it. At
 * the top it also stands for the page: the styles look for the header in its first group.
 */
const joinSettings = ({ from, to }) => `(() => {
	const groups = [...document.querySelectorAll(".orbital-settings > .setting-group")];
	const indexOf = (heading) => {
		const index = groups.findIndex((group) => group.querySelector(".setting-item-heading")?.innerText.trim() === heading);
		if (index === -1) throw new Error("There is no group with the heading " + heading);
		return index;
	};
	const start = ${from ? `indexOf(${JSON.stringify(from)})` : "0"};
	const part = groups.slice(start, indexOf(${JSON.stringify(to)}));
	const around = createDiv("setting-group shot-settings${from ? "" : " orbital-settings"}");
	around.style.padding = "12px";
	part[0].before(around);
	around.append(...part);
	return true;
})()`;

export default {
	// What the guide of the test vault asks for. All else is as after the installation.
	data: { excludePathPatterns: ["Archive/"], excludeTagPatterns: ["archive"] },
	shots: [
		// --- The pane ---
		{
			name: "orbital-relations-statusbar",
			region: PANE,
			scene: async (tools) => {
				await startWithAllLinks(tools);
				await openPane(tools, { note: "Bidirectional Links.md", tab: "relations" });
				await tools.waitFor('document.querySelector(".orbital-relations-missing-row")');
			},
		},
		{
			name: "tab-content",
			region: PANE,
			scene: async (tools) => {
				await startWithAllLinks(tools);
				// The tab sorts by the time of the last change, which is new in each copy of the vault.
				await tools.run(`
					["Knowledge Management.md", "_Orbit Test Guide.md", "Zettelkasten.md", "Projects/Orbit Plugin.md", "Daily/2026-06-19.md"]
						.forEach((path, index) => { app.vault.getFileByPath(path).stat.mtime = Date.UTC(2026, 5, 15 + index); });
					true`);
				await openPane(tools, { note: "Hub.md", tab: "context" });
				await tools.waitFor('document.querySelectorAll(".orbital-panel-container .orbital-backlink-group").length === 5');
			},
		},
		{
			name: "orbital-dangling-target",
			region: PANE,
			scene: (tools) => openDangling(tools, "target"),
		},
		{
			name: "orbital-dangling-source",
			region: PANE,
			scene: (tools) => openDangling(tools, "source"),
		},
		{
			name: "orbital-recent",
			region: PANE,
			scene: async (tools) => {
				await startWithAllLinks(tools);
				for (const note of [
					"README.md",
					"Daily/2026-06-19.md",
					"Hub.md",
					"Concepts/Evergreen Notes.md",
					"Projects/Orbit Plugin.md",
					"Zettelkasten.md",
					"Slip Box.md",
					"Linking.md",
					"_Orbit Test Guide.md",
				]) {
					await openNote(tools, note);
				}
				await openPane(tools, { note: "Bidirectional Links.md", tab: "recent" });
				await tools.waitFor('document.querySelectorAll(".orbital-recent-row").length === 10');
			},
		},

		// --- Backlinks in a note ---
		{
			name: "orbital-innote-backlinks",
			region: NOTE,
			width: 1150,
			scene: async (tools) => {
				// The notes of the test vault with a block are full of instructions for testers.
				await tools.run(`app.vault.append(app.vault.getFileByPath("Knowledge Management.md"),
					"\\n## Linked from\\n\\n\`\`\`orbital-backlinks\\ndisplay: context\\n\`\`\`\\n").then(() => true)`);
				await startWithAllLinks(tools);
				await readNote(tools, "Knowledge Management.md", { within: ".block-language-orbital-backlinks", sources: 3 });
			},
		},
		{
			name: "orbital-backlinks-footer",
			region: NOTE,
			width: 1150,
			scene: async (tools) => {
				await startWithAllLinks(tools);
				await tools.run("app.plugins.plugins.orbital.settings.backlinkFooterEnabled = true; true");
				await readNote(tools, "Concepts/Atomic Notes.md", { within: ".orbital-backlink-footer", sources: 4 });
			},
		},

		// --- The dialogs of a dangling link ---
		{
			name: "orbital-dangling-rename",
			region: "dialog",
			scene: async (tools) => {
				await openDangling(tools, "target");
				await tools.run(clickInboxAction("Rename dangling link"));
				await tools.waitFor('document.querySelector(".modal .orbital-confirm-input")');
				await hideBehindDialog(tools);
			},
		},
		{
			name: "orbital-dangling-alias",
			region: "dialog",
			scene: async (tools) => {
				await openDangling(tools, "target");
				await tools.run(clickInboxAction("Alias to existing note"));
				await tools.waitFor('document.querySelectorAll(".prompt .suggestion-item").length > 10');
				await hideBehindDialog(tools);
			},
		},
		{
			name: "orbital-dangling-delete-target",
			region: "dialog",
			scene: async (tools) => {
				await openDangling(tools, "target");
				await tools.run(clickInboxAction("Delete links"));
				await tools.waitFor('document.querySelector("#orbital-confirm-delete-checkbox")');
				await hideBehindDialog(tools);
			},
		},
		{
			name: "orbital-dangling-delete-source",
			region: "dialog",
			scene: async (tools) => {
				await openDangling(tools, "source");
				await tools.run(`(() => {
					const items = [...document.querySelectorAll('[data-source="Daily/2026-06-19.md"] .orbital-dangling-target-item')];
					items.find((item) => item.innerText.includes("Inbox")).querySelector('[aria-label="Delete links"]').click();
					return true;
				})()`);
				await tools.waitFor('document.querySelector("#orbital-confirm-delete-only-note")');
				await hideBehindDialog(tools);
			},
		},

		// --- The settings ---
		{
			name: "orbital-settings-general-relations",
			region: { selector: ".shot-settings" },
			scene: async ({ settings, run }) => {
				await settings();
				await run(joinSettings({ to: "In-note backlinks" }));
			},
		},
		{
			name: "settings-context-tab",
			region: { section: "Context tab" },
			scene: ({ settings }) => settings(),
		},
		{
			name: "settings-innote-backlinks",
			region: { section: "In-note backlinks" },
			scene: ({ settings }) => settings(),
		},
		{
			name: "orbital-settings-dangling-recent",
			region: { selector: ".shot-settings" },
			scene: async ({ settings, run }) => {
				await settings();
				await run(joinSettings({ from: "Dangling links", to: "Advanced" }));
			},
		},
		{
			name: "orbital-settings-advanced",
			region: { section: "Advanced" },
			scene: ({ settings }) => settings(),
		},
	],
};
