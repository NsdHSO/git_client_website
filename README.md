# git_client_website

Presentation and download site for **Coco** — the native macOS Git client built in Rust + GPUI.


- Live site: https://nsdhso.github.io/git_client_website/
- App repository: private (`NsdHSO/git_client`)
- Issues / access requests: https://github.com/NsdHSO/git_client_website/issues/new
- Public downloads: served from `downloads/` on this site

## Development

Static site, no build step, no external fonts or CDNs.

```sh
python3 -m http.server 8080
# open http://localhost:8080
```

Files:

- `index.html` — landing page content
- `styles.css` — dark theme + automatic/system light theme (`prefers-color-scheme`) with header sun/moon toggle saved to `localStorage` (`coco-theme`)
- `app.js` — tabs, lightbox, copy buttons, public download manifest check, dark/light theme toggle, and site-wide `Cmd/Ctrl+F` search across every section, shortcut, CLI command, download and FAQ answer
- `downloads/` — public production/preview zip archives, `manifest.json`, and
  updater manifests (`production-manifest.json`, `preview-manifest.json`)
- `scripts/publish-download.py` — update a channel archive + manifests from a built zip
- `assets/` — logo, favicons, app screenshots, commit-graph guide images; every screenshot has a dark copy and a `-light.png` copy selected by the site theme

## Feature docs

- Keyboard navigation is maintained in `index.html` (`#keyboard`), including
  native File menu shortcuts (`Cmd O`, `Cmd Shift T`, `Cmd W`), Local Changes
  (`Cmd A`, `Cmd K` focuses the Commit subject, `Cmd Option Left` jumps from
  the commit subject to the first Unstaged row or first Staged row when
  Unstaged is empty, composer `Esc` returns to the file list, composer `Tab` /
  `Shift+Tab` cycles Subject → Description → Amend → Commit, `Enter` on
  Amend/Commit toggles amend or commits once, `Cmd Shift K` opens the Push
  Commits dialog with Force push unchecked, `Cmd Enter`, `Cmd L`), diff
  shortcuts (`st`, `dis`, `u`,
  `stall`, `unst`, `unall`, `Cmd Alt Right` enters diff), in-diff search
  (`Cmd F`, `/`, `?`, `Enter`, `n`, `Shift N`, `Esc`) and `Shift + wheel`
  horizontal diff scrolling.
- Pointer-click chords `Ctrl+L` / `Ctrl+E` (left) and `Ctrl+R` / `Ctrl+U`
  (right) act as left/right click on the
  keyboard-highlighted row/item (not the mouse pointer) for every clickable
  element (present and future), using GPUI's normal mouse dispatch at the
  highlighted item's bounds: `Ctrl+L` matches `Enter` on the target and falls
  back to `Enter` when nothing is highlighted; `Ctrl+R` opens the highlighted
  item's context menu. Both pass through untouched only while a terminal pane
  has focus (text inputs never block them). Context menus share one reusable
  UI menu component and are keyboard-navigable (arrows/`j`/`k`, `Home`/`End`,
  `Enter`, `Esc`, `→`/`←` for submenus).
- Push tag conflicts are confirmed before skipping: when selected tags already
  exist on the remote with different commits, the Push dialog asks before
  leaving those remote tags unchanged and pushing the branch plus new tags.
- History columns toggle Graph, Message, Author and Date from the keyboard-
  navigable columns menu and persist as `history-columns` in config. The graph
  has no fixed lane cap: dense lanes compress their pitch to keep commit text
  visible, ranged windows seed long-edge up-arrow stubs from commits above the
  window, and the exact layout backfill is adopted live for deep reveal and
  search.
- Commit search uses the persistent search index, waits for its background
  build instead of falling back to a cold scan, and the background index delay
  is shortened to 500 ms.
- Dedicated `#ci` section documents GitHub Actions CI: runs → jobs → steps,
  selected-step log in the embedded libghostty-vt terminal, active-run
  progressive step logs, final archive fallback, cleaned/ordered GitHub logs,
  dispatch/rerun/cancel, 3s active / 30s idle polling, token resolution and
  CI keyboard navigation (arrows/`j`/`k`, Home/End, PgUp/PgDn,
  `Cmd Option Right`, `Cmd Option Left` back to runs then origin view,
  `Cmd Option Up` to sidebar).
- Dedicated `#trace` section documents always-on diagnostics: daily ECS-style
  JSON logs plus the 128-event in-memory flow-trace ring (160-byte data cap,
  `GITCLIENT_TRACE_RING` override up to 4096) with coalesced repeated points,
  fixed 3000-byte crash-safe `gitclient.trace` (two 1500-byte SHA-256 slots),
  persistence cadence and `python3 scripts/trace-tree.py` tree rendering.
- Preview builds publish immutable per-run prereleases (`preview-<run>`) and
  update this site's `downloads/preview-manifest.json`; no rolling Git tag is
  moved.
- The FAQ documents where daily JSON logs and the fixed-size `gitclient.trace`
  live, and how to inspect traces with `scripts/trace-tree.py`; navigation
  links expose the new `CI` and `Trace` sections directly.
- The showcase adds a new dark/light screenshot pair
  (`assets/shot-latest-ui.png`, `assets/shot-latest-ui-light.png`) of the latest
  UI/UX with history columns, side-by-side diff search and the file tree. Both
  captures use the synthetic `meridian` mock repository (not any real user
  repository); the `Latest UI` tab is active by default.
- The `Graph anatomy` tab uses new dark/light captures from a synthetic
  `graph-anatomy` repository (`assets/graph-anatomy.png`,
  `assets/graph-anatomy-light.png`) whose commits label long-edge starts and
  reconnects, a 4-parent octopus merge and lane convergence. A guided tour
  auto-advances (and pauses while the image or panel is hovered/focused);
  numbered markers, step buttons, arrow keys, prev/next and play/pause controls
  select steps, drawing an animated leader line and spotlight to an explanation
  card below the app window. Hovering markers never changes the selection.
- Latest feature copy covers the native File menu with persisted Open Recent and
  Create New Local Repository, configurable history columns, per-line staging,
  custom diff scrollbars, the layered cherry-in-space intro splash, and the
  English/Español interface.
- Settings is shown as the Rex-style two-pane window with full light-theme
  styling: searchable sidebar categories (General, Appearance, Theme, Fonts,
  Sidebar, History, Clipboard, Shortcuts, Language, Developer) plus grouped
  cards and shared dropdowns. The illustration no longer stays dark-only on the
  light theme.
- The architecture crate stack reflects the split workspace crates
  (`diff-component`, `ui-foundation`, `shortcuts`, `history`, `ci`, `trace`,
  `config`): `gitclient-ci` owns the GitHub Actions domain, reducer, curl
  adapter, controller, log viewer, keyboard and CI view; `gitclient-trace`
  owns the bounded ring and crash-safe trace artifact; `gitclient-adapters`
  keeps the gix backend, commands and GitHub Releases updater.

## Deployment

`.github/workflows/pages.yml` deploys the repository root with GitHub Pages
Actions on every push to `master` (staging into `_site/` before upload).

Pages is enabled with **Source: GitHub Actions** (`build_type=workflow`); the
workflow deploys on every push to `master`.

## Public downloads

The app repository is private, so the public site hosts the archives itself:

- `downloads/GitClient-production-macos-aarch64.zip`
- `downloads/GitClient-preview-macos-aarch64.zip`
- `downloads/manifest.json` — channel metadata for the website UI
- `downloads/production-manifest.json` / `downloads/preview-manifest.json` —
  app-compatible update manifests (absolute asset URLs) read by Coco's updater

`app.js` fetches `manifest.json` on load and when a download button is pressed,
updates version badges/links, and triggers a direct download. The app updater
reads the public per-channel manifests with no GitHub token; there are no
redirects to the private GitHub repository.

To publish a new build:

```sh
python3 scripts/publish-download.py production /path/to/GitClient-0.1.0-macos-aarch64.zip   --version 0.1.0 --tag v0.1.0 --build 1 --commit 1162b906bd17 --published-at 2026-12-26T09:12:01Z
```

Then commit the updated `downloads/` directory and `master`; Pages redeploys.
The app repo's Preview build and Production release workflows run this script
automatically after building and push the updated downloads here using the
`GH_TOKEN` repository secret (which needs write access to both repositories).
Preview CI keeps each `<base>-preview.<run>` build under an immutable
`preview-<run>` release tag and updates `downloads/preview-manifest.json` here;
there is no force-moved rolling `preview` tag.
