const assert = require('node:assert/strict')
const test = require('node:test')
const {execFileSync} = require('node:child_process')
const S = require('./signal')
const codes = (mode,s) => S.chart(mode,s).map(([v])=>v.codePointAt(0))

test('every line and sparkline pair, signed extremes and gaps',()=>{
  for(const [name,base] of [['line',0x100000],['spark',0x100169]]){
    for(let i=0;i<19;i++)for(let j=0;j<19;j++){
      assert.deepEqual(codes(name,[i-9,j-9].join(' ')),[base+i*19+j,base+j*20])
      assert.deepEqual(codes(name,[i-9,'x',j-9].join(' ')),[base+i*20,0xe113,base+j*20])
    }
  }
})
test('chart bounds, gauges, gaps and availability',()=>{
  for(const [name,,,sample] of S.charts)assert.equal(codes(name,sample).length,18)
  assert.deepEqual(codes('bars','−9 0 +9'),[0xe100,0xe109,0xe112])
  assert.deepEqual(codes('dots','-9 0 9'),[0xe500,0xe509,0xe512])
  assert.deepEqual(codes('heat','0 9'),[0xe513,0xe51c])
  assert.deepEqual(codes('hist','0 9'),[0xe51d,0xe526])
  assert.deepEqual(codes('state','U D F x'),[0xe530,0xe531,0xe532,0xe533])
  for(let i=0;i<=100;i++){
    const ticks=codes('gauge',String(i)).reduce((sum,n)=>sum+n-0xe527,0)
    assert.equal(ticks,Math.round(144*i/100))
  }
  for(const [name,v] of [['gauge','101'],['state','UD'],['line','2 10'],['dots','3.5'],['hist','-1'],['heat','-4']]){
    assert.throws(()=>S.chart(name,v))
  }
})
test('OHLC order and all valid candle ranges',()=>{
  let next=0x100300
  for(let lo=0;lo<=8;lo++)for(let hi=lo;hi<=8;hi++)
    for(let a=lo;a<=hi;a++)for(let b=lo;b<=hi;b++)
      assert.deepEqual(codes('candles',[a,hi,lo,b].join('')),[next++])
  assert.equal(next,0x100639)
  assert.throws(()=>S.chart('candles','1423'))
})
test('token colors preserve the source text',()=>{
  for(const [lang,source] of Object.entries(S.queries)){
    const parts=S.highlight(source,lang)
    assert.equal(parts.map(([v])=>v).join(''),source)
    for(const tone of ['purple','teal','green']) assert(parts.some(([,c])=>c===tone))
  }
  const fields=Object.fromEntries(S.highlight('ERROR status=503 code=200 duration=13ms PENDING RESOLVED '+S.logs[3]))
  assert.equal(fields.ERROR,'red')
  assert.equal(fields['503'],'red')
  assert.equal(fields['200'],'green')
  assert.equal(fields['13ms'],'teal')
  assert.equal(fields.PENDING,'gold')
  assert.equal(fields.RESOLVED,'green')
  assert.equal(fields[S.logs[3].split('=')[1]],'purple')
  assert.equal(S.highlight('{"status": "429"}').at(-2)[1],'gold')
})
test('inverted profile preserves call paths, gaps and sample totals',()=>{
  const {rows,hot}=S.flame()
  assert.deepEqual(rows[0],[S.rootFrame])
  assert.deepEqual(rows[3].map(f=>[f.name,f.at,f.total]),[
    ['parse',0,14],['scan',18,32],['sort',50,18],['encode',68,19],['send',91,8]
  ])
  assert.equal(rows.flat().reduce((n,f)=>n+f.self,0),100)
  assert.deepEqual(hot.map(f=>f.self),[18,14,12])
  const query=rows[2][1]
  const zoom=S.flame(query)
  assert.deepEqual(zoom.path.map(f=>f.name),['main','handle','query'])
  assert.deepEqual(zoom.rows[1].map(f=>f.name),['scan','sort'])
  assert.equal(zoom.rows.flat().reduce((n,f)=>n+f.self,0),query.total)
  assert.deepEqual(S.flame(query,true).rows,zoom.rows.slice().reverse())
  assert.deepEqual(S.flame(hot[0]).rows,[[hot[0]]])
  assert.throws(()=>S.frames(['bad',5,[['child',6]]]))
  assert.throws(()=>S.frames(['bad',0]))
})
test('Ghostty places frame names inside their parents and supports zoom',()=>{
  const output=execFileSync(process.execPath,['terminal.js','profiles'],{cwd:__dirname,encoding:'utf8',
    input:'zoom query\nflip\nup\nreset\nq\n'})
  const screens=output.split('\x1b[2J\x1b[H').slice(1).map(s=>s.replace(/\x1b\[[0-9;]*m/g,''))
  const [initial,zoom,flip,up,reset]=screens
  const lines=initial.split('\n')
  assert.equal(lines[6].trim(),'main 100')
  assert.equal(lines[6].length,72)
  assert.equal(lines[7].slice(2,50).trim(),'handle 68')
  assert.equal(lines[7].slice(50).trim(),'write 32')
  assert.equal(lines[9].slice(15,37).trim(),'scan 32')
  assert.match(zoom,/main > handle > query/)
  assert.doesNotMatch(zoom,/decode|write/)
  assert.ok(flip.indexOf('copy 18')<flip.indexOf('query 50'))
  assert.match(up,/68 of 100 samples/)
  assert.equal(reset,initial)
})
test('span offsets',()=>{
  for(const [,at,n] of S.trace){
    const s=S.span(at,n,480,40,0)
    assert.equal(s.x,at/12)
    assert.equal(s.length,n/12)
  }
  assert.throws(()=>S.span(99,2,100,60,1))
})
test('Ghostty demo commands and views',()=>{
  const out=execFileSync(process.execPath,['terminal.js'],{cwd:__dirname,encoding:'utf8',
    input:'line -9 9 x 0\ngauge 22\n2\n3\n4\n5\n6\nlogo\nq\n'})
  for(const text of ['22%','CHECKOUT','TraceQL','480ms','CPU PROFILE','RESOLVED','E119'])
    assert(out.includes(text),text)
})

test('browser and native sessions share commands and isolate input',()=>{
  const createSession=require('./session')
  const demo=createSession(S)
  demo.submit('gauge 73')
  assert.match(demo.render(),/73%/)
  assert.match(createSession(S).render(),/68%/)
  demo.submit('5')
  demo.submit('zoom query')
  assert.equal(demo.page,4)
  assert.match(demo.render(),/main > handle > query/)
  demo.submit('2')
  demo.submit('WARN status=429\x1b]0;title\x07')
  assert.doesNotMatch(demo.render(),/\x1b\]|\x07/)
})

test('playground controls have unique IDs, separate from SVG symbols',()=>{
  const html=require('node:fs').readFileSync(require.resolve('./web/index.html'),'utf8')
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1])
  assert.equal(new Set(ids).size,ids.length)
})
