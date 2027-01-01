/**
 * The live tests every plugin starts with. They run in a real Obsidian, with the
 * built plugin in an empty vault that is deleted afterwards: npm run live:test.
 * What to know before you add one is in test/CLAUDE.md.
 */

import { expect } from "vitest";
import { inObsidian, manifest, openSettings, test } from "./setup";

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

	// Orbital draws its page in display(), so the header is an element of its own, not a row.
	const top = await inObsidian<string>(obsidian, `
		return app.setting.activeTab.containerEl.firstElementChild.innerText;
	`);
	expect(top).toContain(manifest.name);
	expect(top).toContain(`v${manifest.version}`);
	expect(top).toContain("Documentation");
	expect(await obsidian.dev.runtimeErrors()).toEqual([]);
});

test("a changed setting is saved", async ({ obsidian, plugin }) => {
	await openSettings(obsidian);

	// insertText is what typing does: Obsidian gets the same events.
	const typed = await inObsidian<number>(obsidian, `
		const rows = [...app.setting.activeTab.containerEl.querySelectorAll(".setting-item")];
		const row = rows.find((row) => row.innerText.includes("Recent notes list length"));
		const input = row?.querySelector("input");
		if (!input) throw new Error("There is no text field in a row Recent notes list length.");
		const changed = Number(input.value) + 7;
		input.select();
		document.execCommand("insertText", false, String(changed));
		return changed;
	`);

	await plugin.waitForData<{ recentListLength?: number }>(
		(data) => data.recentListLength === typed,
		{ message: "the typed number in data.json" },
	);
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
