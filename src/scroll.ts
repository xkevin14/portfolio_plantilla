import { useSyncExternalStore } from 'react'
import { live } from './state'

/** Tramo de la página donde el scroll descansa: un punto en las escenas 3D, un intervalo en los textos largos. */
type Rest = { from: number; to: number; stop: number; scene: number }
export type Place = { stop: number; scene: number }

const TIME = 620
/** La inercia de un panel táctil sigue llegando después: hasta aquí cuenta como el mismo gesto. */
const INERTIA = 900
let rests: Rest[] = [{ from: 0, to: 0, stop: 0, scene: 0 }]
let place: Place = { stop: 0, scene: 0 }
let glide: { from: number; to: number; start: number } | null = null
const listeners = new Set<() => void>()

/** Escena en la que está la página. Cambia al empezar el gesto, no al terminar el recorrido. */
export const usePlace = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => place)

function measure() {
  rests = []
  let stop = 0
  const view = window.innerHeight
  for (const el of document.querySelectorAll<HTMLElement>('main > section')) {
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY)
    const height = el.offsetHeight
    if (el.dataset.stop) stop = Number(el.dataset.stop)
    const scenes = Number(el.dataset.scenes ?? 1)
    if (scenes > 1)
      for (let i = 0; i < scenes; i++) {
        const y = Math.round(top + (height / scenes) * i)
        rests.push({ from: y, to: y, stop: stop + (el.dataset.each === 'stop' ? i : 0), scene: i })
      }
    else rests.push({ from: top, to: Math.max(top, top + height - view), stop, scene: 0 })
    if (el.dataset.each === 'stop') stop += scenes - 1
  }
  // Un sobrante de pocos píxeles no merece un gesto propio.
  for (const r of rests) if (r.to - r.from < 24) r.to = r.from
  locate()
}

function locate() {
  const y = glide ? glide.to : window.scrollY
  let here = rests[0]
  for (const r of rests) if (r.from <= y + window.innerHeight * 0.5) here = r
  if (!here || (here.stop === place.stop && here.scene === place.scene)) return
  place = { stop: here.stop, scene: here.scene }
  Object.assign(live.goal, place)
  listeners.forEach((l) => l())
}

/** Sale con fuerza desde el primer cuadro y frena al llegar: un arranque suave se siente como retraso. */
const curve = (t: number) => 1 - (1 - t) ** 3.4

function tick(now: number) {
  if (!glide) return
  const t = Math.min(1, (now - glide.start) / TIME)
  window.scrollTo(0, glide.from + (glide.to - glide.from) * curve(t))
  if (t < 1) requestAnimationFrame(tick)
  else glide = null
}

function glideTo(y: number) {
  const idle = !glide
  glide = { from: window.scrollY, to: y, start: performance.now() }
  locate()
  if (idle) requestAnimationFrame(tick)
}

/** Lleva a una escena de una sección, por ejemplo desde las pestañas o el plano. */
export function goToScene(section: HTMLElement, scene: number) {
  const top = Math.round(section.getBoundingClientRect().top + window.scrollY)
  const y = Math.round(top + (section.offsetHeight / Number(section.dataset.scenes ?? 1)) * scene)
  if (still()) window.scrollTo(0, y)
  else glideTo(y)
}

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Siguiente descanso en esa dirección, o null si aún queda texto por leer en este. */
function next(direction: number, amount: number) {
  const y = glide ? glide.to : window.scrollY
  const here = rests.find((r) => y >= r.from - 2 && y <= r.to + 2)
  if (here && !glide) {
    const left = direction > 0 ? here.to - y : y - here.from
    // Si falta menos de una pantalla, un gesto enseña el resto entero.
    const short = here.to - here.from < window.innerHeight * 0.75
    if (left > 4) return short || left <= amount ? (direction > 0 ? here.to : here.from) : null
  }
  if (direction > 0) return rests.find((r) => r.from > y + 2)?.from ?? y
  return rests.findLast((r) => r.to < y - 2)?.to ?? y
}

/** Un gesto, una escena. En los textos largos el scroll es el normal del navegador. */
export function startScroll() {
  const measured = new ResizeObserver(measure)
  measured.observe(document.querySelector('main')!)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', locate, { passive: true })
  measure()
  // Un enlace directo a una sección llega antes de que exista la página.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()

  let lastWheel = 0
  let lastStep = -1e4
  let strength = 0
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || still() || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    if ((e.target as Element).closest?.('dialog, textarea, select, .menu')) return
    const size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : 1)
    const now = e.timeStamp
    const quiet = now - lastWheel > 140
    // La inercia del panel táctil solo decrece: si la fuerza vuelve a subir, es otro gesto.
    const stronger = size > strength * 1.35 + 6
    const notch = e.deltaMode === 1 || size >= 90
    strength = quiet ? size : strength * 0.75 + size * 0.25
    lastWheel = now
    const since = now - lastStep
    const steady = since > 1600 && size > 8 && size >= strength * 0.97
    const fresh = since > 480 && (quiet || stronger || steady || (notch && since > INERTIA))
    if (since < INERTIA + 80 && !fresh) return e.preventDefault()
    const to = next(Math.sign(e.deltaY), size)
    if (to === null) return
    e.preventDefault()
    if (!fresh) return
    if (to === (glide?.to ?? window.scrollY)) return
    lastStep = now
    glideTo(to)
  }

  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || still()) return
    const target = e.target as Element
    if (target.closest('dialog, input, textarea, select, .menu, [role=tablist]')) return
    if (e.key === ' ' && target.closest('button, a')) return
    const direction = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]
    if (!direction) return
    const to = next(direction, e.key.startsWith('Arrow') ? 60 : window.innerHeight * 0.85)
    if (to === null) return
    e.preventDefault()
    if (!e.repeat) glideTo(to)
  }

  // Si la página queda a medio camino (barra lateral, foco), termina en la escena más cercana.
  const settle = () => {
    if (glide || still() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const y = window.scrollY
    if (rests.some((r) => y >= r.from - 2 && y <= r.to + 2)) return
    const edges = rests.flatMap((r) => [r.from, r.to])
    glideTo(edges.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)))
  }
  const hold = () => {
    glide = null
  }

  window.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('keydown', key)
  window.addEventListener('scrollend', settle)
  window.addEventListener('touchstart', hold, { passive: true })
  return () => {
    measured.disconnect()
    glide = null
    window.removeEventListener('resize', measure)
    window.removeEventListener('scroll', locate)
    window.removeEventListener('wheel', wheel)
    window.removeEventListener('keydown', key)
    window.removeEventListener('scrollend', settle)
    window.removeEventListener('touchstart', hold)
  }
}
