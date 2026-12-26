#!/usr/bin/env python3
"""Publish a built GitClient zip into downloads/ and update manifest.json.

Usage:
  publish-download.py <production|preview> <zip> --version V --tag T \
      --build N --commit SHA [--published-at ISO8601] [--manifest-url URL]

Copies the zip to downloads/GitClient-<channel>-macos-aarch64.zip, computes
sha256/size, and updates the channel entry in downloads/manifest.json. The
manifest URL defaults to downloads/<asset>. The existing other channel entry
is preserved.
"""
import argparse
import datetime
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = ROOT / "downloads"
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
    print(f"published {args.channel} {args.version} -> {target} ({len(data)} bytes)")
    print(f"sha256: {entry['sha256']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
