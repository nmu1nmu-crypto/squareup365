#!/usr/bin/env bash
# Installs the release build on the connected Android device or emulator and walks through it (.maestro/first-run.yaml).
# Pictures go to build/screens, and into the log as "PICTURE name part data" lines for places that can't download them.
set -uo pipefail
out="$PWD/build/screens"
mkdir -p "$out"
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb logcat -c
(cd "$out" && "$HOME/.maestro/bin/maestro" test "$OLDPWD/.maestro/first-run.yaml")
result=$?
adb exec-out screencap -p > "$out/last.png"
adb logcat -d -s AndroidRuntime:E ReactNativeJS:W ReactNativeJS:E ExpoModulesCore:E | tail -60
sudo apt-get install -y -qq imagemagick > /dev/null 2>&1
for picture in "$out"/*.png; do
  name="$(basename "$picture" .png)"
  convert "$picture" -resize 480x -quality 72 jpg:- | base64 -w 4000 | awk -v n="$name" '{ print "PICTURE", n, NR, $0 }'
done
exit $result
