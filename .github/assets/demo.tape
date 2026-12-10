# README hero clip — `docs` scope.
#
# Records the published CLI auditing a real, public Vue 3 project
# (antfu/vitesse) so the clip shows genuine findings and their fix hints.
#
# Re-record from the repo root:
#   bash .github/assets/demo-setup.sh   # one-time: clone, install, add the CLI
#   vhs .github/assets/demo.tape        # raw take, written into .github/assets
#   bash .github/assets/demo-render.sh  # trims the scan wait and encodes the shipped files
#
# The raw take keeps a long hold on the finished report so that a slow or busy
# machine still captures it; demo-render.sh fast-forwards the scan wait and
# gives the result a readable 5 s hold, so the shipped clip is ~8.5 s either way.
#
# Requires: vhs (brew install vhs) and ffmpeg.

Output .github/assets/demo.gif
Output .github/assets/demo.webm

Set Shell "zsh"
Set FontFamily "JetBrains Mono,Menlo,monospace"
Set FontSize 16
Set Width 1200
Set Height 800
Set Padding 20
Set Framerate 12
Set TypingSpeed 32ms
Set BorderRadius 10
Set WindowBar Rings
Set WindowBarSize 26
Set Theme {
  "background": "#0C0A0A",
  "foreground": "#E7E5E4",
  "cursor": "#F53E39",
  "black": "#1C1917",
  "red": "#F53E39",
  "green": "#34D399",
  "yellow": "#FBBF24",
  "blue": "#7DD3FC",
  "magenta": "#E879F9",
  "cyan": "#67E8F9",
  "white": "#F5F5F4",
  "brightBlack": "#78716C",
  "brightRed": "#FF6B66",
  "brightGreen": "#6EE7B7",
  "brightYellow": "#FDE68A",
  "brightBlue": "#A5E4FB",
  "brightMagenta": "#F0ABFC",
  "brightCyan": "#A5F3FC",
  "brightWhite": "#FAFAF9"
}

# Prep: step into the prepared checkout and give the prompt the demo project's
# name, so the clip says which public repo is being audited without a visible
# `cd`. Run demo-setup.sh first (see the header).
Hide
Type "cd ${DOCTOR_DEMO_DIR:-/tmp/doctor-demo/vitesse}; export npm_config_loglevel=error; export PS1='%F{203}vitesse%f %F{240}~%f %F{203}❯%f '; clear"
Enter
Sleep 1s
Show

Sleep 400ms
Type "npx @geoql/vue-doctor --format pretty --no-ci"
Sleep 300ms
Enter

# Long hold: the audit takes a few seconds on an idle machine and much longer
# on a busy one. demo-render.sh keeps only the tail, so extra time is free.
Sleep 45s
