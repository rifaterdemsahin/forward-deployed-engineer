#!/bin/sh
# Prerequisite doctor for this workspace: npm run doctor  (or: sh tools/setup/doctor.sh [--json] [--no-network])
#
# Checks every tool the pipeline uses and prints the exact command to install a
# missing one with the package manager this machine has. It never installs,
# never edits shell files and never prints a secret's value (keys are reported
# as "set" / "not set"). Required tools decide the exit code (0 ready, 1 not);
# render, voice, deploy and key checks are reported but never fail the run.
#
# Pattern learned from one-command CLI installers (e.g. https://v2.video/install.sh):
# detect the platform first, fail with a sentence that says what to do, prefer
# curl and fall back to wget, give per-package-manager hints, and treat the
# macOS /usr/bin/git stub as missing until the developer tools are installed.
set -eu

JSON=0
NET=1
for a in "$@"; do
  case "$a" in
    --json) JSON=1 ;;
    --no-network) NET=0 ;;
    -h | --help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "unknown option: $a (use --json, --no-network)" >&2; exit 2 ;;
  esac
done

OS="$(uname -s 2>/dev/null || echo unknown)"
KOKORO="${KOKORO_BASE:-http://localhost:8880}"

have() { command -v "$1" >/dev/null 2>&1; }

# hint <package>: install command for this machine's package manager.
hint() {
  if [ "$OS" = Darwin ]; then echo "brew install $1"; return; fi
  sudo=sudo
  [ "$(id -u 2>/dev/null || echo 1)" = 0 ] && sudo=
  for m in "apt:apt install" "dnf:dnf install" "pacman:pacman -S" "apk:apk add" "zypper:zypper install"; do
    have "${m%%:*}" || continue
    echo "${sudo:+$sudo }${m#*:} $1"
    return
  done
  echo "install $1 with your package manager"
}

# fetch <url>: quiet GET with a short timeout; curl first, wget as fallback.
fetch_ok() {
  if have curl; then curl -fsS -o /dev/null --max-time 2 "$1" 2>/dev/null
  elif have wget; then wget -q -T 2 -O /dev/null "$1" 2>/dev/null
  else return 1
  fi
}

ROWS=""
FAIL=0
# add <id> <group> <required 0|1> <ok 0|1> <detail> <fix>
add() {
  ROWS="${ROWS}$1|$2|$3|$4|$5|$6
"
  if [ "$3" = 1 ] && [ "$4" = 0 ]; then FAIL=1; fi
}
first_line() { sed -n 1p | tr -d '\r' | tr '|' '/'; }

# ---- required: run the workspace, build frames and captions ----
if have node; then
  v="$(node --version 2>/dev/null | first_line)"
  major="$(echo "$v" | sed 's/^v//; s/\..*//')"
  case "$major" in ''|*[!0-9]*) major=0 ;; esac
  if [ "$major" -ge 20 ]; then add node required 1 1 "Node $v" ""
  else add node required 1 0 "Node $v is too old; Node 20+ is needed" "$( [ "$OS" = Darwin ] && echo 'brew install node@20' || echo 'install Node 20+ from https://nodejs.org (distro packages are often older)')"
  fi
else
  add node required 1 0 "Node is not installed" "$( [ "$OS" = Darwin ] && echo 'brew install node@20' || echo 'install Node 20+ from https://nodejs.org')"
fi

if have git; then
  if [ "$OS" = Darwin ] && ! xcode-select -p >/dev/null 2>&1; then
    add git required 1 0 "git is only the macOS stub until the developer tools are installed" "xcode-select --install"
  else add git required 1 1 "$(git --version 2>/dev/null | first_line)" ""
  fi
else add git required 1 0 "git is not installed" "$( [ "$OS" = Darwin ] && echo 'xcode-select --install' || hint git)"
fi

for t in ffmpeg ffprobe; do
  if have "$t"; then add "$t" required 1 1 "$("$t" -version 2>/dev/null | first_line | cut -d" " -f1-3)" ""
  else add "$t" required 1 0 "$t is not installed" "$(hint ffmpeg)"
  fi
done

# ---- render: draft renders and slide graphics ----
if have python3; then
  add python3 render 0 1 "$(python3 --version 2>&1 | first_line)" ""
  if python3 -c 'import PIL' >/dev/null 2>&1; then add pillow render 0 1 "Pillow available" ""
  else add pillow render 0 0 "Pillow is missing (slide graphics)" "python3 -m pip install --user Pillow"
  fi
else
  add python3 render 0 0 "python3 is not installed" "$( [ "$OS" = Darwin ] && echo 'brew install python' || hint python3)"
  add pillow render 0 0 "needs python3 first" ""
fi

CHROME="${CHROME_PATH:-}"
if [ -z "$CHROME" ]; then
  if [ "$OS" = Darwin ]; then CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  else for c in google-chrome google-chrome-stable chromium chromium-browser; do have "$c" && { CHROME="$(command -v "$c")"; break; }; done
  fi
fi
if [ -n "$CHROME" ] && [ -x "$CHROME" ]; then add chrome render 0 1 "Chrome found" ""
else add chrome render 0 0 "Google Chrome not found (headless screenshots)" "$( [ "$OS" = Darwin ] && echo 'brew install --cask google-chrome' || hint chromium)"
fi

# OCR for /artifacts (optional: the page works without it, the 🔤 OCR button says so)
if have tesseract; then add tesseract render 0 1 "$(tesseract --version 2>&1 | first_line)" ""
else add tesseract render 0 0 "tesseract is not installed (🔤 OCR on /artifacts)" "$(hint tesseract)"
fi

# ---- voice: Kokoro TTS in Docker ----
if have docker; then
  if docker info >/dev/null 2>&1; then add docker voice 0 1 "Docker engine running" ""
  else add docker voice 0 0 "Docker CLI found but the engine is not running" "npm run kokoro:start"
  fi
else add docker voice 0 0 "Docker is not installed" "$( [ "$OS" = Darwin ] && echo 'brew install colima docker' || hint docker)"
fi
if [ "$OS" = Darwin ] && ! docker info >/dev/null 2>&1; then
  if have colima; then add colima voice 0 1 "Colima installed (start it with npm run kokoro:start)" ""
  else add colima voice 0 0 "Colima is not installed" "brew install colima"
  fi
fi
if [ "$NET" = 1 ]; then
  if fetch_ok "$KOKORO/health"; then add kokoro voice 0 1 "Kokoro healthy on $KOKORO" ""
  else add kokoro voice 0 0 "Kokoro not reachable on $KOKORO" "npm run kokoro:start"
  fi
fi

# ---- deploy ----
if have fly || have flyctl; then add fly deploy 0 1 "Fly.io CLI installed" ""
else add fly deploy 0 0 "Fly.io CLI is not installed" "$( [ "$OS" = Darwin ] && echo 'brew install flyctl' || echo 'curl -L https://fly.io/install.sh | sh')"
fi

# ---- agents: Co-Producer sandbox toolchain (optional; installed in the E2B template) ----
if have e2b; then add e2b agents 0 1 "$(e2b --version 2>/dev/null | first_line)" ""
else add e2b agents 0 0 "E2B CLI is not installed" "npm install -g @e2b/cli"
fi
for a in claude codex kilo agy; do
  case "$a" in
    claude) fix="npm install -g @anthropic-ai/claude-code" ;;
    codex) fix="npm install -g @openai/codex" ;;
    kilo) fix="npm install -g @kilocode/cli" ;;
    agy) fix="curl -fsSL https://antigravity.google/cli | bash" ;;
  esac
  if have "$a"; then add "$a" agents 0 1 "$($a --version 2>/dev/null | first_line)" ""
  else add "$a" agents 0 0 "$a is not installed (Co-Producer sandbox agent)" "$fix"
  fi
done

# ---- keys: presence only, never the value ----
for k in FAL_KEY DEEPINFRA_API_KEY E2B_API_KEY; do
  eval "val=\${$k:-}"
  if [ -n "$val" ]; then add "$k" keys 0 1 "set for this shell" ""
  else add "$k" keys 0 0 "not set" "export $k=... in this shell only; never write it to a file"
  fi
done
val=""

# ---- output ----
esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
if [ "$JSON" = 1 ]; then
  printf '{"os":"%s","ok":%s,"checks":[' "$(esc "$OS")" "$( [ "$FAIL" = 0 ] && echo true || echo false)"
  sep=""
  printf '%s' "$ROWS" | while IFS='|' read -r id group req ok detail fix; do
    [ -n "$id" ] || continue
    printf '%s{"id":"%s","group":"%s","required":%s,"ok":%s,"detail":"%s","fix":"%s"}' "$sep" "$(esc "$id")" "$group" \
      "$( [ "$req" = 1 ] && echo true || echo false)" "$( [ "$ok" = 1 ] && echo true || echo false)" "$(esc "$detail")" "$(esc "$fix")"
    sep=","
  done
  printf ']}\n'
else
  echo "Forward Deployed Engineer prerequisites ($OS)"
  last=""
  printf '%s' "$ROWS" | while IFS='|' read -r id group req ok detail fix; do
    [ -n "$id" ] || continue
    [ "$group" = "$last" ] || { echo; echo "[$group]"; last="$group"; }
    if [ "$ok" = 1 ]; then mark="ok  "; elif [ "$req" = 1 ]; then mark="FAIL"; else mark="warn"; fi
    printf '  %s %-18s %s\n' "$mark" "$id" "$detail"
    [ -z "$fix" ] || printf '       -> %s\n' "$fix"
  done
  echo
  if [ "$FAIL" = 0 ]; then echo "Ready: every required tool is installed. Warnings only matter for the step they name."
  else echo "Not ready: install the FAIL items above, then run npm run doctor again."
  fi
fi
exit "$FAIL"
