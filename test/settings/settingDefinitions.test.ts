/**
 * settingDefinitions — the settings page as data. The table below is written by
 * hand from version 1.3.6, so a changed text, choice or order fails here.
 */

import type {
	Setting,
	SettingDefinition,
	SettingDefinitionControl,
	SettingDefinitionGroup,
	SettingDefinitionRender,
	SettingGroup,
} from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { settingDefinitions, type SettingKey } from "../../src/settings/settingDefinitions";
import { DEFAULT_SETTINGS } from "../../src/types/index";

interface Row {
	key: SettingKey;
	name: string;
	desc: string;
	type: string;
	/** Value and label of each choice, in order. */
	options?: [string, string][];
	placeholder?: string;
	aliases?: string[];
}

interface Section {
	heading: string | null;
	rows: Row[];
}

const PAGE: Section[] = [
	{
		heading: null,
		rows: [
			{
				key: "defaultTab",
				name: "Default tab",
				desc: "Which tab to show when the orbit pane opens.",
				type: "dropdown",
				options: [
					["context", "Context"],
					["relations", "Relations"],
					["dangling", "Dangling links"],
					["recent", "Recent notes"],
				],
			},
			{
				key: "showCounts",
				name: "Show counts",
				desc: "Display item counts on each tab label.",
				type: "toggle",
			},
			{
				key: "showStatusBar",
				name: "Show status bar item",
				desc: "Show the orbit icon with backlink / 2nd-hop counts for the active note. Click it to open the relations tab.",
				type: "toggle",
			},
		],
	},
	{
		heading: "Context tab",
		rows: [
			{
				key: "contextTabAmount",
				name: "Context amount",
				desc: "How much surrounding text each backlink shows in the context tab. More context is easier to read; less is more scannable.",
				type: "dropdown",
				options: [
					["compact", "Compact"],
					["comfortable", "Comfortable"],
					["fullLine", "Full line"],
					["surroundingLines", "Surrounding lines"],
				],
			},
			{
				key: "contextTabStyle",
				name: "Style",
				desc: "Default visual style for the context tab (independent of the code block and footer). You can also toggle it from the tab's toolbar.",
				type: "dropdown",
				options: [
					["dense", "Dense"],
					["cards", "Cards"],
				],
			},
			{
				key: "contextTabSort",
				name: "Sort",
				desc: "Default order for source notes in the context tab. The tab's sort button cycles through these.",
				type: "dropdown",
				options: [
					["recent", "Recently modified"],
					["mentions", "Mention count"],
					["name", "Name"],
				],
			},
			{
				key: "contextTabCollapse",
				name: "Collapse groups by default",
				desc: "Start each source group folded in the context tab.",
				type: "toggle",
			},
		],
	},
	{
		heading: "Relations",
		rows: [
			{
				key: "secondHopEnabled",
				name: "Second-hop links",
				desc: "Show links that are two hops away from the active note.",
				type: "toggle",
			},
			{
				key: "secondHopCap",
				name: "Second-hop cap",
				desc: "Maximum number of second-hop links to display.",
				type: "number",
				placeholder: "50",
			},
			{
				key: "unlinkedMentionsEnabled",
				name: "Show unlinked mentions",
				desc: "Add an 'unlinked mentions' section to the relations tab. Scans note contents on demand when expanded.",
				type: "toggle",
			},
			{
				key: "unlinkedOpenInNewTab",
				name: "Open unlinked mentions in new tab",
				desc: "Open the note in a new tab when clicking an unlinked mention. Mod-click always opens a new tab.",
				type: "toggle",
			},
		],
	},
	{
		heading: "In-note backlinks",
		rows: [
			{
				key: "backlinkContextStyle",
				name: "Context style",
				desc: "Default visual style for the orbital-backlinks code block in context mode. A block's own 'style:' key overrides this.",
				type: "dropdown",
				options: [
					["dense", "Dense"],
					["cards", "Cards"],
				],
			},
			{
				key: "backlinkContextCollapse",
				name: "Collapse context by default",
				desc: "Start context-mode source groups folded. A block's own 'collapse:' key overrides this.",
				type: "toggle",
			},
			{
				key: "backlinkFooterEnabled",
				name: "Show backlinks footer",
				desc: "Append a backlinks context view at the end of every note, in reading view and live preview. Uses the context style and collapse settings above.",
				type: "toggle",
			},
		],
	},
	{
		heading: "Dangling links",
		rows: [
			{
				key: "danglingDefaultScope",
				name: "Default scope",
				desc: "Whether to show dangling links for the whole vault or just the current folder.",
				type: "dropdown",
				options: [
					["vault", "Vault"],
					["folder", "Folder"],
				],
			},
			{
				key: "danglingGrouping",
				name: "Grouping",
				desc: "Group dangling links by their target (missing note) or by their source file.",
				type: "dropdown",
				options: [
					["target", "Target"],
					["source", "Source"],
				],
			},
			{
				key: "newNoteFolder",
				name: "New note folder",
				desc: "Folder for new notes created from dangling links. Leave empty to use the default location.",
				type: "folder",
				placeholder: "E.g. Notes/",
			},
		],
	},
	{
		heading: "Recent files",
		rows: [
			{
				key: "recentListLength",
				name: "Recent notes list length",
				desc: "Number of recently visited notes to show.",
				type: "number",
				placeholder: "20",
				aliases: ["history"],
			},
		],
	},
	{
		heading: "Advanced",
		rows: [
			{
				key: "refreshDebounceMs",
				name: "Refresh debounce (ms)",
				desc: "Delay in milliseconds before relations refresh after a file change.",
				type: "number",
				placeholder: "300",
			},
			{
				key: "excludePathPatterns",
				name: "Exclude path patterns",
				desc: "File path patterns to exclude (one per line, plain text or regex).",
				type: "textarea",
				placeholder: "Templates/\ndaily/",
				aliases: ["ignore", "hide"],
			},
			{
				key: "excludeTagPatterns",
				name: "Exclude tag patterns",
				desc: "Tag patterns to exclude (one per line, plain text or regex).",
				type: "textarea",
				placeholder: "#Daily\n#archive",
				aliases: ["ignore", "hide"],
			},
			{
				key: "debugLogging",
				name: "Debug logging",
				desc: "Emit verbose diagnostic traces to the developer console for troubleshooting.",
				type: "toggle",
			},
		],
	},
];

type Definitions = ReturnType<typeof settingDefinitions>;
type ControlRow = SettingDefinitionControl<SettingKey>;

function build(renderHeader: (setting: Setting) => void = () => {}): Definitions {
	return settingDefinitions(renderHeader);
}

function isGroup(item: Definitions[number]): item is SettingDefinitionGroup<SettingKey> {
	return "type" in item && item.type === "group";
}

function header(definitions: Definitions): SettingDefinitionRender {
	return definitions[0] as SettingDefinitionRender;
}

/** The page below the header, in the shape of the table. */
function sections(definitions: Definitions): { heading: string | null; rows: ControlRow[] }[] {
	const body = definitions.slice(1);
	const firstGroup = body.findIndex(isGroup);
	const groups = body.slice(firstGroup) as SettingDefinitionGroup<SettingKey>[];
	return [
		{ heading: null, rows: body.slice(0, firstGroup) as ControlRow[] },
		...groups.map((group) => ({
			heading: group.heading ?? null,
			rows: (group.items ?? []) as ControlRow[],
		})),
	];
}

function controlRows(): ControlRow[] {
	return sections(build()).flatMap((section) => section.rows);
}

function controlOf(key: SettingKey): ControlRow["control"] {
	const row = controlRows().find((candidate) => candidate.control.key === key);
	if (!row) throw new Error(`No setting for ${key}`);
	return row.control;
}

function toTableRow({ name, desc, aliases, control }: ControlRow): Row {
	return {
		key: control.key,
		name,
		desc: desc as string,
		type: control.type,
		options: "options" in control ? Object.entries(control.options) : undefined,
		placeholder: "placeholder" in control ? control.placeholder : undefined,
		aliases,
	};
}

describe("settingDefinitions", () => {
	it("has the sections, settings, texts and choices of 1.3.6 in their order", () => {
		const actual = sections(build()).map(({ heading, rows }) => ({
			heading,
			rows: rows.map(toTableRow),
		}));

		expect(actual).toEqual(PAGE);
	});

	it("has each of the 22 settings exactly once, without the internal recentFiles", () => {
		const keys = controlRows().map((row) => row.control.key as string);

		expect(keys).toHaveLength(22);
		expect(new Set(keys).size).toBe(22);
		expect(keys).not.toContain("recentFiles");
	});

	it("has every stored setting but recentFiles, so a new one cannot be forgotten", () => {
		const keys = controlRows().map((row) => row.control.key as string);
		const stored = Object.keys(DEFAULT_SETTINGS).filter((key) => key !== "recentFiles");

		expect(keys.sort()).toEqual(stored.sort());
	});

	it("lets the search find every setting", () => {
		const rows = controlRows();

		expect(rows).toHaveLength(22);
		for (const row of rows) {
			expect(row.searchable ?? true, row.name).toBe(true);
			expect(row.visible ?? true, row.name).toBe(true);
			expect(row.desc, row.name).toBeTruthy();
		}
	});

	it("starts with the header, hidden from the search", () => {
		const first = header(build());

		expect(first.render).toBeTypeOf("function");
		expect(first.searchable).toBe(false);
	});

	it("draws the header with the given function and returns nothing to Obsidian", () => {
		// Obsidian 1.13 crashes on a page switch if render returns anything but a function.
		const renderHeader = vi.fn(() => "not a cleanup function");
		const setting = {} as Setting;

		const result = header(build(renderHeader)).render(setting, {} as SettingGroup);

		expect(renderHeader).toHaveBeenCalledExactlyOnceWith(setting);
		expect(result).toBeUndefined();
	});

	it.each([
		{ key: "secondHopCap", min: 1, defaultValue: 50, accepted: [1, 50], refused: [0, -1, 1.5, NaN] },
		{ key: "recentListLength", min: 1, defaultValue: 20, accepted: [1, 20], refused: [0, -1, 1.5, NaN] },
		{ key: "refreshDebounceMs", min: 0, defaultValue: 300, accepted: [0, 300], refused: [-1, 0.5, NaN] },
	] as const)("$key takes whole numbers from $min", ({ key, min, defaultValue, accepted, refused }) => {
		const control = controlOf(key);
		if (control.type !== "number") throw new Error(`${key} is not a number control`);

		expect(control.min).toBe(min);
		expect(control.step).toBe(1);
		expect(control.defaultValue).toBe(defaultValue);
		for (const value of accepted) {
			expect(control.validate?.(value), String(value)).toBeUndefined();
		}
		for (const value of refused) {
			expect(control.validate?.(value), String(value)).toBe(`Enter a whole number, ${min} or higher.`);
		}
	});

	it("uses nothing newer than Obsidian 1.13.0", () => {
		const definitions = build();
		const nested = definitions.filter(isGroup).flatMap((group) => group.items ?? []);
		const all: (Definitions[number] | SettingDefinition<SettingKey>)[] = [
			...definitions,
			...(nested as SettingDefinition<SettingKey>[]),
		];

		expect(all).toHaveLength(29);
		for (const definition of all) {
			expect(definition).not.toHaveProperty("id"); // 1.14.0
			expect(definition).not.toHaveProperty("search"); // 1.13.1
		}
	});
});
