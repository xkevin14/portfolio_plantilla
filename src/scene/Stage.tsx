import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { usePlace } from '../scroll'
import { live } from '../state'
import { Aura } from './Aura'
import { Gallery } from './Gallery'
import { Hologram } from './Hologram'
import { Notes } from './Notes'
import { Pieces } from './Pieces'
import { Portrait } from './Portrait'
import { firstLevel, Quality } from './Quality'
import { Warmup } from './Warmup'
import { SCREEN, SECOND_SET } from './formations'
import { advance, caseAt, ease, FOV, journey, measureSlots, mixMood, mood, moveSphere, placeCamera, PROJECTS_STOP } from './path'

/** Cierto mientras una sección de fondo sólido tapa la pantalla entera. */
function useCovered() {
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    const solids = [...document.querySelectorAll('.solid')]
    const look = () => setCovered(solids.some((el) => {
      const { top, bottom } = el.getBoundingClientRect()
      return top <= 0 && bottom >= document.documentElement.clientHeight
    }))
    look()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => {
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    }
  }, [])
  return covered
}

function Director() {
  const { scene, camera, size } = useThree()
  const rim = useRef<THREE.DirectionalLight>(null!)
  const key = useRef<THREE.DirectionalLight>(null!)
  const fog = useMemo(() => new THREE.Fog('#06110e', 18, 48), [])
  const background = useMemo(() => new THREE.Color('#06110e'), [])
  const tone = useRef('')
  const frame = useRef(0)
  const lastStop = useRef(-1)

  useEffect(() => {
    scene.background = background
    scene.fog = fog
  }, [scene, background, fog])

  useFrame((_, delta) => {
    if (frame.current++ % 12 === 0 && size.width < size.height) measureSlots(size.width, size.height)
    advance(Math.min(delta, 0.1))
    mixMood()
    moveSphere()
    placeCamera(camera as THREE.PerspectiveCamera, size.width, size.height)
    background.copy(mood.bg)
    fog.color.copy(mood.bg)
    const inCases = Math.abs(journey.stop - PROJECTS_STOP) < 0.5
    const focus = inCases ? SCREEN.first - caseAt() * SCREEN.gap : journey.stop > 5.5 ? SECOND_SET : 0
    fog.near = size.width < size.height ? 30 : 18
    // En teléfonos bajos el objeto se aleja para caber: la niebla retrocede con él.
    if (size.width < size.height) fog.near = Math.max(30, (Math.hypot(camera.position.x, camera.position.y, camera.position.z - focus) + 8) * ease(Math.abs(journey.stop - PROJECTS_STOP), 0.6, 1))
    fog.near += 30 * (1 - ease(journey.stop, 0.3, 0.9))
    fog.far = fog.near + 30
    // En los casos la niebla esconde el resto del pasillo detrás de cada maqueta.
    const hush = 1 - ease(Math.abs(journey.stop - PROJECTS_STOP), 0.1, 0.6)
    fog.near = THREE.MathUtils.lerp(fog.near, 9, hush)
    fog.far = THREE.MathUtils.lerp(fog.far, 15.5, hush)
    key.current.position.set(3.5, 5.5, focus + 5)
    key.current.target.position.set(0, 0, focus)
    key.current.target.updateMatrixWorld()
    // Con la figura quieta la sombra apenas cambia: se rehace uno de cada cuatro cuadros.
    const { shadow } = key.current
    shadow.autoUpdate = false
    if (inCases || journey.stop !== lastStop.current || frame.current % 4 === 0 || frame.current < 240) shadow.needsUpdate = true
    lastStop.current = journey.stop
    rim.current.color.copy(mood.accent)
    rim.current.position.set(-5, 1.5, focus - 4)
    rim.current.target.position.set(0, 0, focus)
    rim.current.target.updateMatrixWorld()

    const { r, g, b } = mood.bg
    const next = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.24 ? 'light' : 'dark'
    if (next !== tone.current) document.documentElement.dataset.tone = tone.current = next
  }, -1)

  return (
    <>
      <directionalLight ref={key} intensity={2.7} color="#ffe6c2" castShadow shadow-mapSize={[768, 768]} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-4, 4, 4, -4, 0.5, 16]} />
      </directionalLight>
      <directionalLight ref={rim} intensity={3.2} />
      <ambientLight intensity={0.25} />
    </>
  )
}

export default function Stage({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  const phone = window.innerWidth < 760
  const sharpest = Math.min(window.devicePixelRatio, phone ? 1.5 : 1.75)
  // Resoluciones de mayor a menor. Por debajo de un punto por píxel solo si el equipo no puede con más.
  const [steps] = useState(() => [...new Set([sharpest, Math.min(sharpest, 1.25), Math.min(sharpest, 1), Math.min(sharpest, 0.8)])])
  const [level, setLevel] = useState(() => firstLevel(steps.length - 1))
  const covered = useCovered()
  const [awake, setAwake] = useState(false)
  const wake = useCallback(() => setAwake(true), [])
  const [settled, setSettled] = useState(false)
  const [arrived, setArrived] = useState(false)
  const { stop } = usePlace()
  const [farthest, setFarthest] = useState(0)
  if (stop > farthest) setFarthest(stop)
  const start = useCallback(() => {
    onReady()
    setTimeout(() => setSettled(true), 1500)
    // Lo de más abajo espera a que él termine de entrar, o llega un par de escenas antes de hacer falta.
    setTimeout(() => setArrived(true), 6500)
  }, [onReady])

  // Los equipos justos también dejan el desenfoque de los cristales, que se recalcula en cada cuadro.
  useEffect(() => void document.documentElement.toggleAttribute('data-light', phone || level > 0), [phone, level])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      live.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      live.pointer.y = 1 - (e.clientY / window.innerHeight) * 2
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <Canvas
      shadows={phone ? false : 'percentage'}
      dpr={steps[level]}
      frameloop={awake && !covered ? 'always' : 'never'}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}
      camera={{ fov: FOV, near: 0.1, far: 90, position: [0, 0, 9] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      {settled && <Quality level={level} last={steps.length - 1} onChange={setLevel} onGiveUp={onLost} />}
      <Director />
      <Suspense fallback={null}>
        <Pieces shadows={!phone} />
        <Portrait onShow={start} />
        <Hologram />
        <Aura />
        <Warmup onReady={wake} />
      </Suspense>
      <Suspense fallback={null}>{(arrived || farthest > 1) && <Gallery />}</Suspense>
      <Notes />
    </Canvas>
  )
}
