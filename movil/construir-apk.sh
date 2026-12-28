#!/usr/bin/env bash
# Genera ejecutables/Comanda.apk sin Android Studio (Ubuntu/Debian o WSL).
# Requisitos: sudo apt install default-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java
set -euo pipefail
cd "$(dirname "$0")"
SRC=app/src/main; OUT=$(mktemp -d); JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
node ../herramientas/sincronizar.js
mkdir -p "$OUT/gen" "$OUT/clases"
aapt package -f -m -J "$OUT/gen" -M $SRC/AndroidManifest.xml -S $SRC/res -A $SRC/assets -I "$JAR" -0 arsc \
  --min-sdk-version 24 --target-sdk-version 34 --version-code 1 --version-name 1.0.0 -F "$OUT/base.apk"
javac -nowarn --release 8 -classpath "$JAR" -d "$OUT/clases" $(find $SRC/java "$OUT/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/clases"
(cd "$OUT" && aapt add base.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OUT/base.apk" "$OUT/alineado.apk"
# Llave de desarrollo: sirve para instalar y sustentar, no para publicar en Google Play.
[ -f desarrollo.jks ] || keytool -genkeypair -keystore desarrollo.jks -storepass comanda -keypass comanda -alias comanda \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Comanda Desarrollo" 2>/dev/null
apksigner sign --ks desarrollo.jks --ks-pass pass:comanda --out ../ejecutables/Comanda.apk "$OUT/alineado.apk"
rm -f ../ejecutables/Comanda.apk.idsig; rm -rf "$OUT"
apksigner verify --verbose ../ejecutables/Comanda.apk | head -4
