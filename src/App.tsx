import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { MotionConfig } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { needsLite, rememberLite } from './device'
import { arrival, filmLoaded } from './film'
import { Lite } from './lite/Lite'
import { startScroll } from './scroll'
import { reducedMotion, softMotion } from './state'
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
import { Onward } from './sections/Onward'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)

const lite = needsLite()
// Se pide de inmediato, y no cuando React termina de pintar. La versión ligera no baja el motor 3D.
const scene = lite ? null : import('./scene/Stage')
scene?.catch(() => {})
const Stage = lazy(() => scene ?? import('./scene/Stage'))
/** Lo que se le espera a la escena 3D una vez descargado el video, en milisegundos. */
const PATIENCE = 8000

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
  const [light, setLight] = useState(lite)
  /** La escena 3D sigue puesta hasta que la ligera, debajo, tiene sus dibujos. */
  const [heavy, setHeavy] = useState(!lite)
  const dropScene = useCallback(() => setHeavy(false), [])
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  /** El 3D falló o va a tirones: sigue la versión ligera, en el mismo sitio de la página. */
  const onError = useCallback(() => {
    rememberLite()
    setLight(true)
  }, [])

  // La escena ya muestra el video: se retira el de `index.html`.
  useEffect(() => {
    if (ready && heavy) document.getElementById('entrada')?.classList.add('lista')
  }, [ready, heavy])

  // Un equipo que tarda tanto en preparar la escena tampoco la movería bien. No se recuerda: pudo estar ocupado con otra cosa.
  useEffect(() => {
    if (light) return
    let id = 0
    void filmLoaded.then(() => {
      id = window.setTimeout(() => arrival.phase === 'wait' && !arrival.steady && setLight(true), PATIENCE)
    })
    return () => clearTimeout(id)
  }, [light])

  useEffect(() => {
    return startScroll()
  }, [])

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
    <MotionConfig reducedMotion={reducedMotion || softMotion ? 'always' : 'never'}>
      <div ref={root} data-ready={ready}>
        <a className="skip" href="#casos">Saltar a los casos</a>
        {light && <Lite alone={!heavy} onReady={dropScene} />}
        {heavy && (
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
          <Hero />
          <Services />
          <Situations />
          <Projects />
          <Prepare />
          <Career />
          <Process />
          <Fees />
          <Contact />
        </main>
        <Onward last="contacto" />
      </div>
    </MotionConfig>
  )
}
