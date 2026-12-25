// Se ejecuta dentro del navegador: monta la escena y la revela sumando muchas pasadas.
// Cada pasada mueve un poco la cámara y la luz, así que salen gratis el antialias, el desenfoque y las sombras suaves.
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { buildClock } from '../../src/components/midnight/clock'
import { createMidnight, type ClockTime, type Layout, type Midnight } from '../../src/components/midnight/scene'
import { buildBauble, buildFir, buildSky, buildStar, studioLight } from '../../src/components/midnight/world'

type Shape = 'clock' | 'bauble' | 'star' | 'fir'
type Shot = {
  width: number
  height: number
  layout: Layout
  detail: number
  bloom: number
  object?: Shape
  zoom?: number
}
let renderer: T.WebGLRenderer
let shot: Shot
let world: Pick<Midnight, 'scene' | 'camera' | 'focus' | 'key' | 'resize' | 'update'>
let composer: EffectComposer
let pass: T.WebGLRenderTarget
let sum: T.WebGLRenderTarget
const add = new T.ShaderMaterial({
  uniforms: { map: { value: null }, weight: { value: 1 } },
  vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader:
    'uniform sampler2D map; uniform float weight; varying vec2 u; void main() { gl_FragColor = vec4(min(texture2D(map, u).rgb, vec3(30.)) * weight, 1.); }',
  blending: T.AdditiveBlending,
  depthTest: false,
  depthWrite: false,
  transparent: true,
})
const quad = new FullScreenQuad(add)

/** Un solo objeto sobre el cielo de medianoche: iconos de la aplicación y de la documentación. */
function still(shape: Shape, zoom = 1): typeof world {
  const scene = new T.Scene()
  scene.environment = studioLight(renderer)
  const camera = new T.PerspectiveCamera(24, 1, 0.1, 80)
  const key = new T.DirectionalLight('#ffe0b0', 2.6)
  key.position.set(-3.2, 5, 5)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 18 })
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.0004
  const rim = new T.DirectionalLight('#7fa6ff', 2)
  rim.position.set(4, 3, -4)
  scene.add(buildSky(), key, rim)
  const clock = shape === 'clock' ? buildClock(1) : null
  const object =
    clock?.group ??
    (shape === 'bauble'
      ? buildBauble('#a3152d', 0.95, 'gloss', 1)
      : shape === 'star'
        ? buildStar(1.25)
        : buildFir(16000, 130, 62))
  if (shape === 'fir') object.position.y = -1.15
  if (shape === 'bauble') object.position.y = -0.12
  if (shape === 'star') object.rotation.set(0.1, -0.36, 0.1)
  scene.add(object)
  camera.position.set(0, 0.02, 6.7 / zoom)
  return {
    scene,
    camera,
    key,
    focus: new T.Vector3(0, 0, 0.1),
    resize() {},
    update: (_, t) => clock?.setTime(t.hours, t.minutes, t.seconds),
  }
}

export function setup(s: Shot) {
  shot = s
  const canvas = document.querySelector('canvas')!
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(1)
  renderer.setSize(s.width, s.height)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.NoToneMapping
  world = s.object
    ? still(s.object, s.zoom)
    : createMidnight(renderer, { detail: s.detail, layout: s.layout, fireworks: true })
  world.resize(s.width, s.height, 1)
  const options = { type: T.HalfFloatType, colorSpace: T.LinearSRGBColorSpace }
  pass = new T.WebGLRenderTarget(s.width, s.height, options)
  sum = new T.WebGLRenderTarget(s.width, s.height, { ...options, type: T.FloatType })
  composer = new EffectComposer(renderer, new T.WebGLRenderTarget(s.width, s.height, options))
  composer.addPass(new TexturePass(sum.texture))
  composer.addPass(new UnrealBloomPass(new T.Vector2(s.width, s.height), s.bloom, 0.55, 0.92))
  composer.addPass(new OutputPass())
}

const halton = (i: number, b: number) => {
  let f = 1
  let r = 0
  for (; i > 0; i = Math.floor(i / b)) r += (f /= b) * (i % b)
  return r
}

/** Un fotograma: `passes` muestras repartidas por el diafragma, la luz y el tiempo de obturación. */
export function frame(elapsed: number, time: ClockTime, passes: number, aperture = 0.055, shutter = 1 / 30) {
  const { camera, scene, focus, key } = world
  const light = key.position.clone()
  const offset = { x: camera.view?.offsetX ?? 0, y: camera.view?.offsetY ?? 0 }
  renderer.setRenderTarget(sum)
  renderer.setClearColor(0, 1)
  renderer.clear()
  add.uniforms.weight.value = 1 / passes
  for (let i = 0; i < passes; i++) {
    world.update(elapsed + (i / passes) * shutter, time)
    const depth = camera.position.distanceTo(focus)
    const r = Math.sqrt(halton(i + 1, 2)) * aperture
    const a = halton(i + 1, 3) * Math.PI * 2
    const dx = Math.cos(a) * r
    const dy = Math.sin(a) * r
    camera.translateX(dx)
    camera.translateY(dy)
    // Desplaza el encuadre para que el plano enfocado no se mueva
    const px = shot.height / (2 * Math.tan((camera.fov * Math.PI) / 360)) / depth
    camera.setViewOffset(
      shot.width,
      shot.height,
      offset.x - dx * px + halton(i + 1, 5) - 0.5,
      offset.y + dy * px + halton(i + 1, 7) - 0.5,
      shot.width,
      shot.height,
    )
    key.position
      .copy(light)
      .add(new T.Vector3(halton(i + 1, 11) - 0.5, halton(i + 1, 13) - 0.5, halton(i + 1, 17) - 0.5).multiplyScalar(1.5))
    renderer.setRenderTarget(pass)
    renderer.setClearColor(0, 1)
    renderer.clear()
    renderer.render(scene, camera)
    add.uniforms.map.value = pass.texture
    renderer.autoClear = false
    renderer.setRenderTarget(sum)
    quad.render(renderer)
    renderer.autoClear = true
  }
  key.position.copy(light)
  camera.setViewOffset(shot.width, shot.height, offset.x, offset.y, shot.width, shot.height)
  renderer.setRenderTarget(null)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  composer.render()
  renderer.toneMapping = T.NoToneMapping
}
Object.assign(window, { setup, frame })
