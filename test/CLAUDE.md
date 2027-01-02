# test/ — Test Area Rules

## Naming
- File: `<module>.test.ts` — mirror `src/` structure.
- Function/describe: `describe('<unit>', () => { it('<behaviour>', ...) })`.

## Coverage expectations
- All public interfaces must have tests.
- Happy path + at least one error path per function.

## Test data
- Use fixtures/factories, not hardcoded production-like data.
- Isolate: each test creates its own data; don't share mutable state.
- `__mocks__/obsidian.ts` ships factories (`createMockTFile`,
  `createMockCachedMetadata`); add more there rather than inline.

## Obsidian mock
- The mock fires real DOM events for `Setting` + UI primitives (Text, Toggle,
  Button, Dropdown). Tests can dispatch clicks/inputs against `inputEl`,
  `toggleEl`, `buttonEl`, `selectEl`.
- TypeScript checks the tests against the real `obsidian.d.ts`, not the mock. Pass a
  mock object to code from `src/` with `realApp()`, `realLeaf()`, … from
  `helpers/real.ts`, and build the plugin with `newPlugin()`. vitest does not check
  types: run `npm run typecheck`.
- Reset between tests: `Notice._reset()` to clear notice instances.
- Lifecycle cleanup: assert plugin cleanup with `plugin._runCleanup()`.

## Test vault (`test/Orbital/`)
- Open this folder as a vault in Obsidian for live manual testing.
- Hot-reload (pjeby/hot-reload v0.3.0) is preinstalled — `npm run dev` keeps
  the plugin live-reloading on rebuild.
- The plugin folder under `.obsidian/plugins/orbital/` is **deployed by
  esbuild** with `npm run dev` and `npm run build` (copied, not symlinked), with
  a dev-stamped manifest and a `.hotreload` marker. Do NOT edit those files or
  symlink them by hand — the build owns them and they are gitignored. The
  `live:*` commands build too, but leave this vault as it is.

## Live tests (`test/obsidian/`)
Real Obsidian, built plugin, empty vault. Commands, exit codes and where a
failure is: docs/development.md › [Live tests](../docs/development.md#live-tests).

- **Run them yourself** in a container session with the image variant
  `obsidian`. A session without Obsidian ends with exit 3: nothing was tested.
- **On the Mac, ask first.** A window opens and takes the focus. Obsidian starts
  from an agent's session only with `OBSIDIAN_E2E_ALLOW_GUI=1`.
- After a failure, read the error and look at the picture before you change code.
- Import `test` from `./setup`, not from `vitest`: it starts each test without
  open settings and collects the evidence of a failure.
- `inObsidian()` runs code in Obsidian's page, `openSettings()` opens a settings
  page. Look for what a user sees: Obsidian is in English here, on every machine.
  Only dates can keep the system's language, on macOS.
- All tests of a run share one Obsidian and one vault, in file order. Set up what
  a test needs in the test itself, and wait for a condition, never for a time.
- What a mock can show belongs in a unit test.

## Documentation images (`test/obsidian/shots.mjs`)
`npm run live:shots` makes them. Regions, defaults, where they go and what happens
on a failure: docs/development.md ›
[Documentation images](../docs/development.md#documentation-images).
The two rules above on where to run it hold here too.

- Make images for the documentation in a container session. Those from a Mac are
  only for a first look.
- While you work on one shot, use `npm run live:shots -- --only <name>`.
- After exit 1 or 2 read the output first. If its report names a failed shot, read
  the `.json` file it gives and look at the picture beside it. Otherwise only the
  message says what is wrong, such as a failed build or a mistake in the list: what
  is in `.obsidian-live/failed/` is then from an earlier run.
- Write `await` before every `settings()`, `run()` and `waitFor()`. Wait for a
  condition, never for a time.
- Do not change theme, language or font in a scene: use `theme` and `language`.
- **Look at every new image** before you commit it. The checks find a wrong size,
  theme or language, but not a notice that lies on it or wrong demo data. Read
  also what the output says about a list that scrolls.

## Tests against a vault (`test/live/`)
- See `docs/live-testing.md` (when present) for vault-backed test setup.
- They live under `test/live/` and run via `npm run test:live`. That is not
  `npm run live:test`, which starts an Obsidian of its own.
