/**
 * El video de la portada. Lo crea y lo pone en marcha `index.html`, antes de que exista el programa.
 * No hay video si la persona pidió menos movimiento.
 */
export const film = (window as { film?: HTMLVideoElement }).film ?? null

/**
 * Se cumple cuando el video ya puede andar, o enseguida si no hay nada que esperar.
 * Pintar la página y bajar la escena compiten con él por el procesador y la conexión: él pasa primero.
 */
export const rolling = new Promise<void>((done) => {
  if (!film?.isConnected || film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return done()
  film.addEventListener('loadeddata', () => requestAnimationFrame(() => setTimeout(done)), { once: true })
  setTimeout(done, 500)
})
