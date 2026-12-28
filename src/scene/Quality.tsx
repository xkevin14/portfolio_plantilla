import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'

const KEY = 'calidad'
/** Tiempo de cada medición, en segundos. */
const WINDOW = 0.75

/** Nivel con el que empieza la página: el que ya funcionó en este equipo o uno prudente si es modesto. */
export function firstLevel(last: number) {
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved !== null) return Math.min(last, Number(saved))
  } catch { /* Sin almacenamiento, se vuelve a medir. */ }
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  return hardwareConcurrency <= 4 || deviceMemory <= 4 ? 1 : 0
}

/** Mide la fluidez real y baja un nivel en cuanto el equipo no llega. Después no vuelve a subir: el vaivén también se nota. */
export function Quality({ level, last, onChange, onGiveUp }: { level: number; last: number; onChange: (level: number) => void; onGiveUp: () => void }) {
  const clock = useThree((s) => s.clock)
  const f = useRef({ frames: 0, time: 0, slow: 0, level, before: null as { level: number; fps: number } | null, done: false }).current

  useFrame((_, delta) => {
    if (f.level !== level) Object.assign(f, { level, frames: 0, time: 0, slow: 0 })
    // Un salto largo es una pausa (otra pestaña, una sección sin 3D), no lentitud.
    if (f.done || delta > 0.4 || !clock.running) return
    f.frames++
    f.time += delta
    if (f.time < WINDOW) return
    const fps = f.frames / f.time
    f.frames = f.time = 0
    const change = (next: number) => {
      try {
        sessionStorage.setItem(KEY, String(next))
      } catch { /* Solo se pierde el recuerdo. */ }
      onChange(next)
    }
    const { before } = f
    f.before = null
    // Si bajar no sirvió, el límite es del aparato (ahorro de batería a 30 cuadros): se devuelve la nitidez.
    if (before && before.fps > 28 && fps < before.fps * 1.08) {
      f.done = true
      return change(before.level)
    }
    f.slow = fps < 48 ? f.slow + 1 : 0
    // Ni con lo mínimo se mueve: mejor la versión con imágenes, si aún está en la portada y el cambio no le quita el sitio.
    if (level >= last && f.slow >= 2 && fps < 15 && window.scrollY < window.innerHeight / 2) return onGiveUp()
    if (level >= last || (f.slow < 2 && fps > 28)) return
    // Muy lento: baja dos niveles de una vez.
    f.before = { level, fps }
    change(Math.min(last, level + (fps < 28 ? 2 : 1)))
  })
  return null
}
