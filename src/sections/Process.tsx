import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef } from 'react'
import { steps, stops } from '../content'
import { reducedMotion } from '../state'
import { TwoTone } from './TwoTone'

const HOP = 0.4
const rays = Array.from({ length: 10 }, (_, i) => i * 36)

/** Movimientos encadenados: la bola salta de peldaño en peldaño y cada golpe hace aparecer el paso. El último la convierte en un visto bueno. */
export function Process() {
  const stairs = useRef<HTMLDivElement>(null)

  useGSAP(
    (_, contextSafe) => {
      if (reducedMotion) return
      const list = stairs.current!
      const items = gsap.utils.toArray<HTMLElement>('li', list)
      const texts = items.map((li) => li.querySelectorAll('h3, p'))
      gsap.set(texts.flatMap((t) => [...t]), { opacity: 0, y: 16 })
      gsap.set('.done', { opacity: 0 })
      const play = contextSafe!(() => {
        const size = 14
        const spots = items.map((li) => ({ x: li.offsetLeft + li.offsetWidth - 40, y: li.offsetTop - size }))
        const tl = gsap.timeline({ delay: 0.1 })
        tl.set('.ball', { x: spots[0].x - 130, y: spots[0].y - 150, opacity: 1 })
        spots.forEach((to, i) => {
          const start = i * HOP
          const from = i ? spots[i - 1] : { x: to.x - 130, y: to.y - 150 }
          const top = Math.min(from.y, to.y) - (i ? 46 : 0)
          tl.to('.ball', { x: to.x, duration: HOP, ease: 'none' }, start)
          if (i) tl.to('.ball', { y: top, duration: HOP * 0.45, ease: 'power2.out' }, start)
          tl.to('.ball', { y: to.y, duration: HOP * (i ? 0.55 : 1), ease: 'power2.in' }, start + (i ? HOP * 0.45 : 0))
          // El peldaño cede con el golpe y suelta su texto.
          tl.to(items[i], { y: 7, duration: 0.08, ease: 'power2.out' }, start + HOP)
          tl.to(items[i], { y: 0, duration: 0.5, ease: 'back.out(2.5)' }, start + HOP + 0.08)
          tl.to(texts[i], { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06 }, start + HOP)
        })
        const end = spots.length * HOP
        tl.set('.ball', { opacity: 0 }, end + 0.04)
          .set('.done', { opacity: 1 }, end + 0.04)
          .from('.done circle', { scale: 0.4, svgOrigin: '32 32', duration: 0.4, ease: 'back.out(2)' }, end + 0.04)
          .fromTo('.done .ray', { strokeDasharray: '0 1', strokeDashoffset: 0 }, { strokeDasharray: '1 1', duration: 0.22, ease: 'power2.out' }, end + 0.04)
          .to('.done .ray', { strokeDashoffset: -1, duration: 0.3, ease: 'power2.out' }, end + 0.26)
          .from('.done .tick', { strokeDashoffset: 1, duration: 0.3, ease: 'power2.out' }, end + 0.18)
      })
      const seen = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return
          seen.disconnect()
          play()
        },
        { threshold: 0.6 },
      )
      seen.observe(list)
      return () => seen.disconnect()
    },
    { scope: stairs },
  )

  return (
    <section className="track process" data-stop="8" aria-labelledby="proceso" style={{ '--bg': stops[8].bg, '--accent': stops[8].accent } as React.CSSProperties}>
      <div className="sticky process-view" data-fade>
        <h2 id="proceso" className="title" data-reveal><TwoTone lines={['Metodología', 'de trabajo']} /></h2>
        <div ref={stairs} className="stairs-box">
          <ol className="stairs">
            {steps.map((s, i) => (
              <li key={s.name}>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
                {i === steps.length - 1 && (
                  <svg className="done" viewBox="0 0 64 64" aria-hidden="true">
                    {rays.map((a) => <path key={a} className="ray" d="M32 11V3" pathLength="1" transform={`rotate(${a} 32 32)`} />)}
                    <circle cx="32" cy="32" r="15" />
                    <path className="tick" d="M25 32.500l5 5 9.500-10.500" pathLength="1" />
                  </svg>
                )}
              </li>
            ))}
          </ol>
          <i className="ball" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
