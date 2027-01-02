/**
 * The live tests every plugin starts with. They run in a real Obsidian, with the
 * built plugin in an empty vault that is deleted afterwards: npm run live:test.
 * What to know before you add one is in test/CLAUDE.md.
 */

import type { ObsidianClient } from "obsidian-e2e";
import { expect } from "vitest";
import { inObsidian, manifest, openSettings, test } from "./setup";

/** Code for inObsidian(): the row of a setting on the open settings page. */
const rowOf = (setting: string) => `[...app.setting.activeTab.containerEl.querySelectorAll(".setting-item")]
	.find((row) => row.querySelector(".setting-item-name")?.textContent === ${JSON.stringify(setting)})`;

/** Types into the field of a setting and leaves it. Returns what was in it before. */
function changeField(obsidian: ObsidianClient, setting: string, text: string): Promise<string> {
	// insertText is what typing does: Obsidian gets the same events.
	return inObsidian<string>(obsidian, `
		const input = ${rowOf(setting)}?.querySelector("input");
		if (!input) throw new Error("There is no field in a row " + ${JSON.stringify(setting)});
		const before = input.value;
		input.focus();
		input.select();
		document.execCommand("insertText", false, ${JSON.stringify(text)});
		// Obsidian checks and saves a number only when its field is left.
		input.blur();
		return before;
	`);
}

/** Puts a text into the settings search, or empties it, and waits until the hits follow. */
async function enterSearch(obsidian: ObsidianClient, text: string): Promise<void> {
	await inObsidian(obsidian, `
		const input = document.querySelector('.mod-settings input[type="search"]');
		input.focus();
		input.select();
		document.execCommand(${text === "" ? `"delete"` : `"insertText", false, ${JSON.stringify(text)}`});
	`);
	await obsidian.waitFor(
		() => inObsidian<boolean>(obsidian, `
			return document.querySelector(".mod-settings .setting-search-results").isShown() === ${text !== ""};
		`),
		{ message: text === "" ? "the emptied settings search" : `the hits of the settings search for "${text}"` },
	);
}

/** Searches the settings and returns the names of the hits on the plugin's own page. */
async function searchSettings(obsidian: ObsidianClient, text: string): Promise<string[]> {
	await enterSearch(obsidian, text);
	const names = await inObsidian<string[]>(obsidian, `
		const textOf = (parent, selector) => parent.querySelector(selector)?.textContent;
		return [...document.querySelectorAll(".setting-search-results .setting-search-result-group")]
			.filter((page) => textOf(page, ".setting-search-result-tab-label") === ${JSON.stringify(manifest.name)})
			.flatMap((page) => [...page.querySelectorAll(".setting-search-result-item")])
			.map((hit) => textOf(hit, ".vertical-tab-nav-item-title"));
	`);
	// Otherwise the next search could read these hits. Closing the settings keeps the text.
	await enterSearch(obsidian, "");
	return names;
}

test("loads without an error", async ({ obsidian }) => {
	// Obsidian swallows the error of a plugin that does not load, so load it again.
	const isLoaded = await inObsidian<boolean>(obsidian, `
		await app.plugins.disablePlugin(${JSON.stringify(manifest.id)});
		await app.plugins.loadPlugin(${JSON.stringify(manifest.id)});
		return ${JSON.stringify(manifest.id)} in app.plugins.plugins;
	`);

	expect(isLoaded).toBe(true);
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("Obsidian is in English, so a test can look for its texts", async ({ obsidian }) => {
	await openSettings(obsidian, "appearance");

	const dialog = await inObsidian<string>(obsidian, `return document.querySelector(".modal.mod-settings").innerText;`);
	expect(dialog).toContain("Appearance");
});

test("the settings page starts with the brand header", async ({ obsidian }) => {
	await openSettings(obsidian);

	const top = await inObsidian<string>(obsidian, `
		return app.setting.activeTab.containerEl.querySelector(".setting-item").innerText;
	`);
	expect(top).toContain(manifest.name);
	expect(top).toContain(`v${manifest.version}`);
	expect(top).toContain("Documentation");
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("the plugin has its icon in the list of settings pages and at its search hits", async ({ obsidian }) => {
	await openSettings(obsidian);
	await enterSearch(obsidian, "Second-hop cap");

	const icons = await inObsidian<{ inList: boolean; visibleAtHits: boolean }>(obsidian, `
		const entry = document.querySelector('.vertical-tab-header [data-setting-id="${manifest.id}"]');
		const atHits = document.querySelector(".setting-search-result-tab svg.lucide-orbit");
		return {
			inList: entry.querySelector("svg.lucide-orbit") !== null,
			visibleAtHits: atHits !== null && atHits.getBoundingClientRect().width > 0,
		};
	`);
	await enterSearch(obsidian, "");
	// Obsidian 1.16.2 hides the icons of all community plugins in the list with its own
	// styles, so only at the hits can the test ask for a visible one.
	expect(icons).toEqual({ inList: true, visibleAtHits: true });
});

test("a changed setting is saved", async ({ obsidian, plugin }) => {
	await openSettings(obsidian);

	const before = await changeField(obsidian, "Recent notes list length", "27");
	expect(before).not.toBe("27");
	await plugin.waitForData<{ recentListLength?: number }>(
		(data) => data.recentListLength === 27,
		{ message: "the typed number in data.json" },
	);

	// Obsidian catches an error while it clears the page that is left, and writes it only
	// to the console. Uncaught errors are there too.
	await openSettings(obsidian, "appearance");
	await inObsidian(obsidian, `app.setting.close();`);
	const messages = await obsidian.dev.consoleMessages();
	expect(messages.filter(({ level }) => level === "error")).toEqual([]);
});

test("a number that is too low is refused with a message", async ({ obsidian }) => {
	await openSettings(obsidian);

	const before = await changeField(obsidian, "Second-hop cap", "0");
	await obsidian.waitFor(
		() => inObsidian<boolean>(obsidian, `
			return ${rowOf("Second-hop cap")}.innerText.includes("Value must be at least 1");
		`),
		{ message: "the message at Second-hop cap" },
	);

	// The page that is drawn again shows the stored number.
	await openSettings(obsidian, "appearance");
	await openSettings(obsidian);
	const after = await inObsidian<string>(obsidian, `return ${rowOf("Second-hop cap")}.querySelector("input").value;`);
	expect(after).toBe(before);
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("the settings search finds each setting by its name", async ({ obsidian }) => {
	// Written out, so that a setting that gets lost in the code is missed here.
	const settings = [
		"Default tab",
		"Show counts",
		"Show status bar item",
		"Context amount",
		"Style",
		"Sort",
		"Collapse groups by default",
		"Second-hop links",
		"Second-hop cap",
		"Show unlinked mentions",
		"Open unlinked mentions in new tab",
		"Context style",
		"Collapse context by default",
		"Show backlinks footer",
		"Default scope",
		"Grouping",
		"New note folder",
		"Recent notes list length",
		"Refresh debounce (ms)",
		"Exclude path patterns",
		"Exclude tag patterns",
		"Debug logging",
	];
	await openSettings(obsidian);

	const notFound: string[] = [];
	for (const setting of settings) {
		const hits = await searchSettings(obsidian, setting);
		if (!hits.includes(setting)) notFound.push(setting);
	}
	expect(notFound).toEqual([]);
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("the settings search finds a setting by its description", async ({ obsidian }) => {
	await openSettings(obsidian);

	expect(await searchSettings(obsidian, "scannable")).toEqual(["Context amount"]);
});

test("the settings search does not find the brand header", async ({ obsidian }) => {
	await openSettings(obsidian);

	expect(await searchSettings(obsidian, "See what orbits your notes.")).toEqual([]);

	// The row of the header has the plugin's name, which real settings mention too.
	const hits = await searchSettings(obsidian, manifest.name);
	expect(hits).toContain("Context style");
	expect(hits).not.toContain(manifest.name);
});

test("the Relations tab shows the links of the open note", async ({ obsidian }) => {
	// The folder is new for each run of the test, and so are the notes in it.
	const folder = `Relations ${Date.now()}`;
	await inObsidian(obsidian, `
		const folder = ${JSON.stringify(folder)};
		await app.vault.createFolder(folder);
		await app.vault.create(folder + "/Moon.md", "Orbits a planet.");
		await app.vault.create(folder + "/Star.md", "Seen from [[Planet]].");
		const planet = await app.vault.create(folder + "/Planet.md", "Has a [[Moon]] and a [[Ring]].");
		await app.workspace.getLeaf().openFile(planet);
		app.commands.executeCommandById("orbital:open");
	`);

	await obsidian.waitFor(
		() => inObsidian<boolean>(obsidian, `
			const tab = document.querySelector('.orbital-tab-bar [data-tab-id="relations"]');
			if (!tab) return false;
			if (tab.getAttribute("aria-selected") !== "true") tab.click();
			return document.querySelectorAll(".orbital-relations-section .orbital-relations-missing-row").length > 0
				&& document.querySelectorAll('[data-section="backlinks"] .orbital-relations-item').length > 0;
		`),
		{ message: "the links of the new note in the Relations tab" },
	);

	const shown = await inObsidian<Record<string, string[]>>(obsidian, `
		const textsOf = (selector) => [...document.querySelectorAll(selector)].map((each) => each.innerText);
		return {
			outgoing: textsOf('[data-section="outgoing"] .orbital-relations-item'),
			backlinks: textsOf('[data-section="backlinks"] .orbital-relations-item'),
			missing: textsOf('[data-section="missing"] .orbital-relations-missing-target'),
		};
	`);
	expect(shown).toEqual({ outgoing: ["Moon"], backlinks: ["Star"], missing: ["Ring"] });
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("links added to an existing note appear in the Relations tab", async ({ obsidian }) => {
	const folder = `Edited ${Date.now()}`;
	await inObsidian(obsidian, `
		const folder = ${JSON.stringify(folder)};
		await app.vault.createFolder(folder);
		await app.vault.create(folder + "/Comet.md", "Has a tail.");
		const note = await app.vault.create(folder + "/Sky.md", "Nothing here yet.");
		await app.workspace.getLeaf().openFile(note);
		app.commands.executeCommandById("orbital:open");
	`);

	// A new note makes Orbital read all links again at the next change, which finds the
	// links of the first edit in any case. Only the second edit shows that edits count.
	const edits = [
		{ text: "Shows a [[Comet]].", outgoing: ["Comet"], missing: [] },
		{ text: "Shows a [[Comet]] and a [[Nebula]].", outgoing: ["Comet"], missing: ["Nebula"] },
	];
	for (const { text, ...expected } of edits) {
		await inObsidian(obsidian, `
			await app.vault.modify(app.vault.getFileByPath(${JSON.stringify(`${folder}/Sky.md`)}), ${JSON.stringify(text)});
		`);
		await obsidian.waitFor(
			() => inObsidian<boolean>(obsidian, `
				const tab = document.querySelector('.orbital-tab-bar [data-tab-id="relations"]');
				if (!tab) return false;
				if (tab.getAttribute("aria-selected") !== "true") tab.click();
				const textsOf = (selector) => [...document.querySelectorAll(selector)].map((each) => each.innerText);
				return JSON.stringify({
					outgoing: textsOf('[data-section="outgoing"] .orbital-relations-item'),
					missing: textsOf('[data-section="missing"] .orbital-relations-missing-target'),
				}) === ${JSON.stringify(JSON.stringify(expected))};
			`),
			{ message: `the links of "${text}" in the Relations tab` },
		);
	}
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("the command Open opens a closed right sidebar", async ({ obsidian }) => {
	const openIn = (prepare: string) => inObsidian(obsidian, `
		${prepare}
		app.workspace.rightSplit.collapse();
		if (!app.workspace.rightSplit.collapsed) throw new Error("The right sidebar did not close.");
		app.commands.executeCommandById("orbital:open");
	`);
	const waitUntilShown = (message: string) => obsidian.waitFor(
		() => inObsidian<boolean>(obsidian, `
			const bars = [...document.querySelectorAll(".mod-right-split .orbital-tab-bar")];
			return !app.workspace.rightSplit.collapsed && bars.length === 1 && bars[0].offsetWidth > 0;
		`),
		{ message },
	);

	await openIn(`app.workspace.getLeavesOfType("orbital").forEach((leaf) => leaf.detach());`);
	await waitUntilShown("a new Orbital pane in the opened sidebar");

	await openIn("");
	await waitUntilShown("the Orbital pane that was there before in the opened sidebar");
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});
