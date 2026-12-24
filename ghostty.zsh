#!/bin/zsh
# Launch a separate macOS window. Do not edit the user's Ghostty config.
set -eu
cd "${0:A:h}"
node_bin=$(command -v node) || { print -u2 'Install Node.js for the terminal demo.'; exit 1; }
[[ -f SignalMonoCharts.ttf ]] || { print -u2 'Run blood run first.'; exit 1; }
swift - <<'SWIFT'
import CoreText
import Foundation
let url = URL(fileURLWithPath: "SignalMonoCharts.ttf").standardizedFileURL
var error: Unmanaged<CFError>?
// CoreText can cache the old file after a rebuild. Only refresh this project URL.
let font = CTFontCreateWithName("SignalMonoCharts-Regular" as CFString, 20, nil)
let existing = CTFontCopyAttribute(font, kCTFontURLAttribute) as? URL
if existing?.standardizedFileURL == url {
    guard CTFontManagerUnregisterFontsForURL(url as CFURL, .session, &error) else {
        print(error!.takeRetainedValue())
        exit(1)
    }
}
guard CTFontManagerRegisterFontsForURL(url as CFURL, .session, &error) else {
    print(error!.takeRetainedValue())
    exit(1)
}
SWIFT
ghostty_flags=(
    --config-default-files=false --font-family=Menlo
    '--font-codepoint-map=U+E100-U+E119,U+E500-U+E53B,U+100000-U+1002D1,U+100300-U+100638=Signal Mono Charts'
    --window-width=75 --window-height=28 --window-padding-x=22 --window-padding-y=16
    --window-save-state=never --background=101115 --foreground=eceef3 --cursor-color=ff8955
)
if [[ ${1:-} == --test ]]; then
    swift verify-render.swift
    exec "$node_bin" verify-ghostty.js "${ghostty_flags[@]}"
fi
view=charts
if [[ ${1:-} == profiles ]]; then
    view=profiles
    shift
fi
exec open -na Ghostty --args "${ghostty_flags[@]}" --font-size="${1:-19}" \
    '--title=Signal Mono Charts' -e "$node_bin" "$PWD/terminal.js" "$view"
