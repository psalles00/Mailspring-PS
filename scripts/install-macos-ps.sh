#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build -- --skip-installers
bundle="app/dist/Mailspring PS-darwin-$(node -p 'process.arch')/Mailspring PS.app"
destination="/Applications/Mailspring PS.app"
if [[ -e "$destination" ]]; then
  id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$destination/Contents/Info.plist")
  [[ "$id" == "agency.rocketz.mailspring-ps" ]] || exit 1
fi
if [[ -z "${SIGN_BUILD:-}" ]]; then
  /usr/bin/codesign --force --deep --sign - "$bundle"
fi
/usr/bin/codesign --verify --deep "$bundle"
/usr/bin/rsync -a --delete "$bundle/" "$destination/"
/usr/bin/codesign --verify --deep "$destination"
