/**
 * SettingsTab — the values behind the settings page: reading, converting, storing,
 * and the effect of a change. What is on the page is tested in
 * settingDefinitions.test.ts; the drawn page is checked by the live tests.
 */

import type OrbitalPlugin from "main";
import type { Setting as RealSetting, SettingDefinitionRender, SettingGroup } from "obsidian";
import { SettingsTab } from "settings/SettingsTab";
import type { SettingKey } from "settings/settingDefinitions";
import { DEFAULT_SETTINGS, type OrbitalSettings } from "types/index";
import { describe, expect, it, vi } from "vitest";
import { App, Plugin, Setting } from "../__mocks__/obsidian";
import { realApp } from "../helpers/real";

/** As version 1.3.6 stores them; each value differs from the default. */
const STORED: OrbitalSettings = {
	recentListLength: 7,
	excludePathPatterns: ["Templates/", "daily/"],
	excludeTagPatterns: ["#Daily", "#archive"],
	secondHopCap: 25,
	secondHopEnabled: false,
	refreshDebounceMs: 0,
	danglingDefaultScope: "folder",
	danglingGrouping: "source",
	newNoteFolder: "Notes/",
	defaultTab: "dangling",
	showCounts: false,
	showStatusBar: false,
	backlinkContextStyle: "cards",
	backlinkContextCollapse: true,
	backlinkFooterEnabled: true,
	contextTabAmount: "surroundingLines",
	contextTabStyle: "dense",
	contextTabSort: "mentions",
	contextTabCollapse: true,
	unlinkedMentionsEnabled: false,
	unlinkedOpenInNewTab: true,
	debugLogging: true,
	recentFiles: [{ path: "Moon.md", basename: "Moon" }],
};

const KEYS = Object.keys(STORED).filter((key) => key !== "recentFiles") as SettingKey[];

/** What the page shows for STORED: patterns as lines, all else as it is stored. */
const SHOWN: Record<string, unknown> = {
	...STORED,
	excludePathPatterns: "Templates/\ndaily/",
	excludeTagPatterns: "#Daily\n#archive",
};

const EFFECTS = ["_refreshStatusBar", "_refreshOrbitalPanels", "_refreshFooterHosts"] as const;
type Effect = (typeof EFFECTS)[number];

const EFFECT_OF: Partial<Record<SettingKey, Effect>> = {
	showStatusBar: "_refreshStatusBar",
	contextTabAmount: "_refreshOrbitalPanels",
	contextTabStyle: "_refreshOrbitalPanels",
	contextTabSort: "_refreshOrbitalPanels",
	contextTabCollapse: "_refreshOrbitalPanels",
	backlinkFooterEnabled: "_refreshFooterHosts",
};

function setup(settings: OrbitalSettings = DEFAULT_SETTINGS) {
	const app = new App();
	const plugin = new Plugin(app) as unknown as OrbitalPlugin;
	plugin.settings = structuredClone(settings);
	plugin.saveSettings = vi.fn(async () => {});
	for (const effect of EFFECTS) plugin[effect] = vi.fn();
	return { plugin, tab: new SettingsTab(realApp(app), plugin) };
}

function effectsRun(plugin: OrbitalPlugin): Effect[] {
	return EFFECTS.filter((effect) => vi.mocked(plugin[effect]).mock.calls.length > 0);
}

describe("SettingsTab — reading", () => {
	it.each(KEYS)("shows the stored value of %s", (key) => {
		const { tab } = setup(STORED);

		expect(tab.getControlValue(key)).toEqual(SHOWN[key]);
	});

	it("shows an empty text when there are no patterns", () => {
		const { tab } = setup();

		expect(tab.getControlValue("excludePathPatterns")).toBe("");
	});

	it.each(["recentFiles", "toString", "__proto__", "nope"])("has no value for %s", (key) => {
		const { tab } = setup(STORED);

		expect(tab.getControlValue(key)).toBeUndefined();
	});
});

describe("SettingsTab — storing", () => {
	it.each(KEYS)("stores a change of %s in the format of 1.3.6 and saves once", async (key) => {
		const { plugin, tab } = setup();

		await tab.setControlValue(key, SHOWN[key]);

		expect(plugin.settings).toEqual({ ...DEFAULT_SETTINGS, [key]: STORED[key] });
		expect(plugin.saveSettings).toHaveBeenCalledOnce();
	});

	it.each(["excludePathPatterns", "excludeTagPatterns"] as const)(
		"drops blank lines and outer spaces from %s",
		async (key) => {
			const { plugin, tab } = setup();

			await tab.setControlValue(key, "\n  first one \r\n\n   \n\tsecond\n");

			expect(plugin.settings[key]).toEqual(["first one", "second"]);
		},
	);

	it.each(["excludePathPatterns", "excludeTagPatterns"] as const)(
		"stores no patterns when %s is emptied",
		async (key) => {
			const { plugin, tab } = setup(STORED);

			await tab.setControlValue(key, "");

			expect(plugin.settings[key]).toEqual([]);
		},
	);

	it("stores an empty text when the new note folder is cleared", async () => {
		const { plugin, tab } = setup(STORED);

		await tab.setControlValue("newNoteFolder", "");

		expect(plugin.settings.newNoteFolder).toBe("");
	});

	it.each(["recentFiles", "toString", "__proto__", "nope"])("ignores %s", async (key) => {
		const { plugin, tab } = setup(STORED);

		await tab.setControlValue(key, { polluted: true });

		expect(plugin.settings).toStrictEqual(STORED);
		expect(Object.keys(plugin.settings)).toEqual(Object.keys(STORED));
		expect(plugin.saveSettings).not.toHaveBeenCalled();
		expect(effectsRun(plugin)).toEqual([]);
	});
});

describe("SettingsTab — effects", () => {
	it.each(KEYS)("a change of %s refreshes only what depends on it", async (key) => {
		const { plugin, tab } = setup();

		await tab.setControlValue(key, SHOWN[key]);

		const effect = EFFECT_OF[key];
		expect(effectsRun(plugin)).toEqual(effect ? [effect] : []);
	});

	it.each(Object.entries(EFFECT_OF))("%s: %s waits until the settings are saved", async (key, effect) => {
		const { plugin, tab } = setup();
		let finishSaving = (): void => {};
		plugin.saveSettings = vi.fn(() => new Promise<void>((resolve) => (finishSaving = resolve)));

		const change = tab.setControlValue(key, SHOWN[key]);
		await Promise.resolve();
		expect(plugin[effect]).not.toHaveBeenCalled();

		finishSaving();
		await change;
		expect(plugin[effect]).toHaveBeenCalledOnce();
	});

	it.each(Object.keys(EFFECT_OF))("%s: passes a failed save on and refreshes nothing", async (key) => {
		const { plugin, tab } = setup();
		plugin.saveSettings = vi.fn(async () => {
			throw new Error("disk full");
		});

		await expect(tab.setControlValue(key, SHOWN[key])).rejects.toThrow("disk full");

		expect(effectsRun(plugin)).toEqual([]);
	});
});

describe("SettingsTab — page", () => {
	it("has the icon of the pane", () => {
		expect(setup().tab.icon).toBe("orbit");
	});

	it("marks the page for its styles", () => {
		expect(setup().tab.containerEl.classList.contains("orbital-settings")).toBe(true);
	});

	it("draws the header into its emptied row and returns nothing to Obsidian", () => {
		const { plugin, tab } = setup();
		const header = tab.getSettingDefinitions()[0] as SettingDefinitionRender;
		// Obsidian writes the name into the row before it calls render.
		const row = new Setting(document.createElement("div")).setName(header.name);

		const result = header.render(row as unknown as RealSetting, {} as SettingGroup);

		expect(result).toBeUndefined();
		expect(row.settingEl.classList.contains("orbital-settings-header")).toBe(true);
		expect(row.settingEl.contains(row.nameEl)).toBe(false);
		expect(row.settingEl.children).toHaveLength(1);
		expect(row.settingEl.querySelector(".orbital-plugin-name")?.textContent).toBe(plugin.manifest.name);
	});
});
