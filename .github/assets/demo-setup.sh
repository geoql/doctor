#!/usr/bin/env bash
# Prepares the public demo checkout used by ./demo.tape.
#
# The README clip audits a real, public Vue 3 project (antfu/vitesse) so the
# recording shows genuine findings instead of a fixture. Run this once before
# recording; it is idempotent.
#
#   bash .github/assets/demo-setup.sh
#   vhs .github/assets/demo.tape
#   bash .github/assets/demo-render.sh
#
# Override the checkout location with DOCTOR_DEMO_DIR.
set -euo pipefail

DEMO_DIR="${DOCTOR_DEMO_DIR:-/tmp/doctor-demo/vitesse}"
DEMO_REPO="${DOCTOR_DEMO_REPO:-https://github.com/antfu/vitesse.git}"

if [ ! -d "$DEMO_DIR" ]; then
  echo "cloning $DEMO_REPO into $DEMO_DIR"
  git clone --depth 1 -q "$DEMO_REPO" "$DEMO_DIR"
fi

if [ ! -d "$DEMO_DIR/node_modules" ]; then
  echo "installing dependencies (needed so the dead-code pass resolves imports)"
  (cd "$DEMO_DIR" && pnpm install --silent)
fi

# Install the published CLI as a devDependency so the recorded `npx` resolves
# from the checkout instead of the registry. A cold registry lookup costs
# seconds and would leave a spinner on screen for the whole clip.
if [ ! -x "$DEMO_DIR/node_modules/.bin/vue-doctor" ]; then
  echo "adding @geoql/vue-doctor to the demo project"
  (cd "$DEMO_DIR" && pnpm add -D --silent @geoql/vue-doctor@latest)
fi

echo "ready: $DEMO_DIR"
