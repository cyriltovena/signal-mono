import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const copy = (from, to) => copyFileSync(from, 'dist/' + to)
for (const name of ['SignalMonoCharts.ttf', 'signal.js', 'session.js', 'preview.html', 'example.html']) {
  copy(name, name)
}
for (const name of ['index.html', 'style.css', 'playground.js', 'ghost.js', 'mark.svg']) {
  copy('web/' + name, name)
}
const terminal = 'node_modules/ghostty-web/dist/'
for (const name of readdirSync(terminal)) {
  if (name.endsWith('.js')) copy(terminal + name, name)
}
copy('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2', 'plex.woff2')
copy('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'manrope.woff2')
const licenses = [
  ['Signal Mono', 'LICENSE'],
  ['Ghostty', 'web/ghostty-license.txt'],
  ['ghostty-web', 'node_modules/ghostty-web/LICENSE'],
  ['IBM Plex Mono', 'node_modules/@fontsource/ibm-plex-mono/LICENSE'],
  ['Manrope', 'node_modules/@fontsource-variable/manrope/LICENSE'],
]
writeFileSync('dist/licenses.txt', licenses.map(([title, file]) =>
  title + '\n\n' + readFileSync(file, 'utf8')).join('\n\n'))
