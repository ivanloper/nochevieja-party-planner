// El reloj: una bola de Navidad con forma de reloj de bolsillo. Toda la geometría se calcula aquí, sin modelos externos.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const PALETTE = {
  navy: '#10152d',
  night: '#080d1c',
  emerald: '#087c59',
  red: '#b5283d',
  gold: '#d9b66f',
  ivory: '#fff8ec',
}

const TAU = Math.PI * 2
type Point = [number, number]
const polygon = (points: Point[]) => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))

/** Números romanos trazo a trazo, de un alto de 1. Con «IIII», como en los relojes de torre. */
const GLYPHS: Record<string, { width: number; strokes: Point[][] }> = {
  I: {
    width: 0.34,
    strokes: [
      [
        [0, 0],
        [0.34, 0],
        [0.34, 0.05],
        [0.25, 0.09],
        [0.25, 0.91],
        [0.34, 0.95],
        [0.34, 1],
        [0, 1],
        [0, 0.95],
        [0.09, 0.91],
        [0.09, 0.09],
        [0, 0.05],
      ],
    ],
  },
  V: {
    width: 0.82,
    strokes: [
      [
        [0.05, 0.96],
        [0.25, 0.96],
        [0.49, 0],
        [0.39, 0],
      ],
      [
        [0.66, 0.96],
        [0.73, 0.96],
        [0.49, 0],
        [0.42, 0],
      ],
      [
        [-0.02, 0.94],
        [0.34, 0.94],
        [0.34, 1],
        [-0.02, 1],
      ],
      [
        [0.56, 0.94],
        [0.84, 0.94],
        [0.84, 1],
        [0.56, 1],
      ],
    ],
  },
  X: {
    width: 0.84,
    strokes: [
      [
        [0.06, 0.97],
        [0.26, 0.97],
        [0.78, 0.03],
        [0.58, 0.03],
      ],
      [
        [0.1, 0.03],
        [0.17, 0.03],
        [0.73, 0.97],
        [0.66, 0.97],
      ],
      [
        [0, 0.94],
        [0.34, 0.94],
        [0.34, 1],
        [0, 1],
      ],
      [
        [0.55, 0.94],
        [0.84, 0.94],
        [0.84, 1],
        [0.55, 1],
      ],
      [
        [0, 0],
        [0.29, 0],
        [0.29, 0.06],
        [0, 0.06],
      ],
      [
        [0.5, 0],
        [0.86, 0],
        [0.86, 0.06],
        [0.5, 0.06],
      ],
    ],
  },
}
const HOURS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

function numerals(radius: number, height: number) {
  const parts: T.BufferGeometry[] = []
  HOURS.forEach((text, hour) => {
    const gap = 0.07
    const total = [...text].reduce((w, c) => w + GLYPHS[c].width + gap, -gap)
    let x = -total / 2
    for (const c of text) {
      for (const stroke of GLYPHS[c].strokes) {
        const g = new T.ExtrudeGeometry(polygon(stroke), {
          depth: 0.1,
          bevelThickness: 0.03,
          bevelSize: 0.012,
          bevelSegments: 2,
        })
        g.translate(x, -0.5, 0)
        g.scale(height * 0.92, height, height)
        g.translate(0, radius, 0)
        g.rotateZ((-hour / 12) * TAU)
        parts.push(g)
      }
      x += GLYPHS[c].width + gap
    }
  })
  return mergeGeometries(parts)
}

/** La esfera: esmalte marfil con un grabado muy fino de rayos. */
function dialTexture(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const m = size / 2
  const base = g.createRadialGradient(m, m * 0.86, 0, m, m, m)
  base.addColorStop(0, '#fffaf0')
  base.addColorStop(0.62, '#fbf1de')
  base.addColorStop(1, '#e6d3b1')
  g.fillStyle = base
  g.fillRect(0, 0, size, size)
  g.translate(m, m)
  g.strokeStyle = 'rgb(168 124 52 / .2)'
  g.lineWidth = size / 1400
  for (let i = 0; i < 72; i++) {
    g.save()
    g.rotate((i / 72) * TAU)
    g.beginPath()
    for (let r = 0; r <= 60; r++) {
      const d = (r / 60) * m * 0.42
      g.lineTo(d, Math.sin((r / 60) * Math.PI * 3) * size * 0.008)
    }
    g.stroke()
    g.restore()
  }
  const ring = (r: number, w: number, color: string) => {
    g.strokeStyle = color
    g.lineWidth = size * w
    g.beginPath()
    g.arc(0, 0, m * r, 0, TAU)
    g.stroke()
  }
  ring(0.43, 0.0022, 'rgb(150 104 36 / .75)')
  ring(0.45, 0.0011, 'rgb(150 104 36 / .55)')
  ring(0.855, 0.0014, 'rgb(16 21 45 / .75)')
  ring(0.915, 0.0014, 'rgb(16 21 45 / .75)')
  g.fillStyle = '#10152d'
  for (let i = 0; i < 60; i++) {
    g.save()
    g.rotate((i / 60) * TAU)
    const w = i % 5 ? size * 0.0022 : size * 0.0055
    g.fillRect(-w / 2, -m * 0.915, w, m * 0.06)
    g.restore()
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Una aguja a partir de su mitad izquierda; la derecha es su reflejo. */
function hand(
  half: (s: T.Shape, side: 1 | -1) => void,
  tip: number,
  tail: number,
  width: number,
  hole?: [number, number, number],
) {
  const left = new T.Shape()
  left.moveTo(0, -tail)
  left.lineTo(-width, -tail)
  half(left, -1)
  left.lineTo(0, tip)
  const points = left.getPoints(18)
  const all = [
    ...points,
    ...points
      .slice(1, -1)
      .reverse()
      .map(p => new T.Vector2(-p.x, p.y)),
  ]
  const shape = new T.Shape(all)
  if (hole) {
    const h = new T.Path()
    h.absellipse(0, hole[0], hole[1], hole[2], 0, TAU, true)
    shape.holes.push(h)
  }
  return new T.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 18,
  })
}

/** Cinta de raso: una banda que recorre una curva mirando siempre hacia `side`. */
export function ribbon(
  points: [number, number, number][],
  width: number,
  side = new T.Vector3(0, 0, 1),
  segments = 60,
) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const across = 6
  for (let i = 0; i <= segments; i++) {
    const p = curve.getPoint(i / segments)
    const tangent = curve.getTangent(i / segments)
    const s = side.clone().addScaledVector(tangent, -side.dot(tangent)).normalize()
    const n = new T.Vector3().crossVectors(tangent, s)
    for (let j = 0; j <= across; j++) {
      const v = j / across - 0.5
      const q = p
        .clone()
        .addScaledVector(s, v * width)
        .addScaledVector(n, (v * v - 0.12) * width * 0.32)
      position.push(q.x, q.y, q.z)
      uv.push(i / segments, j / across)
      if (i < segments && j < across) {
        const a = i * (across + 1) + j
        index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Raso rojo con un hilo dorado en cada borde. */
function silkTexture() {
  const c = document.createElement('canvas')
  c.width = 8
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#ad1731'
  g.fillRect(0, 0, 8, 256)
  g.fillStyle = '#8e1026'
  for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 8, 1)
  g.fillStyle = '#e9bd68'
  g.fillRect(0, 14, 8, 9)
  g.fillRect(0, 233, 8, 9)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = T.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Un perfil que gira alrededor del eje que mira a cámara. */
const turned = (profile: Point[], segments: number, smooth = 0) => {
  const v = profile.map(([r, y]) => new T.Vector2(r, y))
  const g = new T.LatheGeometry(smooth ? new T.SplineCurve(v).getPoints(smooth) : v, segments)
  g.rotateX(Math.PI / 2)
  return g
}

export type Clock = { group: T.Group; setTime: (hours: number, minutes: number, seconds: number) => void }

export function buildClock(detail: number): Clock {
  const group = new T.Group()
  const segments = Math.round(64 + 128 * detail)
  const gold = new T.MeshPhysicalMaterial({
    color: '#e3b04f',
    metalness: 1,
    roughness: 0.17,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
  })
  const satin = new T.MeshPhysicalMaterial({ color: '#c99a45', metalness: 1, roughness: 0.38 })
  const steel = new T.MeshPhysicalMaterial({
    color: '#131b46',
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
  })
  const put = (g: T.BufferGeometry, m: T.Material, parent: T.Object3D = group, shadow = true) => {
    const mesh = new T.Mesh(g, m)
    mesh.castShadow = mesh.receiveShadow = shadow
    parent.add(mesh)
    return mesh
  }

  // Caja: bisel pulido, canal satinado y canto acordonado
  put(
    turned(
      [
        [0.985, 0.02],
        [0.99, 0.1],
        [1.01, 0.155],
        [1.05, 0.185],
        [1.1, 0.19],
        [1.15, 0.165],
        [1.185, 0.11],
        [1.195, 0.04],
        [1.19, -0.03],
      ],
      segments,
      80,
    ),
    gold,
  )
  put(
    turned(
      [
        [0.9, -0.005],
        [0.915, 0.06],
        [0.95, 0.09],
        [0.985, 0.1],
        [1, 0.1],
      ],
      segments,
      36,
    ),
    satin,
  )
  put(
    turned(
      [
        [1.185, -0.03],
        [1.17, -0.12],
        [1.08, -0.2],
        [0.8, -0.26],
        [0.001, -0.28],
      ],
      segments,
      50,
    ),
    gold,
  )
  put(new T.TorusGeometry(0.905, 0.012, 12, segments).translate(0, 0, 0.055), gold)
  const flutes = Math.round(60 + 84 * detail)
  const cord = new T.InstancedMesh(new T.CapsuleGeometry(0.018, 0.085, 4, 8).rotateX(Math.PI / 2), gold, flutes)
  const m = new T.Matrix4()
  for (let i = 0; i < flutes; i++) {
    const a = (i / flutes) * TAU
    cord.setMatrixAt(i, m.makeTranslation(Math.cos(a) * 1.195, Math.sin(a) * 1.195, 0.035))
  }
  cord.castShadow = true
  group.add(cord)

  // Esfera, números aplicados y puntos de los minutos
  const dial = new T.MeshPhysicalMaterial({
    map: dialTexture(detail > 0.6 ? 2048 : 1024),
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  })
  put(new T.CircleGeometry(0.915, segments), dial)
  put(numerals(0.655, 0.185), new T.MeshPhysicalMaterial({ color: '#b98430', metalness: 1, roughness: 0.24 }))
  const pips = new T.InstancedMesh(new T.SphereGeometry(0.016, 14, 10), gold, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    pips.setMatrixAt(i, m.makeTranslation(Math.sin(a) * 0.807, Math.cos(a) * 0.807, 0.008))
  }
  pips.castShadow = true
  group.add(pips)

  // Agujas de acero pavonado, y el segundero en rojo
  const hour = put(
    hand(
      s => {
        s.lineTo(-0.013, 0.16)
        s.bezierCurveTo(-0.03, 0.18, -0.1, 0.22, -0.085, 0.29)
        s.bezierCurveTo(-0.07, 0.34, -0.025, 0.34, -0.012, 0.4)
      },
      0.49,
      0.12,
      0.011,
      [0.268, 0.036, 0.042],
    ),
    steel,
  )
  const minute = put(
    hand(
      s => {
        s.lineTo(-0.011, 0.38)
        s.bezierCurveTo(-0.02, 0.4, -0.055, 0.43, -0.046, 0.48)
        s.bezierCurveTo(-0.036, 0.53, -0.013, 0.53, -0.009, 0.6)
      },
      0.77,
      0.15,
      0.009,
      [0.468, 0.017, 0.026],
    ),
    steel,
  )
  const second = put(
    mergeGeometries([
      new T.CylinderGeometry(0.003, 0.0055, 1.02, 8).translate(0, 0.3, 0),
      new T.TorusGeometry(0.028, 0.0065, 8, 24).translate(0, -0.2, 0),
    ]),
    new T.MeshPhysicalMaterial({ color: PALETTE.red, metalness: 0.4, roughness: 0.3, clearcoat: 1 }),
  )
  hour.position.z = 0.04
  minute.position.z = 0.068
  second.position.z = 0.1
  put(
    turned(
      [
        [0.001, 0.055],
        [0.022, 0.05],
        [0.04, 0.03],
        [0.046, 0],
      ],
      40,
      20,
    ),
    gold,
  ).position.z = 0.085

  // Cristal abombado: casi invisible, solo se ve por sus reflejos
  const glass = new T.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.07,
    roughness: 0.02,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    depthWrite: false,
  })
  const dome = put(
    turned(
      [
        [0.001, 0.25],
        [0.3, 0.238],
        [0.6, 0.195],
        [0.82, 0.13],
        [0.97, 0.075],
      ],
      segments,
      40,
    ),
    glass,
    group,
    false,
  )
  dome.renderOrder = 5

  // Corona estriada y anilla, como el capuchón de una bola de Navidad
  const flute = Math.round(24 + 12 * detail)
  const crown = new T.CylinderGeometry(0.115, 0.13, 0.17, flute * 6, 6)
  const at = crown.attributes.position as T.BufferAttribute
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i))
    const r = Math.hypot(at.getX(i), at.getZ(i))
    if (r > 0.05) {
      const k = 1 + 0.045 * Math.cos(a * flute)
      at.setX(i, at.getX(i) * k)
      at.setZ(i, at.getZ(i) * k)
    }
  }
  crown.computeVertexNormals()
  put(new T.CylinderGeometry(0.085, 0.13, 0.12, 48).translate(0, 1.23, 0), satin)
  put(crown.translate(0, 1.36, 0), gold)
  put(new T.SphereGeometry(0.105, 48, 20, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 1.445, 0), gold)
  put(new T.TorusGeometry(0.15, 0.021, 20, 72).translate(0, 1.63, 0), gold)

  // Lazo de raso
  const silk = new T.MeshPhysicalMaterial({
    map: silkTexture(),
    roughness: 0.4,
    sheen: 1,
    sheenColor: new T.Color('#ff8a8f'),
    sheenRoughness: 0.35,
    side: T.DoubleSide,
  })
  const knot: [number, number, number] = [0, 1.86, 0.05]
  put(
    ribbon(
      [
        [0, 5.2, 0],
        [0, 3.6, 0.01],
        [0, 1.9, 0],
      ],
      0.17,
      new T.Vector3(1, 0, 0),
      8,
    ),
    silk,
  )
  for (const s of [-1, 1]) {
    put(
      ribbon(
        [
          knot,
          [s * 0.22, 2.02, 0.12],
          [s * 0.52, 2.2, 0.1],
          [s * 0.72, 2.06, 0.02],
          [s * 0.6, 1.84, -0.06],
          [s * 0.28, 1.8, -0.02],
          knot,
        ],
        0.2,
        new T.Vector3(0, 0.25, 1),
        70,
      ),
      silk,
    )
    put(
      ribbon(
        [knot, [s * 0.14, 1.7, 0.16], [s * 0.3, 1.46, 0.24], [s * 0.36, 1.2, 0.27], [s * 0.5, 0.98, 0.3]],
        0.17,
        new T.Vector3(s * 0.9, 0.35, 0.25),
        50,
      ),
      silk,
    )
  }
  const red = new T.MeshPhysicalMaterial({
    color: '#a3152d',
    roughness: 0.4,
    sheen: 1,
    sheenColor: new T.Color('#ff8a8f'),
    sheenRoughness: 0.35,
  })
  put(
    new T.SphereGeometry(0.095, 32, 24)
      .scale(1, 0.92, 0.85)
      .translate(...knot)
      .translate(0, 0, 0.05),
    red,
  )

  return {
    group,
    setTime(h, mi, s) {
      hour.rotation.z = -((h % 12) / 12 + mi / 720 + s / 43200) * TAU
      minute.rotation.z = -(mi / 60 + s / 3600) * TAU
      second.rotation.z = -(s / 60) * TAU
    },
  }
}
