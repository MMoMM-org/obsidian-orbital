import type OrbitalPlugin from "main";
import { type App, PluginSettingTab, type Setting, type SettingDefinitionItem } from "obsidian";
import { DEFAULT_SETTINGS } from "types/index";

import { HeaderSection } from "./HeaderSection";
import { settingDefinitions, type SettingKey } from "./settingDefinitions";

type PatternKey = "excludePathPatterns" | "excludeTagPatterns";

function isSettingKey(key: string): key is SettingKey {
	return key !== "recentFiles" && Object.keys(DEFAULT_SETTINGS).includes(key);
}

function isPatternKey(key: SettingKey): key is PatternKey {
	return key === "excludePathPatterns" || key === "excludeTagPatterns";
}

function toPatterns(text: string): string[] {
	return text
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
}

/** Connects the settings page, which is described in `settingDefinitions`, to the stored values. */
export class SettingsTab extends PluginSettingTab {
	plugin: OrbitalPlugin;
	icon = "orbit";
	private readonly header: HeaderSection;

	/** What to refresh at once after a setting is saved. */
	private readonly effects: Partial<Record<SettingKey, () => void>> = {
		showStatusBar: () => this.plugin._refreshStatusBar(),
		contextTabAmount: () => this.plugin._refreshOrbitalPanels(),
		contextTabStyle: () => this.plugin._refreshOrbitalPanels(),
		contextTabSort: () => this.plugin._refreshOrbitalPanels(),
		contextTabCollapse: () => this.plugin._refreshOrbitalPanels(),
		backlinkFooterEnabled: () => this.plugin._refreshFooterHosts(),
	};

	constructor(app: App, plugin: OrbitalPlugin) {
		super(app, plugin);
		this.plugin = plugin;
		this.header = new HeaderSection({ plugin });
		this.containerEl.addClass("orbital-settings");
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return settingDefinitions((setting) => this.renderHeader(setting));
	}

	getControlValue(key: string): unknown {
		if (!isSettingKey(key)) return undefined;
		const { settings } = this.plugin;
		return isPatternKey(key) ? settings[key].join("\n") : settings[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (!isSettingKey(key)) return;
		const stored = isPatternKey(key) ? toPatterns(value as string) : value;
		Object.assign(this.plugin.settings, { [key]: stored });
		await this.plugin.saveSettings();
		this.effects[key]?.();
	}

	private renderHeader({ settingEl }: Setting): void {
		// Obsidian has already written the name of the definition into the row.
		settingEl.empty();
		settingEl.addClass("orbital-settings-header");
		this.header.render(settingEl);
	}
}
