import * as THREE from 'three'
import type { Matter } from '../content'

export const COUNT = 420
export const isKnob = (i: number) => i % 9 === 4

/** Distancia entre pantallas y posición del segundo escenario, tras el túnel. */
export const SCREEN = { width: 8, height: 5, first: -10, gap: 20 }
export const SECOND_SET = SCREEN.first - SCREEN.gap * 4

type Item = { p: [number, number, number]; q?: THREE.Quaternion; s: [number, number, number]; tint?: 0 | 1 | 2; knob?: boolean; part?: number }
export type Formation = { p: Float32Array; q: Float32Array; s: Float32Array; tint: Uint8Array; part: Uint8Array }

let seed = 11
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** Reparte los elementos entre las piezas; las que sobran se encogen hasta desaparecer. */
function fit(items: Item[]): Formation {
  const out: Formation = {
    p: new Float32Array(COUNT * 3),
    q: new Float32Array(COUNT * 4),
    s: new Float32Array(COUNT * 3),
    tint: new Uint8Array(COUNT),
    part: new Uint8Array(COUNT),
  }
  const knobs = items.filter((i) => i.knob)
  const tiles = items.filter((i) => !i.knob)
  const id = new THREE.Quaternion()
  for (let i = 0; i < COUNT; i++) {
    const item = (isKnob(i) && knobs.shift()) || tiles.shift() || undefined
    const source = item ?? items[Math.floor(rand() * items.length)]
    out.p.set(source.p, i * 3)
    ;(source.q ?? id).toArray(out.q, i * 4)
    out.s.set(item ? item.s : [0, 0, 0], i * 3)
    out.tint[i] = source.tint ?? 0
    out.part[i] = source.part ?? 0
  }
  return out
}

const facing = (normal: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)) => {
  const x = new THREE.Vector3().crossVectors(up, normal)
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0)
  x.normalize()
  const y = new THREE.Vector3().crossVectors(normal, x)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, normal))
}

const WHITE = 0, ACCENT = 1, DARK = 2
type Tint = 0 | 1 | 2

/** Recubre un tubo que sigue una curva con anillos de piezas. */
function tube(items: Item[], curve: (u: number) => THREE.Vector3, rings: number, radius: number, around: number, size: [number, number, number], tint: (ring: number) => Tint) {
  for (let i = 0; i < rings; i++) {
    const u = (i + 0.5) / rings
    const at = curve(u)
    const along = curve(u + 0.004).sub(curve(u - 0.004)).normalize()
    const side = new THREE.Vector3(0, 0, 1)
    if (Math.abs(along.z) > 0.9) side.set(1, 0, 0)
    side.addScaledVector(along, -side.dot(along)).normalize()
    const other = new THREE.Vector3().crossVectors(along, side)
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2
      const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a))
      items.push({ p: at.clone().addScaledVector(out, radius).toArray(), q: facing(out, along), s: size, tint: tint(i) })
    }
  }
}

/** Balanza. Con inclinación, un plato pesa más; sin ella, queda en equilibrio. */
function balance(tilt: number, size: number, foot: number, lower = 0): Formation {
  const items: Item[] = []
  const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
  const [arm, top, drop, pan] = [2.4, 2.02, 1.95, 0.7]
  const turn = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), tilt)
  tube(items, (u) => v(0, foot + u * (1.9 - foot)), Math.round((1.9 - foot) * 4.15), 0.09, 4, [0.17, 0.22, 0.16], () => WHITE)
  const n = 30
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 2 - 1
    for (const z of [0.09, -0.09])
      items.push({ p: v(x * arm, 0.1 * (1 - x * x), z).applyQuaternion(turn).add(v(0, top)).toArray(), q: turn, s: [0.152, 0.24 - Math.abs(x) * 0.08, 0.17], tint: ACCENT })
  }
  items.push({ p: [0, top + 0.1, 0.26], s: [0.46, 0.46, 0.4], tint: ACCENT, knob: true })
  for (const side of [-1, 1]) {
    const hook = v(side * arm, 0).applyQuaternion(turn).add(v(0, top))
    const c = v(hook.x, hook.y - drop)
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2 + Math.PI / 6
      const end = v(c.x + Math.cos(a) * pan, c.y, Math.sin(a) * pan)
      const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1), hook.clone().sub(end).normalize())
      for (let i = 0; i < 11; i++) items.push({ p: end.clone().lerp(hook, (i + 0.5) / 11).toArray(), q, s: [0.055, 0.13, 0.09], tint: ACCENT })
    }
    for (const [r, count, y] of [[0.14, 5, -0.08], [0.36, 11, -0.06]])
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        items.push({ p: [c.x + Math.cos(a) * r, c.y + y, Math.sin(a) * r], q: facing(v(0, 1), v(Math.cos(a), 0, Math.sin(a))), s: [0.2, 0.22, 0.14], tint: WHITE })
      }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      items.push({ p: [c.x + Math.cos(a) * 0.63, c.y + 0.04, Math.sin(a) * 0.63], q: facing(v(Math.cos(a), 0.7, Math.sin(a)).normalize()), s: [0.158, 0.24, 0.14], tint: ACCENT })
    }
    const pile = tilt ? (side === (tilt > 0 ? -1 : 1) ? 3 : 1) : 2
    for (let l = 0; l < pile; l++)
      for (let i = 0; i < 4; i++)
        items.push({
          p: [c.x + ((i % 2) - 0.5) * 0.27, c.y + 0.13 + l * 0.25, ((i >> 1) - 0.5) * 0.27],
          q: new THREE.Quaternion().setFromAxisAngle(v(0, 1), l * 0.22),
          s: [0.25, 0.23, 0.6],
        })
  }
  for (const [r, count, y] of [[0.24, 8, foot + 0.08], [0.5, 15, foot], [0.76, 22, foot - 0.1]])
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      items.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], q: facing(v(0, 1), v(Math.cos(a), 0, Math.sin(a))), s: [0.21, 0.25, 0.24], tint: r > 0.7 ? ACCENT : WHITE })
    }
  for (const item of items) {
    item.p = item.p.map((x, axis) => (x - (axis === 1 ? lower : 0)) * size) as Item['p']
    item.s = item.s.map((x) => x * size) as Item['s']
  }
  return fit(items)
}

function house(): Formation {
  const items: Item[] = []
  const c = 0.265
  const [w, h, d] = [10, 6, 6]
  const y0 = -1.55
  const [hw, hd] = [(w * c) / 2, (d * c) / 2]
  const s: Item['s'] = [c * 0.95, c * 0.95, 0.18]
  for (const side of [1, -1]) {
    const front = facing(new THREE.Vector3(0, 0, side))
    for (let r = 0; r < h; r++) {
      for (let i = 0; i < w; i++) {
        const door = side > 0 && r < 4 && (i === 4 || i === 5)
        const glass = r >= 2 && r <= 3 && (i === 1 || i === 2 || i === 7 || i === 8)
        items.push({ p: [(i - (w - 1) / 2) * c, y0 + (r + 0.5) * c, side * (hd + (door ? 0.06 : 0))], q: front, s, tint: door ? ACCENT : glass ? DARK : WHITE })
      }
      for (let i = 0; i < d; i++) items.push({ p: [side * hw, y0 + (r + 0.5) * c, (i - (d - 1) / 2) * c], q: facing(new THREE.Vector3(side, 0, 0)), s, tint: r >= 2 && r <= 3 && i >= 2 && i <= 3 ? DARK : WHITE })
    }
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < w - 2 - r * 2; i++) items.push({ p: [(i - (w - 3 - r * 2) / 2) * c, y0 + (h + r + 0.5) * c, side * hd], q: front, s })
    const normal = new THREE.Vector3(side * 0.72, 1, 0).normalize()
    const down = new THREE.Vector3(side, -0.72, 0).normalize()
    const ridge = new THREE.Vector3(0, y0 + h * c + hw * 0.72 + 0.12, 0)
    for (let r = 0; r < 7; r++)
      for (let i = 0; i < d + 1; i++)
        items.push({ p: ridge.clone().addScaledVector(down, (r + 0.45) * c * 0.98).add(new THREE.Vector3(0, 0, (i - d / 2) * c * 1.02)).toArray(), q: facing(normal, new THREE.Vector3(0, 0, 1)), s, tint: ACCENT })
  }
  return fit(items)
}

function contract(): Formation {
  const items: Item[] = []
  const c = 0.183
  const [cols, rows] = [15, 21]
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) {
      if (r + (cols - 1 - i) < 3) continue
      const fold = r + (cols - 1 - i) === 3
      const title = r === 2 && i >= 2 && i <= 7
      const line = i >= 2 && i <= 12 && ((r >= 5 && r <= 13 && r % 2 === 1 && !(r === 9 && i > 9)) || false)
      const sign = r === 17 && i >= 2 && i <= 7
      items.push({
        p: [(i - (cols - 1) / 2) * c - 0.2, ((rows - 1) / 2 - r) * c, title || line || sign ? 0.07 : fold ? 0.05 : 0],
        s: [c * 0.95, c * (line ? 0.6 : 0.95), 0.16],
        tint: title || sign || fold ? ACCENT : line ? DARK : WHITE,
      })
    }
  items.push({ p: [0.62, -1.28, 0.2], s: [0.62, 0.62, 0.5], tint: ACCENT, knob: true })
  const a = new THREE.Vector3(0.15, -1.0, 0.32)
  const b = new THREE.Vector3(1.75, 0.75, 1.0)
  tube(items, (u) => a.clone().lerp(b, u), 15, 0.1, 6, [0.1, 0.15, 0.12], (i) => (i < 2 || i === 9 ? ACCENT : DARK))
  return fit(items)
}

function briefcase(): Formation {
  const items: Item[] = []
  const c = 0.25
  const [w, h, d] = [13, 8, 4]
  const y = (r: number) => (r - (h - 1) / 2) * c - 0.25
  const s: Item['s'] = [c * 0.95, c * 0.95, 0.18]
  for (const side of [1, -1]) {
    for (let r = 0; r < h; r++) {
      for (let i = 0; i < w; i++) {
        const strap = i === 3 || i === 9
        const seam = r === 4
        items.push({ p: [(i - (w - 1) / 2) * c, y(r), side * ((d * c) / 2 + (strap ? 0.05 : 0))], q: facing(new THREE.Vector3(0, 0, side)), s, tint: strap ? ACCENT : seam ? DARK : WHITE })
      }
      for (let i = 0; i < d; i++) items.push({ p: [side * ((w * c) / 2), y(r), (i - (d - 1) / 2) * c], q: facing(new THREE.Vector3(side, 0, 0)), s, tint: r === 4 ? DARK : WHITE })
    }
  }
  for (let i = 0; i < w; i++)
    for (let k = 0; k < d; k++) items.push({ p: [(i - (w - 1) / 2) * c, y(h - 1) + c / 2, (k - (d - 1) / 2) * c], q: facing(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)), s, tint: i === 3 || i === 9 ? ACCENT : WHITE })
  for (const x of [-3, 3]) items.push({ p: [x * c, y(4), 0.68], s: [0.36, 0.36, 0.4], tint: ACCENT, knob: true })
  tube(items, (u) => new THREE.Vector3(Math.cos((1 - u) * Math.PI) * 0.6, y(h - 1) + 0.12 + Math.sin(u * Math.PI) * 0.5, 0), 17, 0.06, 4, [0.13, 0.13, 0.12], () => DARK)
  return fit(items)
}

function key(): Formation {
  const items: Item[] = []
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.75)
  tube(items, (u) => new THREE.Vector3(Math.cos(u * Math.PI * 2) * 0.72, 1.35 + Math.sin(u * Math.PI * 2) * 0.72, 0), 24, 0.17, 7, [0.17, 0.2, 0.17], () => WHITE)
  tube(items, (u) => new THREE.Vector3(0, 0.52 - u * 2.75, 0), 20, 0.15, 7, [0.145, 0.135, 0.15], (i) => (i === 1 || i === 3 ? ACCENT : WHITE))
  for (const [y, len] of [[-1.35, 3], [-1.62, 2], [-2.02, 4]])
    for (let i = 0; i < len; i++)
      for (const z of [0.09, -0.09]) items.push({ p: [0.27 + i * 0.17, y, z], s: [0.165, 0.22, 0.4], tint: ACCENT })
  for (const item of items) {
    item.p = new THREE.Vector3(...item.p).applyQuaternion(turn).toArray()
    item.q = (item.q ?? new THREE.Quaternion()).clone().premultiply(turn)
  }
  return fit(items)
}

function tunnel(): Formation {
  const items: Item[] = []
  const [hw, hh] = [SCREEN.width / 2 + 0.24, SCREEN.height / 2 + 0.24]
  for (let s = 0; s < 4; s++) {
    const z = SCREEN.first - s * SCREEN.gap
    const edge = (n: number, place: (u: number) => [number, number]) => {
      for (let i = 0; i < n; i++) {
        const [x, y] = place((i + 0.5) / n)
        items.push({ p: [x, y, z], s: [0.38, 0.38, 0.5], tint: i % 6 === 0 ? 1 : 0 })
      }
    }
    edge(21, (u) => [(u * 2 - 1) * hw, hh])
    edge(21, (u) => [(u * 2 - 1) * hw, -hh])
    edge(12, (u) => [hw, (u * 2 - 1) * hh])
    edge(12, (u) => [-hw, (u * 2 - 1) * hh])
  }
  const rest = COUNT - items.length
  for (let i = 0; i < rest; i++) {
    const a = i * 0.62
    items.push({
      p: [Math.cos(a) * 5.6, Math.sin(a) * 3.9, SCREEN.first + 9 - (i / rest) * (SCREEN.gap * 3 + 9)],
      q: facing(new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0), new THREE.Vector3(0, 0, 1)),
      s: [0.34, 0.6, 0.3],
      part: 1,
    })
  }
  return fit(items)
}

function stairs(): Formation {
  const items: Item[] = []
  const c = 0.27
  const [run, deep, rise] = [4, 6, 3]
  const [x0, y0] = [-(run * 4 * c) / 2, -1.55]
  const add = (x: number, y: number, z: number, n: [number, number, number], tint: 0 | 1) =>
    items.push({ p: [x, y, z], q: facing(new THREE.Vector3(...n), n[1] ? new THREE.Vector3(0, 0, -1) : undefined), s: [c * 0.95, c * 0.95, 0.16], tint })
  for (let s = 0; s < 4; s++) {
    const top = (s + 1) * rise
    for (let i = 0; i < run; i++) {
      const x = x0 + (s * run + i + 0.5) * c
      for (let k = 0; k < deep; k++) add(x, y0 + top * c, (k - (deep - 1) / 2) * c, [0, 1, 0], 1)
      for (let r = 0; r < top; r++) add(x, y0 + (r + 0.5) * c, (deep * c) / 2, [0, 0, 1], 0)
    }
    for (let r = 0; r < rise; r++)
      for (let k = 0; k < deep; k++) add(x0 + s * run * c, y0 + (s * rise + r + 0.5) * c, (k - (deep - 1) / 2) * c, [-1, 0, 0], 0)
  }
  return fit(items)
}

/** Columna de tribunal en cuatro tramos: base, dos mitades del fuste y capitel. */
function column(): Formation {
  const items: Item[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const slab = (n: number, y: number, c: number, part: number, tint: Tint, top = true) => {
    const half = (n * c) / 2
    for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const out = new THREE.Vector3(x, 0, z)
      const side = new THREE.Vector3(z, 0, -x)
      for (let i = 0; i < n; i++) {
        const at = side.clone().multiplyScalar((i - (n - 1) / 2) * c)
        items.push({ p: at.clone().addScaledVector(out, half).setY(y).toArray(), q: facing(out), s: [c * 0.95, c * 0.95, 0.18], tint, part })
        if (top && i) items.push({ p: at.clone().addScaledVector(out, half - c / 2).setY(y + c / 2).toArray(), q: facing(up, new THREE.Vector3(0, 0, -1)), s: [c * 0.95, c * 0.95, 0.12], tint, part })
      }
    }
  }
  const ring = (radius: number, y: number, n: number, high: number, part: number, tint: Tint, lean = 0, turn = 0) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * Math.PI * 2
      const out = new THREE.Vector3(Math.cos(a), lean, Math.sin(a)).normalize()
      items.push({ p: [Math.cos(a) * radius, y, Math.sin(a) * radius], q: facing(out), s: [((Math.PI * 2 * radius) / n) * 0.9, high, 0.2], tint, part })
    }
  }
  slab(7, -1.72, 0.26, 0, WHITE)
  slab(5, -1.46, 0.28, 0, WHITE)
  ring(0.6, -1.24, 16, 0.18, 0, ACCENT)
  for (let r = 0; r < 4; r++) ring(0.5 - r * 0.008, -0.99 + r * 0.3, 16, 0.285, 1, WHITE)
  ring(0.52, 0.16, 16, 0.16, 2, ACCENT)
  for (let r = 0; r < 4; r++) ring(0.465 - r * 0.008, 0.4 + r * 0.29, 16, 0.275, 2, WHITE)
  ring(0.5, 1.47, 16, 0.14, 3, ACCENT)
  ring(0.62, 1.6, 16, 0.2, 3, WHITE, -0.7)
  slab(6, 1.8, 0.26, 3, ACCENT)
  for (const x of [-1, 1]) for (const z of [-1, 1]) items.push({ p: [x * 0.62, 1.53, z * 0.74], q: facing(new THREE.Vector3(0, 0, z)), s: [0.4, 0.4, 0.34], tint: ACCENT, knob: true, part: 3 })
  // El pie queda sobre la línea de luz del piso.
  for (const item of items) {
    item.p = [item.p[0] * 0.95, item.p[1] * 0.95 + 0.14, item.p[2] * 0.95]
    item.s = item.s.map((x) => x * 0.95) as Item['s']
  }
  return fit(items)
}

export const matterShapes: Record<Matter, Formation> = { vivienda: house(), contratos: contract(), trabajo: briefcase(), herencias: key() }

/** Una formación por parada. La sexta (primera consulta) la elige la persona que visita. */
export const formations: Formation[] = [
  balance(-0.17, 1, -2.2), matterShapes.vivienda, matterShapes.contratos, matterShapes.trabajo, matterShapes.herencias, tunnel(), matterShapes.vivienda, column(), stairs(), balance(0, 0.82, -1.15, 0.5),
]
