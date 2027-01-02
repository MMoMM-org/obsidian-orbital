/**
 * Hands the objects of the Obsidian mock to code that asks for Obsidian's own types.
 *
 * At runtime "obsidian" IS the mock, but TypeScript checks against the real
 * obsidian.d.ts, and the mock has only the members that Orbital uses. These
 * functions change the type and nothing else. Each takes exactly one class of the
 * mock, so passing the wrong object is still an error.
 */

import type * as Real from "obsidian";
import type * as Mock from "../__mocks__/obsidian";
import type OrbitalPlugin from "main";

export const realApp = (app: Mock.App) => app as unknown as Real.App;
export const realLeaf = (leaf: Mock.WorkspaceLeaf) => leaf as unknown as Real.WorkspaceLeaf;
export const realFile = (file: Mock.TFile) => file as unknown as Real.TFile;
export const realFolder = (folder: Mock.TFolder) => folder as unknown as Real.TFolder;

/** Builds the plugin. The mock has a manifest of its own and ignores this one. */
export function newPlugin(Plugin: typeof OrbitalPlugin, app: Mock.App): OrbitalPlugin {
	const manifest = { id: "test-plugin", name: "Test Plugin", version: "0.0.0" } as Real.PluginManifest;
	return new Plugin(realApp(app), manifest);
}

/** Runs what a component has registered for its unload. Only the mock has this. */
export function runCleanup(component: Real.Component): void {
	(component as unknown as Mock.Component)._runCleanup();
}
