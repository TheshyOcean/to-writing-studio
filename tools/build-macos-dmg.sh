#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
WORK_DIR="$(mktemp -d "/tmp/tws-macos-build.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

APP_NAME="To写作工作台"
EXEC_NAME="ToWritingStudio"
BUNDLE_ID="com.towritingstudio.app"
MIN_MACOS="12.0"

VERSION_LABEL="$(sed -nE "s/^var VERSION='([^']+)';/\1/p" "$ROOT_DIR/studio.js" | head -n 1)"
if [[ -z "$VERSION_LABEL" ]]; then
  VERSION_LABEL="Beta V4.1.1"
fi
SHORT_VERSION="$(echo "$VERSION_LABEL" | sed -nE 's/.*([0-9]+\.[0-9]+\.[0-9]+).*/\1/p')"
if [[ -z "$SHORT_VERSION" ]]; then
  SHORT_VERSION="4.1.1"
fi
SAFE_VERSION="$(echo "$VERSION_LABEL" | tr ' ' '-')"

APP_BUNDLE="$DIST_DIR/${APP_NAME}.app"
DMG_PATH="$DIST_DIR/ToWritingStudio-${SAFE_VERSION}-macOS.dmg"

echo "==> Building ${APP_NAME} (${VERSION_LABEL})..."
mkdir -p "$DIST_DIR"
rm -rf "$APP_BUNDLE" "$DMG_PATH"

mkdir -p "$APP_BUNDLE/Contents/MacOS" \
         "$APP_BUNDLE/Contents/Resources/web"

# 1. Build multi-resolution macOS .icns icon from logo/to-app-512.png
ICON_SRC="$ROOT_DIR/logo/to-app-512.png"
if [[ ! -f "$ICON_SRC" ]]; then
  ICON_SRC="$ROOT_DIR/icon-512.png"
fi
ICONSET_DIR="$WORK_DIR/icon-pngs"
mkdir -p "$ICONSET_DIR"
for size in 16 32 64 128 256 512 1024; do
  sips -s format png -z "$size" "$size" "$ICON_SRC" --out "$ICONSET_DIR/${size}.png" >/dev/null
done
python3 - "$ICONSET_DIR" "$APP_BUNDLE/Contents/Resources/AppIcon.icns" <<'PY'
import os, struct, sys
src_dir, out_path = sys.argv[1], sys.argv[2]
mapping = [
    (b'icp4', 16), (b'icp5', 32), (b'icp6', 64),
    (b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024),
    (b'ic11', 32), (b'ic12', 64), (b'ic13', 256), (b'ic14', 512),
]
chunks = []
for code, size in mapping:
    with open(os.path.join(src_dir, f'{size}.png'), 'rb') as f:
        data = f.read()
    chunks.append(code + struct.pack('>I', 8 + len(data)) + data)
body = b''.join(chunks)
with open(out_path, 'wb') as f:
    f.write(b'icns' + struct.pack('>I', 8 + len(body)) + body)
PY

# 2. Compile Swift WKWebView wrapper (universal arm64 + x86_64 when possible)
SWIFT_SRC="$ROOT_DIR/tools/macos/main.swift"
BIN_OUT="$APP_BUNDLE/Contents/MacOS/$EXEC_NAME"
ARM_BIN="$WORK_DIR/${EXEC_NAME}-arm64"
X64_BIN="$WORK_DIR/${EXEC_NAME}-x86_64"

if swiftc -O -target "arm64-apple-macos${MIN_MACOS}" -framework AppKit -framework WebKit "$SWIFT_SRC" -o "$ARM_BIN" 2>/dev/null \
   && swiftc -O -target "x86_64-apple-macos${MIN_MACOS}" -framework AppKit -framework WebKit "$SWIFT_SRC" -o "$X64_BIN" 2>/dev/null; then
  lipo -create "$ARM_BIN" "$X64_BIN" -output "$BIN_OUT"
  echo "    Built universal binary (arm64 + x86_64)"
else
  HOST_ARCH="$(uname -m)"
  swiftc -O -target "${HOST_ARCH}-apple-macos${MIN_MACOS}" -framework AppKit -framework WebKit "$SWIFT_SRC" -o "$BIN_OUT"
  echo "    Built native binary (${HOST_ARCH})"
fi
chmod +x "$BIN_OUT"

# 3. Copy runtime web bundle into Contents/Resources/web
WEB_DEST="$APP_BUNDLE/Contents/Resources/web"
for f in \
  index.html desktop.html mobile.html manifest.webmanifest sw.js \
  welcome.css welcome.js studio.css studio.js mobile.css mobile.js \
  terminal-redesign.css terminal-redesign.js \
  boot-ink.css boot-ink.js boot-strokes.js boot-draw.css boot-draw.js \
  boot-art-desktop.js boot-art-mobile.js lq-glass.js \
  apple-touch-icon.png favicon-32.png favicon.svg icon-192.png icon-512.png \
  LICENSE ARPHICPL-strokes.txt; do
  if [[ -f "$ROOT_DIR/$f" ]]; then
    cp "$ROOT_DIR/$f" "$WEB_DEST/$f"
  fi
done

for d in bg fonts js logo vendor; do
  if [[ -d "$ROOT_DIR/$d" ]]; then
    cp -R "$ROOT_DIR/$d" "$WEB_DEST/$d"
  fi
done

# 4. Write Info.plist
cat > "$APP_BUNDLE/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>zh_CN</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>${EXEC_NAME}</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>${BUNDLE_ID}</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>${SHORT_VERSION}</string>
  <key>CFBundleVersion</key>
  <string>${SHORT_VERSION}</string>
  <key>LSMinimumSystemVersion</key>
  <string>${MIN_MACOS}</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsLocalNetworking</key>
    <true/>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
  </dict>
</dict>
</plist>
EOF

# 5. Ad-hoc sign so Apple Silicon macOS accepts the bundle locally
codesign --force --deep --sign - "$APP_BUNDLE" >/dev/null

# 6. Create drag-to-Applications DMG
STAGE_DIR="$WORK_DIR/dmg-stage"
mkdir -p "$STAGE_DIR"
cp -R "$APP_BUNDLE" "$STAGE_DIR/"
ln -s /Applications "$STAGE_DIR/Applications"

hdiutil create \
  -volname "$APP_NAME" \
  -srcfolder "$STAGE_DIR" \
  -ov \
  -format UDZO \
  -imagekey zlib-level=9 \
  "$DMG_PATH" >/dev/null

echo "==> Verifying DMG..."
hdiutil verify "$DMG_PATH" >/dev/null

echo "==> Done:"
echo "    App: $APP_BUNDLE"
echo "    DMG: $DMG_PATH ($(du -h "$DMG_PATH" | awk '{print $1}'))"
