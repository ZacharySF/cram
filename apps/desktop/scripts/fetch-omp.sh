#!/usr/bin/env bash
# Downloads omp (oh-my-pi, MIT licensed) for the desktop app's bundled sidecar: the release binary for this
# machine and the release's LICENSE, both checked against the release's SHA256SUMS.txt. Release builds pass
# src-tauri/tauri.sidecar.conf.json to bundle them; the app prefers an omp on PATH and falls back to this one.
#
#   apps/desktop/scripts/fetch-omp.sh            # into apps/desktop/src-tauri/binaries/
set -euo pipefail

VERSION="v19.4.8"
BASE="https://github.com/can1357/oh-my-pi/releases/download/$VERSION"

triple="$(rustc -vV | sed -n 's/^host: //p')"
case "$triple" in
	x86_64-unknown-linux-gnu) asset="omp-linux-x64" ;;
	aarch64-unknown-linux-gnu) asset="omp-linux-arm64" ;;
	x86_64-pc-windows-msvc) asset="omp-windows-x64.exe" exe=".exe" ;;
	*) echo "fetch-omp: no omp release for $triple" >&2; exit 1 ;;
esac
omp="omp-$triple${exe:-}"

out="$(cd "$(dirname "$0")/.." && pwd)/src-tauri/binaries"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "fetch-omp: $asset $VERSION"
curl -fsSL --retry 3 -o "$tmp/SHA256SUMS.txt" "$BASE/SHA256SUMS.txt"
curl -fsSL --retry 3 -o "$tmp/$asset" "$BASE/$asset"
curl -fsSL --retry 3 -o "$tmp/LICENSE" "$BASE/LICENSE"
grep -E "  ($asset|LICENSE)\$" "$tmp/SHA256SUMS.txt" >"$tmp/want" || true
if [ "$(wc -l <"$tmp/want")" -ne 2 ]; then
	echo "fetch-omp: SHA256SUMS.txt does not list $asset and LICENSE" >&2
	exit 1
fi
(cd "$tmp" && sha256sum --check --strict want)

install -m 0755 "$tmp/$asset" "$out/$omp"
install -m 0644 "$tmp/LICENSE" "$out/oh-my-pi-LICENSE"
echo "fetch-omp: $out/$omp"
