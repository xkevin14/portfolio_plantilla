import { AnimatePresence, motion } from 'motion/react'
import { useRef } from 'react'
import { projects, stops } from '../content'
import { growFrom } from '../morph'
import { goToScene, usePlace } from '../scroll'
import { Button, Slider } from './Button'
import { Rise } from './Rise'

const STOP = 5

export function Projects({ flat }: { flat: boolean }) {
  const root = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const { stop, scene } = usePlace()
  const inside = stop === STOP
  const current = inside ? scene : stop < STOP ? 0 : 3
  const project = projects[current]

  const open = () => {
    dialog.current!.showModal()
    growFrom(card.current, dialog.current!, true)
  }

  const sheet = (
    <dialog ref={dialog} className="sheet" aria-labelledby="ficha" onClose={() => growFrom(card.current, dialog.current!, false)} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <img src={`/work/${project.id}.webp`} alt={project.alt} width={1920} height={1200} />
      <div className="sheet-copy">
        <p className="kind">{project.kind}, caso ficticio</p>
        <h3 id="ficha">{project.name}</h3>
        <p>{project.focus}</p>
        <ul>{project.made.map((m) => <li key={m}>{m}</li>)}</ul>
        <form method="dialog"><Button small>Cerrar</Button></form>
      </div>
    </dialog>
  )

  if (flat)
    return (
      <section ref={root} id="casos" className="flat-projects" style={{ '--bg': stops[5].bg } as React.CSSProperties}>
        <h2>Casos de ejemplo</h2>
        {projects.map((p) => (
          <article key={p.id}>
            <img src={`/work/${p.id}.webp`} alt={p.alt} loading="lazy" width={1920} height={1200} />
            <h3>{p.name}</h3>
            <p>{p.line} {p.focus} {p.end}</p>
          </article>
        ))}
      </section>
    )

  return (
    <section ref={root} id="casos" className="projects" data-stop="5" data-scenes="4" aria-label="Casos de ejemplo">
      <div className="sticky project-view" data-pinned={inside}>
        <p id="cifra" className="figure" aria-hidden="true"><b /><span>{project.figure.label}</span></p>
        <AnimatePresence mode="wait">
          {inside && (
            <motion.div
              key={project.id}
              className="project-copy"
              initial="hidden"
              animate="shown"
              exit={{ opacity: 0, y: -14, transition: { duration: 0.16 } }}
              variants={{ hidden: { opacity: 0 }, shown: { opacity: 1, transition: { duration: 0.25, delay: 0.12 } } }}
            >
              <h2><Rise lines={[project.name]} delay={0.14} /></h2>
              <div ref={card} className="project-card">
                <p>{project.line}</p>
                <p className="project-end">{project.end}</p>
                <Button kind="glass" small onClick={open}>Ver actuación</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <nav className="project-nav" data-fade aria-label="Elegir caso">
          <Slider at={current} className="project-mark" />
          {projects.map((p, i) => (
            <button key={p.id} aria-current={i === current} onClick={() => goToScene(root.current!, i)}>{p.short}</button>
          ))}
        </nav>
      </div>
      {projects.map((p, i) => <div key={p.id} className="mark" style={{ top: `${i * 25}%` }} />)}
      {sheet}
    </section>
  )
}
