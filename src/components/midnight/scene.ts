// La escena completa. No sabe nada de React: la usan la app y también scripts/render-cover.mjs, que genera la portada.
import * as T from 'three'
import { buildClock } from './clock'
import {
  buildBauble,
  buildFir,
  buildFireworks,
  buildFlakes,
  buildSky,
  buildSnowfield,
  buildStar,
  studioLight,
  type Burst,
} from './world'

/** Duración del ciclo de fuegos y nieve, en segundos. */
export const LOOP = 6
export type ClockTime = { hours: number; minutes: number; seconds: number }
export type Layout = 'card' | 'portrait' | 'cover'
export type MidnightOptions = {
  /** 0 = móvil modesto, 1 = render de estudio. */
  detail: number
  layout: Layout
  fireworks: boolean
}
export type Midnight = {
  scene: T.Scene
  camera: T.PerspectiveCamera
  /** Punto que queda enfocado en los renders con profundidad de campo. */
  focus: T.Vector3
  key: T.DirectionalLight
  resize: (width: number, height: number, pixelRatio: number) => void
  update: (elapsed: number, time: ClockTime) => void
  celebrate: (on: boolean) => void
  dispose: () => void
}

const BURSTS: Burst[] = [
  { at: [-2.5, 3.35, -7.5], start: 0.4, size: 1.7, color: '#ffb84d' },
  { at: [3.5, 3.6, -8], start: 1.4, size: 2, color: '#ff4a3d', tip: '#ffd9a0' },
  { at: [-0.6, 3.9, -9], start: 2.1, size: 2.3, color: '#ffc861' },
  { at: [5.1, 2.3, -8.5], start: 2.5, size: 1.3, color: '#2fe39c', tip: '#eafff4' },
  { at: [-5.4, 3.4, -9], start: 4.7, size: 1.8, color: '#ff8a5c', tip: '#fff0c4' },
]

export function createMidnight(renderer: T.WebGLRenderer, { detail, layout, fireworks }: MidnightOptions): Midnight {
  const scene = new T.Scene()
  const environment = studioLight(renderer)
  scene.environment = environment
  scene.environmentIntensity = 0.95
  scene.fog = new T.FogExp2('#131b3d', 0.045)
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80)
  scene.add(buildSky())

  const key = new T.DirectionalLight('#ffe0b0', 2.6)
  key.position.set(-3.2, 5, 5)
  key.castShadow = true
  key.shadow.mapSize.setScalar(detail > 0.6 ? 4096 : 1024)
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4.5, bottom: -3.5, near: 0.5, far: 18 })
  key.shadow.radius = 5
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.012
  const rim = new T.DirectionalLight('#7fa6ff', 1.5)
  rim.position.set(4, 3, -5)
  scene.add(key, rim, new T.HemisphereLight('#3a4f96', '#2a1a1c', 0.5))

  // El reloj cuelga y se mece despacio alrededor de su cinta
  const clock = buildClock(detail)
  const hanger = new T.Group()
  hanger.position.y = 4.2
  clock.group.position.y = -4.2
  hanger.add(clock.group)
  scene.add(hanger)

  // Bolas y estrellas, a distintas distancias para que haya profundidad
  type Hang = { make: () => T.Object3D; at: [number, number, number]; phase: number }
  const hang: Hang[] = [
    { make: () => buildBauble('#a3152d', 0.36, 'gloss', detail), at: [-1.72, -0.72, 0.55], phase: 0.4 },
    { make: () => buildBauble('#d9a441', 0.26, 'ribbed', detail), at: [1.62, 0.92, -0.5], phase: 1.7 },
    { make: () => buildBauble('#0a7a58', 0.3, 'gloss', detail), at: [1.72, -0.62, 0.35], phase: 2.6 },
    { make: () => buildBauble('#e9d3a6', 0.2, 'satin', detail), at: [-1.5, 0.78, -0.7], phase: 3.1 },
    { make: () => buildBauble('#d9a441', 0.17, 'gloss', detail), at: [-1.18, -1.32, 0.85], phase: 4.4 },
    { make: () => buildStar(0.24), at: [1.26, -1.2, 0.75], phase: 5.2 },
  ]
  const swinging = hang.map(({ make, at, phase }) => {
    const pivot = new T.Group()
    const o = make()
    pivot.position.set(at[0], at[1] + 4, at[2])
    o.position.y = -4
    pivot.add(o)
    scene.add(pivot)
    return { pivot, phase, star: !(o instanceof T.Group) ? o : null }
  })

  const ground = buildSnowfield(34, Math.round(60 + 80 * detail))
  ground.position.set(0, -2.45, -6)
  scene.add(ground)

  // Bosque: los de delante enmarcan y los de atrás se pierden en la niebla
  const needles = Math.round(1700 + 13000 * detail * detail)
  const kinds = [1, 2, 3].map(seed => buildFir(needles, Math.round(46 + 90 * detail), seed * 31))
  const forest: [number, number, number, number, number][] =
    layout === 'portrait'
      ? [
          [-1.95, -2.5, -2.2, 0.98, 0],
          [2.05, -2.5, -2.5, 1.02, 1],
          [-0.75, -2.4, -4.6, 0.8, 2],
          [0.95, -2.4, -5.2, 0.85, 0],
          [-3, -2.45, -5.8, 1.3, 1],
          [3.2, -2.45, -6, 1.3, 2],
          [0.1, -2.4, -7.5, 1, 0],
          [-2, -2.4, -8.5, 1.2, 1],
          [2, -2.4, -8.6, 1.2, 2],
        ]
      : [
          [2.95, -2.5, -2.9, 1.2, 1],
          [-2.7, -2.5, -4.2, 0.92, 0],
          [-4.1, -2.5, -4.8, 1.12, 2],
          [4.5, -2.45, -5, 1.5, 0],
          [-5.7, -2.45, -5.4, 1.02, 1],
          [-1.7, -2.4, -6.4, 0.95, 2],
          [-3.5, -2.4, -7.6, 1.1, 1],
          [-7.2, -2.4, -6.4, 1.35, 0],
          [-5.3, -2.4, -8.6, 1.2, 2],
          [6.6, -2.4, -7.4, 1.7, 1],
          [1.7, -2.4, -7, 1.1, 0],
        ]
  for (const kind of kinds) kind.traverse(o => (o.castShadow &&= detail > 0.6))
  for (const [x, y, z, s, kind] of forest.slice(0, detail > 0.3 ? undefined : 6)) {
    const tree = kinds[kind].clone()
    tree.position.set(x, y, z)
    tree.scale.setScalar(s)
    tree.rotation.y = x * 2.3
    scene.add(tree)
  }

  const show = buildFireworks(BURSTS, Math.round(70 + 190 * detail), Math.round(12 + 26 * detail), LOOP)
  show.visible = fireworks
  // Con menos chispas, cada una brilla más
  ;(show.material as T.ShaderMaterial).uniforms.power.value = 2 - detail
  scene.add(show)
  const snow = buildFlakes(Math.round(150 + 420 * detail), [13, 7.5, 9], LOOP, '#eaf1ff', 0.05, 0.5, 5)
  snow.position.set(0, -2.7, -1.5)
  const dust = buildFlakes(Math.round(60 + 220 * detail), [7, 5.5, 4], LOOP, '#ffd27a', 0.028, 0.5, 9)
  dust.position.set(0, -2.2, 0.4)
  scene.add(snow, dust)

  const focus = new T.Vector3(0, 0.1, 0.1)
  const view = { distance: 7.2, x: 0, y: 0.25, look: new T.Vector3(0, layout === 'cover' ? 0.36 : 0.28, 0) }
  const materials = [show, snow, dust].map(p => p.material as T.ShaderMaterial)

  return {
    scene,
    camera,
    focus,
    key,
    resize(width, height, pixelRatio) {
      camera.aspect = width / height
      // El reloj ocupa siempre lo mismo a lo alto en horizontal, y a lo ancho en vertical
      const wide = camera.aspect > 1
      view.distance =
        layout === 'card' ? 6.3 : layout === 'cover' ? 8.1 : wide ? 7.4 : 6.4 / Math.min(1, camera.aspect * 1.3)
      // En la portada, el reloj se va a la derecha y deja sitio al título
      if (layout === 'cover') camera.setViewOffset(width, height, -width * 0.225, 0, width, height)
      else if (layout === 'card') camera.setViewOffset(width, height, -width * 0.27, 0, width, height)
      camera.updateProjectionMatrix()
      const px = (height * pixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360))
      for (const m of materials) m.uniforms.scale.value = px
    },
    update(elapsed, time) {
      const k = (elapsed / LOOP) * Math.PI * 2
      clock.setTime(time.hours, time.minutes, time.seconds)
      hanger.rotation.z = Math.sin(k) * 0.012
      clock.group.rotation.y = Math.sin(k + 1) * 0.1 - 0.06
      for (const { pivot, phase, star } of swinging) {
        pivot.rotation.z = Math.sin(k + phase) * 0.014
        pivot.rotation.x = Math.cos(k + phase * 2) * 0.008
        if (star) star.rotation.y = Math.sin(k + phase) * 0.55
      }
      for (const m of materials) m.uniforms.time.value = elapsed
      camera.position.set(view.x + Math.sin(k) * 0.16, view.y + Math.cos(k) * 0.06, view.distance)
      camera.lookAt(view.look)
    },
    celebrate(on) {
      show.visible = on
    },
    dispose() {
      environment.dispose()
      scene.traverse(o => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose()
          for (const m of [o.material].flat() as T.MeshStandardMaterial[]) {
            m.map?.dispose()
            m.dispose()
          }
        }
        if (o instanceof T.InstancedMesh) o.dispose()
      })
      key.shadow.map?.dispose()
    },
  }
}
