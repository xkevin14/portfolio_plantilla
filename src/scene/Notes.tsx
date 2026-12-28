import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { career, services } from '../content'
import { SECOND_SET } from './formations'
import { CAREER_STOP, ease, journey } from './path'

/** Mueve cada anotación con el punto del objeto que señala. */
export function Notes() {
  const at = useMemo(() => new THREE.Vector3(), [])
  const last = useMemo(() => new Map<HTMLElement, number>(), [])
  useFrame(({ camera, size }) => {
    const pin = (id: string, [x, y, z]: [number, number, number], shown: number) => {
      const el = document.getElementById(id)
      if (!el) return
      if (last.get(el) !== shown) el.style.opacity = String(shown)
      last.set(el, shown)
      if (shown === 0) return
      at.set(x, y, z).project(camera)
      el.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px)`
    }
    services.forEach((s, i) => {
      const near = 1 - ease(Math.abs(journey.stop - i - 1), 0.12, 0.3)
      s.notes.forEach((note, n) => pin(`nota-${i}-${n}`, note.at, near))
    })
    const near = 1 - ease(Math.abs(journey.stop - CAREER_STOP), 0.12, 0.3)
    career.forEach((c, i) => pin(`etapa-${i}`, [c.at[0], c.at[1], c.at[2] + SECOND_SET], near * ease(journey.column - i, 0.55, 0.95)))
  })
  return null
}
