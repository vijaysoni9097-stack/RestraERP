#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
APP="$ROOT/dist/Kavora.app"
CONTENTS="$APP/Contents"
RESOURCES="$CONTENTS/Resources"
NODE_BINARY=$(command -v node)
VERSION=$(node -p "require('$ROOT/package.json').version")

rm -rf "$APP"
mkdir -p "$CONTENTS/MacOS" "$RESOURCES"
clang -O2 -fobjc-arc -mmacosx-version-min=13.0 -framework AppKit -framework WebKit \
  -o "$CONTENTS/MacOS/Kavora" "$ROOT/desktop/macos/main.m"

ICONSET="$RESOURCES/Kavora.iconset"
mkdir -p "$ICONSET"
for SIZE in 16 32 64 128 256 512; do
  DOUBLE=$((SIZE * 2))
  sips -z "$SIZE" "$SIZE" "$ROOT/public/kavora-emblem.png" --out "$ICONSET/icon_${SIZE}x${SIZE}.png" >/dev/null
  sips -z "$DOUBLE" "$DOUBLE" "$ROOT/public/kavora-emblem.png" --out "$ICONSET/icon_${SIZE}x${SIZE}@2x.png" >/dev/null
  python3 "$ROOT/scripts/prepare-icon.py" "$ICONSET/icon_${SIZE}x${SIZE}.png" "$ICONSET/icon_${SIZE}x${SIZE}.png"
  python3 "$ROOT/scripts/prepare-icon.py" "$ICONSET/icon_${SIZE}x${SIZE}@2x.png" "$ICONSET/icon_${SIZE}x${SIZE}@2x.png"
done
python3 "$ROOT/scripts/pngs-to-icns.py" "$ICONSET" "$RESOURCES/Kavora.icns"
rm -rf "$ICONSET"

ditto "$ROOT/server.js" "$RESOURCES/server.js"
ditto "$ROOT/package.json" "$RESOURCES/package.json"
ditto "$ROOT/public" "$RESOURCES/public"
ditto "$NODE_BINARY" "$RESOURCES/node"
chmod 755 "$RESOURCES/node"

cat > "$CONTENTS/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleDisplayName</key><string>Kavora</string>
  <key>CFBundleExecutable</key><string>Kavora</string>
  <key>CFBundleIconFile</key><string>Kavora</string>
  <key>CFBundleIdentifier</key><string>com.engineersquare.kavora.native</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>Kavora</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
</dict>
</plist>
PLIST

codesign --force --deep --sign - "$APP"
DMG_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/kavora-dmg.XXXXXX")
trap 'rm -rf "$DMG_ROOT"' EXIT
ditto "$APP" "$DMG_ROOT/Kavora.app"
ln -s /Applications "$DMG_ROOT/Applications"
hdiutil create -ov -format UDZO -volname Kavora -srcfolder "$DMG_ROOT" \
  "$ROOT/dist/Kavora-$VERSION-macos-arm64.dmg" >/dev/null
echo "Built $APP"
echo "Built $ROOT/dist/Kavora-$VERSION-macos-arm64.dmg"
