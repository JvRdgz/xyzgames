# Resultado de las correcciones (PROMPT-CLAUDE-CORRECCIONES.md)

Fecha: 2 de diciembre de 2026. Trabajo **solo en local**: sin commit, push, despliegue, cambios de DNS ni Search Console. `AUDITORIA-PREPRODUCCION.md` se conserva sin cambios como registro de la revisión original.

**URL local:** http://127.0.0.1:4321 (`astro preview` de la compilación de producción; el PID y cómo detenerlo están al final).

## Resumen

| Bloque | Estado |
|---|---|
| A. Paginación, historial y SEO dinámico | **Corregido**, con 9 pruebas e2e de regresión y 5 unitarias |
| B. Guía de compatibilidad (WebGPU en Firefox) | **Corregido**, con fuentes de Mozilla y fecha |
| C. Enlaces editoriales entre idiomas | **Corregido**, con 4 pruebas e2e y 3 unitarias |
| D. Imágenes reales | **Parcial**: 22/82 juegos con imagen real (10/24 en la primera página). Son **logotipos**; **0 portadas y 0 capturas**. Los 60 restantes, con motivo por título |
| E. Verificación y entrega | Hecha; resultados abajo |

## A. Paginación, historial y SEO dinámico

**Causa compartida:** `src/scripts/catalog.ts` interpretaba la página con `readState(url, 1)` a partir de `?pagina` e ignoraba la ruta `/pagina/N/`. Además, la paginación sin filtros se renderizaba en el cliente (`?pagina=2`) sin actualizar los bloques de portada ni el JSON-LD, que el servidor genera una sola vez.

**Solución:** una única interpretación del estado, documentada en la cabecera de `src/scripts/catalog.ts`.

1. **Filtros:** salen de `?q`, `?plataforma` y `?genero`. Los valores desconocidos se descartan.
2. **Página:** se toma de `?pagina` si es un entero positivo; si no, de la ruta `/{locale}/pagina/{n}/`; si tampoco, es la 1. Después se limita al número de páginas existentes.
3. **Sin filtros:** la ubicación canónica es la página estática y la paginación es navegación normal. Cada página carga su HTML, sus metadatos y sus bloques. Se respetan el clic con modificadores y abrir en otra pestaña, y funciona sin JavaScript. Las URL antiguas (`/es/?pagina=2`) se normalizan una vez con `location.replace` hacia `/es/pagina/2/`. El destino no tiene parámetros, así que no hay bucle. Las páginas fuera de rango van a la última.
4. **Con filtros:** el estado vive en `/{locale}/?…` y se renderiza desde el índice JSON. Se ocultan los bloques de portada y se retira **solo** el `<script id="ld-collectionpage">` (CollectionPage/ItemList), que ya no describe lo que se ve. El de `WebSite` se mantiene. Ambos se restauran al volver al contenido estático de ese documento.
5. **Atrás y Adelante:**
   - entre estados filtrados, se vuelve a renderizar;
   - hacia un estado sin filtros del mismo documento, se restaura el HTML del servidor;
   - hacia otra página estática, se carga su propio HTML.
6. **Vuelta desde la ficha:** el enlace «Juegos» guarda la ruta completa (`/es/pagina/2/` o `/es/?q=…`) y la traduce al idioma de la ficha.
7. **Bloques de portada:** el CSS anulaba el atributo `hidden` de `.home-blocks`; se añadió la regla `[hidden]`.

El canonical sigue siendo autorreferente en cada página paginada y hreflang enlaza sus equivalentes. Las búsquedas no generan páginas indexables.

**Pruebas:**
- **e2e** (`e2e/corrections.spec.ts`), que comparan los IDs de las tarjetas con el HTML estático servido:
  1. entrada directa a las páginas 2 y 4, navegación, Atrás, Adelante y recarga;
  2. normalización de `?pagina=2` y de `?pagina=99`;
  3. página 2 → ficha → «Juegos» y Atrás;
  4. alias, filtro, paginación filtrada, cambio de idioma, limpiar y cero resultados;
  5. portada → página 2: sin bloques e ItemList igual a la rejilla (posiciones desde 25); al volver, todo se restaura;
  6. estado filtrado: sin CollectionPage, con WebSite, y Atrás coherente;
  7. sin JavaScript: los enlaces apuntan a páginas estáticas.
- **Unitarias** (`tests/corrections.test.ts`): precedencia del estado, normalización y ausencia de bucle.
- **Aserción antigua cambiada a propósito:** `e2e/catalog.spec.ts` esperaba `/es/?pagina=2`. Ahora espera `/es/pagina/2/`, que es el comportamiento pedido, y el test lo explica en un comentario.

## B. Guía de compatibilidad

- `src/content/guias/es/problemas-de-carga.md`:
  - Firefox: WebGPU activado **en Windows desde la versión 141** (salvo en *service workers*) y **en Mac con Apple Silicon desde la 147**, según las notas de versión de Mozilla (MDN 141 y 147, firefox.com 141.0). No hay anuncio para Linux ni Android en lo consultado.
  - La guía indica que caniuse sigue marcando Firefox como «desactivado por defecto» sin distinguir sistema, que eso contradice a Mozilla y que damos prioridad a Mozilla.
  - Separa tres capas: soporte del navegador, hardware y sistema, y compatibilidad real de cada proveedor. Advierte de que no hemos probado esos juegos en Firefox.
- Ficha de *Most Wanted*: la cita del proveedor se atribuye a él, se contextualiza como advertencia suya que puede estar desactualizada y se enlaza la guía. Se añadieron las fuentes de Mozilla.
- `como-elegir-version-web.md` ya no sugiere una limitación general de Firefox.
- Coherencia entre fichas:
  - Tetris ya no dice ser «la única versión oficial» y, a la vez, remite a Minecraft Classic como otra; ahora ambas fichas dicen que hay dos ediciones oficiales.
  - GTA San Andreas ya no habla de «información disponible» sobre afiliación; dice que ninguna página indica relación con Rockstar.
- `reviewedAt` sigue en 2026-12-02 porque la revisión real es de hoy. No se ha cambiado la fecha de otros contenidos.

## C. Enlaces editoriales entre idiomas

- `src/lib/editorial-links.ts` → `resolveContentLocale(disponibles, actual)`:
  - si el contenido existe en el idioma actual, se enlaza a él;
  - si no, se aplica una preferencia explícita: español, inglés y después el orden de `LOCALES`. Nunca el orden de los archivos.
- Se aplica a:
  - la lista de novedades y las novedades compactas de portada (`NewsList.astro`);
  - la «Selección editorial» y las guías de portada (`Catalog.astro`);
  - la nota de la ficha cuando la ampliación está en otro idioma.
- El idioma de destino se ve en texto, legible por lectores de pantalla (`LangNote`, p. ej. «(in Spanish)», «(auf Spanisch)»). El enlace lleva `hreflang` del destino; el texto en otro idioma lleva `lang`. Las etiquetas «ES» con `aria-hidden` se sustituyeron por texto.
- **Pruebas e2e:** inglés (novedades) y alemán (selección y guías) siguen el enlace y comprueban que el destino tiene `.prose`. Español enlaza sin nota de idioma. La ficha rusa enlaza a la ampliación española con el idioma visible.
- **Prueba unitaria** de resolución con varias traducciones (`['es','de']`, `['de','en']`, `['it','pl']` en ambos órdenes) sin publicar páginas de prueba.

## D. Imágenes

### Resultado

- **Juegos con imagen real: 22 de 82.** Primera página (24 juegos): 10 de 24.
- **Tipo:** 22 **logotipos** del propio juego, **0 portadas, 0 capturas**. Ningún logotipo se presenta como portada: en la ficha y en `/proyecto/#imagenes` se indica «Logotipo del juego. No es una portada ni una captura.», traducido a los 8 idiomas.
- **Procedencia:** archivos de Wikimedia Commons cuya página individual los marca como dominio público por ser texto sin originalidad suficiente (categoría «PD textlogo», licencia `pd`, `Copyrighted: False`). Commons los marca además como «trademarked»: la marca sigue siendo del titular, y así se indica en cada crédito. Las condiciones se volvieron a leer en la API de Commons en el momento de descargar.
- **Lista:** 
| ID | Juego | Archivo de Commons | Panel |
|---|---|---|---|
| g001 | Grand Theft Auto: San Andreas | Grand Theft Auto San Andreas logo.svg | claro |
| g003 | Need for Speed: Underground 2 | NFSU2.svg | oscuro |
| g004 | Need for Speed: Carbon | Logo Need for Speed Carbon simple.svg | oscuro |
| g006 | Resident Evil 4 | RE4 Logo Steam.png | claro |
| g007 | GTA Vice City | Grand Theft Auto Vice City logo.png | oscuro |
| g009 | Gran Turismo 4 | Gran Turismo 4 Logo.svg | claro |
| g012 | Dragon Ball Z: Budokai Tenkaichi 3 | Dragon Ball Z - Budokai Tenkaichi 3 logo.png | claro |
| g014 | Shadow of the Colossus | Shadow of the Colossus logo.png | claro |
| g017 | Need for Speed: Underground | NFSU.svg | oscuro |
| g020 | Canis Canem Edit (Bully) | Bully-Logo.svg (título norteamericano) | claro |
| g030 | DRIV3R | Logo Driv3r.png | oscuro |
| g032 | FIFA 10 | FIFA 10 logo.svg | claro |
| g033 | FIFA 11 | FIFA 11 logo official (SGDB 13615).png | oscuro |
| g034 | FIFA 13 | FIFA 13 (2012) logo official (SGDB 76787).png | oscuro |
| g035 | FIFA 14 | FIFA 14 logo flat black-red.png | claro |
| g037 | FIFA Street 2 | Fifa-street-2-mono-logo.png | oscuro |
| g046 | Mortal Kombat: Shaolin Monks | Mksmlogo.png | claro |
| g054 | Pro Evolution Soccer 2012 | Pes 2012 logo.PNG | claro |
| g055 | Pro Evolution Soccer 2014 | Pes2014-logo-official.png | claro |
| g057 | Resident Evil: Code Veronica | Resident Evil Code Veronica logo.png | claro |
| g058 | Resident Evil: Outbreak | Resident Evil Outbreak european logo.png | claro |
| g070 | Tony Hawk's Pro Skater 3 | Tony Hawk's Pro Skater 3 - logo.png | claro |

Los 10 primeros de la tabla están entre los 24 de la primera página. La procedencia completa (página de Commons, URL de descarga, autor del archivo, titular, condiciones, dimensiones y fecha) está en `src/data/images.json`.

### Por qué no hay portadas ni capturas

Políticas de titulares consultadas el 2 de diciembre de 2026:

| Titular | Resultado |
|---|---|
| Microsoft (Game Content Usage Rules) | Solo cubren juegos propiedad de Microsoft Studios y excluyen Minecraft |
| Square Enix | Su Material Usage Policy excluye Final Fantasy y Kingdom Hearts, y «Use of our logos is not permitted at all» |
| Bandai Namco | Su Video Policy solo cubre capturas de juego hechas por particulares y prohíbe imágenes cuyo fin sea promocionar productos de terceros |
| EA, Take-Two, Ubisoft, IO Interactive | Solo términos generales de uso no comercial de sus servicios; sin permiso para sitios de terceros |
| Sony | Solo un aviso de marcas |
| Capcom, SEGA | Respuesta 403/429 |
| Konami | 404 |
| Minecraft y Rockstar | Tiempo de espera agotado en todos los intentos; también fue denegada la consulta directa desde esta máquina |

Ninguna da una base documentada para mostrar portadas o capturas en este catálogo.

### Pendientes por título (60)

Están en `src/data/images.json` (motivo) y `src/data/image-research.json` (candidatos revisados con metadatos por archivo). Los rechazos concretos, en `src/data/image-selection.json`:
- de otra obra: BLACK → Black Flag; GTA VC → Vice City Stories; Prince of Persia y LOTR → logo de la película;
- de otra entrega: Budokai → Tenkaichi 3; FIFA Street → 2/3;
- de la saga: God of War, Killzone, Gran Turismo, Minecraft;
- excluidos por las condiciones del titular: Tetris, Final Fantasy X y Kingdom Hearts I y II.

Lo que falta en cada caso es una portada, captura o logotipo **de ese juego** con condiciones de uso publicadas por su titular, o una autorización escrita.

### Integración técnica

- **Fuentes autorizadas** en `src/assets/games/`. El paso de build `scripts/images/build-variants.ts` (sharp, sin red) genera:
  - AVIF y WebP de 160 a 1200 px, sin ampliar ni deformar;
  - un fallback WebP de 480 px;
  - una imagen social **propia** de 1200×630 (el logotipo centrado en su panel).

  Los metadatos (`src/data/generated/image-builds.json`) registran las dimensiones del archivo real, no las del original.
- **Fuente única de datos:** el HTML estático, el índice JSON (búsqueda, filtros, paginación e idiomas), las fichas, favoritos, historial, créditos y `og:image` leen esos mismos metadatos. `og:image:width` y `og:image:height` describen el PNG social servido.
- **`sizes` según el contexto:** tarjeta `(min-width:1024px) 280px, (min-width:640px) calc(50vw-32px), 112px`; portada de ficha `(min-width:1184px) 576px, …`.
- **Carga:** las 4 primeras tarjetas con `eager` y el resto con `lazy`. No se usa `fetchpriority`.
- **Panel:** claro u oscuro según la luminancia de la tinta del logotipo; los logotipos se muestran con `contain`.
- **Comprobaciones con archivos reales:**
  - `npm run validate`: dimensiones del manifiesto frente a la fuente real;
  - `npm run check:dist`: cada variante leída del disco, `width`/`height` del `<img>` frente al archivo, misma imagen en el HTML estático y en `index.json` (es, en, de, ru), lazy fuera del primer viewport y `og:image` frente al archivo;
  - pruebas unitarias con un recurso de prueba propio fuera del catálogo, que detectan dimensiones falsas y archivos ausentes.

## Pruebas ejecutadas (resultado final)

Todas sobre la compilación final, con Node 24.10.0 portable (`.nvmrc`):

| Comando | Resultado |
|---|---|
| `npm run validate` | OK, con 2 avisos ya conocidos: Tetris y Minecraft Classic solo tienen 2 juegos relacionados con criterios reales. Imágenes: 22/82, primeras 24: 10/24 |
| `npm test` | **75/75** (61 anteriores + 14 nuevas en `tests/corrections.test.ts`) |
| `npm run build` | `astro check`: 0 errores, 0 avisos, 0 sugerencias. 22 imágenes procesadas. 798 páginas (mismo número: las correcciones no añaden ni quitan rutas) |
| `npm run check:dist` | Sin errores. 798 páginas, 788 en el sitemap, 9 con noindex y 696 `<img>` de juegos comprobados contra sus archivos. Se verificó además que detecta una dimensión falseada a propósito |
| `npm run test:e2e -- --workers=2` | **75/75** (58 anteriores + 17 nuevas en `e2e/corrections.spec.ts`). Se ejecutan contra un preview propio en el puerto 4322 de la compilación recién generada; `reuseExistingServer: false` impide usar un servidor antiguo |

Comprobaciones HTTP locales:
- 200: `/`, `/es/`, `/es/pagina/2/`, una ficha en alemán, `robots.txt`, `sitemap.xml`, el RSS y `/es/favoritos/` (con noindex);
- 404: `/es/no-existe/`.

No hay `localhost` ni `127.0.0.1` en ningún HTML, XML, TXT o JSON de `dist`. `og:image` es absoluto al dominio y describe el PNG social de 1200×630.

Revisión visual a 360×800, 768 y 1440 px en español, alemán y ruso: sin desbordamiento horizontal (`scrollWidth` = ancho de ventana). La primera tarjeta empieza en y = 439–486 px en móvil, dentro de los 800 px. El menú móvil en ruso mueve el foco al primer enlace y Escape lo cierra y devuelve el foco al botón (`aria-expanded=false`).

**Cambio de aserción justificado:** en `e2e/catalog.spec.ts`, «paginación en la URL y Atrás» esperaba `/es/?pagina=2` y ahora espera `/es/pagina/2/`, que es el comportamiento pedido en A. Además, en las pruebas nuevas se corrigieron dos selectores ambiguos (`.page-num`) y dos aserciones mías sobre imágenes que suponían una variante de 1200 px y `sizes` en el `<img>` en lugar del `<source>`. No se ha debilitado ninguna prueba anterior.

## Rendimiento (laboratorio local, no datos de usuarios)

Perfil documentado en `scripts/perf.ts`:
- Chromium de Playwright, ventana de 412×823 con DPR 1,75, táctil;
- CPU ×4 y red de ~150 ms RTT, 1,6 Mbit/s de bajada y 750 kbit/s de subida, sin caché;
- 3 pasadas por página (se da la mediana), contra `astro preview` en 127.0.0.1:4321, en este equipo.

Son **datos de laboratorio**, no Core Web Vitals de usuarios. No hay INP.

| Página | LCP (mediana) | CLS | JS propio inicial (gzip) |
|---|---|---|---|
| `/es/` (con logotipos) | 1032 ms (1024–1172) | 0,000 | 5,8 KB |
| `/es/juego/grand-theft-auto-san-andreas/` (ficha con imagen real) | 968 ms (968–1028) | 0,000 | 6,0 KB |
| `/es/genero/carreras/` (página temática) | 932 ms (896–948) | 0,000 | 1,6 KB |

Objetivos (LCP ≤ 2,5 s, CLS ≤ 0,1, JS ≤ 60 KB): **se cumplen en esta medición**. Sin imágenes, la portada medía 864 ms en la entrega anterior.

## Capturas

Carpeta de trabajo local, fuera del repositorio (`capturas-correcciones`); no se publica.
- escritorio: `escritorio-portada-es.png`, `escritorio-ficha-gta-es.png`, `escritorio-novedades-en.png`
- tablet: `tablet-portada-de.png`, `tablet-ficha-re4-ru.png`
- móvil: `movil-portada-es.png`, `movil-portada-de.png`, `movil-portada-ru.png`, `movil-pagina2-es.png`, `movil-ficha-gta-es.png`, `movil-menu-ru.png`

La revisión visual detectó y corrigió dos defectos antes de cerrar:
- el logotipo se recortaba en la caja de la tarjeta (ahora el `<picture>` ocupa el marco reservado de forma absoluta, con `contain`);
- en la lista de novedades se perdía el espacio tras los dos puntos.

## Limitaciones

- **Imágenes:** 60 juegos siguen con la composición tipográfica. Los logotipos no son portadas. Su uso se apoya en la condición de dominio público según Commons, que aplica el criterio de originalidad de EE. UU.; en otras jurisdicciones puede diferir, y las marcas siguen siendo de sus titulares. Si se quiere un criterio más estricto, basta con pasar los registros a `pending` en `images.json`: vuelve el fallback sin tocar el código.
- **Jugabilidad:** no se han vuelto a probar los 116 destinos. Siguen 1 destino con partida probada y 115 con página accesible. Las e2e simulan los proveedores y no acreditan partidas. No se ha verificado la compatibilidad de ningún juego con Firefox.
- **Fuentes no disponibles:** las directrices de Minecraft y de Rockstar no se pudieron leer.
- **Producción:** no se ha publicado ni validado. Queda pendiente Search Console.

## Servidor local

- **URL:** http://127.0.0.1:4321 (solo en la interfaz local; sin túneles ni exposición externa).
- **Proceso:** `node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4321`, iniciado sin ventana visible. **PID 30164.**
- **Detener solo ese proceso** (PowerShell):

  ```powershell
  Stop-Process -Id 30164
  ```

  También sirve `npx astro preview stop` desde la carpeta del proyecto.
- **Volver a probar desde cero:**

  ```
  npm ci
  npm run build
  npm run check:dist
  npm run test:e2e -- --workers=2
  npm run preview
  ```

  Las e2e usan su propio puerto (4322). Como Astro solo admite un preview por proyecto, hay que detener el de 4321 antes de lanzarlas.
