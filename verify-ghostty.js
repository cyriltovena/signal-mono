// Run with ./ghostty.zsh --test. The child checks the real terminal grid.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const S = require('./signal')

// Use the same ANSI output as the interactive profile, including frame labels.
function profileLines(){
  const view=execFileSync(process.execPath,[path.join(__dirname,'terminal.js'),'profiles'],
    {input:'q\n',encoding:'utf8'})
  return view.split('\n').filter(line=>line.includes('\x1b[48;2;'))
}

function probe(report) {
  const {stdin,stdout} = process
  assert.equal(process.env.TERM_PROGRAM, 'ghostty')
  stdin.setRawMode(true)
  const rows = [...S.charts, ['spark',null,null,S.charts[1][3]]]
  const profile=profileLines()
  let response = ''
  stdin.on('data', data => {
    response += data
    const positions = [...response.matchAll(/\x1b\[(\d+);(\d+)R/g)]
    if (positions.length !== rows.length+profile.length) return
    fs.writeFileSync(report, JSON.stringify(positions.map(m => Number(m[2]) - 1)))
    // A very short command can finish before macOS opens the test window.
    setTimeout(() => process.exit(), 800)
  })
  setTimeout(() => process.exit(1), 5000)
  for (const [mode,,,input] of rows) {
    const text = S.chart(mode,input).map(([v]) => v).join('')
    stdout.write('\r' + text + '\x1b[6n\r\n')
  }
  for(const line of profile) stdout.write('\r'+line+'\x1b[6n\r\n')
}

function verify(options) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-mono-'))
  const chars = [[0xe100,26],[0xe500,60],[0x100000,722],[0x100300,825]]
    .flatMap(([start,count]) => Array.from({length:count}, (_,i) => String.fromCodePoint(start+i)))
  try {
    for (const size of [14,19,23]) {
      const flags = [...options,'--font-size='+size]
      const faces = execFileSync('ghostty',['+show-face',...flags,'--string='+chars.join('')],{encoding:'utf8'})
      const lines = faces.trim().split('\n')
      assert.equal(lines.length,chars.length)
      for (const line of lines) assert.match(line,/found in face “Signal Mono Charts”/)
      const report = path.join(tmp,String(size))
      execFileSync('open',['-W','-na','Ghostty','--args',...flags,
        '--title=Signal Mono test','-e',process.execPath,__filename,'--probe',report],{timeout:15000})
      const widths = JSON.parse(fs.readFileSync(report,'utf8'))
      const expected=Array(S.charts.length+1).fill(18)
      for(const row of S.flame().rows){
        const last=row.at(-1)
        expected.push(2+Math.round(70*(last.at+last.total)/S.rootFrame.total))
      }
      assert.deepEqual(widths,expected)
      console.log(size+' pt: '+lines.length+' font matches, '+widths.length+' chart widths passed')
    }
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}

if (process.argv[2] === '--probe') probe(process.argv[3])
else verify(process.argv.slice(2))
