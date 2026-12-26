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
- `downloads/` — public production/preview zip archives and `manifest.json`
- `scripts/publish-download.py` — update a channel archive + manifest from a built zip
- `assets/` — logo, favicons, app screenshots, commit-graph guide images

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
- `downloads/manifest.json` — channel metadata, versions, sizes and SHA-256

`app.js` fetches the manifest on load and when a download button is pressed,
updates version badges/links, and triggers a direct download. There are no
redirects to the private GitHub repository.

To publish a new build:

```sh
python3 scripts/publish-download.py production /path/to/GitClient-0.1.0-macos-aarch64.zip   --version 0.1.0 --tag v0.1.0 --build 1 --commit 1162b906bd17 --published-at 2026-12-26T09:12:01Z
```

Then commit the updated `downloads/` directory and `master`; Pages redeploys.
