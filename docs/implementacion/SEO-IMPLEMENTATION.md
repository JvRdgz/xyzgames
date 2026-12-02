# SEO, navegación y recurrencia: implementación

Revisión: 2 de diciembre de 2026. Cambios en local, **sin publicar**: no se ha hecho push, despliegue ni ningún cambio de DNS. No hay datos de Search Console, tráfico, posiciones ni Core Web Vitals de campo. Nada de lo que sigue es un resultado de búsqueda, solo la implementación y sus comprobaciones locales.

## Decisiones

| Tema | Decisión | Motivo |
|---|---|---|
| Raíz `/` | Página HTML real con enlaces a los 8 idiomas. Canonical autorreferente, `x-default` del grupo de portadas y script que elige idioma (preferencia guardada → navegador → español) con `location.replace`. Queda fuera del sitemap | GitHub Pages no permite redirecciones HTTP por idioma. Es un selector de idioma con adaptación automática para personas, no una simulación de 301. Google recomienda `x-default` para este tipo de selector |
| `x-default` | Portadas → `/`. Resto de páginas → equivalente en español | El español es el idioma por defecto del catálogo |
| hreflang | Solo entre equivalentes que existen, según el registro `src/lib/routes.ts`. Las guías, que solo están en español, no llevan hreflang | No se anuncian traducciones inexistentes |
| Páginas sin traducir | En el selector de idioma, la opción dice «English · not translated: go to home» y lleva a `/en/` | Alternativa clara, sin generar una URL rota |
| Canonical | Siempre la ruta propia y absoluta en `https://xyzgamesonline.com`. Cada página de la paginación es autocanónica. `?q`, `?plataforma`, `?genero` y `?pagina` reciben el canonical de la ruta base porque el HTML es estático | No se crean combinaciones de filtros indexables |
| Temáticas | Página propia solo para grupos con al menos 6 juegos y texto escrito: Lucha (20), Deportes (18), Acción (16), Carreras (12) y PS2 (79, paginada). El resto queda como filtro y se lista en los índices | Evita páginas vacías o casi vacías. No hay página de PS3 ni de PC |
| Slugs temáticos | `/{locale}/genero/{lucha|deportes|accion|carreras}/`, `/{locale}/plataforma/ps2/` | Estables y compartidos entre idiomas, como los de las fichas |
| Contenido editorial | Markdown con frontmatter JSON en `src/content/{fichas,guias}/{locale}/` | Se publica solo en los idiomas en que existe. Nunca se sirve texto en español bajo otro `lang` |
| `catalogo-ps2.json` | Sin cambios | Sigue siendo el inventario. Los datos complementarios se validan por ID |
| «Detalles» | Texto visible «Ficha» y texto accesible completo «Ficha de {juego}» | Anclaje descriptivo sin recargar la tarjeta |
| Enlaces de lanzamiento | Sin cambios: portada, título y botón son enlaces externos directos con `target="_blank" rel="noopener noreferrer"` | Contrato funcional probado en las e2e |
| Selección editorial | Bloque «Selección editorial» con las fichas ampliadas, solo en la primera página y después del catálogo | No se llama «Más jugados»: no hay mediciones |
| Imágenes | Logotipos PD-textlogo de Wikimedia Commons, revisados uno a uno. Pipeline propio con sharp (AVIF/WebP, fallback e imagen social con dimensiones reales), compartido por el HTML y el índice JSON | Única fuente con condiciones documentadas por archivo. Ver abajo |
| Paginación | Sin filtros: enlaces a `/{locale}/pagina/{n}/`, que cargan su propio HTML. Con filtros: estado en `/{locale}/?…` y render en el cliente; se retira el CollectionPage/ItemList obsoleto y se ocultan los bloques de portada. `?pagina=n` sin filtros se normaliza una vez con `location.replace` | Cada URL muestra lo que dice y sus metadatos coinciden (corrección A) |
| Publicidad (AdSense) | Cargador oficial insertado una sola vez en `<head>` por un script en línea, solo en fichas ampliadas y guías y solo en `xyzgamesonline.com`/`www.`. Modo versionado `auto`; Actions lo recibe de la variable del repositorio `ADSENSE_MODE` (por defecto `auto`; `off` = apagado de emergencia sin tocar código). Aprobación, anuncios automáticos y mensaje de consentimiento se gestionan en la cuenta y llegan por el mismo tag, sin redesplegar | El tag queda cargable en producción; en local y servidores de prueba nunca se carga |
| Enlaces editoriales | Se resuelve el idioma en que existe el contenido (idioma actual; si no, es, en y después `LOCALES`) y se muestra el idioma de destino en texto visible | No se anuncian ampliaciones que no existen en el idioma del enlace (corrección C) |
| lastmod | Fichas: fecha de revisión de datos del catálogo o de la ficha ampliada, la más reciente. Guías: `reviewedAt`. Novedades: última entrada. Listados: sin lastmod | Solo fechas verificables, nunca la fecha del build |
| JSON-LD | `WebSite` (portada), `CollectionPage` + `ItemList` (catálogo y temáticas, solo con los elementos visibles), `BreadcrumbList` y `VideoGame` (nombre, URL, alias, plataforma original, género y, en español, el resumen editorial) | Sin valoraciones, reseñas, precios, autoría ni `SearchAction`. No se promete ningún resultado enriquecido |
| Open Graph / Twitter | Title, description, URL, type, `og:locale` (`es_ES`, `en_GB`, `fr_FR`, `de_DE`, `pt_PT`, `ru_RU`, `pl_PL`, `it_IT`) y alternates. Imagen local de marca `public/og/xyz-games.png` (1200×630) con dimensiones y alt | Si una ficha tiene imagen integrada, se usa la suya |
| robots.txt | `Allow: /` y `Sitemap:` absoluto | No bloquea CSS, JS ni JSON. Los favoritos usan `noindex`, no `Disallow` |
| 404 | `404.html` con `noindex`. GitHub Pages lo sirve con estado 404 y `astro preview` también (verificado en e2e) | No hay comodín que devuelva 200 |

## Rutas nuevas

| Ruta | Idiomas | Indexable |
|---|---|---|
| `/{locale}/generos/`, `/{locale}/plataformas/` | 8 | sí |
| `/{locale}/genero/{slug}/` (lucha, deportes, accion, carreras) | 8 | sí |
| `/{locale}/plataforma/ps2/` y `/pagina/2–4/` | 8 | sí |
| `/{locale}/novedades/` | 8 | sí |
| `/es/novedades/rss.xml` | es | feed |
| `/{locale}/proyecto/` (`#verificacion`, `#imagenes`, `#privacidad`) | 8 | sí |
| `/es/guias/` y 3 guías | es | sí |
| `/{locale}/favoritos/` | 8 | **noindex**, fuera del sitemap |
| `/sitemap.xml`, `/robots.txt` | — | — |

En total, 798 páginas HTML: 788 en el sitemap, 8 de favoritos con `noindex`, la raíz y la 404.

## Favoritos, historial y novedades

- `localStorage`: `xyz-favorites` y `xyz-recent`, como listas de IDs estables. Los comparten todos los idiomas, así que se conservan al cambiar de idioma. Si el almacenamiento está bloqueado, lleno o corrupto, la página no se rompe: se descartan los valores no válidos y, si no se puede guardar, los botones siguen ocultos. Los IDs retirados del catálogo se quitan al abrir `/favoritos/` y se avisa.
- El historial se registra con un listener en fase de captura sobre `a[data-launch]`, sin `preventDefault`, y guarda como máximo 12 juegos. Se llama «Abiertos recientemente»: no conocemos el progreso en las webs externas.
- Novedades: `src/data/changelog.json`. Los juegos sin entrada `added` pertenecen al catálogo inicial (2 de diciembre de 2026), cuya fecha histórica de incorporación se desconoce. La sección de incorporaciones posteriores muestra un estado vacío. Una comprobación HTTP no es una novedad.

## Imágenes: cobertura real

> Revisado de nuevo en la revisión AdSense del 2 de diciembre de 2026 ([RESULTADO-REVISION-ADSENSE.md](../informes/RESULTADO-REVISION-ADSENSE.md)). Recuentos comprobados en `images.json` y en el HTML generado.

- **Integradas: 19 de 82** (primera página: 9 de 24). En el despliegue del 2 de diciembre de 2026 se retiraron 3 logotipos cuestionados (RE4 `g006`, FIFA 11 `g033`, PES 2012 `g054`: motivo `provenance-doubt` en `images.json`).
- **Tipo:** todas son **logotipos** del propio juego. **0 portadas y 0 capturas.**
- **Fuente:** Wikimedia Commons, solo archivos que Commons clasifica como PD-textlogo (texto sin originalidad suficiente para el derecho de autor **de EE. UU.**). No es una conclusión válida para todos los países ni sobre el uso de la marca, que sigue siendo del titular; el crédito lo dice así. Los 22 archivos se volvieron a comprobar en la API de Commons el 2 de diciembre de 2026 (siguen como `pd`, PD textlogo, `Copyrighted: False`).
- **Identificación:** las tarjetas con logotipo llevan una etiqueta discreta «Logotipo» (traducida; `aria-hidden`, porque el `alt` ya lo dice). La ficha muestra «Logotipo del juego. No es una portada ni una captura» y un desplegable «Licencia y fuente».
- **Panel claro u oscuro:** se elige por la proporción de píxeles con contraste ≥ 3:1 contra cada panel (`panelContrast` en `src/lib/image-pipeline.ts`; informe: `node --experimental-strip-types scripts/images/contrast-report.ts`). Con esta regla cambiaron 4 logotipos (GTA San Andreas, Bully, RE Code: Veronica y Tony Hawk's Pro Skater 3).
- **Pendientes:** 60, con motivo específico por ID en `src/data/images.json`. Los candidatos revisados están en `src/data/image-research.json` y las decisiones manuales en `src/data/image-selection.json`.
- **Por qué no hay portadas ni capturas:** las políticas de titulares consultadas (Microsoft, Square Enix, Bandai Namco, EA, Take-Two, Ubisoft, IO Interactive, Sony) no autorizan su uso en este sitio. Capcom, SEGA, Konami, Minecraft y Rockstar no se pudieron consultar.

### Flujo de imágenes (mantenimiento)

1. `npm run images:research` (con red) busca candidatos en Commons para cada título y registra los metadatos de licencia de cada archivo.
2. **Revisión manual:** en `src/data/image-selection.json`, aprueba solo el logotipo de **ese** juego. Nunca el de la saga, otra entrega, una remasterización o una película. Si rechazas candidatos, anota el motivo.
3. `npm run images:fetch` (con red) vuelve a comprobar en la API de Commons que el archivo sigue siendo PD-textlogo, lo descarga a `src/assets/games/{id}-logo.png` (los SVG se rasterizan y se recortan los márgenes transparentes), elige panel claro u oscuro por contraste y escribe la procedencia completa en `images.json`.
4. `npm run build` ejecuta `images:build`, **sin red**: genera AVIF y WebP de 160 a 1200 px, un fallback de 480 px y una imagen social de 1200×630, y guarda sus dimensiones reales en `src/data/generated/image-builds.json`. Tanto ese JSON como `public/img/games/` los regenera cada build y están en `.gitignore`.
5. **Portadas o capturas futuras:** añade el archivo a `src/assets/games/` y el registro con `kind: "cover"` o `"screenshot"`, `historicCover` (si es la caja de la plataforma original y no de la versión web), `represents`, `source`, `holder`, `author`, `license`, `licenseUrl`, `restrictions`, `width`, `height`, `obtainedAt` y `fit`. Solo con una condición de uso escrita y comprobable.
6. **Volver al fallback:** cambia un registro a `"status": "pending"` con su motivo. No hace falta tocar el código.
7. **Comprobaciones:**
   - `npm run validate`: campos obligatorios y dimensiones reales de la fuente;
   - `npm run check:dist`: cada variante y la imagen social leídas del disco, `width`/`height` del `<img>`, misma imagen en el HTML estático y en el índice JSON, `lazy` solo fuera de las cuatro primeras tarjetas, y `og:image` con sus dimensiones reales.

## Contenido editorial (mantenimiento)

- **Fichas ampliadas en español**: GTA San Andreas, NFS Most Wanted (2005), NFS Underground 2, God of War, Resident Evil 4, Gran Turismo 4, Tetris y Minecraft Classic.
- Las afirmaciones proceden de Wikipedia (datos de lanzamiento y desarrollo), de las páginas de cada proveedor consultadas el 2 de diciembre de 2026 y de las pruebas propias de `playtests.json`. Las fuentes figuran en el frontmatter y se muestran en la ficha. Donde una fuente es contradictoria (el online de GT4) o no se ha podido verificar (el tamaño de descarga de nfsu2.xyz, los controles de Tetris), la ficha lo dice.
- Tetris y Minecraft Classic tienen 2 relacionados en lugar de 3: el catálogo no tiene más juegos relacionados con criterios reales. `validate` lo muestra como aviso.
- **Guías (español)**: cómo elegir una versión web, plataforma original frente a versión de navegador, y problemas de carga. Las fuentes técnicas (MDN, caniuse, Chrome) se consultaron el 2 de diciembre de 2026.
- **Al editar**: actualiza `reviewedAt` y las fechas `accessed`, y añade una entrada `editorial` en `changelog.json`. `validate` comprueba los IDs, los relacionados (máximo 6), las fuentes HTTPS con fecha y que existan los enlaces internos del Markdown.
- **Para traducir** una ficha o guía, crea `src/content/{fichas|guias}/{locale}/{slug}.md`. Las rutas, hreflang, el sitemap y el selector de idioma se actualizan solos.

## Comprobaciones (locales)

Resultados de la revisión AdSense del 2 de diciembre de 2026, contra una compilación recién generada. Detalle: [RESULTADO-REVISION-ADSENSE.md](../informes/RESULTADO-REVISION-ADSENSE.md) (y antes [RESULTADO-CORRECCIONES.md](../informes/RESULTADO-CORRECCIONES.md)).

| Comando | Resultado |
|---|---|
| `npm run validate` | OK, 2 avisos (relacionados de Tetris y Minecraft Classic). Imágenes 19/82. Publicidad: modo auto. ads.txt válido |
| `npm test` | 89/89 |
| `npm run build` | 0 errores, 798 páginas |
| `npm run check:dist` | 0 errores: imágenes (696 `<img>`), y publicidad (cargador en las 11 páginas elegibles y en ninguna otra, ninguna etiqueta estática de AdSense, nada empaquetado en `_astro/`, meta de verificación, ads.txt). Se comprobó que detecta fallos introducidos a propósito |
| `npm run test:e2e -- --workers=2` | 93/93 con la configuración de producción (modo auto) servida en 127.0.0.1:4322: 0 peticiones publicitarias. La rama de carga se prueba con el dominio real simulado y un stub del cargador, sin contactar con Google |

### Rendimiento: medición de laboratorio local (`npm run perf`)

Perfil documentado en `scripts/perf.ts`:
- Chromium de Playwright, ventana de 412×823 con DPR 1,75, táctil;
- CPU ×4 y red de ~150 ms RTT, 1,6 Mbit/s de bajada y 750 kbit/s de subida, sin caché;
- 3 pasadas por página (se da la mediana), contra `astro preview` en 127.0.0.1:4321, en este equipo.

Son **datos de laboratorio**, no Core Web Vitals de usuarios. No hay INP. **En local no se carga publicidad: esta medición NO acredita el rendimiento con anuncios reales**, que añadirán scripts, peticiones y posibles desplazamientos de terceros.

| Página | LCP (mediana) | CLS | JS propio inicial (gzip) | JS de terceros |
|---|---|---|---|---|
| `/es/` | 968 ms | 0,000 | 5,8 KB | 0 |
| `/es/juego/grand-theft-auto-san-andreas/` (elegible para anuncios) | 904 ms | 0,000 | 6,0 KB + 0,6 KB del cargador en línea | 0 |
| `/es/genero/carreras/` | 824 ms | 0,000 | 1,6 KB | 0 |
| `/es/guias/problemas-de-carga/` (elegible para anuncios) | 804 ms | 0,000 | 1,6 KB + 0,6 KB del cargador en línea | 0 |

Objetivos (LCP ≤ 2,5 s, CLS ≤ 0,1, JS propio ≤ 60 KB): **se cumplen en esta medición**. No hay ubicaciones manuales de anuncios, así que no hay espacio reservado; con anuncios automáticos, el CLS habrá que medirlo en producción.

## Publicidad (Google AdSense)

Estado y verificación pública del despliegue: [RESULTADO-DESPLIEGUE.md](../informes/RESULTADO-DESPLIEGUE.md).

- **Configuración central:** `src/config/ads.ts` (publisher `ca-pub-2723602559746005`, URL del cargador, hostnames de producción, modo por defecto, política de páginas). Cargador: `src/lib/ads.ts`. ads.txt: `public/ads.txt`, comprobado por `src/lib/ads-txt.ts`.
- **Cuándo se carga el tag:** modo `auto` en el build + hostname `xyzgamesonline.com` o `www.xyzgamesonline.com` + página elegible. Una sola etiqueta por documento, en `<head>`, con `async` y `crossorigin="anonymous"`. En localhost, 127.0.0.1 y cualquier servidor de pruebas no se inserta, aunque el build sea el de producción.
- **Qué se carga realmente en producción:** en las 11 páginas elegibles, el navegador descarga `adsbygoogle.js` de Google y ese script hace sus propias peticiones a servidores de Google. Esto ocurre **antes** de que Google apruebe el sitio y antes de que exista un mensaje de consentimiento publicado; el sitio no puede prometer ausencia de peticiones a Google en esas páginas. El resto de páginas no carga código publicitario.
- **Qué no decide el código:** aprobación del sitio, activación de anuncios automáticos, formatos, exclusiones y el mensaje de regulaciones europeas (CMP certificada de Google, TCF). Se configuran en la cuenta y llegan por el mismo tag: no hace falta tocar código ni redesplegar.
- **Consentimiento:** la CMP prevista es la de Google (Privacidad y mensajes). Su mensaje lo despliega la etiqueta de AdSense ya existente cuando se publica, así que el tag no se bloquea esperando un consentimiento que solo él puede pedir. El sitio no crea estados de consentimiento, cadenas TCF ni cookies. El botón «Ajustes de privacidad y cookies» (pie de las páginas elegibles) solo aparece si la API de la CMP (`CONSENT_API_READY` + `__tcfapi`) indica que aplica el RGPD, y llama a `googlefc.showRevocationMessage()`. **Mientras el mensaje no esté publicado**, Google indica que sin una CMP certificada no se sirven anuncios personalizados en el EEE, el Reino Unido y Suiza; publicar el mensaje es el primer paso pendiente en la cuenta.
- **Apagado de emergencia:** en GitHub → Settings → Secrets and variables → Actions → Variables, crear `ADSENSE_MODE` con valor `off` y volver a ejecutar el workflow «Deploy XYZ Games to GitHub Pages» (Run workflow). Sin tocar código. También se pueden desactivar los anuncios automáticos en la cuenta de AdSense. Un valor desconocido apaga la publicidad.
- **Política de contenido:** elegibles solo las 8 fichas ampliadas y las 3 guías (11 URL, en español). No elegibles: catálogo y paginación, géneros, plataformas, novedades, proyecto, fichas sin texto ampliado, favoritos, 404, selector raíz y `noindex`. Para ampliar: `ADS_ELIGIBLE_KINDS` y la prop `ads` de la página.
- **Sin ubicaciones manuales:** no hay `data-ad-slot` ni placeholders; integración para anuncios automáticos.
- **Verificación del sitio:** `<meta name="google-adsense-account" content="ca-pub-2723602559746005">` en las 788 páginas indexables, y `/ads.txt`.
- **Privacidad:** `/{locale}/proyecto/#publicidad` explica en los 8 idiomas qué páginas cargan AdSense, que los anuncios dependen de la aprobación y la cuenta, y cómo funcionará el consentimiento; favoritos e historial siguen solo en el navegador. Con `ADSENSE_MODE=off` el texto dice que la publicidad está desactivada.

## Después de publicar (cuando se autorice)

1. Comprobar en producción que `https://xyzgamesonline.com/robots.txt` y `/sitemap.xml` responden 200, y que una URL inexistente devuelve 404.
2. Search Console: añadir la propiedad de dominio `xyzgamesonline.com` y verificarla mediante un registro TXT en el DNS (IONOS), sin tocar el TXT de GitHub ni los registros de correo. **No hay ningún token de verificación en el repositorio**: se añade cuando Search Console lo genere.
3. Enviar `https://xyzgamesonline.com/sitemap.xml` en Search Console → Sitemaps. **No se ha enviado.**
4. Inspeccionar varias URL (`/es/`, una ficha ampliada, `/es/genero/lucha/`, `/es/guias/problemas-de-carga/`) y revisar el informe de páginas y el de hreflang tras el primer rastreo.
5. Revisar los informes de mejoras (rutas de exploración) sin esperar resultados enriquecidos. El marcado `VideoGame` no garantiza ninguno.
6. Revisar los Core Web Vitals de campo cuando haya tráfico suficiente. Hasta entonces solo hay datos de laboratorio.
7. AdSense: seguir los pasos de cuenta de [RESULTADO-DESPLIEGUE.md](../informes/RESULTADO-DESPLIEGUE.md). Que Google detecte `ads.txt` o apruebe el sitio solo se sabrá después.
