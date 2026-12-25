// Lo que rodea al reloj: luz de estudio, abetos nevados, bolas, cielo, fuegos artificiales y nieve.
import * as T from 'three'
import { PALETTE } from './clock'

const TAU = Math.PI * 2
/** Azar repetible: la escena sale igual en todos los móviles y en todas las portadas. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Reflejos: un plató oscuro con ventanas de luz cálida, una fría de contra y bombillas. Sin archivos HDR. */
export function studioLight(renderer: T.WebGLRenderer) {
  const s = new T.Scene()
  s.background = new T.Color('#060913')
  const lamp = (color: string, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }),
    )
    m.position.set(...at)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  lamp('#ffe3b5', 9, 5, 2.2, [-4.5, 5.5, 4.5])
  lamp('#ffd9a0', 5, 1.1, 6, [6, 1.2, 3.4])
  lamp('#fff2dc', 6, 3.4, 0.5, [1.5, 2.2, 7])
  lamp('#ffe9c4', 5, 7, 1.1, [0.5, 7, 2.2])
  lamp('#8fb4ff', 3.2, 6, 3, [3, 5, -6])
  lamp('#ff6a4d', 2, 3, 2, [-7, -1.5, 1])
  lamp('#ffb65c', 1.1, 12, 3, [0, -6, 2])
  const bulb = new T.SphereGeometry(0.1, 8, 6)
  const random = seeded(7)
  for (let i = 0; i < 46; i++) {
    const m = new T.Mesh(
      bulb,
      new T.MeshBasicMaterial({ color: new T.Color(i % 5 ? '#ffc46b' : '#ff7a5a').multiplyScalar(14) }),
    )
    const a = random() * TAU
    m.position.set(Math.cos(a) * 6, random() * 6 - 2.4, Math.sin(a) * 6)
    s.add(m)
  }
  const pmrem = new T.PMREMGenerator(renderer)
  const map = pmrem.fromScene(s, 0.012).texture
  pmrem.dispose()
  s.traverse(o => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose()
      ;(o.material as T.Material).dispose()
    }
  })
  return map
}

/** Un abeto: miles de agujas repartidas en pisos, con nieve donde caería de verdad y sus luces. */
export function buildFir(needles: number, lights: number, seed: number, snow = 0.55) {
  const random = seeded(seed)
  const group = new T.Group()
  const tiers = 11
  const needle = new T.ConeGeometry(0.0115, 0.2, 4, 1).translate(0, 0.1, 0)
  const mesh = new T.InstancedMesh(needle, new T.MeshStandardMaterial({ roughness: 0.78 }), needles)
  const up = new T.Vector3(0, 1, 0)
  const at = new T.Vector3()
  const dir = new T.Vector3()
  const q = new T.Quaternion()
  const size = new T.Vector3()
  const m = new T.Matrix4()
  const color = new T.Color()
  const dark = new T.Color('#0a3a2b')
  const light = new T.Color('#1d7a55')
  const white = new T.Color('#eef4ff')
  /** Radio del árbol a una altura (0 abajo, 1 arriba): cada piso se abre hacia abajo. */
  const outline = (h: number) => {
    const tier = (h * tiers) % 1
    return Math.max(0.012, 0.78 * Math.pow(1 - h, 0.92) * (1 - 0.36 * tier))
  }
  for (let i = 0; i < needles; i++) {
    const h = 1 - Math.sqrt(random())
    // Las agujas se juntan en ramas, no van sueltas
    const tier = Math.floor(h * tiers)
    const branches = Math.max(5, Math.round(17 * (1 - h)))
    const a = ((Math.floor(random() * branches) + 0.35 * (random() + random() - 1)) / branches) * TAU + tier * 1.7
    const depth = Math.sqrt(random())
    const r = outline(h) * (0.25 + 0.75 * depth)
    at.set(Math.cos(a) * r, h * 2.35 - r * 0.2, Math.sin(a) * r)
    dir
      .set(
        Math.cos(a) + (random() - 0.5) * 1.25,
        -0.12 + (random() - 0.35) * 0.9,
        Math.sin(a) + (random() - 0.5) * 1.25,
      )
      .normalize()
    q.setFromUnitVectors(up, dir)
    const s = 0.55 + random() * 0.65
    size.set(s, s * (0.65 + 0.55 * (1 - h)), s)
    mesh.setMatrixAt(i, m.compose(at, q, size))
    color.lerpColors(dark, light, depth * (0.35 + random() * 0.65))
    const lying = ((h * tiers) % 1) * 0.35 + depth * 0.6 + (random() - 0.5) * 0.5
    if (lying > 1.08 - snow * 0.62) color.lerp(white, 0.62 + random() * 0.38)
    mesh.setColorAt(i, color)
  }
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  const core = new T.Mesh(
    new T.ConeGeometry(0.44, 2.2, 14).translate(0, 1.02, 0),
    new T.MeshStandardMaterial({ color: '#04150f', roughness: 1 }),
  )
  const trunk = new T.Mesh(
    new T.CylinderGeometry(0.06, 0.08, 0.4, 10).translate(0, -0.2, 0),
    new T.MeshStandardMaterial({ color: '#2a1a12', roughness: 1 }),
  )
  group.add(core, trunk)
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.0135, 8, 6), new T.MeshBasicMaterial(), lights)
  for (let i = 0; i < lights; i++) {
    const h = 0.03 + 0.92 * (1 - Math.sqrt(random()))
    const a = i * 2.39996
    const r = outline(h) * 1.03 + 0.05
    bulbs.setMatrixAt(i, m.makeTranslation(Math.cos(a) * r, h * 2.35 - r * 0.18, Math.sin(a) * r))
    bulbs.setColorAt(i, color.set('#ffc766').multiplyScalar(5 + random() * 6))
  }
  group.add(bulbs)
  return group
}

type Finish = 'gloss' | 'satin' | 'ribbed'
export function buildBauble(color: string, radius: number, finish: Finish, detail: number) {
  const g = new T.Group()
  const n = Math.round(32 + 64 * detail)
  const body = new T.SphereGeometry(radius, n, n / 2)
  if (finish === 'ribbed') {
    const p = body.attributes.position as T.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const k =
        1 +
        0.035 *
          Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 16) *
          Math.sin(Math.acos(T.MathUtils.clamp(p.getY(i) / radius, -1, 1)))
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
    }
    body.computeVertexNormals()
  }
  const ball = new T.Mesh(
    body,
    new T.MeshPhysicalMaterial({
      color,
      metalness: 0.92,
      roughness: finish === 'satin' ? 0.42 : 0.12,
      clearcoat: finish === 'satin' ? 0 : 1,
      clearcoatRoughness: 0.04,
    }),
  )
  const gold = new T.MeshPhysicalMaterial({ color: '#dba94a', metalness: 1, roughness: 0.25 })
  const cap = new T.Mesh(
    new T.CylinderGeometry(radius * 0.2, radius * 0.22, radius * 0.2, 28).translate(0, radius * 1.06, 0),
    gold,
  )
  const loop = new T.Mesh(new T.TorusGeometry(radius * 0.1, radius * 0.018, 8, 24).translate(0, radius * 1.24, 0), gold)
  const thread = new T.Mesh(new T.CylinderGeometry(0.0035, 0.0035, 6, 6).translate(0, radius * 1.32 + 3, 0), gold)
  ball.castShadow = ball.receiveShadow = cap.castShadow = true
  g.add(ball, cap, loop, thread)
  return g
}

/** Estrella de cinco puntas facetada, como las de latón repujado. */
export function buildStar(radius: number, color = '#e0ae50') {
  const p: number[] = []
  const ring = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? radius * 0.42 : radius
    const a = (i / 10) * TAU + Math.PI / 2
    return [Math.cos(a) * r, Math.sin(a) * r, 0]
  })
  for (let i = 0; i < 10; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % 10]
    p.push(0, 0, radius * 0.24, ...a, ...b, 0, 0, -radius * 0.24, ...b, ...a)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.2 }))
  m.castShadow = true
  return m
}

/** Nieve en el suelo: lomas suaves con algo de brillo. */
export function buildSnowfield(size: number, segments: number) {
  const g = new T.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2)
  const p = g.attributes.position as T.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    p.setY(i, Math.sin(x * 0.7 + 1) * 0.16 + Math.sin(z * 0.9 + x * 0.3) * 0.13 + Math.sin(x * 2.1 + z * 1.6) * 0.035)
  }
  g.computeVertexNormals()
  const m = new T.Mesh(
    g,
    new T.MeshPhysicalMaterial({
      color: '#cfdcf6',
      roughness: 0.72,
      sheen: 1,
      sheenColor: new T.Color('#9fbcff'),
      sheenRoughness: 0.5,
    }),
  )
  m.receiveShadow = true
  return m
}

/** Cielo: degradado de azul noche con resplandor cálido en el horizonte y estrellas. */
export function buildSky() {
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new T.Color(PALETTE.night) },
      mid: { value: new T.Color('#18265c') },
      glow: { value: new T.Color('#ffb070') },
    },
    vertexShader:
      'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform vec3 top, mid, glow; varying vec3 d;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(d);
        float h = n.y;
        vec3 c = mix(mid, top, smoothstep(-.12, .42, h));
        c += glow * .13 * exp(-pow(max(h + .1, 0.) * 8.5, 1.4)) * (.6 + .4 * smoothstep(-.4, .5, n.x));
        vec3 g = floor(n * 190.);
        float s = step(.9972, hash(g)) * smoothstep(.02, .4, h);
        vec3 f = fract(n * 190.) - .5;
        c += vec3(.95, .93, 1.) * s * smoothstep(.42, .0, length(f)) * (.35 + hash(g + 3.) * .9);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new T.Mesh(new T.SphereGeometry(40, 48, 32), m)
  sky.renderOrder = -10
  return sky
}

export type Burst = { at: [number, number, number]; start: number; size: number; color: string; tip?: string }
/**
 * Fuegos artificiales. Cada chispa y su estela se calculan en la tarjeta gráfica a partir del tiempo:
 * no hay nada que simular en cada fotograma. `loop` es la duración del ciclo.
 */
export function buildFireworks(bursts: Burst[], rays: number, trail: number, loop: number) {
  const random = seeded(2027)
  const n = bursts.length * rays * trail
  const origin = new Float32Array(n * 3)
  const dir = new Float32Array(n * 3)
  const info = new Float32Array(n * 4)
  const color = new Float32Array(n * 3)
  const c = new T.Color()
  let i = 0
  for (const b of bursts) {
    for (let r = 0; r < rays; r++) {
      const z = random() * 2 - 1
      const a = random() * TAU
      const k = Math.sqrt(1 - z * z)
      const speed = b.size * (0.8 + random() * 0.28)
      const life = 0.8 + random() * 0.4
      const spark = random()
      c.set(spark < 0.72 ? b.color : (b.tip ?? '#fff0c4'))
      for (let j = 0; j < trail; j++, i++) {
        origin.set(b.at, i * 3)
        dir.set([Math.cos(a) * k * speed, Math.sin(a) * k * speed, z * speed], i * 3)
        info.set([b.start, j / trail, life, random()], i * 4)
        color.set([c.r, c.g, c.b], i * 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(origin, 3))
  g.setAttribute('dir', new T.BufferAttribute(dir, 3))
  g.setAttribute('info', new T.BufferAttribute(info, 4))
  g.setAttribute('color', new T.BufferAttribute(color, 3))
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, loop: { value: loop }, scale: { value: 1 }, power: { value: 1 } },
    vertexShader: `
      attribute vec3 dir; attribute vec4 info; attribute vec3 color;
      uniform float time, loop, scale; varying vec3 vColor; varying float vAlpha;
      void main() {
        float age = mod(time - info.x, loop);
        float t = max(age - info.y * .62, 0.);
        float life = 2.5 * info.z;
        float spread = 1. - exp(-t * 2.4);
        vec3 p = position + dir * spread - vec3(0., .32 * t * t, 0.);
        float fade = smoothstep(life, life * .35, age) * step(info.y * .62, age);
        float tail = 1. - info.y;
        float twinkle = .72 + .28 * sin(time * 38. * (.5 + info.w) + info.w * 60.);
        vAlpha = fade * tail * tail * mix(1., twinkle, smoothstep(.6, 1.4, age));
        vColor = mix(vec3(1., .96, .85), color, smoothstep(0., .5, t + info.y * .4)) * (1. + 2.2 * exp(-age * 4.));
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = max(1., scale * (.014 + .03 * tail) / -v.z);
      }`,
    fragmentShader: `
      uniform float power; varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - .5);
        float a = (smoothstep(.5, .05, d) + .6 * smoothstep(.18, .0, d)) * vAlpha;
        if (a < .004) discard;
        gl_FragColor = vec4(vColor * a * power, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(g, m)
  points.frustumCulled = false
  points.renderOrder = -5
  return points
}

/** Copos y polvo dorado: caen y se mecen en bucle, también en la tarjeta gráfica. */
export function buildFlakes(
  count: number,
  box: [number, number, number],
  loop: number,
  color: string,
  size: number,
  fall: number,
  seed: number,
) {
  const random = seeded(seed)
  const position = new Float32Array(count * 3)
  const info = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    position.set([(random() - 0.5) * box[0], random() * box[1], (random() - 0.5) * box[2]], i * 3)
    // Un número entero de vueltas por ciclo: el bucle no da saltos
    info.set([random() * TAU, 0.45 + random() * 0.9, 1 + Math.floor(random() * 2)], i * 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(position, 3))
  g.setAttribute('info', new T.BufferAttribute(info, 3))
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      loop: { value: loop },
      height: { value: box[1] },
      fall: { value: fall },
      scale: { value: 1 },
      size: { value: size },
      tint: { value: new T.Color(color) },
    },
    vertexShader: `
      attribute vec3 info; uniform float time, loop, height, fall, scale, size; varying float vAlpha;
      void main() {
        float k = time / loop * 6.2831853;
        vec3 p = position;
        p.y = mod(p.y - time / loop * height * fall * info.z, height);
        p.x += sin(k * info.z + info.x) * .16;
        p.z += cos(k * info.z + info.x) * .12;
        vAlpha = smoothstep(0., .25, p.y) * smoothstep(height, height - .5, p.y) * (.55 + .45 * sin(k * 3. * info.z + info.x * 5.));
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = scale * size * info.y / max(-v.z, .6);
      }`,
    fragmentShader: `
      uniform vec3 tint; varying float vAlpha;
      void main() {
        float a = smoothstep(.5, .12, length(gl_PointCoord - .5)) * vAlpha;
        if (a < .01) discard;
        gl_FragColor = vec4(tint, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(g, m)
  points.frustumCulled = false
  points.renderOrder = 8
  return points
}
