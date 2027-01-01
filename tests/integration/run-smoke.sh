#!/usr/bin/env bash
# Run the VoidRush smoke suite in headless Chrome (Git Bash or WSL).
# Usage: run-smoke.sh [names...]   names = level ids or special sections; none = everything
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

PAGE="$(winpath "$ROOT/tests/integration/smoke-levels.html")"
PAGE="${PAGE// /%20}"
URL="file:///${PAGE#/}"

# With no names, split the whole suite into groups that run at the same time
if [[ $# -eq 0 ]]; then
  GROUPS_TO_RUN=(
    "city,city-test,sizelab,stacked_building"
    "island,desert,traffic,bots"
    "medieval,winter,race_rules,eat_cost,motion,pit,topple,see_through,walk,battle_elimination"
  )
else
  GROUPS_TO_RUN=("$(IFS=,; echo "$*")")
fi

WORK_DIRS=()
cleanup() {
  local dir attempt
  for dir in ${WORK_DIRS[@]+"${WORK_DIRS[@]}"}; do
    # Chrome children can hold profile files for a moment after it exits
    for attempt in 1 2 3 4 5; do
      rm -rf "$dir" 2>/dev/null && break
      sleep 1
    done
    if [[ -e "$dir" ]]; then
      echo "Could not remove temp dir: $dir" >&2
    fi
  done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Output goes to a file, never a pipe: Chrome children hold pipes open
run_group() {
  local dir="$1" only="$2"
  timeout -k 5 90 "$CHROME_BIN" \
    --headless=new --enable-unsafe-swiftshader \
    --enable-logging=stderr --virtual-time-budget=60000 \
    --window-size=1280,720 \
    --user-data-dir="$(winpath "$dir")/profile" \
    --screenshot="$(winpath "$dir")/shot.png" \
    "$URL?only=$only" </dev/null >"$dir/chrome.log" 2>&1
}

PIDS=()
for group in "${GROUPS_TO_RUN[@]}"; do
  dir="$(mktemp -d)"
  WORK_DIRS+=("$dir")
  echo "Running smoke group: $group"
  run_group "$dir" "${group// /%20}" &
  PIDS+=("$!")
done

FAILED=0
for i in "${!GROUPS_TO_RUN[@]}"; do
  status=0
  wait "${PIDS[$i]}" || status=$?
  log="${WORK_DIRS[$i]}/chrome.log"
  echo ""
  echo "--- ${GROUPS_TO_RUN[$i]} (chrome exit $status)"
  # Strip Chrome's console-log wrapper where present
  grep -a 'SMOKE ' "$log" | sed -E 's/^.*"(SMOKE .*)", source: .*$/\1/' || true
  if ! grep -aq 'SMOKE RESULT pass' "$log"; then
    FAILED=1
  fi
done

echo ""
if [[ $FAILED -eq 0 ]]; then
  echo "SMOKE suite: PASS"
  exit 0
fi
echo "SMOKE suite: FAIL (see SMOKE FAIL lines above)"
exit 1
