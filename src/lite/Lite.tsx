import { useEffect, useRef, useState } from 'react'
import { projects, services, stops, type Matter } from '../content'
import { arrival, film, noScene } from '../film'
import { advance, caseAt, CAREER_STOP, clamp, coverDistance, damp, ease, freeBox, journey, measureSlots, passed, PROJECTS_STOP, restCenter, restDistance, shots, SPAN } from '../scene/track'
import { pinner } from '../scene/pins'
import { live, reducedMotion, softMotion, useChoices } from '../state'
import cases from './cases.json'
import './lite.css'

/** Medidas con las que `scripts/dibujos` dibuja los objetos, en unidades de la escena. */
const SIDE = 7
const SPHERE = 7.6
const CASE = { w: 7, h: 6.2, below: 0.28 }
const FROM = restDistance(1, 16 / 9)
/** El video repite el reposo desde este segundo. */
const REST = 8

const DRAWN: Record<Matter, string> = { vivienda: 'casa', contratos: 'contrato', trabajo: 'maletin', herencias: 'llave' }
const FIGURES = [
  ...services.map((s, i) => ({ stop: i + 1, name: DRAWN[s.id], sphere: true })),
  { stop: 6, name: '', sphere: false },
  { stop: CAREER_STOP, name: 'columna', sphere: false },
  { stop: 8, name: 'escalones', sphere: false },
  { stop: 9, name: 'equilibrio', sphere: false },
]

/** Columnas y filas de la tira de un caso. La de la lupa trae el doble de pasos y no los funde: se vería doble. */
const strip = (id: string) => (id === 'clausula' ? { cols: 8, rows: 5 } : { cols: 5, rows: 4, blend: true })

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => `rgb(${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t)).join(' ')})`

/** Escribe un estilo solo si cambió: lo que está quieto no le cuesta nada al equipo. */
const written = new WeakMap<Element, Record<string, string>>()
function put(el: HTMLElement | null, style: Record<string, string>) {
  if (!el) return
  const was = written.get(el) ?? {}
  for (const key in style) if (was[key] !== style[key]) el.style.setProperty(key, style[key])
  written.set(el, { ...was, ...style })
}
const px = (n: number) => `${n.toFixed(1)}px`

/** Luz de color detrás del objeto, con el horizonte que marca el piso. La caída es la de la escena 3D (`src/scene/Aura.tsx`). */
const fall = (glow: string) => `radial-gradient(closest-side, ${['ff 14%', 'e3 20%', '96 30%', '5e 40%', '36 50%', '1e 60%', '0e 70%', '00 88%'].map((s) => glow + s).join(', ')})`
const Halo = ({ glow }: { glow: string }) => (
  <div className="lite-halo" style={{ background: fall(glow) }}>
    <i style={{ background: `radial-gradient(closest-side, #ffe2b0cc, ${glow} 40%, ${glow}00)` }} />
    <b style={{ background: `radial-gradient(50% 100% at 50% 0, ${glow}99, ${glow}00)` }} />
  </div>
)

/** Descomprime el dibujo en cuanto baja: si se deja para cuando hace falta, el objeto llega tarde. */
const warm = (img: HTMLImageElement | null) => void img?.decode().catch(() => {})

/** Tira de pasos de una animación y, encima, el dibujo final a toda nitidez. */
const Drawing = ({ name, cols, rows, blend }: { name: string; cols: number; rows: number; blend?: boolean }) => (
  <>
    {[0, 1].slice(blend ? 0 : 1).map((k) => (
      <div key={k} className="lite-film" data-film={k}><img src={`/drawn/${name}-pasos.webp`} alt="" decoding="sync" ref={warm} style={{ width: `${cols * 100}%`, height: `${rows * 100}%` }} /></div>
    ))}
    <img className="lite-still" src={`/drawn/${name}.webp`} alt="" decoding="sync" ref={warm} />
  </>
)

/** Enseña el paso `at` (con decimales) de una tira; con dos capas, un paso se funde con el siguiente. */
function play(box: HTMLElement, at: number, cols: number, rows: number) {
  const last = cols * rows - 1
  const [i, done] = [Math.min(last, Math.floor(at + 1e-4)), at > last - 0.02]
  const films = box.querySelectorAll<HTMLElement>('.lite-film')
  films.forEach((film, k) => {
    const step = Math.min(last, films.length > 1 ? i + k : Math.round(at))
    put(film.firstElementChild as HTMLElement, { transform: `translate(${(-(step % cols) * 100) / cols}%, ${(-Math.floor(step / cols) * 100) / rows}%)` })
    put(film, { opacity: done ? '0' : k && films.length > 1 ? (at - i).toFixed(2) : '1' })
  })
  put(box.querySelector<HTMLElement>('.lite-still'), { opacity: done ? '1' : '0' })
}

/**
 * Versión ligera de la escena, para equipos sin gráfica o que no dan para el 3D: los mismos objetos, ya dibujados, con el mismo
 * recorrido, las mismas luces y los mismos gestos. El equipo solo tiene que moverlos.
 */
export function Lite({ alone, onReady }: { alone: boolean; onReady: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const { matter } = useChoices()
  /** Cuánto se ha contado de cada caso, de 0 a 1. */
  const told = useRef([0, 0, 0, 0]).current
  /** Hasta qué parada se han pedido los dibujos: se adelantan dos. */
  const [reach, setReach] = useState(() => Math.min(9, Math.max(2, Math.ceil(journey.stop) + 2)))

  useEffect(() => {
    document.documentElement.toggleAttribute('data-light', true)
    document.documentElement.dataset.tone = 'dark'
    // El objeto que toca llega antes de abrir o de retirar la escena 3D; los demás, según se avanza.
    const stop = Math.max(1, Math.round(journey.stop))
    const here = stop === PROJECTS_STOP ? '[data-case] img' : `[data-stop="${stop}"] img`
    const first = [...root.current!.querySelectorAll<HTMLImageElement>(here)].map((i) => i.decode().catch(() => {}))
    void Promise.race([Promise.all(first), new Promise((r) => setTimeout(r, 3000))]).then(() => {
      noScene()
      onReady()
    })
  }, [onReady])

  useEffect(() => {
    if (!alone) return
    // Si antes hubo escena 3D, ella retiró la portada de `index.html`: vuelve, porque aquí el video se ve ahí.
    const cover = document.getElementById('entrada')
    cover?.classList.remove('lista')
    if (!film) {
      // Sin video, la foto final: ya quieto, con los brazos cruzados.
      const photo = Object.assign(new Image(), { alt: '', src: '/person/abogado.webp' })
      const frame = document.createElement('div')
      frame.append(photo)
      photo.decode().then(() => cover?.append(frame), () => {})
      return () => frame.remove()
    }
    const video = film
    video.onended = () => {
      video.currentTime = REST
      void video.play().catch(() => {})
    }
    return () => void (video.onended = null)
  }, [alone])

  useEffect(() => {
    const layer = root.current!
    const back = layer.querySelector<HTMLElement>('.lite-back')!
    const figures = FIGURES.map((f) => ({ ...f, el: layer.querySelector<HTMLElement>(`[data-stop="${f.stop}"]`)! }))
    const models = cases.map((c) => ({ ...c, el: layer.querySelector<HTMLElement>(`[data-case="${c.id}"]`)! }))
    const pin = pinner()
    const contact = document.getElementById('contacto')
    const chip = document.getElementById('cifra')
    const chipSize = { w: 0, h: 0 }
    let [id, before, frame, seen, still] = [0, performance.now(), 0, '', 0]
    let box = null as ReturnType<typeof freeBox>
    let goal = null as ReturnType<typeof freeBox>

    let [w, h] = [layer.offsetWidth, layer.offsetHeight]
    const resized = new ResizeObserver(([entry]) => ([w, h] = [entry.contentRect.width, entry.contentRect.height]))
    resized.observe(layer)

    const draw = (now: number) => {
      id = requestAnimationFrame(draw)
      const dt = Math.min((now - before) / 1000, 0.1)
      before = now
      const [tall, aspect] = [w < h, w / h]
      const away = Math.abs(journey.stop - PROJECTS_STOP)
      if (frame++ % 12 === 0) {
        if (tall && away > 0.4) measureSlots(w, h)
        if (away < 0.7) {
          goal = freeBox(w, h) ?? goal
          if (chip) Object.assign(chipSize, { w: chip.offsetWidth, h: chip.offsetHeight })
        }
      }
      // Mientras la escena 3D siga puesta, el recorrido lo mueve ella.
      if (alone) advance(dt)

      const { stop, project, column } = journey
      // Con todo quieto no hay nada que volver a colocar. Unos cuadros de margen dejan llegar a los huecos.
      const key = [stop, project, column, w, h, told, live.goal.scene, stop > 8.4 ? window.scrollY : 0, goal && Object.values(goal)].join()
      still = key === seen ? still + 1 : 0
      seen = key
      if (still > 40) return
      if (stop > reach - 1.2 && reach < 9) setReach(Math.min(9, Math.ceil(stop) + 2))

      // Fondo: cada parada trae su color, y cada caso el suyo.
      const k = clamp(Math.floor(project - 0.55), 0, 2)
      const inCases = mix(projects[k].light.bg, projects[k + 1].light.bg, ease(project - 0.55 - k, 0.2, 0.7))
      const tint = (i: number) => (i === PROJECTS_STOP ? `#${inCases.match(/\d+/g)!.map((n) => (+n).toString(16).padStart(2, '0')).join('')}` : stops[i].bg)
      const i = Math.min(8, Math.floor(stop))
      put(back, { 'background-color': mix(tint(i), tint(i + 1), ease(stop - i, 0.25, 0.75)), opacity: ease(stop, 0.25, 0.85).toFixed(3) })

      // Objetos de cada parada.
      const past = stop > 8.4 && contact ? Math.max(0, -contact.getBoundingClientRect().top) : 0
      for (const f of figures) {
        const near = 1 - Math.abs(stop - f.stop)
        const show = near > 0.02
        put(f.el, { display: show ? 'block' : 'none' })
        if (!show) continue
        const d = restDistance(f.stop, aspect)
        const [x, y] = restCenter(f.stop, aspect)
        const shown = clamp((near - 0.22) / 0.78, 0, 1)
        const half = (h * 7.5) / (SPAN * (d + 4))
        put(f.el, { transform: `translate(${px(x * w)}, ${px(y * h - past)})`, '--half': px(half), '--side': px((SIDE * h) / (SPAN * d)), '--sphere': px((SPHERE * h) / (SPAN * d)) })
        put(f.el.querySelector<HTMLElement>('.lite-halo'), { opacity: ease(near, 0.1, 0.9).toFixed(3) })
        put(f.el.querySelector<HTMLElement>('.lite-sphere'), { opacity: ease(near, 0.3, 1).toFixed(3) })
        const mover = f.el.querySelector<HTMLElement>('.lite-figure')
        if (!mover) continue
        const grows = f.stop === CAREER_STOP
        put(mover, { transform: `translate(-50%, -50%) translateY(${px(-passed(f.stop) * 0.92 * h)})`, opacity: grows || softMotion ? ease(shown, 0, 0.5).toFixed(3) : shown > 0 ? '1' : '0' })
        play(mover, grows ? ((column - 1) / 3) * 19 : clamp(((shown - 0.05) / 0.95) * 15, 0, 15), grows ? 5 : 4, 4)
      }

      // Casos: cada maqueta se ajusta al hueco que dejan los textos y cuenta su historia al llegar.
      const inside = away < 0.7
      if (!inside) {
        told.fill(0)
        box = null
        if (chip) put(chip, { opacity: '0' })
      } else if (goal) {
        box ??= { ...goal }
        for (const side of ['x', 'y', 'w', 'h'] as const) box[side] = damp(box[side], goal[side], 9, dt)
      }
      const now5 = caseAt()
      const calm = reducedMotion || softMotion
      models.forEach((m, n) => {
        const u = project - n
        const show = inside && !!box && u > -0.44 && u < 0.97
        put(m.el, { display: show ? 'block' : 'none' })
        if (!show || !box) return void (told[n] = 0)
        if (reducedMotion) told[n] = 1
        else if (n === now5 && u > 0.26 && 1 - away / 0.7 > 0.72) told[n] = Math.min(1, told[n] + dt / m.seconds)
        const unit = Math.min((box.w * 0.8) / m.w, (box.h * 0.79) / m.h)
        const leave = ease(u, 0.56, 0.96)
        const enter = ease(u, -0.42, 0.12)
        const [x, y] = [box.x + box.w / 2, box.y + box.h / 2 + CASE.below * unit - passed(PROJECTS_STOP) * 0.92 * h]
        const glow = (1 - ease(away, 0.1, 0.35)) * (1 - ease(Math.abs(u - 0.55), 0.12, 0.4))
        put(m.el, { transform: `translate(${px(x)}, ${px(y)})`, '--half': px((h * (tall ? 2.6 : 7.5)) / (SPAN * (coverDistance(aspect) + 4))), '--wide': px(CASE.w * unit), '--high': px(CASE.h * unit) })
        put(m.el.querySelector<HTMLElement>('.lite-halo'), { opacity: glow.toFixed(3) })
        const climb = calm ? 0 : (leave - 1 + enter) * h
        const mover = m.el.querySelector<HTMLElement>('.lite-figure')
        if (!mover) return
        put(mover, { transform: `translate(-50%, -50%) translateY(${px(-climb)}) scale(${(0.82 + 0.18 * enter).toFixed(3)})`, opacity: (calm ? enter * (1 - leave) : 1).toFixed(3) })
        const { cols, rows } = strip(m.id)
        play(mover, told[n] * (cols * rows - 1), cols, rows)

        if (n !== now5 || !chip) return
        const { from, to } = projects[n].figure
        const number = String(Math.round(from + (to - from) * ease(told[n], m.count[0], m.count[1])))
        const b = chip.querySelector('b')!
        if (b.textContent !== number) b.textContent = number
        put(chip, {
          opacity: live.goal.scene !== n ? '0' : (ease(told[n], m.count[0] - 0.05, m.count[0] + 0.06) * (1 - leave) * ease(1 - away / 0.7, 0.8, 0.95)).toFixed(3),
          transform: `translate(${px(Math.min(x + (m.label[0] - 0.5) * CASE.w * unit, w - chipSize.w - 12))}, ${px(Math.max(y + (m.label[1] - 0.5) * CASE.h * unit, box.y + chipSize.h / 2 + 4))}) translateY(-50%)`,
        })
      })

      // Las anotaciones usan la misma perspectiva con la que se dibujó cada objeto.
      pin((s, [ax, ay, az]) => {
        const { az: turn, el } = shots[s]
        const [sx, cx, sy, cy] = [Math.sin(turn), Math.cos(turn), Math.sin(el), Math.cos(el)]
        const right = ax * cx - az * sx
        const up = -ax * sx * sy + ay * cy - az * cx * sy
        const front = ax * sx * cy + ay * sy + az * cx * cy
        const from = s === 1 ? FROM : restDistance(s, 16 / 9)
        const scale = ((h / (SPAN * restDistance(s, aspect))) * from) / (from - front)
        const [x, y] = restCenter(s, aspect)
        return [x * w + right * scale, y * h - up * scale - passed(s) * 0.92 * h]
      }, w, h)

      // Fuera de la portada no se decodifica el video; al volver, él ya está en su sitio.
      if (alone && film?.src && arrival.phase === 'open' && !arrival.lost) {
        if (stop > 0.98 && !film.paused) film.pause()
        else if (stop < 0.98 && film.paused && !film.ended) {
          if (film.currentTime < REST && stop > 0.3) film.currentTime = REST
          void film.play().catch(() => {})
        }
      }
    }
    id = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(id)
      resized.disconnect()
    }
  }, [reach, matter, told, alone])

  return (
    <div ref={root} className="lite" aria-hidden="true">
      <div className="lite-back" />
      {FIGURES.map((f) => {
        const name = f.name || DRAWN[matter]
        return (
          <div key={f.stop} data-stop={f.stop} className="lite-scene">
            <Halo glow={stops[f.stop].glow} />
            {f.stop <= reach && f.sphere && <img className="lite-sphere" src={`/drawn/esfera-${f.stop}.webp`} alt="" decoding="sync" ref={warm} />}
            {f.stop <= reach && <div key={name} className="lite-figure"><Drawing name={name} cols={f.stop === CAREER_STOP ? 5 : 4} rows={4} /></div>}
          </div>
        )
      })}
      {projects.map((p) => (
        <div key={p.id} data-case={p.id} className="lite-scene lite-case">
          <Halo glow={p.light.glow} />
          {reach >= PROJECTS_STOP && <div className="lite-figure"><Drawing name={p.id} {...strip(p.id)} /></div>}
        </div>
      ))}
    </div>
  )
}
