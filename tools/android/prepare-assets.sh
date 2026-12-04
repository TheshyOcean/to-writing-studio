#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ANDROID_DIR="$ROOT_DIR/tools/android"
ASSETS_DIR="$ANDROID_DIR/app/src/main/assets"
RES_DIR="$ANDROID_DIR/app/src/main/res"

rm -rf "$ASSETS_DIR"
mkdir -p "$ASSETS_DIR"

for f in \
  index.html desktop.html mobile.html manifest.webmanifest sw.js \
  welcome.css welcome.js studio.css studio.js mobile.css mobile.js \
  terminal-redesign.css terminal-redesign.js \
  boot-ink.css boot-ink.js boot-strokes.js boot-draw.css boot-draw.js \
  boot-art-desktop.js boot-art-mobile.js lq-glass.js \
  apple-touch-icon.png favicon-32.png favicon.svg icon-192.png icon-512.png \
  LICENSE ARPHICPL-strokes.txt; do
  if [[ -f "$ROOT_DIR/$f" ]]; then
    cp "$ROOT_DIR/$f" "$ASSETS_DIR/$f"
  fi
done

for d in bg fonts js logo vendor; do
  if [[ -d "$ROOT_DIR/$d" ]]; then
    cp -R "$ROOT_DIR/$d" "$ASSETS_DIR/$d"
  fi
done

ICON_SRC="$ROOT_DIR/logo/to-app-512.png"
if [[ ! -f "$ICON_SRC" ]]; then
  ICON_SRC="$ROOT_DIR/icon-512.png"
fi

resize_icon() {
  local size="$1"
  local out="$2"
  if command -v sips >/dev/null 2>&1; then
    sips -s format png -z "$size" "$size" "$ICON_SRC" --out "$out" >/dev/null
  elif command -v convert >/dev/null 2>&1; then
    convert "$ICON_SRC" -resize "${size}x${size}" "$out"
  elif command -v magick >/dev/null 2>&1; then
    magick "$ICON_SRC" -resize "${size}x${size}" "$out"
  elif python3 -c "import PIL" >/dev/null 2>&1; then
    python3 -c "from PIL import Image; Image.open('$ICON_SRC').resize(($size,$size), Image.LANCZOS).save('$out')"
  else
    cp "$ICON_SRC" "$out"
  fi
}

for spec in "mdpi:48" "hdpi:72" "xhdpi:96" "xxhdpi:144" "xxxhdpi:192"; do
  density="${spec%%:*}"
  size="${spec##*:}"
  dir="$RES_DIR/mipmap-${density}"
  mkdir -p "$dir"
  resize_icon "$size" "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
done

echo "==> Prepared Android web assets and launcher icons in $ANDROID_DIR"
