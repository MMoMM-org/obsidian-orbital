/**
 * HeaderSection — verifies the manifest-driven identity line and the tagline.
 */

import {describe, it, expect} from "vitest";
import type {PluginManifest} from "obsidian";
import {augmentEl} from "../__mocks__/obsidian";
import {HeaderSection} from "../../src/settings/HeaderSection";

function makeManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
	return {
		id: "orbit",
		name: "Orbital",
		version: "0.0.0-test",
		minAppVersion: "1.5.7",
		description: "test",
		author: "Marcus Breiden",
		...overrides,
	} as PluginManifest;
}

function renderHeader(overrides: Partial<PluginManifest> = {}): HTMLElement {
	const section = new HeaderSection({plugin: {manifest: makeManifest(overrides)}});
	const container = augmentEl(document.createElement("div"));
	section.render(container);
	return container;
}

describe("HeaderSection", () => {
	it("renders the plugin name", () => {
		const container = renderHeader();

		expect(container.querySelector(".orbital-plugin-name")?.textContent).toBe("Orbital");
	});

	it("renders the version and the author", () => {
		const container = renderHeader({version: "1.2.3"});

		const identity = container.querySelector(".orbital-header-identity")?.textContent ?? "";
		expect(identity).toContain("v1.2.3");
		expect(identity).toContain("Marcus Breiden");
	});

	it("renders the documentation link", () => {
		const container = renderHeader();

		const link = Array.from(container.querySelectorAll("a"))
			.find((a) => a.textContent === "Documentation");
		expect(link?.getAttribute("href")).toBe("https://github.com/MMoMM-org/obsidian-orbital");
	});

	it("renders the curated tagline", () => {
		const container = renderHeader();

		const tagline = container.querySelector("p.orbital-tagline");
		expect(tagline?.textContent).toBe("See what orbits your notes.");
	});

	it("renders no image", () => {
		const container = renderHeader();

		expect(container.querySelector("img")).toBeNull();
	});
});
