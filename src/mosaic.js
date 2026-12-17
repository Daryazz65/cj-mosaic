import * as T from '../vendor/three.module.js'

const vertexShader = `
attribute vec2 cell;
attribute vec4 photo;
uniform vec2 size, offset, origin, pointer;
uniform float progress, zoom;
varying vec2 tileUV, portraitUV;
varying vec3 average;
varying float turn, light;

void main() {
  vec2 grid = vec2(48.,66.);
  vec2 local = (cell + .5) / grid;
  vec2 at = (local - .5) * size;
  float noise = fract(sin(dot(cell,vec2(13.71,83.17))) * 4321.);
  float delay = length((local-origin)*vec2(.72,1.))*.44 + noise*.085;
  turn = smoothstep(delay,delay+.32,progress);
  float wave = sin(turn*3.14159265);
  vec2 centre = at*zoom+offset;
  light = exp(-length(centre-pointer)/70.) * turn;
  vec2 shift = position.xy;
  shift.x *= cos(turn*3.14159265);
  vec2 p = centre + shift*size/grid*zoom*(1.-wave*.15);
  float z = wave*(noise*60.+20.+position.x*size.x/grid.x) + light*8.;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,z,1.);
  gl_Position.xy *= 1.+z*.0005;
  portraitUV = local + shift/grid;
  vec2 base = vec2(mod(photo.x,32.),31.-floor(photo.x/32.));
  tileUV = (base + .05 + vec2(1.-uv.x,uv.y)*.9)/32.;
  average = photo.yzw / 255.;
}`

const fragmentShader = `
uniform sampler2D portrait, atlas;
uniform float zoom;
varying vec2 tileUV, portraitUV;
varying vec3 average;
varying float turn, light;

void main() {
  vec3 target = texture2D( portrait, portraitUV ).rgb;
  vec3 picture = texture2D( atlas, tileUV ).rgb;
  // Preserve the portrait's local colour while retaining the tile's contrast.
  vec3 adjusted = target*.93 + picture*.10 + (picture-average)*(.46-.21*smoothstep(.57,.85,target.r));
  float closeUp = smoothstep(1.,8.,zoom);
  vec3 mosaic = mix(adjusted, picture, closeUp);
  vec3 color = turn < .5 ? target : mosaic;
  color += vec3(1.,.79,.49) * (.22*sin(turn*3.14159265)+light*.055*(1.-closeUp));
  gl_FragColor = vec4(color,1.);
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
    const cells = layout.flatMap((_,i)=>[i%48,65-Math.floor(i/48)])
    const attribute = (arr,n)=>new T.InstancedBufferAttribute(new Float32Array(arr),n)
    geometry.setAttribute('cell',attribute(cells,2))
    geometry.setAttribute('photo',attribute(layout.flat(),4))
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


