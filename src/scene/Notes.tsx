import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { career, services } from '../content'
import { CAREER_STOP, ease, gap, journey, SECOND_SET, travel } from './path'

/** Mueve cada anotación con el punto del objeto que señala. */
export function Notes() {
  const at = useMemo(() => new THREE.Vector3(), [])
  const last = useMemo(() => new Map<HTMLElement, number>(), [])
  const widths = useMemo(() => new Map<string, number>(), [])
  useFrame(({ camera, size }) => {
    /** En vertical, el texto va encima o debajo del objeto y una línea lo une con su punto. */
    const lead = (el: HTMLElement, id: string, x: number, y: number, tall: [number, number]) => {
      const text = el.firstElementChild as HTMLElement
      const key = `${id} ${size.width}`
      if (!widths.get(key)) widths.set(key, text.offsetWidth)
      const wide = widths.get(key)!
      const [high, above] = [22, tall[1] > 0]
      at.set(tall[0], tall[1], 0).project(camera)
      const cx = THREE.MathUtils.clamp(((at.x + 1) / 2) * size.width, 14 + wide / 2, size.width - 14 - wide / 2)
      const cy = THREE.MathUtils.clamp(((1 - at.y) / 2) * size.height, gap.top + high / 2, gap.bottom - high / 2 - 4)
      // La línea llega al borde del texto, no a su centro.
      const [dx, dy] = [THREE.MathUtils.clamp(x, cx - wide / 2 + 8, cx + wide / 2 - 8) - x, cy + (above ? high / 2 : -high / 2) - y]
      el.style.setProperty('--len', `${Math.hypot(dx, dy)}px`)
      el.style.setProperty('--turn', `${Math.atan2(dy, dx)}rad`)
      el.style.setProperty('--tx', `${cx - x - wide / 2}px`)
      el.style.setProperty('--ty', `calc(${cy - y}px - 50%)`)
    }
    const pin = (id: string, [x, y, z]: [number, number, number], shown: number, tall?: [number, number]) => {
      const el = document.getElementById(id)
      if (!el) return
      if (last.get(el) !== shown) el.style.opacity = String(shown)
      last.set(el, shown)
      if (shown === 0) return
      at.set(x, y, z).project(camera)
      const [px, py] = [((at.x + 1) / 2) * size.width, ((1 - at.y) / 2) * size.height]
      el.style.transform = `translate(${px}px, ${py}px)`
      if (tall && size.width <= size.height) lead(el, id, px, py, tall)
    }
    services.forEach((s, i) => {
      const near = 1 - ease(Math.abs(journey.stop - i - 1), 0.12, 0.3)
      s.notes.forEach((note, n) => pin(`nota-${i}-${n}`, [note.at[0], note.at[1] + travel(i + 1), note.at[2]], near, note.tall))
    })
    const near = 1 - ease(Math.abs(journey.stop - CAREER_STOP), 0.12, 0.3)
    career.forEach((c, i) => pin(`etapa-${i}`, [c.at[0], c.at[1] + travel(CAREER_STOP), c.at[2] + SECOND_SET], near * ease(journey.column - i, 0.55, 0.95)))
  })
  return null
}
