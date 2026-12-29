import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { journey } from './track'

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
/** Cuadros por segundo por debajo de los cuales la escena se ve a tirones. */
const POOR = 24
/** Lo mismo al deslizar, donde la versión ligera va mucho más suelta. */
const ROUGH = 36
/** Mediciones buenas seguidas para devolver un nivel. */
const CALM = 6

/** Mide la fluidez real: baja un nivel si la lentitud se mantiene y lo devuelve una vez si fue pasajera. */
export function Quality({ level, best, last, onChange, onGiveUp }: { level: number; best: number; last: number; onChange: (level: number) => void; onGiveUp: () => void }) {
  const f = useRef({ frames: [] as number[], time: 0, slow: 0, good: 0, level, before: null as { level: number; fps: number } | null, raised: false, done: false, at: 0, moving: 0, drawn: 0, poor: 0, tired: false }).current

  useFrame((_, delta) => {
    // Donde más sufre un equipo es al deslizar: cada viaje se mide aparte, tirones incluidos.
    const at = journey.stop + journey.project
    const moves = Math.abs(at - f.at) > 1e-4
    f.at = at
    if (moves && delta < 1) {
      f.moving += delta
      f.drawn++
    } else {
      if (f.moving > 0.4) f.poor = f.drawn / f.moving < ROUGH ? f.poor + 1 : 0
      f.moving = f.drawn = 0
      // Dos viajes seguidos a tirones, y no uno: el primero carga con la preparación de los objetos. El cambio se hace en reposo.
      if (f.poor >= 2 && !f.tired) {
        f.tired = true
        onGiveUp()
      }
    }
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
    // Si va a tirones no se tantea: baja al mínimo de una vez.
    const poor = fps < POOR
    if (f.slow >= (poor ? 2 : 3)) {
      if (level < last) {
        f.before = { level, fps }
        return onChange(poor ? last : level + 1)
      }
      // Ni con lo mínimo se mueve: sigue la versión ligera, que tiene el mismo diseño y no cambia nada de sitio.
      if (poor) {
        f.done = true
        onGiveUp()
      }
    } else if (f.good >= CALM && level > best && !f.raised) {
      f.raised = true
      onChange(level - 1)
    }
  })
  return null
}
