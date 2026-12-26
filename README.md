# git_client_website

Presentation and download site for **GitClient** — the native macOS Git client built in Rust + GPUI.

- Live site: https://nsdhso.github.io/git_client_website/
- App repository: https://github.com/NsdHSO/git_client
- Releases / downloads: https://github.com/NsdHSO/git_client/releases

## Development

Static site, no build step, no external fonts or CDNs.

```sh
python3 -m http.server 8080
# open http://localhost:8080
```

Files:

- `index.html` — landing page content
- `styles.css` — theme and responsive layout
- `app.js` — tabs, lightbox, copy buttons, release download lookup
- `assets/` — logo, favicons, app screenshots, commit-graph guide images

## Deployment

`.github/workflows/pages.yml` deploys the repository root with GitHub Pages
Actions on every push to `master` (staging into `_site/` before upload).

Enable once: **Settings → Pages → Build and deployment → Source: GitHub
Actions** (the workflow also requests `enablement: true`).
