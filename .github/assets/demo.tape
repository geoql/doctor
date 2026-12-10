# README hero clip — `docs` scope.
#
# Records the published CLI auditing a real, public Vue 3 project
# (antfu/vitesse) so the clip shows genuine findings and their fix hints.
#
# Re-record:
#   bash .github/assets/demo-setup.sh   # one-time: clone + install the demo project
#   vhs .github/assets/demo.tape        # writes demo.gif + demo.webm next to this file
#
# Requires: vhs (brew install vhs).

Output demo.gif
Output demo.webm

Set Shell "zsh"
Set FontFamily "JetBrains Mono,Menlo,monospace"
Set FontSize 16
Set Width 1200
Set Height 800
Set Padding 20
Set Framerate 8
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

# Prep: warm the checkout and give the prompt the demo project's name, so the
# clip says which public repo is being audited without a visible `cd`.
Hide
Type "bash .github/assets/demo-setup.sh >/dev/null 2>&1; cd ${DOCTOR_DEMO_DIR:-/tmp/doctor-demo/vitesse}; export npm_config_loglevel=error; export PS1='%F{203}vitesse%f %F{240}~%f %F{203}❯%f '; clear"
Enter
Sleep 2s
Show

Sleep 400ms
Type "npx -y @geoql/vue-doctor@latest --format pretty --no-ci"
Sleep 300ms
Enter

# The audit itself takes ~4 s; hold the finished report long enough to read.
Sleep 11s
