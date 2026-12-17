import * as T from '../vendor/three.module.js'

const vertexShader = `
attribute vec2 cell;
attribute float photo;
attribute vec4 grade;
uniform vec2 size, offset, origin, pointer;
uniform float progress, zoom;
varying vec2 tileUV, portraitUV;
varying vec4 correction;
varying float turn;

void main() {
  vec2 grid = vec2(96.,132.);
  vec2 local = (cell + .5) / grid;
  vec2 at = (local - .5) * size;
  float noise = fract(sin(dot(cell,vec2(13.71,83.17))) * 4321.);
  float delay = length((local-origin)*vec2(.72,1.))*.44 + noise*.085;
  turn = smoothstep(delay,delay+.32,progress);
  float wave = sin(turn*3.14159265);
  vec2 centre = at*zoom+offset;
  float lift = exp(-length(centre-pointer)/70.) * turn;
  vec2 shift = position.xy;
  shift.x *= cos(turn*3.14159265);
  vec2 p = centre + shift*size/grid*zoom*(1.-wave*.15);
  float z = wave*(noise*60.+20.+position.x*size.x/grid.x) + lift*2.;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,z,1.);
  gl_Position.xy *= 1.+z*.0005;
  portraitUV = local + shift/grid;
  vec2 base = vec2(mod(photo,32.),31.-floor(photo/32.));
  tileUV = (base + .05 + vec2(1.-uv.x,uv.y)*.9)/32.;
  correction = grade / vec4(255.,255.,255.,100.);
}`

const fragmentShader = `
uniform sampler2D portrait, atlas;
varying vec2 tileUV, portraitUV;
varying vec4 correction;
varying float turn;

void main() {
  if (turn < .5) {
    gl_FragColor = texture2D(portrait, portraitUV);
  } else {
    // All pixels in one tile share a fixed colour correction at every scale.
    vec3 photoColor = texture2D(atlas, tileUV).rgb;
    gl_FragColor = vec4(photoColor * correction.a + correction.rgb, 1.);
  }
}`

export class Mosaic {
  constructor(element, image, sheet, layout) {
    this.renderer = new T.WebGLRenderer({antialias:true})
    this.renderer.setClearColor(0x080808)
    this.camera = new T.OrthographicCamera(-1,1,1,-1,1,3000)
    this.camera.position.z = 1000
    this.scene = new T.Scene()
    const texture = source => {
      const map = new T.Texture(source)
      map.needsUpdate = true
      return map
    }
    this.uniforms = {
      portrait:{value:texture(image)}, atlas:{value:texture(sheet)},
      size:{value:new T.Vector2()}, offset:{value:new T.Vector2()},
      origin:{value:new T.Vector2(.5,.5)}, pointer:{value:new T.Vector2(-9999,-9999)},
      zoom:{value:1}, progress:{value:0}
    }
    const geometry = new T.InstancedBufferGeometry()
    const plane = new T.PlaneGeometry()
    geometry.index = plane.index
    geometry.attributes = {...plane.attributes}
    geometry.instanceCount = layout.length
    const cells = layout.flatMap((_,i)=>[i%96,131-Math.floor(i/96)])
    const attribute = (arr,n)=>new T.InstancedBufferAttribute(new Float32Array(arr),n)
    geometry.setAttribute('cell',attribute(cells,2))
    geometry.setAttribute('photo',attribute(layout.map(row=>row[0]),1))
    geometry.setAttribute('grade',attribute(layout.flatMap(row=>row.slice(1)),4))
    const material = new T.ShaderMaterial({
      vertexShader, fragmentShader, uniforms:this.uniforms, side:T.DoubleSide
    })
    const mesh = new T.Mesh(geometry,material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    element.append(this.renderer.domElement)
    this.renderer.domElement.hidden = true
  }

  resize(view) {
    const {width, height} = view
    this.renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    this.renderer.setSize(width,height,false)
    Object.assign(this.camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2})
    this.camera.updateProjectionMatrix()
    this.uniforms.size.value.set(view.w,view.h)
  }

  draw(view, progress) {
    this.renderer.domElement.hidden = !progress
    if (!progress) return
    this.uniforms.progress.value = progress
    this.uniforms.zoom.value = view.zoom
    this.uniforms.offset.value.set(view.x,-view.y)
    this.renderer.render(this.scene,this.camera)
  }
}


