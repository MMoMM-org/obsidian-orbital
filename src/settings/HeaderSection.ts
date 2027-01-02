/**
 * HeaderSection — identity header of the plugin's settings tab: name, version,
 * author and Documentation link, with the tagline beneath.
 *
 * Name, version and author come from `manifest.json`, so they follow each
 * release. The tagline is curated here, independent of `manifest.description`.
 * `manifest.fundingUrl` is not rendered: Obsidian already shows it on the
 * plugin's listing page.
 */

import type {PluginManifest} from "obsidian";

interface HeaderSectionDeps {
	plugin: {manifest: PluginManifest};
}

const REPO_URL = "https://github.com/MMoMM-org/obsidian-orbital";
const TAGLINE = "See what orbits your notes.";

function parseAuthorDisplayName(author: string): string {
	const angleIdx = author.indexOf("<");
	if (angleIdx === -1) return author.trim();
	return author.slice(0, angleIdx).trim();
}

export class HeaderSection {
	private readonly plugin: {manifest: PluginManifest};

	constructor(deps: HeaderSectionDeps) {
		this.plugin = deps.plugin;
	}

	render(containerEl: HTMLElement): void {
		const {manifest} = this.plugin;
		const manifestWithUrl = manifest as PluginManifest & {authorUrl?: string};

		const textCol = containerEl.createDiv({cls: "orbital-header-text"});
		const identity = textCol.createDiv({cls: "orbital-header-identity"});

		identity.createSpan({text: manifest.name, cls: "orbital-plugin-name"});
		identity.createSpan({text: ` v${manifest.version}`});

		const authorName = parseAuthorDisplayName(manifest.author ?? "");
		identity.createSpan({text: " · ", cls: "orbital-header-sep"});
		if (manifestWithUrl.authorUrl !== undefined) {
			identity.createEl("a", {text: authorName, href: manifestWithUrl.authorUrl});
		} else {
			identity.createSpan({text: authorName});
		}

		identity.createSpan({text: " · ", cls: "orbital-header-sep"});
		identity.createEl("a", {text: "Documentation", href: REPO_URL});

		textCol.createEl("p", {text: TAGLINE, cls: "orbital-tagline"});
	}
}
