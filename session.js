// Native Ghostty and the browser share the same commands and ANSI output.
function createSession(S, initialPage=0){
  const rgb = hex => hex.match(/../g).map(c=>parseInt(c,16)).join(';')
  const paint = ([text, tone]) => {
    const hex = S.palette[tone] || tone
    return '\x1b[38;2;' + rgb(hex) + 'm' + text + '\x1b[0m'
  }
  const rich = cells => cells.map(paint).join('')
  const muted = s => paint([s, 'muted'])
  const plot = (kind, source) => rich(S.chart(kind, source))
  const label = (name, width=23) => name.padEnd(width)
  let lines
  const output = s => lines.push('  ' + s)
  const title = text => output(muted(text))
  const state = S.charts.map(row => row[3])
  let page = initialPage, message = ''
  let focus = S.rootFrame, flipped = false

  function profileView(columns){
    const {rows,hot,path}=S.flame(focus,flipped)
    const width=Math.max(1,Math.min(70,columns-5))
    const position=at=>Math.round((at-focus.at)*width/focus.total)
    title('CPU PROFILE   /   '+(flipped?'Root at bottom':'Root at top')+'   /   '+focus.total+' of '+S.rootFrame.total+' samples')
    output(path.map(f=>f.name).join(' > '))
    output('')
    for(const row of rows){
      let line='',pos=0
      for(const frame of row){
        const x=position(frame.at), end=position(frame.at+frame.total)
        const n=end-x
        if(!n) continue
        const full=frame.name+' '+frame.total
        const text=full.length+2<=n?full:frame.name.slice(0,n)
        const left=Math.floor((n-text.length)/2)
        line+=' '.repeat(x-pos)+'\x1b[48;2;'+rgb(frame.color)+';38;2;20;17;22m'
        line+=text.padStart(left+text.length).padEnd(n)+'\x1b[0m'
        pos=end
      }
      output(line)
    }
    output('')
    title('FUNCTION          SELF    TOTAL     Self samples in this view')
    for(const frame of hot){
      const share=S.span(0,frame.self,focus.total,26,3)
      output(label(frame.name,18)+label(String(frame.self),8)+label(String(frame.total),10)+rich(share.cells))
    }
    output('')
    title('Total includes child calls. Self excludes them.')
    title('Type zoom <name>, up, flip or reset.')
  }
  function render(columns=75){
    lines=[]
    output(paint([S.icon(0),'orange'])+'  SIGNAL MONO     '+muted('Blood  /  TrueType  /  Sample data'))
    output(S.pages.map((v,i)=>paint([(i+1)+' '+v, i===page?'orange':'muted'])).join('  '))
    output('')
    if(page===0){
      output(S.products.map((name,i)=>paint([S.icon(i),'orange'])+' '+name).join('  '))
      output('')
      S.charts.forEach(([kind,name],i)=>{
        const detail=kind==='gauge'?state[i]+'%':kind
        output(label(name)+plot(kind,state[i])+'   '+muted(detail))
      })
      output(label('Change from target')+plot('bars','-3 -5 -2 0 2 4 7 5 1 -2 -5 -8 -4 -1 0 3 6 4')+'   '+muted('signed bars'))
      output(label('Inline metric')+plot('spark',state[1])+'   '+muted('sparkline'))
      output('')
      title('Edit a chart with its name and values. Examples')
      output('line 3 5 +9 0 -4 -7 x 2    gauge 73    state U U D F x U')
      output('candles 1403 3514 4625     heat 0 2 4 6 8 9')
      title('Signed values use -9..9. Candles use OHLC digits 0..8.')
    } else if(page===1){
      title('CHECKOUT   /   HTTP events')
      for(const text of S.logs) output(rich(S.highlight(text)))
      output('')
      title('Paste a single log line to highlight its fields.')
    } else if(page===2){
      for(const [lang,text] of Object.entries(S.queries)){
        title(lang)
        output(rich(S.highlight(text,lang)))
        output('')
      }
      title('Try: PromQL sum(rate(requests_total[5m]))')
    } else if(page===3){
      title('CHECKOUT    0 ms                                 480 ms')
      S.trace.forEach(([name,at,n],i)=>{
        const bar=S.span(at,n,480,40,i)
        output(label(name,12)+' '.repeat(bar.x)+rich(bar.cells)+' '.repeat(40-bar.x-bar.length)+'  '+n+'ms')
      })
      output('')
      title('Parallel spans overlap. Each cell represents 12 ms.')
    } else if(page===4){
      profileView(columns)
    } else {
      title('ALERT STATES   /   recent samples')
      S.alerts.forEach(([status,name,value,series])=>{
        output(rich(S.highlight(label(status,11)))+label(name,20)+label(value,9)+plot('spark',series))
      })
      output('')
      title('Type an alert line. Try: FIRING checkout duration=900ms')
    }
    output('')
    output(message)
    title('Use 1–6 to change views. Type logo, reset or q.')
    return '\x1b[2J\x1b[H'+lines.join('\n')+'\n  > '
  }
  function accept(raw){
    const line=raw.trim()
    const [key,...rest]=line.split(/\s+/)
    message=''
    if(/^[1-6]$/.test(line)) page=Number(line)-1
    else if(page===4 && line==='reset') { focus=S.rootFrame; flipped=false }
    else if(line==='reset') S.charts.forEach((v,i)=>state[i]=v[3])
    else if(line==='logo') message=S.products.map((name,i)=>paint([S.icon(i),'orange'])+' '+(0xe114+i).toString(16).toUpperCase()).join('  ')
    else if(page===4){
      if(line==='flip') flipped=!flipped
      else if(line==='up') focus=focus.parent || focus
      else {
        const name=key==='zoom'?rest.join(' '):line
        const next=S.flame(focus).rows.flat().find(f=>f.name===name)
        if(!next) throw Error('Choose a function in this view or type reset.')
        focus=next
      }
    }
    else if(page===1 || page===5) message=rich(S.highlight(line))
    else if(page===2){
      const lang=Object.keys(S.queries).find(x=>x.toLowerCase()===key.toLowerCase())
      message=lang?rich(S.highlight(rest.join(' '),lang)):'Start with PromQL, LogQL or TraceQL.'
    } else {
      const bare=/^[+\d-]|^x$/.test(key)
      const i=bare?0:S.charts.findIndex(v=>v[0]===key)
      if(i<0) throw Error('Choose a view or enter a chart name followed by samples.')
      const value=bare?line:rest.join(' ')
      S.chart(S.charts[i][0],value)
      state[i]=value
      page=0
    }
  }

  function submit(line){
    try { accept(line.replace(/[\x00-\x1f\x7f-\x9f]/g,'')) } catch(err) { message=err.message }
  }
  return {render,submit,get page(){return page}}
}
if(typeof module!=='undefined') module.exports=createSession
