import { Viewport } from './viewport.js'
import { Mosaic } from './mosaic.js?v=4'

const stage = document.querySelector('main')
const image = new Image()
image.src = stage.querySelector('img').src
const sheet = new Image()
sheet.src = 'assets/tiles.jpg'
const view = new Viewport()
const fingers = new Map()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let scene, start, dragged, progress = 0, target = 0, last = 0, pending = false
let destination = 1, focus = [0,0], origin = [.5,.5]

function resize() {
  view.resize(stage.clientWidth,stage.clientHeight)
  scene?.resize(view)
  paint()
}

function paint() {
  if (!scene || pending) return
  pending = true
  requestAnimationFrame(now => {
    pending = false
    const dt = reduced.matches ? 2 : Math.min(.18,(now-last)/1000)
    last = now
    progress += Math.sign(target-progress)*Math.min(Math.abs(target-progress),dt*.89)
    const ratio = destination/view.zoom
    view.scaleAt(Math.abs(ratio-1)<.001 ? ratio : ratio**(1-Math.exp(-dt*10)),...focus)
    stage.toggleAttribute('data-close',view.zoom>1.05)
    scene.uniforms.origin.value.set(...origin)
    scene.draw(view,progress)
    if (progress!==target || Math.abs(view.zoom-destination)>.00001) paint()
  })
}

function open(x,y) {
  const clamp = value => Math.max(0, Math.min(1, value))
  origin = [clamp(.5+x/view.w),clamp(.5-y/view.h)]
  target = 1
  paint()
}

function tap(x,y) {
  if (!target) return open(x,y)
  focus = [x,y]
  destination = destination<2 ? 5 : destination<8 ? 15 : 1
  paint()
}

function zoom(factor,x,y) {
  if (!target) open(x,y)
  focus = [x,y]
  destination = Math.min(32,Math.max(1,destination*factor))
  paint()
}

function point(e) {
  return [e.clientX-view.width/2,e.clientY-view.height/2]
}
const distance = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])

stage.onpointerdown = e => {
  if (e.button!==0) return
  stage.setPointerCapture(e.pointerId)
  start = point(e)
  fingers.set(e.pointerId,start)
  dragged = fingers.size>1
}

stage.onpointermove = e => {
  const pos = point(e)
  const old = fingers.get(e.pointerId)
  scene?.uniforms.pointer.value.set(pos[0],-pos[1])
  if (old) {
    if (distance(start,pos)>5) dragged = true
    if (fingers.size===2) {
      const other = [...fingers.values()].find(p=>p!==old)
      const mid = pos.map((v,i)=>(v+other[i])/2)
      zoom(distance(pos,other)/Math.max(1,distance(old,other)),...mid)
    } else if (dragged) {
      view.x += pos[0]-old[0]
      view.y += pos[1]-old[1]
      view.limit()
    }
    fingers.set(e.pointerId,pos)
  }
  if (target) paint()
}
stage.onpointerup = e => {
  if (fingers.delete(e.pointerId) && !dragged) tap(...point(e))
}
stage.onpointercancel = e => fingers.delete(e.pointerId)
stage.onpointerleave = () => {
  scene?.uniforms.pointer.value.set(-9999,-9999)
  paint()
}
stage.addEventListener('wheel',e=>{
  e.preventDefault()
  zoom(Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0025)),...point(e))
},{passive:false})

window.onkeydown = e => {
  if (e.key==='Escape') {
    progress = target = 0
    destination = 1
    view.reset()
    paint()
  }
  if (['Enter',' '].includes(e.key)) tap(0,0)
  if (['+','='].includes(e.key)) zoom(1.6,0,0)
  if (e.key==='-') zoom(.625,0,0)
}
window.onresize = resize
resize()
const [layout] = await Promise.all([
  fetch('assets/layout.json?v=4').then(r=>r.json()), image.decode(), sheet.decode()
])
scene = new Mosaic(stage,image,sheet,layout)
resize()



