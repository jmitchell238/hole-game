#!/usr/bin/env bash
# Run the VoidRush perf suite in headless Chrome (Git Bash or WSL).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

CHROME_BIN=""
for candidate in "${CHROME:-}" \
  "/c/Program Files/Google/Chrome/Application/chrome.exe" \
  "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"; do
  if [[ -n "$candidate" && -f "$candidate" ]]; then
    CHROME_BIN="$candidate"
    break
  fi
done
if [[ -z "$CHROME_BIN" ]]; then
  echo "Chrome not found (set CHROME to its path)" >&2
  exit 1
fi

# Chrome on Windows needs Windows-style paths
winpath() {
  if command -v cygpath >/dev/null 2>&1; then
    cygpath -m "$1"
  elif command -v wslpath >/dev/null 2>&1; then
    wslpath -m "$1"
  else
    printf '%s\n' "$1"
  fi
}

PAGE="$(winpath "$ROOT/tests/perf/perf.html")"
PAGE="${PAGE// /%20}"
URL="file:///${PAGE#/}"

DIR="$(mktemp -d)"
# Chrome children can hold profile files for a moment after it exits
trap 'rm -rf "$DIR" 2>/dev/null || { sleep 2; rm -rf "$DIR" 2>/dev/null || true; }' EXIT

echo "Running perf suite: $URL"
# Output goes to a file, never a pipe: Chrome children hold pipes open
timeout -k 5 120 "$CHROME_BIN" \
  --headless=new --enable-unsafe-swiftshader \
  --enable-logging=stderr --virtual-time-budget=90000 \
  --window-size=1280,720 \
  --user-data-dir="$(winpath "$DIR")/profile" \
  --screenshot="$(winpath "$DIR")/shot.png" \
  "$URL" </dev/null >"$DIR/chrome.log" 2>&1 || true

# Strip Chrome's console-log wrapper where present
grep -a 'PERF ' "$DIR/chrome.log" | sed -E 's/^.*"(PERF .*)", source: .*$/\1/' || true

if grep -aq 'PERF RESULT pass' "$DIR/chrome.log"; then
  echo "PERF suite: PASS"
  exit 0
fi
echo "PERF suite: FAIL (see PERF FAIL lines above)"
exit 1
