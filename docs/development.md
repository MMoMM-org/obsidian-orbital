# Development

Setup, build, and the test-vault workflow for hacking on Orbital.

## Setup

```bash
git clone https://github.com/MMoMM-org/obsidian-orbital.git
cd obsidian-orbital
git config core.hooksPath .githooks
npm install
npm run dev       # esbuild watch — rebuilds on every save
npm run build     # production build (tsc check + esbuild)
npm run typecheck # tsc over src/ and test/
npm test          # vitest unit tests
npm run lint      # eslint (src/) + stylelint (styles.css)
npm run lint:css  # just the CSS browser-compat check
npm run live:test  # live tests in a real Obsidian
npm run live:shots # documentation images from a real Obsidian
```

`npm run lint` also runs stylelint with `stylelint-no-unsupported-browser-features`
over `styles.css`, reproducing the Obsidian community-plugin bot's CSS browser-compat
check locally. The Chromium floor it validates against is the `browserslist` field in
`package.json` (`chrome 114`). It is lower than what `minAppVersion` 1.13.0 comes with, on
purpose: Chromium belongs to the Obsidian *installer*, which the app's own updates do not
replace. Raise it only when `styles.css` needs a newer feature.

## Test vault and hot-reload

The repo ships a ready-to-use test vault at `test/Orbital/`. Open that folder as a vault
in Obsidian once, and enable Orbital under Community plugins.

You do **not** symlink the build output. The esbuild config deploys it for you: on every
`npm run dev` (and `npm run build`) it copies `main.js`, `manifest.json`, and
`styles.css` into `test/Orbital/.obsidian/plugins/orbital/`, stamps a dev version into the
deployed manifest, and writes a `.hotreload` marker. The
[pjeby/hot-reload](https://github.com/pjeby/hot-reload) plugin (preinstalled in the test
vault) watches that marker and live-reloads Orbital on each rebuild — no Obsidian restart,
no manual toggle.

> The deployed `test/Orbital/.obsidian/plugins/orbital/` folder is **build-owned and
> gitignored** — don't edit or symlink those files by hand; the build overwrites them.

Iteration loop: run `npm run dev`, edit source, save — hot-reload picks up the new build.

## Live tests

The unit tests use a mock of Obsidian. The live tests in `test/obsidian/` run the
plugin in a real one, with its own profile and a vault that is deleted at the end.
Your vaults and your running Obsidian are not touched. Each command builds the
plugin first, but does not copy it into the test vault `test/Orbital/`.

```bash
npm run live:test                     # run the live tests
npm run live:test -- -t "brand header"  # arguments go to vitest
npm run live:open                     # try the plugin in a copy of the test vault
npm run live:open -- --empty          # … or in an empty vault
npm run live:shots                    # make the documentation images
npm run live:shots -- --only orbital-recent # … or only some: names with commas between
```

| Exit code | Meaning |
|---|---|
| 0 | passed, all images made, or the window was closed |
| 1 | failed, such as a test, one image or more, the build, or the start of Obsidian |
| 2 | wrong call, a mistake in the list of images, or not exactly one test vault where one is needed |
| 3 | no Obsidian found, nothing was run |

A failed test leaves a folder in `.obsidian-live/failed-tests/` with a picture
(`screenshot.png`), the console (`console-messages.json`) and the errors
(`runtime-errors.json`). Git ignores it.

- The commands need Obsidian, in its usual place or named by `OBSIDIAN_APP`.
- On macOS a window opens and takes the focus.
- The plugin runs with your own rights, as in your own Obsidian. The vault is
  throw-away, but nothing keeps the plugin from other files or the network.
- `npm test`, the build, the lint and CI never start Obsidian.

## Documentation images

`npm run live:shots` makes the images that [`test/obsidian/shots.mjs`](../test/obsidian/shots.mjs)
lists. Each gets an Obsidian of its own, with a copy of the test vault and only
this plugin. For example:

```js
export default {
	shots: [
		{
			name: "colors-dark",               // the file, without .png
			region: { section: "Colors" },
			theme: "dark",
			scene: async ({ settings }) => {
				await settings();              // opens the plugin's settings
			},
		},
	],
};
```

| `region` | What the image shows |
|---|---|
| `"settings"` | the settings, with the plugin's page and the list of all pages |
| `{ section: "Colors" }` | one section of the plugin's settings page, by its heading |
| `"dialog"` | the one open dialog, apart from the settings |
| `{ selector: ".menu" }` | the one visible element that this CSS selector matches |
| `"window"` | the whole window |

- **Scene:** it brings Obsidian into the state to show, with `settings()`,
  `run("code")` and `waitFor("condition")`. Write `await` before each of them.
  The head of the list explains them.
- **Look:** the theme is `"light"` unless the shot says `theme: "dark"`. Obsidian
  is in English unless it says, for example, `language: "de"`, whatever the
  language of the machine. The window has 1100 × 800 pixels (`width`, `height`);
  an image has two pixels in each direction for one of them.
- **Place:** the images go to `outDir`, which is `assets/` if the list names no
  other folder. Make them in a container session with the image variant `obsidian`.
  On macOS they go to `.obsidian-live/` and are only for a first look: font and
  window frame differ there.
- **A shot that fails** keeps its old image, and the others are still made. The
  reason is in `.obsidian-live/failed/<name>.json`, with a picture of the window
  beside it if there was one. What stops the whole run, such as a failed build, is
  only in the output. If Obsidian or the plugin does not start twice in a row, the
  rest is not tried.

Good to know when you write a shot:

- A section starts with the row of its heading and ends before the next heading of
  the same or a higher level.
- If the region does not fit, the window is made higher once, up to 4000 pixels.
  If that is not enough, or the region is too wide, the shot fails: an image is
  not cut off silently.
- A smaller list inside the region that scrolls stays as it is. The output names
  it and says how many pixels are not in the image.
- What lies on the region is in the image too, such as an open menu, but also a
  notice that the plugin shows at its start. Let the scene remove it.
- A dialog shows the focus ring of its first field.
- In an image of the settings, the list of pages at the left can show a scroll bar.
- The brand header shows the version, so `orbital-settings-general-relations` changes
  with each release.

Orbital's own images have helpers at the top of the list. `startWithAllLinks()` starts the
plugin again once Obsidian has read all notes and puts the links in a fixed order, since
both are left to chance in a new vault.

## First-light gate

Don't wait until feature-complete to exercise the plugin in a real vault. UI and
API-boundary code carry roughly 80% of plugin bugs but ~30% of LOC, and unit tests
against the Obsidian mock cannot catch path conventions, vault-modify-vs-adapter
mistakes, popout-window assumptions, or layout-ready timing. Schedule a real-vault smoke
session at ~50% of total scope and again before any milestone.
