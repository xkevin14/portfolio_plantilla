import { createPortal, invalidate, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Espera a que la tarjeta gráfica termine de compilar, preguntando sin detenerla. */
async function compiled(gl: THREE.WebGLRenderer) {
  const programs = () => (gl.info.programs ?? []) as unknown as { isReady: () => boolean }[]
  for (const end = performance.now() + 6000; performance.now() < end && !programs().every((p) => p.isReady()); ) await pause(16)
}

type PanelProps = { ring?: boolean; intensity: number; color: string; position: [number, number, number]; scale: number | [number, number, number] }
/** Panel de luz que se refleja en las piezas. */
const Panel = ({ ring, intensity, color, position, scale }: PanelProps) => (
  <mesh position={position} scale={scale} ref={(mesh) => void mesh?.lookAt(0, 0, 0)}>
    {ring ? <ringGeometry args={[0.25, 0.5, 64]} /> : <planeGeometry />}
    <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} color={new THREE.Color(color).multiplyScalar(intensity)} />
  </mesh>
)

/**
 * Prepara la escena sin congelar la página, para que el video de la entrada siga corriendo.
 * Dibujar con un programa a medio compilar detiene al navegador entero: aquí primero se encargan todos,
 * se espera a que estén y solo entonces se empieza a dibujar.
 */
export function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const [lights] = useState(() => new THREE.Scene())
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const reflections = new THREE.PMREMGenerator(gl)
    const reflect = () => reflections.fromScene(lights, 0, 0.1, 1000, { size: 128 })
    const prepare = async () => {
      // Ensayo: recorre los mismos pasos, pero encarga los programas en vez de dibujar.
      const render = gl.render
      gl.render = (s, c) => void gl.compile(s, c)
      try {
        reflect().dispose()
      } finally {
        gl.render = render
      }
      await compiled(gl)
      scene.environment = reflect().texture
      gl.compile(scene, camera)
      await compiled(gl)
    }
    prepare()
      .catch(console.error)
      .finally(() => {
        onReady()
        requestAnimationFrame(() => invalidate())
      })
  }, [gl, scene, camera, lights, onReady])

  return createPortal(
    <>
      <Panel intensity={2.2} color="#ffe9cc" position={[4, 5, 3]} scale={[5, 3, 1]} />
      <Panel intensity={0.9} color="#a9c8d8" position={[-6, 1, 2]} scale={[2, 7, 1]} />
      <Panel ring intensity={1.3} color="#ffffff" position={[0, -5, 3]} scale={3} />
      <Panel intensity={0.5} color="#ffffff" position={[0, 0, -7]} scale={[12, 4, 1]} />
    </>,
    lights,
  )
}

/** Encarga los programas de lo que se carga más tarde, antes de que haga falta verlo. */
export function Precompile() {
  const { gl, scene, camera } = useThree()
  useEffect(() => void gl.compile(scene, camera), [gl, scene, camera])
  return null
}
