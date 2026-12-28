import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { MotionConfig } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { film, rolling } from './film'
import { startScroll } from './scroll'
import { reducedMotion } from './state'
import { Header } from './sections/Header'
import { Hero } from './sections/Hero'
import { Services } from './sections/Services'
import { Projects } from './sections/Projects'
import { Prepare } from './sections/Prepare'
import { Process } from './sections/Process'
import { Career } from './sections/Career'
import { Fees } from './sections/Fees'
import { Situations } from './sections/Situations'
import { Contact } from './sections/Contact'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)

// Se pide apenas arranca el video, y no cuando React termina de pintar.
const scene = rolling.then(() => import('./scene/Stage'))
scene.catch(() => {})
const Stage = lazy(() => scene)

/** Segundo del video en el que él ya está quieto, con los brazos cruzados. */
const SETTLED = 6
const GESTURES = ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'] as const

/**
 * Montar la escena 3D ocupa la tarjeta gráfica y congela el video: se espera a que él termine de llegar.
 * Si la persona ya quiere avanzar, o no hay video andando, se monta enseguida.
 */
function useStageTime() {
  const [due, setDue] = useState(() => !film?.isConnected)
  useEffect(() => {
    if (due || !film) return
    const go = () => setDue(true)
    const look = () => film!.currentTime >= SETTLED && go()
    const late = setTimeout(go, (SETTLED + 3) * 1000)
    film.addEventListener('timeupdate', look)
    film.addEventListener('error', go)
    for (const name of GESTURES) window.addEventListener(name, go, { passive: true })
    return () => {
      clearTimeout(late)
      film!.removeEventListener('timeupdate', look)
      film!.removeEventListener('error', go)
      for (const name of GESTURES) window.removeEventListener(name, go)
    }
  }, [due])
  return due
}

function supportsWebGL() {
  try {
    // Si solo hay dibujo por programa, sin tarjeta gráfica, el 3D iría a tirones: mejor la versión con imágenes.
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const drawnBy = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    // Los teléfonos permiten pocos contextos a la vez: este se devuelve enseguida.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(drawnBy)
  } catch {
    return false
  }
}

/** Ancho del texto de una línea, que suele ser menor que el de su columna. */
function textWidth(line: Element) {
  const range = document.createRange()
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
  let [left, right] = [Infinity, -Infinity]
  while (walk.nextNode()) {
    range.selectNodeContents(walk.currentNode)
    const box = range.getBoundingClientRect()
    if (!box.width) continue
    left = Math.min(left, box.left)
    right = Math.max(right, box.right)
  }
  return Math.max(0, right - left)
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(() => !('WebGL2RenderingContext' in window))
  const [ready, setReady] = useState(false)
  const due = useStageTime()
  // La prueba enciende la tarjeta gráfica y también trabaría el video: se hace justo antes de montar la escena.
  const able = useMemo(() => !due || supportsWebGL(), [due])
  const flat = failed || !able
  const onReady = useCallback(() => setReady(true), [])
  const onError = useCallback(() => setFailed(true), [])

  // La escena ya muestra el video: se retira el de `index.html`.
  useEffect(() => {
    if (ready || flat) document.getElementById('entrada')?.classList.add('lista')
    if (flat) film?.pause()
  }, [ready, flat])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-scenes', !flat)
    if (!flat) return startScroll()
    // Un enlace directo a una sección llega antes de que exista la página.
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [flat])

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>('.solid').forEach((el) => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 36px',
          end: 'bottom 36px',
          onToggle: (self) => {
            const page = document.documentElement
            page.toggleAttribute('data-over-solid', self.isActive)
            if (!self.isActive) return
            const { backgroundColor, color } = getComputedStyle(el)
            page.style.setProperty('--bar', backgroundColor)
            page.style.setProperty('--bar-fg', color)
          },
        })
      })
      ScrollTrigger.create({
        trigger: '#contacto',
        start: 'top 80px',
        end: '+=99999',
        onToggle: (self) => document.documentElement.toggleAttribute('data-at-contact', self.isActive),
      })
      if (reducedMotion) return
      gsap.utils.toArray<HTMLElement>('[data-fade]').forEach((el) => {
        const section = el.closest('section')!
        gsap.fromTo(
          el,
          { autoAlpha: 1 },
          { autoAlpha: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: section, start: 'bottom 88%', end: 'bottom 52%', scrub: true } },
        )
      })
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        SplitText.create(el, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'line',
          autoSplit: true,
          // Una línea se dibuja, el texto sale de detrás y la línea se recoge.
          onSplit: (split) => {
            const rules = split.masks.map((mask, i) => {
              const rule = mask.appendChild(document.createElement('i'))
              rule.className = 'rise-line'
              rule.style.width = `${textWidth(split.lines[i])}px`
              return rule
            })
            return gsap
              .timeline({ delay: 0.05, scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
              .fromTo(rules, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.32, ease: 'power3.out', stagger: 0.08 })
              .from(split.lines, { yPercent: 108, duration: 0.55, ease: 'power4.out', stagger: 0.08 }, 0.08)
              .to(rules, { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.5, ease: 'power3.inOut', stagger: 0.08 }, 0.5)
          },
        })
      })
    },
    { scope: root },
  )

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={flat ? 'flat' : undefined} data-ready={ready} data-entering={due ? undefined : ''}>
        <a className="skip" href="#casos">Saltar a los casos</a>
        {!flat && due && (
          <div className="stage" aria-hidden="true">
            <SceneBoundary onError={onError}>
              <Suspense fallback={null}>
                <Stage onReady={onReady} onLost={onError} />
              </Suspense>
            </SceneBoundary>
          </div>
        )}
        <Header />
        <main>
          <Hero flat={flat} />
          <Services flat={flat} />
          <Situations />
          <Projects flat={flat} />
          <Prepare />
          <Career />
          <Process />
          <Fees />
          <Contact />
        </main>
      </div>
    </MotionConfig>
  )
}
