#!/usr/bin/env bash
# Construit dist/grimoire-du-joueur.apk : l'application web embarquée dans une enveloppe Android.
# Outils (Ubuntu) : apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-*-jdk
# Signature : fichier android/grimoire.keystore + mot de passe dans android/keystore.pass (jamais publiés).
# Il faut garder ces deux fichiers : une mise à jour signée autrement ne s'installe pas par-dessus.
set -euo pipefail
cd "$(dirname "$0")/.."
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEY=android/grimoire.keystore; PASS=android/keystore.pass
[ -f "$KEY" ] && [ -f "$PASS" ] || { echo "Clé de signature absente : $KEY et $PASS"; exit 1; }
NAME=$(grep -o "grimoire-v[0-9.]*" service-worker.js | head -1 | sed 's/grimoire-v//')
IFS=. read -r A B C <<< "$NAME"; CODE=$((A * 10000 + B * 100 + C))
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
mkdir -p "$W/assets/www" "$W/classes" "$W/dex" "$W/res" dist
cp -r index.html styles.css manifest.webmanifest js fonts icons textures "$W/assets/www/"
cp -r android/res/. "$W/res/"
python3 -I - "$W/res" <<'P'
import sys, os
from PIL import Image
for d, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    p = f'{sys.argv[1]}/mipmap-{d}'; os.makedirs(p, exist_ok=True)
    Image.open('icons/icon-512.png').convert('RGBA').resize((int(48 * k),) * 2, Image.LANCZOS).save(p + '/ic_launcher.png')
    # icône adaptative : Android n'en montre que le centre, le dessin y est donc réduit
    n, m = int(108 * k), int(82 * k)
    f = Image.new('RGBA', (n, n), (35, 42, 49, 255))
    f.paste(Image.open('icons/icon-maskable-512.png').convert('RGBA').resize((m, m), Image.LANCZOS), ((n - m) // 2,) * 2)
    f.save(p + '/ic_foreground.png')
P
javac -nowarn --release 8 -encoding UTF-8 -cp "$JAR" -d "$W/classes" $(find android/src -name '*.java') 2>&1 | grep -v "^Picked up\|warning" || true
[ -f "$W/classes/fr/grimoire/joueur/MainActivity.class" ]
dalvik-exchange --dex --min-sdk-version=24 --output="$W/dex/classes.dex" "$W/classes"
aapt package -f -M android/AndroidManifest.xml -S "$W/res" -A "$W/assets" -I "$JAR" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$CODE" --version-name "$NAME" -F "$W/brut.apk"
(cd "$W/dex" && aapt add "$W/brut.apk" classes.dex >/dev/null)
zipalign -f 4 "$W/brut.apk" "$W/aligne.apk"
apksigner sign --ks "$KEY" --ks-pass "file:$PASS" --min-sdk-version 24 --out dist/grimoire-du-joueur.apk "$W/aligne.apk"
rm -f dist/grimoire-du-joueur.apk.idsig
echo "dist/grimoire-du-joueur.apk v$NAME ($CODE) $(($(stat -c %s dist/grimoire-du-joueur.apk) / 1024)) Ko"
