// The browser and Ghostty share the same sample data, validation and glyph map.
const Signal = (() => {
  const glyph = String.fromCodePoint
  const products = ['Grafana', 'Loki', 'Tempo', 'Mimir', 'Alloy', 'Pyroscope']
  const pages = ['Charts', 'Logs', 'Queries', 'Traces', 'Profiles', 'Alerts']
  const palette = {
    text: 'e3e7ed', muted: 'a0a9ba', orange: 'ff8955', blue: '80baff', teal: '7adae3',
    green: '79da9d', red: 'ff7480', gold: 'ffd170', purple: 'c3aaff', gray: '555b69',
    sky: '6097ff'
  }
  const tones = ['teal', 'blue', 'purple', 'orange', 'green', 'gold', 'red', 'sky']
  const heat = ['2d3039','513545','743857','973e53','ba4951','dd5b46','f67941','ff9950','ffbf65','ffe48b']
  const icon = i => glyph(0xe114 + i)
  const levels = { INFO:'blue', DEBUG:'muted', TRACE:'purple', WARN:'gold', WARNING:'gold',
    ERROR:'red', FATAL:'red', PANIC:'red', FIRING:'red', PENDING:'gold', RESOLVED:'green', NORMAL:'green' }
  const words = {
    PromQL: 'sum by avg rate increase irate histogram_quantile count max min without offset on ignoring group_left group_right topk bottomk and or unless',
    LogQL: 'sum by rate json logfmt unwrap label_format line_format regexp pattern count_over_time avg_over_time quantile_over_time duration bytes',
    TraceQL: 'resource span event trace status duration name kind error ok unset server client true false count avg max min by select rate quantile_over_time'
  }
  const keywords = Object.fromEntries(Object.entries(words).map(([k,v])=>[k,new Set(v.split(' '))]))
  function highlight(source, language) {
    const parts = []
    const query = keywords[language]
    const lexer = /"(?:\\.|[^"\\])*"|`[^`]*`|\b[\da-fA-F]{32}\b|\b\d+(?:\.\d+)?(?:ns|us|µs|ms|s|m|h|d|w|y|MiB|GiB|%)?|[a-zA-Z_]\w*|\|=|\|~|!~|!=|=~|>=|<=|>>|&&|\|\||[=><|+*/!-]|\s+|./gu
    for (const {0:t,index} of source.matchAll(lexer)) {
      let color = 'text'
      const value = !query && t.startsWith('"') ? t.slice(1,-1) : t
      const key = value.toUpperCase()
      if (query && /^["`]/.test(t)) color='green'
      else if (query && query.has(t)) color='purple'
      else if (!query && Object.hasOwn(levels,key)) color=levels[key]
      else if (!query && /^[a-f\d]{32}$/i.test(value)) color='purple'
      else if (!query && /^[1-5]\d\d$/.test(value) &&
          /(?:\b(?:status(?:_code)?|code|http)"?\s*[:= ]\s*|HTTP\/\S+\s+)$/i.test(source.slice(0,index))) {
        color=['muted','blue','green','blue','gold','red'][Number(value[0])]
      } else if (/^\d/.test(value)) color='teal'
      else if (/^[=><|+*/!&-]/.test(t)) color='orange'
      else if (/^\w/.test(t) && /^\s*[=!<>]/.test(source.slice(index+t.length))) color='blue'
      parts.push([t,color])
    }
    return parts
  }

  const charts = [
    ['bars','Request volume','Requests per second · thousands','2 4 3 6 8 6 4 2 3 5 6 9 7 6 2 1 4 6'],
    ['line','Latency trend','Change from baseline · ms','1 3 2 5 8 6 2 0 -3 -7 -5 -1 3 6 4 1 -2 0'],
    ['dots','Measurements','Temperature offset · °C','-4 -1 2 0 -3 4 1 6 7 3 1 -1 -4 -7 -3 1 0 3'],
    ['heat','Error intensity','Errors per minute','1 1 2 3 5 7 9 8 3 1 0 0 2 4 7 6 3 1'],
    ['hist','Latency distribution','Counts per 10 ms bucket','0 1 2 4 7 9 8 6 4 3 2 2 1 1 0 1 0 0'],
    ['gauge','CPU utilization','Percent','68'],
    ['state','Service availability','Up · degraded · down · unknown','U U U U U D D F F F x U U U D U U U'],
    ['candles','Candlesticks','Open / high / low / close','1403 3514 4625 5837 7845 5623 3401 1302 2403 3515 5847 7824 4512 2301 1403 3515 4624 4837']
  ]
  const candles = new Map()
  for(let low=0;low<9;low++) for(let high=low;high<9;high++)
    for(let open=low;open<=high;open++) for(let close=low;close<=high;close++)
      candles.set([open,high,low,close].join(''),0x100300+candles.size)
  const hints = {
    state:'Use U for up, D for degraded, F for down and x for unknown.',
    candles:'Use four digits per candle, each from 0 to 8. Use 1403 for open 1, high 4, low 0, close 3.',
    gauge:'Use one percentage from 0 to 100.',
    hist:'Use one count from 0 to 9 per bucket, or x for a gap.',
    heat:'Use values from 0 to 9, or x for a gap.'
  }
  function chart(mode, source) {
    const cells = source.trim().replaceAll('−','-').split(/\s+/)
    const hint = hints[mode] || 'Use integers from −9 to 9, or x for a gap.'
    if(cells.length>18) throw Error('Use up to 18 samples.')
    if(mode==='gauge'){
      if(!/^(?:100|\d{1,2})$/.test(source.trim())) throw Error(hint)
      const ticks = Math.round(Number(source)*18*8/100)
      return Array.from({length:18},(_,i)=>{
        const n=Math.max(0,Math.min(8,ticks-i*8))
        return [glyph(0xe527+n),'teal']
      })
    }
    return cells.map((s,i)=>{
      if(s==='x') return [glyph(mode==='state'?0xe533:0xe113),'gray']
      if(mode==='candles'){
        if(!candles.has(s)) throw Error(hint)
        return [glyph(candles.get(s)),s[0]===s[3]?'text':s[0]<s[3]?'green':'red']
      }
      if(mode==='state'){
        const idx=s.length===1 ? 'UDF'.indexOf(s) : -1
        if(idx<0) throw Error(hint)
        return [glyph(0xe530+idx),['green','gold','red'][idx]]
      }
      if(!(/^[+-]?\d$/.test(s)) || (['heat','hist'].includes(mode) && Number(s)<0)) throw Error(hint)
      const v=Number(s), color=v===0?'text':v>0?'orange':'blue'
      switch(mode){
        case 'line': case 'spark': {
          const next=cells[i+1]
          if(next && next!=='x' && !/^[+-]?\d$/.test(next)) throw Error(hint)
          const b=!next || next==='x'?v:Number(next)
          return [glyph((mode==='line'?0x100000:0x100169)+19*(v+9)+b+9),mode==='line'?'teal':'orange']
        }
        case 'bars': return [glyph(0xe109+v),color]
        case 'dots': return [glyph(0xe509+v),color]
        case 'heat': return [glyph(0xe513+v),heat[v]]
        case 'hist': return [glyph(0xe51d+v),v?'teal':'gray']
        default: throw Error('Unknown chart type')
      }
    })
  }
  const logs = [
    'INFO  GET  /cart  status=200  duration=38ms',
    'WARN  POST /pay   status=429  duration=310ms',
    'ERROR POST /pay   status=503  duration=840ms',
    'trace_id=4bf92f3577b34da6a3ce929d0e0e4736'
  ]
  const queries = {
    PromQL:'sum by (job) (rate(http_requests_total{status=~"5.."}[5m]))',
    LogQL:'{service="checkout"} |= "timeout" | json | duration > 250ms',
    TraceQL:'{ resource.service.name = "checkout" && duration > 250ms }'
  }
  const alerts = [
    ['FIRING','Checkout latency','840ms','1 1 2 2 4 3 5 7 8 6 8 9 8 7 9 8 8 9'],
    ['PENDING','Payment retries','4.2%','1 2 1 0 0 1 2 1 2 4 2 4 5 4 6 5 6 6'],
    ['RESOLVED','Gateway errors','0.1%','8 9 6 8 6 5 3 5 2 1 0 2 1 0 0 0 0 0']
  ]
  const trace = [['checkout',0,480],['auth',12,60],['inventory',84,132],
    ['payments',96,336],['postgres',120,84],['bank',228,180],['response',444,36]]
  const profile = ['main',100,[
    ['handle',68,[
      ['decode',18,[['parse',14,[['utf8',9]]]]],
      ['query',50,[
        ['scan',32,[['index',9],['chunks',22,[['inflate',21,[['copy',18]]]]]]],
        ['sort',18,[['compare',14]]]
      ]]
    ]],
    ['write',32,[['json',23,[['encode',19,[['escape',12]]]]],['flush',9,[['send',8]]]]]
  ]]
  const flameColors = ['ff965a','ffca74','ff796a','ffc094','f59893','ffaf55','ffd88b']
  function frames(root){
    const rows=[]
    function walk([name,total,children=[]],at,depth,parent){
      const self=total-children.reduce((sum,child)=>sum+child[1],0)
      if(self<0) throw Error('Child samples exceed parent.')
      if(!Number.isSafeInteger(total) || total<=0) throw Error('Invalid sample count.')
      const row=rows[depth] ??= []
      const color=flameColors[(depth*2+row.length*3)%flameColors.length]
      const frame={name,at,total,self,depth,parent,color}
      row.push(frame)
      for(const child of children){
        walk(child,at,depth+1,frame)
        at+=child[1]
      }
    }
    walk(root,0,0,null)
    return rows
  }
  const stacks=frames(profile)
  const rootFrame=stacks[0][0]
  function flame(focus=rootFrame,flipped=false){
    // Use original sample intervals so zoom preserves colors and sibling boundaries.
    const rows=stacks.slice(focus.depth).map(row=>row.filter(f=>
      f.at>=focus.at && f.at+f.total<=focus.at+focus.total
    )).filter(row=>row.length)
    const hot=rows.flat().filter(f=>f.self).sort((a,b)=>b.self-a.self).slice(0,3)
    const path=[]
    for(let frame=focus;frame;frame=frame.parent) path.unshift(frame)
    return {rows:flipped?rows.reverse():rows,hot,path}
  }
  function span(at,n,total,width,color) {
    if(at<0 || n<0 || total<=0 || at+n>total) throw Error("Invalid span bounds")
    const x=Math.round(at/total*width)
    const end=Math.round((at+n)/total*width)
    return {x, length:end-x, cells:[[glyph(0xe534+color%8).repeat(end-x),tones[color%8]]]}
  }
  return {products,pages,palette,tones,icon,highlight,charts,chart,hints,logs,queries,alerts,trace,profile,frames,rootFrame,flame,span}
})()
if(typeof module!=='undefined') module.exports=Signal
