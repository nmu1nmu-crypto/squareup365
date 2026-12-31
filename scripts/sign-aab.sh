#!/usr/bin/env bash
# Signs an Android App Bundle with the upload key. Usage: sign-aab.sh <file.aab>
# Needs ANDROID_KEYSTORE_BASE64 and ANDROID_KEYSTORE_PASSWORD.
set -euo pipefail
key="$(mktemp)"
trap 'rm -f "$key"' EXIT
echo "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$key"
# Gradle signs with a debug key that Google Play refuses.
zip -qd "$1" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/MANIFEST.MF' || true
jarsigner -keystore "$key" -storepass:env ANDROID_KEYSTORE_PASSWORD -sigalg SHA256withRSA -digestalg SHA-256 "$1" upload > /dev/null
jarsigner -verify "$1" | grep -q "jar verified"
keytool -printcert -jarfile "$1" | grep SHA256:
