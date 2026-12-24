const S = Signal
const el = id => document.getElementById(id)
const series = [2,4,3,6,9,7,5,2,-2,-5,-7,-4,-1,3,5,4,7,8,6,2,-3,-5,-2,2]
const figures = [['Signed bars',''],['Line','line'],['Sparkline','spark']]
let current = 0

function figure(change) {
  current = (current + change + figures.length) % figures.length
  const [name,style] = figures[current]
  el('art').className = 'symbol ' + style
  el('figureNo').textContent = '0'+(current+1)+' / 03'
  el('figureName').textContent = name
  el('art').setAttribute('aria-label',name+' — '+series.join(', '))
}

el('art').textContent = series.join('')
for(const value of series) {
  const number = document.createElement('span')
  number.textContent = value
  el('values').append(number)
}
el('prev').onclick = () => figure(-1)
el('next').onclick = () => figure(1)
figure(0)

// The specimen uses the font's real signed ligatures at a condensed width.
new ResizeObserver(([entry]) => {
  const {width,height} = entry.contentRect
  const art = el('art')
  art.style.fontSize = height / .9 + 'px'
  art.style.top = -height/18+'px'
  art.style.transform = 'scaleX(' + width/(series.length * height / .9 * .6) + ')'
}).observe(el('art').parentElement)

const signed = 'Use signed digits from −9 to 9. Use x for a gap.'
const types = [
  ['bars','Bars','Signed bars','-3 -5 -2 0 2 4 7 5 1 -2 -5 -8 -4 -1 0 3 6 4'],
  ['line','Line','Latency trend',S.charts[1][3]],
  ['spark','Sparkline','Filled sparkline',S.charts[1][3]],
  ...S.charts.slice(2).map(([id,title,,sample],i)=>[id,['Dots','Heat strip','Histogram','Gauge','States','Candles'][i],title,sample]),
  ['logo','Logos','Product marks',S.products.join(' ')]
]
const samples = el('samples')
const drafts = new Map(types.map(([id,,,sample])=>[id,sample]))
const features = {line:'ss01',spark:'ss02'}
let active = 'bars'

function encode(mode, source) {
  if(mode==='logo') {
    const names=source.trim().split(/\s+/)
    if(names.length>18) throw Error('Use up to 18 marks.')
    return names.map(name=>{
      const i=S.products.findIndex(p=>p.toLowerCase()===name.toLowerCase())
      if(i<0) throw Error('Unknown product. Try Grafana or Loki.')
      return S.icon(i)
    }).join('')
  }
  const cells=S.chart(mode,source)
  if(['bars','line','spark'].includes(mode)) return source.replace(/\s/g,'')
  return cells.map(([glyph])=>glyph).join('')
}
function update() {
  const value=samples.value
  if(!CSS.supports('field-sizing','content')){
    samples.style.height='auto'
    samples.style.height=samples.scrollHeight+'px'
  }
  drafts.set(active,value)
  const chart=el('chart')
  try {
    chart.textContent=encode(active,value)
    chart.className='symbol '+active
    chart.setAttribute('aria-label',el('title').textContent+' — '+value)
    el('status').textContent=''
    samples.removeAttribute('aria-invalid')
    el('copyHTML').disabled=false
  } catch(error) {
    samples.setAttribute('aria-invalid','true')
    el('status').textContent=error.message
    chart.textContent=''
    chart.removeAttribute('aria-label')
    el('copyHTML').disabled=true
  }
}
function select(mode) {
  active=mode
  for(const button of el('types').children) button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  el('title').textContent=types.find(row=>row[0]===mode)[2]
  el('hint').textContent=mode==='logo'?'Separate product names with spaces.':S.hints[mode] || signed
  samples.value=drafts.get(mode)
  update()
}
for(const [mode,label,,source] of types) {
  const b=document.createElement('button')
  b.dataset.mode=mode
  const icon=document.createElement('span')
  icon.className='symbol'
  icon.setAttribute('aria-hidden','true')
  const mini={bars:'4 9 6',line:'-3 6 1',spark:'-5 4 8',state:'U D F',heat:'3 6 9',hist:'3 7 5'}
  const cells=mode==='logo'?S.icon(0):S.chart(mode,mini[mode]||source).map(c=>c[0]).slice(0,3).join('')
  icon.textContent=cells
  b.append(icon,label)
  b.onclick=()=>select(mode)
  el('types').append(b)
}
samples.oninput=update
el('reset').onclick=()=>{
  samples.value=types.find(row=>row[0]===active)[3]
  update()
}
el('shuffle').onclick=()=>{
  const rand=n=>Math.floor(Math.random()*n)
  function sample(){
    if(active==='state') return 'UUUUDDFx'[rand(8)]
    if(active==='logo') return S.products[rand(6)]
    if(active==='candles'){
      const [lo,a,b,hi]=Array.from({length:4},()=>rand(9)).sort((a,b)=>a-b)
      return (rand(2)?[a,hi,lo,b]:[b,hi,lo,a]).join('')
    }
    return ['heat','hist'].includes(active)?rand(10):rand(19)-9
  }
  samples.value=active==='gauge'?String(rand(101)):Array.from({length:active==='logo'?6:18},sample).join(' ')
  update()
}
el('copyHTML').onclick=async()=>{
  const text=[...el('chart').textContent].map(c=>c.codePointAt(0)>127?'&#x'+c.codePointAt(0).toString(16)+';':c).join('')
  const feature=features[active]?'font-feature-settings:"'+features[active]+'";':''
  const html='<style>@font-face{font-family:Signal;src:url("./SignalMonoCharts.ttf")}</style>\n'+
    '<span role="img" aria-label="'+el('title').textContent+' '+samples.value.trim()+'" style=\'font:35px/1.4 Signal;white-space:nowrap;letter-spacing:0;'+feature+'\'>'+text+'</span>'
  try {
    await navigator.clipboard.writeText(html)
    el('status').textContent='HTML copied.'
  } catch {
    el('status').textContent='Copy this HTML manually.'
    const field=document.createElement('textarea')
    field.value=html
    el('status').append(field)
    field.select()
  }
}
select('line')
S.products.forEach((name,i)=>{
  const mark=document.createElement('span'),icon=document.createElement('span')
  icon.className='symbol'
  icon.textContent=S.icon(i)
  icon.setAttribute('aria-hidden','true')
  mark.append(icon,name)
  el('marks').append(mark)
})
const preview=document.querySelector('iframe')
preview.onload=()=>{
  const content=preview.contentDocument.querySelector('main')
  new ResizeObserver(()=>preview.style.height=content.offsetHeight+2+'px').observe(content)
}

let loading
function setMode(terminal){
  el('browserMode').setAttribute('aria-pressed',String(!terminal))
  el('termMode').setAttribute('aria-pressed',String(terminal))
  el('editor').hidden=el('fontNote').hidden=terminal
  el('terminal').hidden=!terminal
  if(terminal) {
    loading ??= import('./ghost.js').then(m=>m.start()).catch(error=>{
      el('mount').textContent='Ghostty could not load. Reload the page to retry.'
      console.error(error)
    })
  }
}
el('browserMode').onclick=()=>setMode(false)
el('termMode').onclick=()=>setMode(true)
