import { useFrame, useLoader } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { serviceOf } from '../state'
import { getChoices, live, reducedMotion } from '../state'
import { COUNT, formations, isKnob, matterShapes, SECOND_SET } from './formations'
import { CAREER_STOP, caseAt, ease, journey, mood, PROJECTS_STOP } from './path'

const LAB = 6
const flat = new THREE.Vector3(1, 0, 0)
const front = new THREE.Vector3(0, 0, 1)
const tileIds = Array.from({ length: COUNT }, (_, i) => i).filter((i) => !isKnob(i))
const knobIds = Array.from({ length: COUNT }, (_, i) => i).filter(isKnob)

export function Pieces({ shadows }: { shadows: boolean }) {
  const { nodes } = useLoader(GLTFLoader, '/models/parts.glb') as unknown as { nodes: Record<string, THREE.Mesh> }
  const tiles = useRef<THREE.InstancedMesh>(null!)
  const knobs = useRef<THREE.InstancedMesh>(null!)

  /** Blender exporta con Y hacia arriba; aquí la cara de cada pieza mira a +Z. */
  const [tileShape, knobShape] = useMemo(
    () => [nodes.Tile, nodes.Knob].map((n) => n.geometry.clone().rotateX(Math.PI / 2)),
    [nodes],
  )
  // Con color propio desde el principio: si aparece después, hay que compilar el material otra vez.
  useLayoutEffect(() => {
    for (const mesh of [tiles.current, knobs.current]) mesh.setColorAt(0, new THREE.Color())
  }, [])
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.12 }),
    [],
  )
  const lab = useMemo(() => {
    const s = matterShapes.vivienda
    return { p: s.p.slice(), q: s.q.slice(), s: s.s.slice(), tint: s.tint.slice(), heat: new Float32Array(COUNT) }
  }, [])
  const rising = useMemo(() => {
    const s = formations[CAREER_STOP]
    return { ...s, p: s.p.slice(), q: s.q.slice(), s: s.s.slice() }
  }, [])
  const traits = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const r = (n: number) => (Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1)
        const dir = new THREE.Vector3(r(1.3) - 0.5, r(2.7) - 0.5, r(3.9) - 0.5).normalize()
        return { delay: r(5.1), dir, axis: new THREE.Vector3(r(7.3) - 0.5, r(8.9) - 0.5, r(9.7) - 0.5).normalize(), phase: r(11.9) * Math.PI * 2 }
      }),
    [],
  )
  const t = useMemo(
    () => ({
      m: new THREE.Matrix4(), p: new THREE.Vector3(), p2: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(),
      spin: new THREE.Quaternion(), s: new THREE.Vector3(), s2: new THREE.Vector3(), c: new THREE.Color(), c2: new THREE.Color(),
      base: new THREE.Color('#f3efe4'), goal: new THREE.Color(), dark: new THREE.Color(), time: 0, intro: 0,
    }),
    [],
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const { matter, papers } = getChoices()
    if (!reducedMotion) t.time += dt

    t.dark.copy(mood.accent).lerp(t.goal.set('#13221b'), 0.72)

    const from = Math.min(formations.length - 2, Math.floor(journey.stop))
    const f = journey.stop - from
    if (from === LAB || from === LAB - 1) {
      const goal = matterShapes[matter]
      const ready = papers.length / serviceOf(matter).papers.length
      for (let i = 0; i < COUNT; i++) {
        const rate = reducedMotion ? 1 : 1 - Math.exp(-(2.6 + traits[i].delay * 5) * dt)
        for (let n = 0; n < 3; n++) {
          lab.p[i * 3 + n] += (goal.p[i * 3 + n] - lab.p[i * 3 + n]) * rate
          lab.s[i * 3 + n] += (goal.s[i * 3 + n] - lab.s[i * 3 + n]) * rate
        }
        t.q.fromArray(lab.q, i * 4).slerp(t.q2.fromArray(goal.q, i * 4), rate).toArray(lab.q, i * 4)
        lab.tint[i] = goal.tint[i]
        lab.heat[i] += ((traits[i].delay < ready ? 1 : 0) - lab.heat[i]) * rate
      }
    }
    if (from === CAREER_STOP || from === CAREER_STOP - 1) {
      // Las piezas de los tramos por construir esperan en el suelo, alrededor de la base.
      const goal = formations[CAREER_STOP]
      for (let i = 0; i < COUNT; i++) {
        const { delay, phase } = traits[i]
        const u = ease((journey.column - goal.part[i]) * 1.5 - delay * 0.5)
        const [a, r] = [i * 2.4, 1.2 + Math.sqrt(delay) * 0.45]
        t.p.set(Math.cos(a) * r, -1.56, Math.sin(a) * r).lerp(t.p2.fromArray(goal.p, i * 3), u)
        t.p.y += Math.sin(u * Math.PI) * 0.7
        t.p.toArray(rising.p, i * 3)
        t.q.setFromAxisAngle(flat, -Math.PI / 2).multiply(t.spin.setFromAxisAngle(front, phase)).slerp(t.q2.fromArray(goal.q, i * 4), u).toArray(rising.q, i * 4)
        t.s.fromArray(goal.s, i * 3).multiplyScalar(0.72 + 0.28 * u).toArray(rising.s, i * 3)
      }
    }
    const shape = (n: number) => (n === LAB ? lab : n === CAREER_STOP ? rising : formations[n])
    const A = shape(from)
    const B = shape(from + 1)
    const zA = from > PROJECTS_STOP ? SECOND_SET : 0
    const zB = from + 1 > PROJECTS_STOP ? SECOND_SET : 0
    // Apertura: las piezas llegan sueltas y arman la balanza.
    t.intro = reducedMotion ? 1 : Math.min(1, t.intro + Math.min(delta, 0.12) / (journey.stop > 0.2 ? 0.5 : 2.2))
    const intro = t.intro
    const calm = journey.stop > 4.2 && journey.stop < 5.8 ? 0 : 1

    // Las piezas sueltas del pasillo solo pasan mientras la cámara avanza: quietas, taparían los textos.
    const drift = Math.max(ease(Math.abs(journey.stop - PROJECTS_STOP), 0.05, 0.4), ease(Math.abs(journey.project - caseAt() - 0.55), 0.06, 0.3))
    const loose = formations[PROJECTS_STOP].part

    const tone = (F: ReturnType<typeof shape>, i: number, out: THREE.Color) => {
      out.copy(F.tint[i] === 1 ? mood.accent : F.tint[i] === 2 ? t.dark : t.base)
      if (F === lab && F.tint[i] === 0) out.lerp(mood.accent, lab.heat[i])
      return out
    }
    // En reposo todas las piezas están en una sola figura: no hay nada que mezclar ni que girar.
    const rest = f === 0 ? A : f === 1 ? B : null
    const zRest = f === 0 ? zA : zB
    const write = (mesh: THREE.InstancedMesh, ids: number[]) => {
      ids.forEach((i, slot) => {
        const { delay, dir, axis, phase } = traits[i]
        const away = intro < 1 ? 1 - ease(intro * 1.6 - delay * 0.6) : 0
        const u = rest ? 0 : ease(f * 1.55 - delay * 0.55)
        const arc = rest ? 0 : Math.sin(u * Math.PI)
        if (rest) {
          t.p.fromArray(rest.p, i * 3)
          t.p.z += zRest
          t.q.fromArray(rest.q, i * 4)
          t.s.fromArray(rest.s, i * 3)
        } else {
          t.p.fromArray(A.p, i * 3)
          t.p.z += zA
          t.p2.fromArray(B.p, i * 3)
          t.p2.z += zB
          t.p.lerp(t.p2, u).addScaledVector(dir, arc * (0.9 + delay * 1.5))
          t.q.fromArray(A.q, i * 4).slerp(t.q2.fromArray(B.q, i * 4), u)
          t.s.fromArray(A.s, i * 3).lerp(t.s2.fromArray(B.s, i * 3), u)
        }
        if (loose[i] && Math.abs(journey.stop - PROJECTS_STOP) < 0.4) t.s.multiplyScalar(drift)
        if (away > 0) {
          t.p.addScaledVector(dir, away * (3 + delay * 5))
          t.q.multiply(t.spin.setFromAxisAngle(axis, away * 4))
        }
        if (arc > 0.001) t.q.multiply(t.spin.setFromAxisAngle(axis, u * Math.PI * 2))

        const still = (1 - arc) * calm
        const breath = Math.sin(t.time * 1.1 + phase) * 0.012 + Math.sin(t.time * 0.8 + t.p.y * 2.4 + t.p.x) * 0.022
        const near = Math.exp(-((t.p.x - live.pointer.x * 1.8) ** 2 + (t.p.y - live.pointer.y * 1.6) ** 2) * 2.2) * 0.1
        t.p2.set(0, 0, 1).applyQuaternion(t.q)
        t.p.addScaledVector(t.p2, still * (breath + (t.p2.z > 0 ? near : 0)))
        mesh.setMatrixAt(slot, t.m.compose(t.p, t.q, t.s))

        mesh.setColorAt(slot, rest ? tone(rest, i, t.c) : tone(A, i, t.c).lerp(tone(B, i, t.c2), u))
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    write(tiles.current, tileIds)
    write(knobs.current, knobIds)
  })

  return (
    <>
      <instancedMesh ref={tiles} args={[tileShape, material, tileIds.length]} frustumCulled={false} castShadow={shadows} receiveShadow={shadows} />
      <instancedMesh ref={knobs} args={[knobShape, material, knobIds.length]} frustumCulled={false} castShadow={shadows} receiveShadow={shadows} />
    </>
  )
}

useLoader.preload(GLTFLoader, '/models/parts.glb')
