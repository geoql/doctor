#!/usr/bin/env bash
# Turns the raw VHS take from ./demo.tape into the shipped README clip.
#
# The raw take holds the finished report for a long time so that a slow or busy
# machine still captures it (see demo.tape). This script keeps the command and
# the report at real speed, fast-forwards the scan wait in between, and writes
# demo.gif + demo.webm. Output is ~9 s regardless of how long the audit took.
#
#   bash .github/assets/demo-setup.sh
#   vhs .github/assets/demo.tape
#   bash .github/assets/demo-render.sh
#
# Requires: ffmpeg.
set -euo pipefail

ASSET_DIR="$(cd "$(dirname "$0")" && pwd)"
HEAD=2.6      # seconds of prompt + typing + Enter, kept at real speed
TAIL=5        # seconds of finished report, kept at real speed
WAIT=1.3      # compressed length of the scan wait, in seconds

if [ ! -f "$ASSET_DIR/demo.gif" ] || [ ! -f "$ASSET_DIR/demo.webm" ]; then
  echo "no raw take: run 'vhs .github/assets/demo.tape' first" >&2
  exit 1
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mv "$ASSET_DIR/demo.gif" "$WORK/raw.gif"
mv "$ASSET_DIR/demo.webm" "$WORK/raw.webm"

DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/raw.gif")"
WAIT_END="$(awk -v d="$DUR" -v t="$TAIL" 'BEGIN { printf "%.3f", d - t }')"
SPEED="$(awk -v a="$HEAD" -v b="$WAIT_END" -v w="$WAIT" 'BEGIN { printf "%.4f", (b - a) / w }')"

echo "raw ${DUR}s → real 0-${HEAD}s, ${HEAD}-${WAIT_END}s at ${SPEED}x, ${WAIT_END}-${DUR}s"

TIMELINE="fps=12,split=3[head][wait][tail];\
[head]trim=start=0:end=${HEAD},setpts=PTS-STARTPTS[a];\
[wait]trim=start=${HEAD}:end=${WAIT_END},setpts=(PTS-STARTPTS)/${SPEED}[b];\
[tail]trim=start=${WAIT_END},setpts=PTS-STARTPTS[c];\
[a][b][c]concat=n=3:v=1:a=0"

# GIF: one palette pass so flat terminal text stays crisp and the file stays small.
ffmpeg -v error -y -i "$WORK/raw.gif" -filter_complex \
  "${TIMELINE},split[x][y];[x]palettegen=max_colors=192:stats_mode=full[p];[y][p]paletteuse=dither=bayer:bayer_scale=3" \
  -loop 0 "$ASSET_DIR/demo.gif"

# WebM: the full-quality copy for sharing.
ffmpeg -v error -y -i "$WORK/raw.gif" -filter_complex "$TIMELINE" \
  -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p -an "$ASSET_DIR/demo.webm"

echo "wrote demo.gif ($(du -h "$ASSET_DIR/demo.gif" | cut -f1)) and demo.webm ($(du -h "$ASSET_DIR/demo.webm" | cut -f1))"
