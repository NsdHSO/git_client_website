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
import plistlib
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = ROOT / "downloads"
DEFAULT_BASE_URL = "https://nsdhso.github.io/git_client_website"
MAX_ARCHIVE_UNCOMPRESSED_BYTES = 512 * 1024 * 1024
MAX_ARCHIVE_ENTRIES = 4096
ASSET_BY_CHANNEL = {
    "production": "GitClient-production-macos-aarch64.zip",
    "preview": "GitClient-preview-macos-aarch64.zip",
}


def validate_archive(
    zip_path: Path,
    channel: str,
    version: str,
    commit: str,
) -> None:
    with zipfile.ZipFile(zip_path) as archive:
        infos = archive.infolist()
        if len(infos) > MAX_ARCHIVE_ENTRIES:
            raise ValueError(f"archive has too many entries ({len(infos)})")
        total = 0
        plist_entry = None
        for info in infos:
            name = info.filename
            normalized = name[:-1] if name.endswith("/") else name
            if (
                not normalized
                or name.startswith("/")
                or "\\" in name
                or any(part in ("", ".", "..") for part in normalized.split("/"))
            ):
                raise ValueError(f"unsafe archive entry path: {name!r}")
            mode = (info.external_attr >> 16) & 0o170000
            if mode == 0o120000:
                raise ValueError(f"archive contains a symlink: {name!r}")
            total += info.file_size
            if total > MAX_ARCHIVE_UNCOMPRESSED_BYTES:
                raise ValueError("archive expands beyond the allowed size limit")
            if name.endswith(".app/Contents/Info.plist"):
                if plist_entry is not None:
                    raise ValueError("archive contains multiple app bundles")
                plist_entry = name
        if plist_entry is None:
            raise ValueError("archive does not contain an app bundle Info.plist")
        with archive.open(plist_entry) as handle:
            plist = plistlib.load(handle)
    if plist.get("CFBundleIdentifier") != "com.gitclient.app":
        raise ValueError("unexpected CFBundleIdentifier in app bundle")
    if plist.get("GitClientChannel") != channel:
        raise ValueError("app bundle channel does not match requested channel")
    if plist.get("GitClientVersion") != version:
        raise ValueError("app bundle version does not match --version")
    bundle_commit = str(plist.get("GitClientCommit", "")).strip().lower()
    requested_commit = commit.strip().lower()
    if bundle_commit and not (
        bundle_commit == requested_commit
        or bundle_commit.startswith(requested_commit)
        or requested_commit.startswith(bundle_commit)
    ):
        raise ValueError("app bundle commit does not match --commit")


MANIFEST_SIGNING_DOMAIN = b"gitclient-update-manifest-v1\n"


def sign_manifest_text(text: str, signing_key_pem: str) -> str:
    """Return a 64-byte Ed25519 signature as lowercase hex over the exact
    manifest bytes prefixed with the updater domain separator."""
    pem = signing_key_pem.strip()
    if not pem:
        raise RuntimeError("UPDATE_MANIFEST_SIGNING_KEY is empty")
    with tempfile.TemporaryDirectory(prefix="manifest-sign-") as temp_dir:
        key_path = Path(temp_dir) / "key.pem"
        msg_path = Path(temp_dir) / "message.bin"
        os.chmod(temp_dir, 0o700)
        key_path.write_text(pem + "\n", encoding="utf-8")
        os.chmod(key_path, 0o600)
        msg_path.write_bytes(MANIFEST_SIGNING_DOMAIN + text.encode("utf-8"))
        try:
            result = subprocess.run(
                [
                    "openssl",
                    "pkeyutl",
                    "-sign",
                    "-rawin",
                    "-inkey",
                    str(key_path),
                    "-in",
                    str(msg_path),
                ],
                capture_output=True,
                check=True,
            )
        except FileNotFoundError as err:
            raise RuntimeError("openssl is required to sign update manifests") from err
        except subprocess.CalledProcessError as err:
            detail = err.stderr.decode("utf-8", "replace").strip()
            raise RuntimeError(f"openssl manifest signing failed: {detail}") from err
    signature = result.stdout
    if len(signature) != 64:
        raise RuntimeError(f"unexpected Ed25519 signature length: {len(signature)}")
    return signature.hex()


def write_signed_manifest(
    path: Path,
    text: str,
    signing_key_pem: str,
) -> None:
    signature = sign_manifest_text(text, signing_key_pem)
    atomic_write_text(path, text)
    atomic_write_text(path.with_name(path.name + ".sig"), signature + "\n")


def atomic_write_text(path: Path, text: str) -> None:
    fd, temp_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    temp_path = Path(temp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, path)
    finally:
        if temp_path.exists():
            temp_path.unlink()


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

    if not args.zip.is_file() or args.zip.is_symlink():
        print(f"error: zip not found or is a symlink: {args.zip}", file=sys.stderr)
        return 1
    for name, value, pattern in (
        ("version", args.version, r"[A-Za-z0-9._-]{1,80}"),
        ("tag", args.tag, r"[A-Za-z0-9._-]{1,80}"),
        ("build", str(args.build), r"[0-9]{1,12}"),
        ("commit", args.commit, r"[0-9a-fA-F]{7,64}"),
    ):
        if not re.fullmatch(pattern, value):
            print(f"error: invalid --{name}: {value!r}", file=sys.stderr)
            return 1
    base_url = args.base_url.rstrip("/")
    parsed_base = urlparse(base_url)
    if (
        parsed_base.scheme != "https"
        or not parsed_base.netloc
        or parsed_base.username
        or parsed_base.password
        or parsed_base.query
        or parsed_base.fragment
    ):
        print(f"error: --base-url must be a clean https URL: {base_url!r}", file=sys.stderr)
        return 1
    try:
        validate_archive(args.zip, args.channel, args.version, args.commit)
    except (ValueError, zipfile.BadZipFile, plistlib.InvalidFileException) as err:
        print(f"error: invalid release archive: {err}", file=sys.stderr)
        return 1

    if DOWNLOADS.is_symlink():
        print(f"error: refusing symlinked downloads directory: {DOWNLOADS}", file=sys.stderr)
        return 1
    signing_key = os.environ.get("UPDATE_MANIFEST_SIGNING_KEY", "").strip()
    if not signing_key:
        print(
            "error: UPDATE_MANIFEST_SIGNING_KEY is required to publish signed manifests",
            file=sys.stderr,
        )
        return 1
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    asset = ASSET_BY_CHANNEL[args.channel]
    target = DOWNLOADS / asset
    source_bytes = args.zip.read_bytes()
    fd, temp_name = tempfile.mkstemp(prefix=f".{target.name}.", dir=DOWNLOADS)
    temp_path = Path(temp_name)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(source_bytes)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, target)
    finally:
        if temp_path.exists():
            temp_path.unlink()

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
    atomic_write_text(manifest_path, json.dumps(manifest, indent=2) + "\n")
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
        try:
            write_signed_manifest(
                DOWNLOADS / f"{channel}-manifest.json",
                json.dumps(app_manifest, indent=2) + "\n",
                signing_key,
            )
        except RuntimeError as err:
            print(f"error: could not sign {channel} manifest: {err}", file=sys.stderr)
            return 1
    print(f"published {args.channel} {args.version} -> {target} ({len(data)} bytes)")
    print(f"sha256: {entry['sha256']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
