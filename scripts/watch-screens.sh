#!/bin/bash
# Takes a picture of every watch screen, on a large and a small simulated watch: scripts/watch-screens.sh "<large>" "<small>"
set -euo pipefail
app=$(find build/watch -maxdepth 2 -name "*.app" | head -1)
id=com.squareup365.app.watchkitapp
mkdir -p build/screens

shoot() { # <device> <folder> <screen>...
  local device failed=0
  device=$(xcrun simctl list devices available | grep -F "$1 (" | head -1 | grep -oE "[0-9A-F-]{36}")
  echo "$(date +%T) $2: starting"
  xcrun simctl boot "$device" || true
  xcrun simctl bootstatus "$device" >/dev/null
  xcrun simctl install "$device" "$app"
  echo "$(date +%T) $2: ready"
  echo "$2: a whole workout on the Action button"
  local said="$PWD/build/screens/$2-press.txt"
  SIMCTL_CHILD_SCREEN=press xcrun simctl launch --stdout="$said" "$device" $id >/dev/null
  for _ in {1..240}; do grep -qE "WRONG|session after" "$said" 2>/dev/null && break; sleep 1; done
  cat "$said" || true
  if grep -q WRONG "$said" || ! grep -q "session after" "$said"; then echo "::error::The Action button run failed on $2"; failed=1; fi
  for spec in "${@:3}"; do
    IFS=: read -r screen look theme <<<"$spec"
    SIMCTL_CHILD_SCREEN=$screen SIMCTL_CHILD_LOOK=${look:-numbers} SIMCTL_CHILD_THEME=${theme:-green} xcrun simctl launch --terminate-running-process "$device" $id >/dev/null
    sleep "${WAIT:-4}"
    xcrun simctl io "$device" screenshot "build/screens/$2-$screen${look:+-$look}${theme:+-$theme}.png" 2>/dev/null
    echo "$(date +%T) $2: $spec"
  done
  xcrun simctl shutdown "$device"
  return $failed
}

shoot "$1" large home easier empty set adjust rest next superset holding cardio body list just justlist effort summary none set:picture superset:picture next:numbers:blue &
large=$!
shoot "$2" small home set rest next superset holding cardio body effort summary just set:picture superset:picture &
small=$!
status=0
wait $large || status=1
wait $small || status=1
ls build/screens
exit $status
