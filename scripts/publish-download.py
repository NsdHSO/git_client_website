#!/usr/bin/env python3
"""Publish a built GitClient zip into downloads/ and update manifest.json.

Usage:
  publish-download.py <production|preview> <zip> --version V --tag T \
      --build N --commit SHA [--published-at ISO8601] [--base-url URL]

Copies the zip to downloads/GitClient-<channel>-macos-aarch64.zip, computes
sha256/size, updates the channel entry in downloads/manifest.json, and writes
app-compatible <channel>-manifest.json files for both channels. The base URL
defaults to $SITE_BASE_URL or https://nsdhso.github.io/git_client_website.
"""
import argparse
import datetime
import hashlib
import json
import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = ROOT / "downloads"
DEFAULT_BASE_URL = "https://nsdhso.github.io/git_client_website"
ASSET_BY_CHANNEL = {
    "production": "GitClient-production-macos-aarch64.zip",
    "preview": "GitClient-preview-macos-aarch64.zip",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("channel", choices=sorted(ASSET_BY_CHANNEL))
    parser.add_argument("zip", type=Path)
    parser.add_argument("--version", required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--build", required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--published-at", default=None)
    parser.add_argument(
        "--base-url",
        default=os.environ.get("SITE_BASE_URL", DEFAULT_BASE_URL),
        help="Public site base URL used for absolute asset URLs in app manifests",
    )
    args = parser.parse_args()

    if not args.zip.is_file():
        print(f"error: zip not found: {args.zip}", file=sys.stderr)
        return 1
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    asset = ASSET_BY_CHANNEL[args.channel]
    target = DOWNLOADS / asset
    if args.zip.resolve() != target.resolve():
        shutil.copyfile(args.zip, target)

    data = target.read_bytes()
    entry = {
        "channel": args.channel,
        "version": args.version,
        "tag": args.tag,
        "commit": args.commit,
        "build": str(args.build),
        "published_at": args.published_at
        or datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "asset": asset,
        "url": f"downloads/{asset}",
        "sha256": hashlib.sha256(data).hexdigest(),
        "size": len(data),
        "platform": "macos-aarch64",
    }

    manifest_path = DOWNLOADS / "manifest.json"
    manifest = {"schema": 1, "production": None, "preview": None}
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text())
        except json.JSONDecodeError as err:
            print(f"error: invalid {manifest_path}: {err}", file=sys.stderr)
            return 1
    manifest.setdefault("schema", 1)
    manifest["generated_at"] = datetime.datetime.now(datetime.timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )
    manifest[args.channel] = entry
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    base_url = args.base_url.rstrip("/")
    for channel in ASSET_BY_CHANNEL:
        channel_entry = manifest.get(channel)
        if not isinstance(channel_entry, dict):
            continue
        asset_name = channel_entry.get("asset")
        if not asset_name:
            continue
        app_manifest = {
            "schema": 1,
            "channel": channel_entry.get("channel", channel),
            "version": channel_entry["version"],
            "tag": channel_entry.get("tag", ""),
            "commit": channel_entry.get("commit", ""),
            "build": str(channel_entry.get("build", "")),
            "published_at": channel_entry.get("published_at", ""),
            "assets": {
                channel_entry.get("platform", "macos-aarch64"): {
                    "url": f"{base_url}/downloads/{asset_name}",
                    "sha256": channel_entry["sha256"],
                    "size": channel_entry.get("size", 0),
                }
            },
        }
        (DOWNLOADS / f"{channel}-manifest.json").write_text(
            json.dumps(app_manifest, indent=2) + "\n"
        )
    print(f"published {args.channel} {args.version} -> {target} ({len(data)} bytes)")
    print(f"sha256: {entry['sha256']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
