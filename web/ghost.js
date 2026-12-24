import {init,Terminal} from './ghostty-web.js'

const el=id=>document.getElementById(id)
const examples=[
  ['bars -9 -6 -3 0 3 6 9','gauge 73','line 2 6 9 2 -3 -7 x 5','logo'],
  ['WARN status=429 duration=310ms','ERROR status=503 duration=840ms'],
  ['PromQL sum(rate(requests_total[5m]))','LogQL {app="web"} |= "error"','TraceQL { duration > 250ms }'],
  ['logo','5'],
  ['zoom query','up','flip','reset'],
  ['FIRING checkout duration=900ms','RESOLVED checkout']
]

export async function start(){
  await Promise.all([init(),document.fonts.load('20px Cells','\uE109'),document.fonts.load('20px Plex')])
  const session=createSession(Signal)
  const mount=el('mount'), input=el('cmd')
  const term=new Terminal({
    cols:76,rows:26,scrollback:0,fontSize:20,fontFamily:'Cells, Plex, monospace',
    theme:{background:'#101115',foreground:'#eceef3',cursor:'#ff8955'},
    convertEol:true
  })
  mount.replaceChildren()
  term.open(mount)
  // Scale the complete cell grid together to keep chart joins intact.
  const canvas=mount.querySelector('canvas')
  const width=canvas.clientWidth, height=canvas.clientHeight
  const viewport=mount.parentElement
  new ResizeObserver(([entry])=>{
    const w=entry.contentRect.width
    if(!w) return
    const scale=Math.min(1,Math.max(0.56,w/width))
    canvas.style.width=width*scale+'px'
    canvas.style.height=height*scale+'px'
  }).observe(viewport)

  function draw(){
    term.write(session.render(term.cols)+input.value.replace(/[\x00-\x1f\x7f-\x9f]/g,''))
    for(const [i,b] of [...el('views').children].entries()) b.setAttribute('aria-pressed',String(session.page===i))
  }
  function submit(command){
    input.value=''
    if(['q','quit'].includes(command.trim())){
      el('browserMode').click()
      return
    }
    session.submit(command)
    el('examples').replaceChildren()
    for(const sample of examples[session.page]) button('examples',sample,sample)
    draw()
    viewport.scrollLeft=0
  }
  function button(id,text,command){
    const button=document.createElement('button')
    button.textContent=text
    button.onclick=()=>submit(command)
    el(id).append(button)
  }
  Signal.pages.forEach((name,i)=>button('views',name,String(i+1)))
  input.maxLength=180
  input.oninput=draw
  el('command').onsubmit=e=>{
    e.preventDefault()
    submit(input.value)
  }
  term.onData(data=>{
    if(data==='\r') return submit(input.value)
    else if(data==='\x7f' || data==='\b') input.value=[...input.value].slice(0,-1).join('')
    else if(data==='\x03' || data==='\x15') input.value=''
    else if(!data.startsWith('\x1b')) input.value=(input.value+data.replace(/[\x00-\x1f\x7f-\x9f]/g,'')).slice(0,180)
    draw()
  })
  submit('1')
}
