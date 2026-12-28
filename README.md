# Carlos Alfredo Arismendi, abogado

Sitio 3D de demostración para una oficina de abogados. El abogado, en video, camina hacia la cámara en un pórtico iluminado, una esfera de signos legales cruza por detrás de él y, al detenerse, cruza los brazos. Una balanza de mármol y latón se arma dentro de la esfera y, con cada gesto de scroll, las partes de una casa, un contrato, un maletín, una llave, una columna de tribunal y los pasos del proceso llegan volando y encajan.


Los textos presentan al abogado con tono formal y de usted; los años de ejercicio y la trayectoria son datos de muestra. La imagen es un tribunal de noche hecho de luz, paneles de cristal oscuro y una materia por color. Ese color se repite en el servicio, la lista de consultas y el menú del teléfono.

![Portada](docs/portada.jpg)

| Servicios | Casos |
| --- | --- |
| ![Servicios](docs/servicio.jpg) | ![Casos](docs/caso.jpg) |

![Trayectoria profesional](docs/trayectoria.jpg)

<img src="docs/movil.jpg" alt="Versión para teléfono" width="280" />

![Cierre](docs/cierre.jpg)

## Ponerlo en marcha

```
npm install
npm run dev
```

`npm run demo` la prepara y la abre como la verá un cliente, más rápida que `npm run dev`.

`npm run build` deja la versión para publicar en `dist/`.

## Adaptarlo a un cliente

Los textos están en español neutro. Conviene ajustar los términos legales al país de cada cliente.

- **Textos, colores, servicios, situaciones, honorarios y casos:** `src/content.ts`. El texto de "Trayectoria profesional" está en `src/sections/Career.tsx`
- **Persona de la portada:** `public/person/abogado.mp4`, colocado en `src/scene/Portrait.tsx`. Para cambiarla por otra persona hacen falta un video horizontal nuevo y sus imágenes fijas, en la misma carpeta
- **Carga:** una pantalla de espera (`#espera`, en `index.html`) muestra el avance real mientras se descarga el video entero y se prepara la escena 3D, tapada. Antes de abrir, `src/film.ts` ensaya el video en ese equipo y, si va a saltos, pasa a la copia ligera. Mientras él camina la escena 3D duerme, para dejarle la tarjeta gráfica, y despierta cuando llega o al primer gesto. Si el video no arranca o se atasca, queda la foto final. A los 6 segundos de espera aparece «Continuar sin video».
- **Señal de que la página sigue:** `src/sections/Onward.tsx`. Un hilo de luz fijo al pie, sin texto, desde la portada hasta la penúltima sección; al tocarlo avanza. Las secciones le dejan libre la franja `--foot`, definida en `src/styles.css`
- **Etapas de la trayectoria:** los nombres y sus textos están en `career`, dentro de `src/content.ts`; la columna que las muestra, en `column()` de `src/scene/shapes.ts` (después, `npm run modelos`)
- **Retrato de la trayectoria:** `public/person/escena.webp`
- **Imagen de la portada sin 3D:** `public/person/portada.webp`
- **Esfera:** `src/scene/Hologram.tsx`. El escenario forma parte del video
- **Botones:** `src/sections/Button.tsx`. `metal` es la placa de latón de la acción principal y `glass` el cristal de las demás; los colores están en `src/styles.css`
- **Scroll:** `src/scroll.ts`. Un gesto avanza una escena: la página, los textos (`src/sections/slide.ts`) y los objetos 3D (`travel`, en `src/scene/path.ts`) suben juntos y lo siguiente entra desde abajo. En pantallas táctiles siguen al dedo mientras se arrastra; los textos que no caben en una pantalla se leen con el scroll normal
- **Objetos que se arman:** las formas están en `src/scene/shapes.ts`. Al cambiarlas hay que ejecutar `npm run modelos`, que las fabrica con su sombra propia y las deja comprimidas en `public/models`. Los acabados (mármol, latón, cuero, papel) están en `src/scene/finishes.ts`, el texto del contrato en `src/scene/writing.ts` y el armado en `src/scene/Figures.tsx`. Las luces que reflejan, en `studio()` de `src/scene/Warmup.tsx`
- **Cámara de cada parada:** `src/scene/path.ts`. En vertical mide el hueco entre los textos y coloca ahí la figura
- **Maquetas de los casos:** `src/scene/cases.ts`. Son cuatro modelos 3D que cuentan cada caso al llegar a él; el color de fondo y la cifra están en `light` y `figure` de cada caso, en `src/content.ts`. Las imágenes de `public/work/` son capturas de esas maquetas, para la ficha y la versión sin 3D
- **Cierre:** `src/sections/Closing.tsx`. El sello, los iconos de las áreas y los canales de contacto. Los canales están sin cuenta: se ponen los enlaces del cliente en `channels`, en `src/content.ts`
- **Formulario:** prepara el mensaje pero no lo envía. Para recibir consultas hay que conectarlo a un servicio de correo y añadir el aviso de privacidad del cliente en `src/sections/Contact.tsx`

## Hecho con

React, TypeScript, Three.js (React Three Fiber), GSAP para los titulares y los pasos, Motion para los botones, las pestañas, los títulos que cambian, los menús y los formularios. Los modelos 3D se fabrican con código propio.

Respeta "reducir movimiento" y muestra imágenes y texto si el equipo no puede con el 3D. En equipos lentos quita el desenfoque de los cristales y, si no basta, baja un poco la resolución, sin pasar de un mínimo nítido (`src/scene/Quality.tsx`), y el 3D se detiene mientras una sección de fondo sólido lo tapa.


Tipografías Marcellus y Hanken Grotesk, licencia OFL (`public/OFL.txt`).

## Los cinco efectos de movimiento

| Efecto | Dónde se ve | Archivo |
| --- | --- | --- |
| El texto sale de una línea | Titulares | `src/App.tsx` y `src/sections/Rise.tsx`; el de la portada, en `src/styles.css` |
| Un movimiento empuja al siguiente | «Son cuatro pasos» | `src/sections/Process.tsx` |
| La cámara sigue lo importante | Casos: pasa de una maqueta a la siguiente | `src/scene/path.ts` |
| Una tarjeta se transforma en la escena siguiente | Situaciones y ficha de cada caso | `src/morph.ts` |
| La cifra avanza con la historia | Casos | `src/scene/Gallery.tsx` |

Con «reducir movimiento» activado en el sistema, todo aparece directamente en su estado final.
