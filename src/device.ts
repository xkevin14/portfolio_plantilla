/**
 * Qué puede hacer este equipo. La página tiene dos versiones con el mismo diseño: la escena 3D en vivo y la ligera
 * (`src/lite/Lite.tsx`), con los mismos objetos ya dibujados. Para ver la ligera en cualquier equipo: `/?ligera`.
 */
const KEY = 'version-ligera'
const DAY = 864e5

/** Gráficas integradas que no mueven la escena con fluidez, y dibujo por programa, sin gráfica. */
const WEAK = /swiftshader|llvmpipe|softpipe|software|basic render|gma |intel\(?r?\)? hd graphics( (family|[2345]\d{3}|[45]0[05]))?( direct3d| opengl| \(|,|$)|uhd graphics 60[05]|radeon(\(tm\))? r[2345] |mali-(4|t[678])|adreno \(tm\) [345]\d\d|powervr (sgx|rogue g6)/i

const stored = () => {
  try {
    return Date.now() - Number(localStorage.getItem(KEY)) < DAY
  } catch {
    return false
  }
}

/** El equipo ya demostró que no puede con el 3D: durante un día no se vuelve a intentar. */
export function rememberLite() {
  try {
    localStorage.setItem(KEY, String(Date.now()))
  } catch { /* Sin permiso para guardar, se decide de nuevo en cada carga. */ }
}

export function needsLite() {
  if (new URLSearchParams(window.location.search).has('ligera') || stored()) return true
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  if (hardwareConcurrency <= 2 || deviceMemory <= 2) return true
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const drawnBy = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''
    // Los teléfonos permiten pocos contextos a la vez: este se devuelve enseguida.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    // Firefox agrupa las gráficas bajo un nombre parecido («or similar»): ahí decide la fluidez real, no el nombre.
    return !gl || WEAK.test(/or similar/i.test(drawnBy) ? '' : drawnBy)
  } catch {
    return true
  }
}
