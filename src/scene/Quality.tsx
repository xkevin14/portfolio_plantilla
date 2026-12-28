import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

export type Level = { dpr: number; light: boolean }

/**
 * Niveles de mejor a más liviano. Primero se quita el desenfoque de los cristales y solo después baja la resolución,
 * con un mínimo por debajo del cual los objetos y la esfera se ven pixeladas.
 */
export function levels(phone: boolean): Level[] {
  const own = window.devicePixelRatio
  // En pantallas de computadora de baja densidad se dibuja de más y se reduce: los bordes finos quedan limpios.
  // En un teléfono, de 2.5 a 3 puntos por píxel el ojo no nota la diferencia y la gráfica dibuja casi la mitad más.
  const sharpest = phone ? Math.min(own, 2.5) : 2
  const softest = phone ? Math.min(own, 2) : Math.min(Math.max(own, 1.25), 1.5)
  const steps = [...new Set([sharpest, (sharpest + softest) / 2, softest])]
  return [...(phone ? [] : [{ dpr: sharpest, light: false }]), ...steps.map((dpr) => ({ dpr, light: true }))]
}

/** Un equipo modesto empieza sin desenfoques, pero con toda la nitidez. */
export function firstLevel(phone: boolean) {
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  return !phone && (hardwareConcurrency <= 4 || deviceMemory <= 4) ? 1 : 0
}

/** Tiempo de cada medición, en segundos. */
const WINDOW = 1
/** Mediciones buenas seguidas para devolver un nivel. */
const CALM = 6

/** Mide la fluidez real: baja un nivel si la lentitud se mantiene y lo devuelve una vez si fue pasajera. */
export function Quality({ level, best, last, onChange, onGiveUp }: { level: number; best: number; last: number; onChange: (level: number) => void; onGiveUp: () => void }) {
  const f = useRef({ frames: [] as number[], time: 0, slow: 0, good: 0, level, before: null as { level: number; fps: number } | null, raised: false, done: false }).current

  useFrame((_, delta) => {
    if (f.level !== level) Object.assign(f, { level, frames: [], time: 0, slow: 0, good: 0 })
    // Un salto largo es una pausa (otra pestaña, una sección sin 3D), no lentitud.
    if (f.done || delta > 0.4) return
    f.frames.push(delta)
    f.time += delta
    if (f.time < WINDOW) return
    // El cuadro central no se deja engañar por un tirón suelto, como el de preparar una maqueta.
    const fps = 1 / f.frames.sort((a, b) => a - b)[f.frames.length >> 1]
    f.frames = []
    f.time = 0
    const { before } = f
    f.before = null
    // Si bajar no sirvió, el límite es del aparato (ahorro de batería a 30 cuadros): se devuelve la nitidez.
    if (before && before.fps > 28 && fps < before.fps * 1.08) {
      f.done = true
      return onChange(before.level)
    }
    f.slow = fps < 45 ? f.slow + 1 : 0
    f.good = fps > 56 ? f.good + 1 : 0
    if (f.slow >= 3) {
      if (level < last) {
        f.before = { level, fps }
        return onChange(level + 1)
      }
      // Ni con lo mínimo se mueve: mejor la versión con imágenes, si aún está en la portada y el cambio no le quita el sitio.
      if (fps < 15 && window.scrollY < window.innerHeight / 2) onGiveUp()
    } else if (f.good >= CALM && level > best && !f.raised) {
      f.raised = true
      onChange(level - 1)
    }
  })
  return null
}
