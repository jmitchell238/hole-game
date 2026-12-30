#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Run unit tests (a failure here must not stop the smoke suite)
echo "=== Unit tests ==="
UNIT_EXIT=0
node --test tests/unit/*.test.js || UNIT_EXIT=$?

# Run integration smoke tests
echo ""
echo "=== Integration smoke tests ==="
SMOKE_EXIT=0
bash tests/integration/run-smoke.sh || SMOKE_EXIT=$?

# Exit with first failure
if [ "$UNIT_EXIT" -ne 0 ]; then
  exit "$UNIT_EXIT"
fi
exit "$SMOKE_EXIT"
