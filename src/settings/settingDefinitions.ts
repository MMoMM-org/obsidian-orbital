import type { Setting, SettingDefinitionItem } from "obsidian";
import {
	type ContextAmount,
	type ContextSort,
	type ContextStyle,
	type DanglingGrouping,
	type DanglingScope,
	DEFAULT_SETTINGS,
	type OrbitalSettings,
	type TabId,
} from "types/index";

/** Settings the user can change; `recentFiles` is internal state. */
export type SettingKey = Exclude<keyof OrbitalSettings, "recentFiles">;

const CONTEXT_STYLES = { dense: "Dense", cards: "Cards" } satisfies Record<ContextStyle, string>;

const wholeNumber = (min: number) => (value: number): string | undefined =>
	Number.isInteger(value) && value >= min ? undefined : `Enter a whole number, ${min} or higher.`;

/** The settings page as data: Obsidian draws it and fills its settings search from it. */
export function settingDefinitions(
	renderHeader: (setting: Setting) => void,
): SettingDefinitionItem<SettingKey>[] {
	return [
		{
			name: "Orbital",
			searchable: false,
			// The braces matter: Obsidian takes any returned value for a cleanup function.
			render: (setting) => {
				renderHeader(setting);
			},
		},
		// Obsidian guideline: the first settings have no heading.
		{
			name: "Default tab",
			desc: "Which tab to show when the orbit pane opens.",
			control: {
				type: "dropdown",
				key: "defaultTab",
				options: {
					context: "Context",
					relations: "Relations",
					dangling: "Dangling links",
					recent: "Recent notes",
				} satisfies Record<TabId, string>,
			},
		},
		{
			name: "Show counts",
			desc: "Display item counts on each tab label.",
			control: { type: "toggle", key: "showCounts" },
		},
		{
			name: "Show status bar item",
			desc: "Show the orbit icon with backlink / 2nd-hop counts for the active note. Click it to open the relations tab.",
			control: { type: "toggle", key: "showStatusBar" },
		},
		{
			type: "group",
			heading: "Context tab",
			items: [
				{
					name: "Context amount",
					desc: "How much surrounding text each backlink shows in the context tab. More context is easier to read; less is more scannable.",
					control: {
						type: "dropdown",
						key: "contextTabAmount",
						options: {
							compact: "Compact",
							comfortable: "Comfortable",
							fullLine: "Full line",
							surroundingLines: "Surrounding lines",
						} satisfies Record<ContextAmount, string>,
					},
				},
				{
					name: "Style",
					desc: "Default visual style for the context tab (independent of the code block and footer). You can also toggle it from the tab's toolbar.",
					control: { type: "dropdown", key: "contextTabStyle", options: CONTEXT_STYLES },
				},
				{
					name: "Sort",
					desc: "Default order for source notes in the context tab. The tab's sort button cycles through these.",
					control: {
						type: "dropdown",
						key: "contextTabSort",
						options: {
							recent: "Recently modified",
							mentions: "Mention count",
							name: "Name",
						} satisfies Record<ContextSort, string>,
					},
				},
				{
					name: "Collapse groups by default",
					desc: "Start each source group folded in the context tab.",
					control: { type: "toggle", key: "contextTabCollapse" },
				},
			],
		},
		{
			type: "group",
			heading: "Relations",
			items: [
				{
					name: "Second-hop links",
					desc: "Show links that are two hops away from the active note.",
					control: { type: "toggle", key: "secondHopEnabled" },
				},
				{
					name: "Second-hop cap",
					desc: "Maximum number of second-hop links to display.",
					control: {
						type: "number",
						key: "secondHopCap",
						placeholder: "50",
						min: 1,
						step: 1,
						defaultValue: DEFAULT_SETTINGS.secondHopCap,
						validate: wholeNumber(1),
					},
				},
				{
					name: "Show unlinked mentions",
					desc: "Add an 'unlinked mentions' section to the relations tab. Scans note contents on demand when expanded.",
					control: { type: "toggle", key: "unlinkedMentionsEnabled" },
				},
				{
					name: "Open unlinked mentions in new tab",
					desc: "Open the note in a new tab when clicking an unlinked mention. Mod-click always opens a new tab.",
					control: { type: "toggle", key: "unlinkedOpenInNewTab" },
				},
			],
		},
		{
			type: "group",
			heading: "In-note backlinks",
			items: [
				{
					name: "Context style",
					desc: "Default visual style for the orbital-backlinks code block in context mode. A block's own 'style:' key overrides this.",
					control: { type: "dropdown", key: "backlinkContextStyle", options: CONTEXT_STYLES },
				},
				{
					name: "Collapse context by default",
					desc: "Start context-mode source groups folded. A block's own 'collapse:' key overrides this.",
					control: { type: "toggle", key: "backlinkContextCollapse" },
				},
				{
					name: "Show backlinks footer",
					desc: "Append a backlinks context view at the end of every note, in reading view and live preview. Uses the context style and collapse settings above.",
					control: { type: "toggle", key: "backlinkFooterEnabled" },
				},
			],
		},
		{
			type: "group",
			heading: "Dangling links",
			items: [
				{
					name: "Default scope",
					desc: "Whether to show dangling links for the whole vault or just the current folder.",
					control: {
						type: "dropdown",
						key: "danglingDefaultScope",
						options: { vault: "Vault", folder: "Folder" } satisfies Record<DanglingScope, string>,
					},
				},
				{
					name: "Grouping",
					desc: "Group dangling links by their target (missing note) or by their source file.",
					control: {
						type: "dropdown",
						key: "danglingGrouping",
						options: { target: "Target", source: "Source" } satisfies Record<DanglingGrouping, string>,
					},
				},
				{
					name: "New note folder",
					desc: "Folder for new notes created from dangling links. Leave empty to use the default location.",
					control: { type: "folder", key: "newNoteFolder", placeholder: "E.g. Notes/" },
				},
			],
		},
		{
			type: "group",
			heading: "Recent files",
			items: [
				{
					name: "Recent notes list length",
					desc: "Number of recently visited notes to show.",
					aliases: ["history"],
					control: {
						type: "number",
						key: "recentListLength",
						placeholder: "20",
						min: 1,
						step: 1,
						defaultValue: DEFAULT_SETTINGS.recentListLength,
						validate: wholeNumber(1),
					},
				},
			],
		},
		{
			type: "group",
			heading: "Advanced",
			items: [
				{
					name: "Refresh debounce (ms)",
					desc: "Delay in milliseconds before relations refresh after a file change.",
					control: {
						type: "number",
						key: "refreshDebounceMs",
						placeholder: "300",
						min: 0,
						step: 1,
						defaultValue: DEFAULT_SETTINGS.refreshDebounceMs,
						validate: wholeNumber(0),
					},
				},
				{
					name: "Exclude path patterns",
					desc: "File path patterns to exclude (one per line, plain text or regex).",
					aliases: ["ignore", "hide"],
					control: {
						type: "textarea",
						key: "excludePathPatterns",
						placeholder: "Templates/\ndaily/",
					},
				},
				{
					name: "Exclude tag patterns",
					desc: "Tag patterns to exclude (one per line, plain text or regex).",
					aliases: ["ignore", "hide"],
					control: {
						type: "textarea",
						key: "excludeTagPatterns",
						placeholder: "#Daily\n#archive",
					},
				},
				{
					name: "Debug logging",
					desc: "Emit verbose diagnostic traces to the developer console for troubleshooting.",
					control: { type: "toggle", key: "debugLogging" },
				},
			],
		},
	];
}
