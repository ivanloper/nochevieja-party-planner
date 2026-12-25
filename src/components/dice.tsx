'use client'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as T from 'three'
import * as C from 'cannon-es'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { diceHit } from '@/lib/sound'
export type DiceHandle = { roll: (face: number, person: number, people: number) => Promise<void> }
const DIR = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
].map(a => new T.Vector3(...a))
/** Valor de cada cara (+x −x +y −y +z −z): las opuestas suman siete, como en un dado de verdad. */
const VALUE = [3, 4, 1, 6, 2, 5]
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
}
function paint(draw: (g: CanvasRenderingContext2D, bump: boolean) => void, color: string) {
  const make = (bump: boolean) => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = bump ? '#fff' : color
    g.fillRect(0, 0, 256, 256)
    draw(g, bump)
    const t = new T.CanvasTexture(c)
    if (!bump) t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: make(false), bumpMap: make(true) }
}
const pips = (n: number) =>
  paint((g, b) => {
    for (const [x, y] of PIPS[n]) {
      const X = 128 + x * 58,
        Y = 128 + y * 58,
        R = n === 1 ? 34 : 24,
        s = g.createRadialGradient(X, Y, R * 0.3, X, Y, R)
      if (b) {
        s.addColorStop(0, '#000')
        s.addColorStop(0.8, '#333')
        s.addColorStop(1, '#fff')
      } else {
        s.addColorStop(0, '#fffdf6')
        s.addColorStop(1, '#efe4cf')
      }
      g.fillStyle = s
      g.beginPath()
      g.arc(X, Y, R, 0, 7)
      g.fill()
    }
  }, '#8c1b2e')
const number = (n: number) =>
  paint((g, b) => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `800 ${n > 9 ? 128 : 160}px ${getComputedStyle(document.body).fontFamily}`
    g.fillStyle = b ? '#000' : '#5a0a1b'
    g.fillText(String(n), 128, 138)
    if (n === 6 || n === 9) g.fillRect(92, 208, 72, 10)
  }, '#e3b860')
/** Los 24 giros que dejan un cubo en su sitio. */
const TURNS = (() => {
  const l: T.Quaternion[] = []
  for (const y of DIR)
    for (const x of DIR)
      if (Math.abs(x.dot(y)) < 0.1)
        l.push(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))))
  return l
})()
type Frame = { p: C.Vec3; q: C.Quaternion }[]
/** Simula la tirada entera antes de enseñarla; así se sabe qué cara queda arriba sin trucar el movimiento. */
function simulate(): { frames: Frame[]; hits: [number, number][] } {
  const w = new C.World({ gravity: new C.Vec3(0, -30, 0) }),
    felt = new C.Material(),
    ivory = new C.Material(),
    hits: [number, number][] = []
  w.allowSleep = true
  w.defaultContactMaterial.friction = 0.3
  w.addContactMaterial(new C.ContactMaterial(felt, ivory, { friction: 0.28, restitution: 0.38 }))
  w.addContactMaterial(new C.ContactMaterial(ivory, ivory, { friction: 0.1, restitution: 0.5 }))
  const plane = (x: number, z: number, rx: number, ry: number) => {
    const b = new C.Body({ mass: 0, material: felt, shape: new C.Plane() })
    b.position.set(x, 0, z)
    b.quaternion.setFromEuler(rx, ry, 0)
    w.addBody(b)
  }
  plane(0, 0, -Math.PI / 2, 0)
  plane(-3.1, 0, 0, Math.PI / 2)
  plane(3.1, 0, 0, -Math.PI / 2)
  plane(0, -2.5, 0, 0)
  plane(0, 2.5, 0, Math.PI)
  const R = Math.random,
    bodies = [-1, 1].map(s => {
      const b = new C.Body({
        mass: 1,
        material: ivory,
        shape: new C.Box(new C.Vec3(0.62, 0.62, 0.62)),
        sleepSpeedLimit: 0.12,
        sleepTimeLimit: 0.25,
        linearDamping: 0.08,
        angularDamping: 0.1,
      })
      b.position.set(s * 0.95 + (R() - 0.5) * 0.4, 5.5 + R() * 1.4, 1.2 + R() * 0.5)
      b.quaternion.setFromEuler(R() * 6.28, R() * 6.28, R() * 6.28)
      b.velocity.set(-s * (1 + R() * 3), -5, -5 - R() * 4)
      b.angularVelocity.set(-9 - R() * 10, (R() - 0.5) * 16, (R() - 0.5) * 20)
      w.addBody(b)
      return b
    })
  const frames: Frame[] = []
  let step = 0
  bodies.forEach(b =>
    b.addEventListener('collide', (e: { contact: C.ContactEquation }) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal())
      if (v > 1.2) hits.push([step, Math.min(1, v / 14)])
    }),
  )
  for (; step < 420; step++) {
    w.step(1 / 60)
    frames.push(bodies.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() })))
    if (step > 50 && bodies.every(b => b.sleepState === C.Body.SLEEPING)) break
  }
  return { frames, hits }
}
const flat = (f: Frame) =>
  f.every(
    ({ p, q }) => p.y < 0.7 && DIR.some(d => d.clone().applyQuaternion(new T.Quaternion(q.x, q.y, q.z, q.w)).y > 0.995),
  )
export const Dice = forwardRef<DiceHandle, { className?: string }>(function Dice({ className = '' }, ref) {
  const box = useRef<HTMLDivElement>(null),
    api = useRef<DiceHandle['roll'] | null>(null),
    [flatMode, setFlat] = useState(false)
  useImperativeHandle(ref, () => ({ roll: (...a) => api.current?.(...a) ?? Promise.resolve() }), [])
  useEffect(() => {
    const el = box.current!
    let gl: T.WebGLRenderer
    try {
      gl = new T.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setFlat(true)
      return
    }
    gl.setPixelRatio(Math.min(2, devicePixelRatio))
    gl.shadowMap.enabled = true
    gl.shadowMap.type = T.PCFShadowMap
    gl.toneMapping = T.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.1
    gl.domElement.setAttribute('aria-hidden', 'true')
    gl.domElement.style.cssText = 'display:block;width:100%;height:100%'
    el.append(gl.domElement)
    const S = new T.Scene(),
      cam = new T.PerspectiveCamera(34, 1, 0.1, 60),
      pm = new T.PMREMGenerator(gl),
      env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    S.environment = env
    S.environmentIntensity = 0.6
    const sun = new T.DirectionalLight('#ffe9c4', 2.6)
    sun.position.set(-4, 9, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.radius = 6
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 })
    S.add(sun)
    const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.42 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    S.add(floor)
    const geo = new RoundedBoxGeometry(1.24, 1.24, 1.24, 6, 0.17),
      mats = (o: object) =>
        Array.from(
          { length: 6 },
          () =>
            new T.MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12, bumpScale: 3, ...o }),
        )
    const red = VALUE.map(pips),
      cache = new Map<number, ReturnType<typeof number>>(),
      num = (n: number) => {
        if (!cache.has(n)) cache.set(n, number(n))
        return cache.get(n)!
      }
    const rm = mats({}),
      gm = mats({ metalness: 0.55, roughness: 0.3 })
    rm.forEach((m, i) => Object.assign(m, red[i]))
    const dice = [rm, gm].map((m, i) => {
      const g = new T.Group(),
        x = new T.Mesh(geo, m)
      x.castShadow = true
      g.add(x)
      g.position.set(i ? 1.05 : -1.05, 0.62, 0.1)
      g.rotation.set(0, i ? -0.35 : 0.4, 0)
      S.add(g)
      return { g, x }
    })
    const gold = (top: number, up: number, people: number) => {
      const others = Array.from({ length: people }, (_, i) => i + 1).filter(n => n !== top)
      let k = 0
      gm.forEach((m, i) => {
        const t = num(i === up || !others.length ? top : others[k++ % others.length])
        m.map = t.map
        m.bumpMap = t.bumpMap
        m.needsUpdate = true
      })
    }
    gold(1, 2, 6)
    const size = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      gl.setSize(w, h, false)
      cam.aspect = w / h
      const k = Math.max(1, 1.25 / cam.aspect)
      cam.position.set(0, 9.6 * k, 5.4 * k)
      cam.lookAt(0, 0.2, 0)
      cam.updateProjectionMatrix()
      gl.render(S, cam)
    }
    const ro = new ResizeObserver(size)
    ro.observe(el)
    size()
    let raf = 0,
      dead = false,
      finish: (() => void) | null = null
    api.current = (face, person, people) =>
      new Promise<void>(res => {
        cancelAnimationFrame(raf)
        finish?.()
        finish = res
        let sim = simulate()
        for (let i = 0; i < 12 && !flat(sim.frames.at(-1)!); i++) sim = simulate()
        const last = sim.frames.at(-1)!,
          up = last.map(({ q }) => {
            const Q = new T.Quaternion(q.x, q.y, q.z, q.w)
            return DIR.reduce(
              (b, d, i) => (d.clone().applyQuaternion(Q).y > DIR[b].clone().applyQuaternion(Q).y ? i : b),
              0,
            )
          })
        const want = DIR[VALUE.indexOf(face)]
        dice[0].x.quaternion.copy(
          TURNS.filter(t => want.clone().applyQuaternion(t).dot(DIR[up[0]]) > 0.9)[Math.floor(Math.random() * 4)],
        )
        dice[1].x.quaternion.identity()
        gold(person, up[1], people)
        // El número dorado se gira para que se lea de frente
        const Q1 = new T.Quaternion(last[1].q.x, last[1].q.y, last[1].q.z, last[1].q.w)
        let best = -2,
          bt = TURNS[0]
        const topUV = [
          [0, 1, 0],
          [0, 1, 0],
          [0, 0, -1],
          [0, 0, 1],
          [0, 1, 0],
          [0, 1, 0],
        ].map(a => new T.Vector3(...a))
        for (const t of TURNS) {
          if (DIR[up[1]].clone().applyQuaternion(t).dot(DIR[up[1]]) < 0.9) continue
          const z = -topUV[up[1]].clone().applyQuaternion(t).applyQuaternion(Q1).z
          if (z > best) {
            best = z
            bt = t
          }
        }
        dice[1].x.quaternion.copy(bt)
        const pose = (f: Frame) =>
          f.forEach(({ p, q }, i) => {
            dice[i].g.position.set(p.x, p.y, p.z)
            dice[i].g.quaternion.set(q.x, q.y, q.z, q.w)
          })
        const end = () => {
          pose(last)
          gl.render(S, cam)
          finish = null
          res()
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
          end()
          return
        }
        const t0 = performance.now()
        let h = 0
        const loop = (t: number) => {
          if (dead) return
          const n = Math.floor(((t - t0) / 1000) * 60)
          while (h < sim.hits.length && sim.hits[h][0] <= n) diceHit(sim.hits[h++][1])
          if (n >= sim.frames.length) {
            navigator.vibrate?.(30)
            end()
            return
          }
          pose(sim.frames[Math.max(0, n)])
          gl.render(S, cam)
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
        setTimeout(() => {
          if (finish === res) {
            cancelAnimationFrame(raf)
            end()
          }
        }, 9000)
      })
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      api.current = null
      finish?.()
      ;[...red, ...cache.values()].forEach(t => {
        t.map.dispose()
        t.bumpMap.dispose()
      })
      geo.dispose()
      env.dispose()
      pm.dispose()
      gl.dispose()
      gl.domElement.remove()
    }
  }, [])
  return (
    <div ref={box} className={className}>
      {flatMode && (
        <p className="grid h-full place-items-center px-6 text-center text-white">
          Este navegador no puede mostrar los dados en 3D, pero la tirada funciona igual.
        </p>
      )}
    </div>
  )
})
