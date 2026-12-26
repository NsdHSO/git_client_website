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
- `app.js` — tabs, lightbox, copy buttons, public download manifest check, dark/light theme toggle
- `downloads/` — public production/preview zip archives, `manifest.json`, and
  updater manifests (`production-manifest.json`, `preview-manifest.json`)
- `scripts/publish-download.py` — update a channel archive + manifests from a built zip
- `assets/` — logo, favicons, app screenshots, commit-graph guide images; every screenshot has a dark copy and a `-light.png` copy selected by the site theme

## Feature docs

- Keyboard navigation is maintained in `index.html` (`#keyboard`), including
  Local Changes/Push shortcuts (`Cmd A`, `Cmd Enter`, `Cmd K`, `Cmd Shift K`,
  `Cmd L`) and `Shift + wheel` horizontal diff scrolling.
- Settings is shown as the Rex-style two-pane window: searchable sidebar
  categories (General, Appearance, Theme, Fonts, Sidebar, History, Clipboard,
  Developer) plus grouped cards and shared dropdowns.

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
