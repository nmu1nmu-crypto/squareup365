#!/bin/bash
# Takes a picture of every watch screen, on a large and a small simulated watch: scripts/watch-screens.sh "<large>" "<small>"
set -euo pipefail
app=$(find build/watch -maxdepth 2 -name "*.app" | head -1)
id=com.squareup365.app.watchkitapp
mkdir -p build/screens

shoot() { # <device> <folder> <screen>...
  local device
  device=$(xcrun simctl list devices available | grep -F "$1 (" | head -1 | grep -oE "[0-9A-F-]{36}")
  xcrun simctl boot "$device" || true
  xcrun simctl bootstatus "$device" >/dev/null
  xcrun simctl install "$device" "$app"
  for spec in "${@:3}"; do
    IFS=: read -r screen look theme <<<"$spec"
    SIMCTL_CHILD_SCREEN=$screen SIMCTL_CHILD_LOOK=${look:-numbers} SIMCTL_CHILD_THEME=${theme:-green} xcrun simctl launch --terminate-running-process "$device" $id >/dev/null
    sleep 4
    xcrun simctl io "$device" screenshot "build/screens/$2-$screen${look:+-$look}${theme:+-$theme}.png" 2>/dev/null
  done
  xcrun simctl shutdown "$device"
}

shoot "$1" large home easier empty set adjust rest next superset holding cardio body list just justlist effort summary none set:picture superset:picture next:numbers:blue &
shoot "$2" small home set rest next superset holding cardio body effort summary just set:picture superset:picture &
wait
ls build/screens
