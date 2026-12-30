#!/usr/bin/env bash
# Builds BURTSA-Portfolio-3.1.5-android.apk without Gradle:
# aapt2 (resources+manifest) -> javac -> d8 (dex) -> zipalign -> apksigner.
#
# Toolchain locations can be overridden:
#   JAVA_HOME   JDK 17 (default: ~/workspace/android-toolchain/jdk)
#   ANDROID_HOME Android SDK with platforms/android-34 and build-tools/34.0.0
#                (default: ~/workspace/android-toolchain/sdk)
set -euo pipefail
cd "$(dirname "$0")"

JAVA_HOME="${JAVA_HOME:-$HOME/workspace/android-toolchain/jdk}"
ANDROID_HOME="${ANDROID_HOME:-$HOME/workspace/android-toolchain/sdk}"
export JAVA_HOME ANDROID_HOME
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ANDROID_HOME/build-tools/34.0.0"
ANDROID_JAR="$ANDROID_HOME/platforms/android-34/android.jar"
OUT_APK="${1:-../BURTSA-Portfolio-3.1.5-android.apk}"

for f in "$JAVA_HOME/bin/javac" "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$ANDROID_JAR"; do
  [ -e "$f" ] || { echo "Falta: $f" >&2; exit 1; }
done
[ -f keystore/signing.properties ] || { echo "Falta keystore/signing.properties" >&2; exit 1; }
# shellcheck disable=SC1091
STORE_PASS="$(sed -n 's/^storePassword=//p' keystore/signing.properties)"
KEY_PASS="$(sed -n 's/^keyPassword=//p' keystore/signing.properties)"
KEY_ALIAS="$(sed -n 's/^keyAlias=//p' keystore/signing.properties)"

BUILD=build
rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/dex"

echo "== aapt2 compile/link =="
"$BT/aapt2" compile --dir res -o "$BUILD/res.zip"
"$BT/aapt2" link -o "$BUILD/unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml \
  -A assets \
  "$BUILD/res.zip"

echo "== javac =="
find src -name '*.java' > "$BUILD/sources.txt"
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 8 -target 8 \
  -cp "$ANDROID_JAR" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "== d8 =="
"$BT/d8" --lib "$ANDROID_JAR" --min-api 26 \
  --output "$BUILD/dex" $(find "$BUILD/classes" -name '*.class')

echo "== package =="
cp "$BUILD/unsigned.apk" "$BUILD/with-dex.apk"
(cd "$BUILD/dex" && zip -q ../with-dex.apk classes.dex)
"$BT/zipalign" -f 4 "$BUILD/with-dex.apk" "$BUILD/aligned.apk"

echo "== sign =="
"$BT/apksigner" sign \
  --ks keystore/burtsa-release.jks \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$STORE_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --out "$OUT_APK" "$BUILD/aligned.apk"

echo "== verify =="
"$BT/apksigner" verify --verbose "$OUT_APK"
"$BT/aapt2" dump badging "$OUT_APK" | sed -n '1,8p'
ls -lh "$OUT_APK"
sha256sum "$OUT_APK"
