import { person, services, stops } from '../content'
import { folderStyle } from '../state'
import { Button } from './Button'

export function Hero({ flat }: { flat: boolean }) {
  return (
    <section id="inicio" className="hero" data-stop="0" style={{ '--bg': stops[0].bg, '--accent': stops[0].accent } as React.CSSProperties}>
      {flat && <img className="flat-portrait" src="/person/portada.webp" alt={person.portrait} width={1920} height={1080} />}
      <div className="hero-copy" data-fade>
        {/* En CSS, no en GSAP: así sigue corriendo mientras el equipo prepara la escena 3D. */}
        <h1>
          {person.title.map((line, i) => (
            <span key={line} className={`rise ${i ? 'tone' : 'first'}`} style={{ '--i': i } as React.CSSProperties}>
              <span className="rise-text">{line} </span>
              <i className="rise-line" aria-hidden="true" />
            </span>
          ))}
        </h1>
        <p className="role">{person.role}</p>
        <p className="lead">{person.intro}</p>
        <div className="actions">
          <Button href="#contacto">Solicitar consulta</Button>
          <Button kind="glass" href="#servicios">Áreas de práctica</Button>
        </div>
      </div>
      <nav className="chips" aria-label="Áreas de práctica" data-fade>
        {services.map((s) => <Button key={s.id} kind="glass" small className="chip" href={`#${s.id}`} label={s.name} style={folderStyle(s.id)}>{s.short}</Button>)}
      </nav>
    </section>
  )
}
