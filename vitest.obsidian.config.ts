import { defineConfig } from "vitest/config";

// The live tests, in a real Obsidian: npm run live:test. The unit tests have
// their own configuration, vitest.config.ts.
export default defineConfig({
	test: {
		include: ["test/obsidian/**/*.test.ts"],
		// All tests share one running Obsidian.
		fileParallelism: false,
		maxWorkers: 1,
		testTimeout: 60_000,
		hookTimeout: 60_000,
	},
});
