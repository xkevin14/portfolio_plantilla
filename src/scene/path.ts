import * as THREE from 'three'
import { projects, stops } from '../content'
import { live, reducedMotion } from '../state'

/** Distancia entre pantallas y posición del segundo escenario, tras el túnel. */
export const SCREEN = { width: 8, height: 5, first: -10, gap: 20 }
export const SECOND_SET = SCREEN.first - SCREEN.gap * 4

export const FOV = 35
export const SPAN = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
export const PROJECTS_STOP = 5
export const CAREER_STOP = 7
/** Lo que tarda en subir cada tramo de la columna, en segundos. */
const STAGE = 0.62
const LAST = stops.length - 2

export const ease = (x: number, a = 0, b = 1) => THREE.MathUtils.smoothstep(x, a, b)

/** Posición del recorrido, de 0 (portada) a 9 (contacto), suavizada. */
export const journey = { stop: 0, project: 0, column: 1 }

/** En pantallas verticales, hueco libre entre los textos: altura en pantalla y alejamiento para caber en él. */
const slots: Record<number, { y: number; zoom: number; goal: { y: number; zoom: number } }> = {}
/** Ese mismo hueco en los servicios, en píxeles: arriba, el título; abajo, las pestañas. */
export const gap = { top: 0, bottom: 0 }
const LAYOUT: [stops: number[], view: string, above: string | null, below: string][] = [
  [[1, 2, 3, 4], '.services-view', '.title', '.tabs'],
  [[6], '.prepare-view', null, '.title'],
  [[7], '.career-view', '.title', '.career-copy'],
  [[8], '.process-view', '.title', '.stairs'],
  [[9], '.contact', null, '.title'],
]

export function measureSlots(w: number, h: number) {
  const header = document.querySelector('.header')?.clientHeight ?? 64
  for (const [ids, view, above, below] of LAYOUT) {
    const box = document.querySelector(view)
    const end = box?.querySelector(below)
    if (!box || !end) continue
    const base = box.getBoundingClientRect().top
    const top = above ? (box.querySelector(above)?.getBoundingClientRect().bottom ?? base) - base : header
    const room = end.getBoundingClientRect().top - base - top
    if (ids[0] === 1) Object.assign(gap, { top, bottom: top + room })
    // La columna es más alta que ancha y deja aire bajo el título y sitio al texto de su base.
    const [air, tail] = [14, 78]
    const goal = ids[0] === CAREER_STOP ? { y: 0.5 - (top + air + (room - tail) / 2) / h, zoom: Math.max(0.85, (0.82 * w) / Math.max(room - tail, 120)) } : room < 70 ? { y: 1.2, zoom: 1.5 } : { y: 0.5 - (top + room / 2) / h, zoom: Math.max(1.22, (1.02 * w) / room) }
    for (const i of ids) {
      if (slots[i]) slots[i].goal = goal
      else slots[i] = { ...goal, goal }
    }
  }
}

export function advance(dt: number) {
  for (const s of Object.values(slots)) {
    s.y = THREE.MathUtils.damp(s.y, s.goal.y, 9, dt)
    s.zoom = THREE.MathUtils.damp(s.zoom, s.goal.zoom, 9, dt)
  }
  const { stop, scene } = live.goal
  const { pull } = live
  if (reducedMotion) {
    journey.stop = stop
    journey.project = scene + 0.55
    journey.column = 4
    return
  }
  // Un salto largo desde el menú empieza en la parada de al lado, sin repasar todo el recorrido.
  if (Math.abs(stop - journey.stop) > 1.6) {
    const from = stop - Math.sign(stop - journey.stop)
    journey.stop = from
    journey.project = from < PROJECTS_STOP || stop < PROJECTS_STOP ? 0 : 4
    speed.stop = speed.project = 0
  }
  const project = stop < PROJECTS_STOP ? 0 : stop > PROJECTS_STOP ? 4 : scene + 0.55
  // Con el dedo puesto la escena va pegada a él; al soltar, termina el viaje a la vez que la página.
  follow('project', project + pull.project, pull.on ? 0.09 : 0.46, dt)
  follow('stop', stop + pull.stop, pull.on ? 0.09 : 0.38, dt)
  // La columna se levanta al llegar desde arriba; al volver desde abajo ya está en pie.
  if (Math.abs(journey.stop - CAREER_STOP) > 0.9) journey.column = journey.stop > CAREER_STOP ? 4 : 1
  else if (stop === CAREER_STOP && journey.stop > CAREER_STOP - 0.45) journey.column = Math.min(4, journey.column + dt / STAGE)
}

const speed = { stop: 0, project: 0 }
/** Muelle sin rebote: llega solo a su sitio y cambia de destino sin saltos. */
function follow(key: keyof typeof speed, goal: number, time: number, dt: number) {
  const w = 2 / time
  const away = journey[key] - goal
  const pull = (speed[key] + w * away) * dt
  const fall = Math.exp(-w * dt)
  speed[key] = (speed[key] - w * pull) * fall
  journey[key] = goal + (away + pull) * fall
  if (Math.abs(journey[key] - goal) < 5e-4 && Math.abs(speed[key]) < 1e-3) journey[key] = goal
}

/** Encuadre de cada parada: giro, altura y desplazamiento en pantalla. */
export const shots: { az: number; el: number; x: number; y: number; zoom?: number; tall?: [y: number, zoom: number, x?: number] }[] = [
  { az: -0.3, el: 0.06, x: 0.37, y: -0.05, zoom: 3.3, tall: [0.16, 3.1] },
  { az: -0.55, el: 0.22, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0.42, el: 0.08, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: -0.5, el: 0.24, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0.35, el: 0.1, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0, el: 0, x: 0, y: 0 },
  { az: -0.4, el: 0.2, x: 0.27, y: -0.01, zoom: 1.12, tall: [0.31, 1.62] },
  { az: -0.32, el: 0.1, x: 0.14, y: -0.01, zoom: 1.22, tall: [0.2, 1.1, -0.24] },
  { az: -0.5, el: 0.42, x: 0.2, y: 0.17, zoom: 1.5, tall: [0.2, 1.5] },
  { az: 0.24, el: 0.08, x: -0.235, y: 0.22, zoom: 1.32, tall: [0.31, 1.45] },
]

/** Reloj de la entrada del abogado, en segundos. */
export const entrance = { time: reducedMotion ? 9 : 0 }

/** Mientras él entra, la esfera cruza por detrás hasta su sitio. */
export function moveSphere() {
  shots[0].x = THREE.MathUtils.lerp(0.04, 0.37, ease(entrance.time, 0.1, 2.3))
}

export const coverDistance = (aspect: number) => Math.min(SCREEN.height / SPAN, SCREEN.width / (SPAN * aspect)) * 0.98

/** Profundidad de la cámara dentro del túnel: se acerca, contempla y atraviesa cada pantalla. */
function corridorZ(p: number, aspect: number) {
  const k = Math.min(3, Math.floor(Math.max(0, p)))
  const u = Math.min(1, Math.max(0, p - k))
  const screen = SCREEN.first - k * SCREEN.gap
  const cover = coverDistance(aspect)
  const start = screen + cover + 9
  if (u < 0.34) return THREE.MathUtils.lerp(start, screen + cover, ease(u / 0.34))
  if (u < 0.76) return THREE.MathUtils.lerp(screen + cover, screen + cover * 0.9, (u - 0.34) / 0.42)
  return THREE.MathUtils.lerp(screen + cover * 0.9, start - SCREEN.gap, ease((u - 0.76) / 0.24))
}

/** Caso que se está viendo, de 0 a 3. */
export const caseAt = () => THREE.MathUtils.clamp(Math.floor(journey.project + 0.05), 0, 3)

const a = new THREE.Vector3()
const b = new THREE.Vector3()
const ta = new THREE.Vector3()
const tb = new THREE.Vector3()

function orbit(i: number, aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  if (i === PROJECTS_STOP) {
    const z = corridorZ(journey.project, aspect)
    pos.set(live.pointer.x * 0.12, live.pointer.y * 0.08, z)
    target.set(0, 0, z - 10)
    return
  }
  restPose(i, aspect, pos, target, live.pointer.x * 0.12, live.pointer.y * 0.07)
}

/** Posición de la cámara en una parada, antes de seguir al cursor. */
export function restPose(i: number, aspect: number, pos: THREE.Vector3, target: THREE.Vector3, turn = 0, rise = 0) {
  const { az, el, zoom = 1, tall } = shots[i]
  const wide = aspect >= 1
  const dist = Math.max(9, 4.7 / ((wide ? 0.52 : 0.9) * SPAN * aspect)) * (wide ? zoom : (slots[i]?.zoom ?? tall?.[1] ?? 1))
  const angle = az + turn
  const lift = el - rise
  target.set(0, 0, i > PROJECTS_STOP ? SECOND_SET : 0)
  pos.set(Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift)).multiplyScalar(i === 0 && wide ? dist * Math.max(1, 1.78 / aspect) : dist).add(target)
}

let lift = 6
/** Altura de lo que pertenece a una parada: sube una pantalla entera al irse y llega desde abajo, como la página. */
export const travel = (stop: number) => (reducedMotion ? 0 : (journey.stop - stop) * lift)

export function placeCamera(camera: THREE.PerspectiveCamera, w: number, h: number) {
  const aspect = w / h
  const i = Math.min(LAST, Math.floor(journey.stop))
  const f = ease(journey.stop - i)
  orbit(i, aspect, a, ta)
  orbit(i + 1, aspect, b, tb)
  camera.position.lerpVectors(a, b, f)
  camera.lookAt(ta.lerp(tb, f))
  lift = Math.min(12, SPAN * camera.position.distanceTo(ta)) * 0.92
  const [s, t] = [shots[i], shots[i + 1]]
  const inTunnel = 1 - Math.min(1, Math.abs(journey.stop - PROJECTS_STOP))
  const x = aspect >= 1 ? THREE.MathUtils.lerp(s.x, t.x, f) : THREE.MathUtils.lerp(s.tall?.[2] ?? 0, t.tall?.[2] ?? 0, f)
  const y = aspect >= 1 ? THREE.MathUtils.lerp(s.y, t.y, f) : THREE.MathUtils.lerp(slots[i]?.y ?? s.tall?.[0] ?? 0.23, slots[i + 1]?.y ?? t.tall?.[0] ?? 0.23, f) * (1 - ease(inTunnel))
  // En el cierre, la balanza sube con la página en vez de quedarse detrás del texto.
  const past = journey.stop > LAST + 0.4 ? Math.max(0, -(document.getElementById('contacto')?.getBoundingClientRect().top ?? 0)) : 0
  camera.setViewOffset(w, h, -x * w, y * h + past, w, h)
}

const paint = (s: { bg: string; accent: string; glow: string }) => ({ bg: new THREE.Color(s.bg), accent: new THREE.Color(s.accent), glow: new THREE.Color(s.glow) })
const palette = stops.map(paint)
const casePalette = projects.map((p) => paint(p.light))
export const mood = { bg: palette[0].bg.clone(), accent: palette[0].accent.clone(), glow: palette[0].glow.clone() }

export function mixMood() {
  const i = Math.min(LAST, Math.floor(journey.stop))
  const f = ease(journey.stop - i, 0.25, 0.75)
  // Dentro de los casos, cada uno trae su propia luz.
  const k = THREE.MathUtils.clamp(Math.floor(journey.project - 0.55), 0, 2)
  const n = ease(journey.project - 0.55 - k, 0.2, 0.7)
  for (const key of ['bg', 'accent', 'glow'] as const) palette[PROJECTS_STOP][key].lerpColors(casePalette[k][key], casePalette[k + 1][key], n)
  mood.bg.lerpColors(palette[i].bg, palette[i + 1].bg, f)
  mood.accent.lerpColors(palette[i].accent, palette[i + 1].accent, f)
  mood.glow.lerpColors(palette[i].glow, palette[i + 1].glow, f)
}
