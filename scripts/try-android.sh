#!/usr/bin/env bash
# Installs the release build on the connected Android device or emulator and walks through it (.maestro/first-run.yaml).
# Pictures go to build/screens, and into the log as "PICTURE name part data" lines for places that can't download them.
set -uo pipefail
out="$PWD/build/screens"
mkdir -p "$out"
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb logcat -c
# What the Fix button and the Profile row ask for. Without it Android sends alerts minutes late. Clearing the app's data
# at the start of the walk takes it away, so it is given again and again.
(while sleep 4; do adb shell appops set com.squareup365.app SCHEDULE_EXACT_ALARM allow; done) &
allow=$!
# Setup plans its first workout on a Monday, and the walk needs one today.
adb shell settings put global auto_time 0
adb shell cmd alarm set-time "$(date -d 'next monday 10:00' +%s)000"
adb shell date
# Clips only move by themselves without Reduce Motion, which is what the runner switching animations off looks like to the app.
adb shell settings put global transition_animation_scale 1
adb shell am start -W -n com.squareup365.app/.MainActivity
sleep 12
adb exec-out screencap -p > "$out/00-first-open.png"
adb shell pidof com.squareup365.app || echo "The app is not running"
(cd "$out" && "$HOME/.maestro/bin/maestro" test "$OLDPWD/.maestro/first-run.yaml")
result=$?
kill $allow
adb shell dumpsys alarm | grep -A3 "com.squareup365.app" | head -20
adb exec-out screencap -p > "$out/last.png"
find "$HOME/.maestro/tests" -name '*.png' -exec cp -n {} "$out" \;
adb logcat -d -b main,system,crash | grep -E "^.{33} F |AndroidRuntime: |ReactNativeJS|FATAL" | tail -60
[ $result = 0 ] || find "$HOME/.maestro/tests" -name maestro.log -exec tail -20 {} \;
sudo apt-get install -y -qq imagemagick > /dev/null 2>&1
for picture in "$out"/*.png; do
  name="$(basename "$picture" .png)"
  convert "$picture" -resize 480x -quality 72 jpg:- | base64 -w 4000 | awk -v n="$name" '{ print "PICTURE", n, NR, $0 }'
done
exit $result
