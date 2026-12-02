# Resultado de la segunda revisión e integración de AdSense (PROMPT-CLAUDE-REVISION-ADSENSE.md)

> Registro histórico. El despliegue posterior cambió la activación (ya no hay `PUBLIC_ADSENSE_CMP`; modo `auto` por defecto) y retiró 3 logotipos: ver [RESULTADO-DESPLIEGUE.md](RESULTADO-DESPLIEGUE.md).

Fecha: 2 de diciembre de 2026. Trabajo solo en local: sin commit, push, despliegue, cambios de DNS, Search Console ni cambios en la cuenta de AdSense. `AUDITORIA-PREPRODUCCION.md` no se ha tocado.

## Resumen

| Bloque | Estado |
|---|---|
| Segunda revisión de las correcciones (§2) | **Sin regresiones** en paginación, historial, SEO dinámico ni enlaces editoriales. Se corrigió la guía de WebGPU (afirmación sin acotar) y el texto de privacidad. Se añadieron 10 pruebas e2e que cubren huecos de la revisión anterior |
| Imágenes (§3) | **22/82 logotipos, 10/24 en la primera página, 0 portadas, 0 capturas**: recuentos comprobados en datos y HTML. Se corrigieron autorías mal extraídas, un crédito que generalizaba PD-textlogo, 4 paneles con poco contraste, la falta de identificación del tipo en las tarjetas y un pie demasiado largo en móvil. Quedan 60 pendientes y dudas concretas documentadas |
| AdSense en código (§4) | **Integrado** con `ca-pub-2723602559746005`: configuración central, cargador único en `<head>`, política de páginas, botón de ajustes de la CMP, meta de verificación y `ads.txt` |
| Anuncios reales | **Deshabilitados** por defecto y siempre en localhost, 127.0.0.1 y servidores de prueba, aunque el build sea de producción. Ninguna petición a Google en las pruebas |
| Activación | **Pendiente del propietario**: CMP de Google publicada, revisión del sitio en AdSense, anuncios automáticos y variables de build (ver al final) |

No se afirma que AdSense esté activo, que el sitio esté aprobado ni que esté listo para monetizar.

## 1. Segunda revisión de las correcciones

Todo se comprobó contra compilaciones recién generadas (`npm run build` y la de `npm run test:e2e`), siguiendo enlaces reales en un navegador y no solo releyendo las pruebas anteriores.

| Punto del encargo | Resultado | Evidencia |
|---|---|---|
| 1. Entrada directa a `/es/pagina/2/` y `/es/pagina/4/`, paginar, Atrás, Adelante, recargar | Correcto: URL, IDs de tarjetas (comparados con el HTML estático de esa ruta) y página activa coinciden. En la última página no hay «Siguiente» | `corrections.spec.ts` (página 2 y `/de/pagina/4/`) y nuevo `review.spec.ts` «español: entrada directa a la última página…» |
| 2. Página 2 → ficha → «Juegos» y Atrás | Correcto también con filtro y página (`/es/?plataforma=PS2&pagina=2`): vuelve al mismo filtro, página e IDs, sin bloques de portada ni ItemList | nuevo «filtro + página 2 → ficha → «Juegos»…» |
| 3. Rutas estáticas sin filtros; `?pagina` antiguas sin bucles; alias, filtro, paginación filtrada, idioma, limpiar | Correcto. `?pagina=3` → `/es/pagina/3/` con **dos** cargas de documento (la antigua y su sustituta), el historial crece en una entrada (sustitución, no `push`) y Atrás no rebota a la URL antigua. `?pagina=1`, `abc` y `0` → `/es/` | nuevo «URLs antiguas: normalización sin bucles…»; `corrections.spec.ts` (alias NFSU2, PS2, idioma, limpiar, cero resultados) |
| 4. ItemList, bloques de portada, canonical y hreflang | Correcto. El canonical de un estado filtrado sigue siendo `/es/` (sin consulta). Los hreflang de `/es/pagina/2/` apuntan a páginas existentes que devuelven el enlace recíproco | nuevo «hreflang de una página paginada…»; `check:dist` (reciprocidad en las 798 páginas) |
| 5. Novedades, selección editorial y guías en es, en y de | Correcto siguiendo los enlaces: llegan al contenido real en español con «(in Spanish)» / «(auf Spanisch)» visible y `hreflang`/`lang`. En español no hay nota | nuevos «alemán: las novedades editoriales…» e «inglés: las guías de portada…»; `corrections.spec.ts` §C |
| 6. Guía de WebGPU contrastada de nuevo | **Corregida.** Ver abajo | `src/content/guias/es/problemas-de-carga.md` |
| 7. Menú móvil, foco, Escape, textos largos, favoritos e historial a 360, 768 y 1440 px en ru y de; sin JS | Correcto. Sin desbordamiento horizontal en ninguna página revisada | nuevo «móvil 360×800 en de/ru» (menú, foco, Escape, favorito, historial, sin desbordamiento); `portal.spec.ts` (sin JavaScript) y capturas |

### Guía de WebGPU (punto 6)

No se mantuvo la conclusión anterior sin volver a mirar. Fuentes leídas hoy:
- notas de Mozilla de **Firefox 141** (WebGPU en Windows) y **147** (todos los macOS con Apple Silicon);
- notas de **148 a 161**, la estable actual, del 24 de noviembre de 2026. Ninguna activa WebGPU en Linux, Android ni Mac con Intel; solo traen funciones nuevas (por ejemplo, en la 155, 157 y 158);
- caniuse: hoy marca **todas** las versiones de Firefox, de escritorio y Android, como «Disabled by default», sin distinguir sistema operativo.

**Fallo corregido:** la guía decía que «las notas consultadas no lo anuncian para Linux ni para Android» sin decir qué notas ni mencionar los Mac con Intel. Ahora acota el rango (141–161), añade los Mac con Intel, aclara que «no anunciado» no prueba que no funcione y describe el estado actual de caniuse. Se mantiene la separación en tres capas: navegador, sistema o hardware, y proveedor del juego. Se añadió la fuente de Firefox 161. **No se ha probado ningún juego en Firefox.**

### Privacidad

**Fallo corregido:** el texto («XYZ Games… no recibe esos datos») podía leerse como que el sitio nunca contacta con terceros. Ahora, en los 8 idiomas:
- favoritos, historial e idioma siguen solo en el navegador;
- cada juego se abre en el sitio de su proveedor, con sus condiciones;
- esta versión **no carga anuncios ni scripts publicitarios**;
- cuando se active AdSense en algunas páginas, cargarán código de Google que puede usar cookies o identificadores, y en el EEE, el Reino Unido y Suiza Google pedirá el consentimiento;
- enlace a «Cómo usa Google los datos de los sitios que usan sus servicios».

El build con publicidad habilitada muestra un texto alternativo (`project.adsOn`) que remite al botón «Ajustes de privacidad y cookies». No se ha inventado identidad legal, contacto ni aprobación jurídica: **el texto necesita revisión del propietario o de su asesoría antes de activar anuncios.**

## 2. Imágenes

### Recuentos comprobados

- `src/data/images.json`: 22 integradas y 60 pendientes; todas de tipo `logo`; ninguna `historicCover`.
- HTML generado: 10 de las 24 tarjetas de `/es/` llevan imagen, 7 de las 24 de `/es/pagina/2/`, y hay 696 `<img>` de juegos en todo el sitio.
- `npm run validate`: «22/82 integradas (primeras 24: 10/24; portadas 0, capturas 0, logotipos 22); 60 pendientes».

**Esto no cumple el encargo visual completo**: son logotipos, no portadas ni capturas.

### Revisión de los 22 recursos

Se volvió a consultar la API de Commons para los 22 archivos (lectura, sin descargar nada). Los 22 siguen con `License: pd`, categoría «PD textlogo» y `Copyrighted: False`. El resultado completo está en el informe local. Además, se compararon los 22 logotipos con su juego en una hoja de contactos: todos son del juego que representan.

| Fallo encontrado | Corrección |
|---|---|
| Autorías mal extraídas de Commons que se mostraban en los créditos: «™/®Rockstar Games» (g001), «Electronic ArtsSVG selbst erstellt» (g032), «FIFA 11 (uploaded by Krissmed)» (g033), «FIFA 13 (uploaded by Foxee17)» (g034), «Unknown authorUnknown author» (g070) y «Wikimedia Commons» como autor inventado cuando Commons no da ninguno (g007) | Valores curados en `image-selection.json` (campo `author`, que `fetch-approved.ts` respeta). Si Commons no indica autor, el campo queda vacío y no se muestra; `validate` exige que exista |
| El crédito decía «Logotipo en dominio público… según Wikimedia Commons», una conclusión universal | Ahora: «Según Wikimedia Commons, este logotipo es texto sin originalidad suficiente para tener derechos de autor en EE. UU. (PD-textlogo); en otros países puede no ser así. Es una marca de {titular}.» En los 8 idiomas |
| El panel claro u oscuro se elegía por luminancia media, lo que falla con logotipos multicolor. Proporción de píxeles con contraste ≥ 3:1 (claro → oscuro): RE Code: Veronica 58 % → 95 %, Bully 43 % → 60 %, Tony Hawk's 3 53 % → 60 %, GTA San Andreas 48 % → 53 % | Nueva regla `panelContrast` en `image-pipeline.ts`, usada por `fetch-approved.ts`, con informe en `scripts/images/contrast-report.ts`. Se cambiaron esos 4 paneles. Hay prueba unitaria |
| Las tarjetas no indicaban que la imagen es un logotipo | Etiqueta discreta «Logotipo» (traducida, `aria-hidden` porque el `alt` ya lo dice) en el HTML estático, la búsqueda y favoritos. En la ficha no aparece, porque allí está el pie |
| En móvil, esa etiqueta tapaba parte del logotipo en la miniatura de 112×63 px | Franja propia para la etiqueta: prueba e2e a 360 px en es, ru y de (sin solape ni recorte) |
| El pie de la ficha ocupaba 113–132 px en móvil, antes del título y del botón Jugar | Queda visible «Logotipo del juego. No es una portada ni una captura»; la licencia va en un desplegable «Licencia y fuente». El pie ocupa 45 px |

Revisión visual (Playwright contra el preview, 18 vistas a 1440, 768 y 360 px):
- 0 desbordamientos, 0 imágenes rotas, 0 logotipos recortados;
- dimensiones `width`/`height`, `srcset` y `sizes` comprobados por `check:dist` y por las e2e;
- `og:image` con 1200×630 reales.

### Dudas concretas (no resueltas, sin inventar permisos)

- **FIFA 11 (g033):** además del texto, el archivo incluye la insignia circular de EA SPORTS, más elaborada que un texto. Commons clasifica el archivo entero como PD-textlogo; conviene que el propietario decida si lo mantiene.
- **Resident Evil 4 (g006):** el «4» metálico tiene sombreado tridimensional, y el archivo procede del recurso de la tienda Steam de la edición de 2014 (así consta en `represents`).
- **Origen de terceros según el propio Commons:**
  - SteamGridDB, logotipos subidos por usuarios: g033, g034 y g035. Que g033 y g034 sean «oficiales» solo lo dice el título del archivo;
  - blogs: g001, g007, g012 y g030;
  - recreaciones marcadas «Own work»: g046 y g058.
- **PES 2012 (g054):** el crédito de Commons enlaza la web de PES 2013, aunque la imagen dice «PES 2012». La correspondencia visual es correcta; la cadena de procedencia, no.
- **Marcas:** g014 y g037 no llevan en Commons la plantilla de marca registrada, pero siguen siendo marcas de sus titulares, y así se indica.
- **PD-textlogo** es una clasificación de Commons según el umbral de originalidad de EE. UU. No equivale a permiso de uso de la marca ni vale para todos los países.

**Si se prefiere no asumir estas dudas**, basta con pasar el registro a `"status": "pending"` en `src/data/images.json`: vuelve la portada tipográfica sin tocar código.

### Mejora visual pendiente

- 60 juegos siguen con la portada tipográfica;
- no hay **ninguna** portada ni captura;
- no se han sustituido por imágenes de origen incierto ni se ha repetido la investigación fallida (motivos por ID en `images.json` e `image-research.json`).

Para avanzar hace falta una autorización escrita y comprobable de cada titular, o material con licencia clara.

## 3. AdSense integrado en código

### Fuentes oficiales consultadas (2 de diciembre de 2026)

- [9274516](https://support.google.com/adsense/answer/9274516): el código va entre `<head>` y `</head>`. Ejemplo con `async` y `crossorigin="anonymous"`.
- [7584263](https://support.google.com/adsense/answer/7584263): tres métodos de verificación (fragmento de código, ads.txt y metaetiqueta `<meta name="google-adsense-account" content="ca-pub-…">`). Si se elige la CMP de Google al conectar el sitio, se crea automáticamente un mensaje de regulaciones europeas.
- [13554116](https://support.google.com/adsense/answer/13554116): desde el 16 de enero de 2024 (EEE y Reino Unido) y el 31 de julio de 2024 (Suiza), los anuncios personalizados requieren una CMP certificada e integrada con TCF. «Google LLC CMP» (ID 300) figura entre las certificadas.
- [11546682](https://support.google.com/adsense/answer/11546682): hay que desplegar la CMP desde Privacidad y mensajes. Los anuncios no personalizados también usan cookies.
- [12171612](https://support.google.com/adsense/answer/12171612): formato de ads.txt `google.com, pub-…, DIRECT, f08c47fec0942fa0`, en la raíz del dominio.
- [9261805](https://support.google.com/adsense/answer/9261805): con anuncios automáticos se coloca un único código y el resto se configura en la cuenta.
- [Privacy & messaging API](https://developers.google.com/funding-choices/fc-api-docs): la etiqueta de AdSense ya existente despliega los mensajes una vez publicados. `googlefc.callbackQueue` con `CONSENT_API_READY`, `__tcfapi` y `googlefc.showRevocationMessage()`.
- [14210870](https://support.google.com/adsense/answer/14210870): los anuncios limitados están activados por defecto. Rechazar el consentimiento **no** autoriza cualquier modalidad: Google decide qué anuncio, si alguno, es elegible según las preferencias TCF.

### Diseño

| Pieza | Archivo |
|---|---|
| Configuración central y documentada: publisher, URL del cargador, hostnames de producción, modos y política de páginas | `src/config/ads.ts` |
| Cargador en línea (ES5, ~1 KB, 568 B gzip) y configuración de ejecución | `src/lib/ads.ts` |
| Integración en `<head>` (no empaquetada por Vite), meta de verificación y botón de ajustes de la CMP | `src/layouts/Base.astro` |
| Páginas elegibles | `src/pages/[locale]/juego/[slug].astro` (`ads="ficha"` solo si existe la ficha ampliada en ese idioma), `src/pages/[locale]/guias/[slug].astro` (`ads="guide"`) |
| ads.txt y su validación | `public/ads.txt`, `src/lib/ads-txt.ts` |

**Funcionamiento:**
1. Las páginas elegibles llevan en `<head>` un `<script type="application/json" id="xyz-ads-config">` y un `<script data-ads-loader>` en línea.
2. El cargador sale sin hacer nada salvo que se cumplan **las cuatro** condiciones:
   - `mode` es `auto` (`PUBLIC_ADSENSE_MODE`, por defecto `off`);
   - `cmpReady` es `true` (`PUBLIC_ADSENSE_CMP=google-published`, que el propietario solo debe fijar tras publicar el mensaje de la CMP);
   - `location.hostname` es `xyzgamesonline.com` o `www.xyzgamesonline.com`;
   - la página es elegible (si no lo es, no lleva el cargador).
3. Si ya existe en el documento una etiqueta `adsbygoogle.js`, no añade otra.
4. Inserta exactamente `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2723602559746005" crossorigin="anonymous">` en `<head>`. La inserción es dinámica porque una etiqueta estática se cargaría también en `astro preview` (`import.meta.env.PROD` es `true` allí).

- **Verificación del sitio:** como la etiqueta se inserta por JavaScript y está desactivada, se usa el método de metaetiqueta: `<meta name="google-adsense-account" content="ca-pub-2723602559746005">`. Está en las 788 páginas indexables (las mismas del sitemap) y no hace ninguna petición; no se incluye en las `noindex`. También sirve `ads.txt`.
- **Política de páginas:** elegibles solo las 8 fichas ampliadas y las 3 guías, es decir, las páginas cuyo contenido principal es texto editorial propio en su idioma (11 URL, en español).
  - No elegibles: el catálogo y su paginación (listas de enlaces cuyos estados del cliente pueden quedarse sin resultados), género, plataforma, novedades, proyecto, fichas sin texto ampliado, favoritos, 404, el selector raíz y cualquier `noindex`.
  - La cantidad de URL no se ha usado como criterio.
- **Sin ubicaciones manuales:** no hay `data-ad-slot`, `adsbygoogle.push` ni placeholders, porque no hay IDs de bloque reales. La integración está preparada para anuncios automáticos.
- **Consentimiento:**
  - no hay CMP previa en el proyecto. Se prepara la **CMP de Google (Privacidad y mensajes)**, que la propia etiqueta de AdSense despliega una vez publicado el mensaje; por eso no se bloquea la etiqueta esperando un consentimiento que solo ella puede pedir;
  - no hay banner propio, bandera en `localStorage`, cadenas TCF ni estados inventados;
  - el botón «Ajustes de privacidad y cookies» del pie (solo en páginas elegibles) permanece oculto hasta que `CONSENT_API_READY` y `__tcfapi` indiquen `gdprApplies: true`, y entonces llama a `googlefc.showRevocationMessage()`.

## 4. Anuncios reales deshabilitados en local (evidencia)

- `npm run validate`: «Publicidad: modo off, CMP confirmada no → cargador deshabilitado».
- **e2e contra el build de producción en 127.0.0.1:4322:**
  - todo host publicitario (googlesyndication, doubleclick, googleadservices, adtrafficquality, fundingchoicesmessages, googletagservices) se intercepta a nivel de contexto **antes** de navegar;
  - en fichas, guías, catálogo, página 2, favoritos, 404 y raíz: **0 solicitudes publicitarias** y ningún `script[src*=adsbygoogle]`.
- **Rama de producción probada sin contactar con Google:**
  - el dominio real se sirve desde el build local con `route.fetch` a 127.0.0.1, y la URL del cargador se responde con un **stub** que solo cuenta ejecuciones;
  - con la configuración habilitada: **un único** `<script>` en `<head>`, con `async`, `crossorigin="anonymous"` y la URL exacta; volver a ejecutar el cargador no añade otro; el stub se ejecuta una vez; 0 peticiones escapadas; 0 cookies; el botón de la CMP sigue oculto (no hay API de consentimiento y no se finge);
  - página no elegible (`/es/`, `/es/?q=zzzzzz` sin resultados, favoritos, género) con la configuración habilitada: no se carga;
  - `auto` sin CMP confirmada: no se carga ni en el dominio real.
- **Pruebas unitarias del cargador real** (`LOADER_JS`) ejecutado en un documento simulado con `node:vm`:
  - localhost, 127.0.0.1, `[::1]`, github.io y subdominios o dominios parecidos: no inserta;
  - configuración corrupta o `cmpReady: "true"` como texto: no inserta;
  - tres ejecuciones en el dominio real: una inserción;
  - `gdprApplies: false` mantiene el botón oculto; `gdprApplies: true` lo muestra y el clic llama a la revocación.
- `check:dist` (en las 798 páginas):
  - cargador solo en las 11 elegibles y en ninguna otra;
  - como máximo uno por página, y en `<head>`;
  - publisher, URL y hostnames exactos;
  - **ninguna etiqueta estática de AdSense**;
  - nada de AdSense dentro de `dist/_astro/*.js`;
  - meta de verificación en las indexables;
  - ads.txt válido.

  Se comprobó que detecta fallos: con una etiqueta estática, un cargador duplicado, `ca-pub` en ads.txt y una línea duplicada introducidos a propósito, dio 5 errores.
- La revisión visual del preview en 4321 registró **0 peticiones externas**.

No se ha hecho clic en ningún anuncio ni se ha generado ninguna impresión.

### ads.txt

- No existía `public/ads.txt`, así que no había vendedores previos que conservar.
- Contenido, con el formato de la fuente oficial: `google.com, pub-2723602559746005, DIRECT, f08c47fec0942fa0`.
- `http://127.0.0.1:4321/ads.txt` responde 200 `text/plain` (e2e y comprobación manual).
- `validate` y `check:dist` rechazan duplicados, el prefijo `ca-`, un ID de certificación distinto y la ausencia de la línea, y aceptan otros vendedores válidos.
- **No se puede afirmar que Google lo haya detectado**: solo se sabrá tras publicar.

## Acciones pendientes del propietario antes de activar anuncios

1. **Sitios:** en AdSense → Sitios, añadir y verificar `xyzgamesonline.com` con el método de **metaetiqueta** (ya está en las páginas indexables; tras desplegar) o con **ads.txt**. El fragmento de código no sirve para verificar mientras esté desactivado. Después, solicitar la revisión.
2. **Privacidad y mensajes:**
   - crear y **publicar** el mensaje de regulaciones europeas con la **CMP de Google** para `xyzgamesonline.com`. Se puede crear automáticamente al conectar el sitio eligiendo la CMP de Google;
   - decidir las opciones del mensaje (por ejemplo, el botón «No consentir») con su asesoría;
   - si se quiere, añadir el mensaje de leyes estatales de EE. UU.
3. **Anuncios automáticos:** activarlos en Anuncios → Por sitio y elegir formatos. Si se desea, excluir páginas en la cuenta. El código ya solo se carga en las 11 páginas elegibles.
4. **Texto legal:** revisar `/{idioma}/proyecto/#publicidad` y el texto `project.adsOn`. Completar la identidad y el contacto del responsable si la normativa aplicable lo exige; aquí no se ha inventado nada.
5. **Build:** solo cuando 1–4 estén hechos, compilar con `PUBLIC_ADSENSE_MODE=auto` y `PUBLIC_ADSENSE_CMP=google-published`, por ejemplo como variables del job de build en `.github/workflows/deploy.yml`. **Ese workflow no se ha modificado.** Sin la segunda variable, `validate` avisa y el cargador sigue desactivado.
6. **Tras publicar:**
   - comprobar `https://xyzgamesonline.com/ads.txt`;
   - comprobar que el mensaje aparece, por ejemplo con `?fc=alwaysshow&fctype=gdpr` (parámetro de prueba documentado por Google);
   - comprobar que no hay anuncios fuera de las páginas elegibles;
   - medir Core Web Vitals con anuncios reales.

## Pruebas ejecutadas (resultado final)

| Comando | Resultado |
|---|---|
| `npm run validate` | OK, 2 avisos conocidos (relacionados de Tetris y Minecraft Classic) |
| `npm test` | **87/87** (antes 75): 11 de AdSense y ads.txt (`tests/ads.test.ts`) y 1 de panel por contraste |
| `npm run build` | 0 errores, 0 avisos, 798 páginas |
| `npm run check:dist` | 0 errores. Publicidad en 11/11 páginas elegibles, 696 `<img>` verificados |
| `npm run test:e2e -- --workers=2` | **93/93** (antes 75): 8 de AdSense (`e2e/ads.spec.ts`) y 10 de la revisión (`e2e/review.spec.ts`). Preview propio en 127.0.0.1:4322 con la compilación recién generada por el propio comando; no reutiliza otro servidor |

Pruebas anteriores modificadas, con el motivo:
- `e2e/corrections.spec.ts`: la ficha de GTA esperaba «Trademark of Rockstar Games». El crédito cambió a propósito (PD-textlogo como clasificación de EE. UU.) y ahora está dentro de un desplegable. La prueba abre el desplegable y comprueba el texto nuevo.

También se comprobó en local:
- `ads.txt`, `robots.txt`, `sitemap.xml` y el RSS responden 200;
- una ruta inexistente responde 404;
- no hay `localhost` ni `127.0.0.1` en el HTML generado.

## Rendimiento (laboratorio local, publicidad desactivada)

Mismo perfil móvil simulado que en la entrega anterior (`scripts/perf.ts`): mediana de 3 pasadas contra el preview en 4321. **Esta medición NO acredita el rendimiento con anuncios reales.**

| Página | LCP | CLS | JS propio inicial (gzip) | JS de terceros |
|---|---|---|---|---|
| `/es/` | 968 ms | 0 | 5,8 KB | 0 |
| Ficha de GTA San Andreas (elegible) | 904 ms | 0 | 6,0 KB + 0,6 KB del cargador en línea | 0 |
| `/es/genero/carreras/` | 824 ms | 0 | 1,6 KB | 0 |
| Guía de problemas de carga (elegible) | 804 ms | 0 | 1,6 KB + 0,6 KB del cargador en línea | 0 |

Se cumplen los objetivos (LCP ≤ 2,5 s, CLS ≤ 0,1, JS propio ≤ 60 KB). No hay ubicaciones manuales, así que no hay espacio reservado. Con anuncios automáticos, el CLS y el LCP habrá que medirlos en producción.

## Capturas

Carpeta de trabajo local `capturas-adsense`, fuera del repositorio (no se publica):
- portada en es, de y ru a 1440, 768 y 360 px;
- ficha de GTA a 1440 y 360 px, RE Code: Veronica (de, 768 px) y Bully (ru, 360 px);
- proyecto (es, 1440 px; de, 360 px);
- guía (1440 y 360 px) y página 2;
- miniaturas móviles con la etiqueta («miniatura-g001/g003/g057»);
- `informe.json` con las medidas.

## Archivos afectados en esta revisión

- **Nuevos:**
  - publicidad: `src/config/ads.ts`, `src/lib/ads.ts`, `src/lib/ads-txt.ts`, `public/ads.txt`;
  - mantenimiento de imágenes: `scripts/images/contrast-report.ts`;
  - pruebas: `tests/ads.test.ts`, `e2e/ads.spec.ts`, `e2e/review.spec.ts`;
  - este archivo.
- **Modificados:**
  - páginas y componentes: `src/layouts/Base.astro`, `src/pages/[locale]/juego/[slug].astro`, `src/pages/[locale]/guias/[slug].astro`, `src/pages/[locale]/proyecto/index.astro`, `src/lib/card-html.ts`, `src/lib/view.ts`, `src/styles/global.css`;
  - imágenes: `src/lib/image-pipeline.ts`, `src/lib/image-manifest.ts`, `scripts/images/build-variants.ts`, `scripts/images/fetch-approved.ts`, `src/data/images.json` (autorías y 4 paneles), `src/data/image-selection.json` (autorías curadas);
  - textos y contenido: `src/i18n/extra.ts` (privacidad, publicidad, créditos y etiquetas en 8 idiomas), `src/content/guias/es/problemas-de-carga.md`;
  - comprobaciones y pruebas: `scripts/validate.ts`, `scripts/check-dist.ts`, `tests/corrections.test.ts`, `e2e/corrections.spec.ts`;
  - documentación: `README.md`, `SEO-IMPLEMENTATION.md`.
- **Sin tocar:** `AUDITORIA-PREPRODUCCION.md` y `.github/workflows/deploy.yml`. Nada se ha confirmado en Git.

## Limitaciones

- No se ha comprobado la carga real de AdSense, el mensaje de la CMP ni la aprobación del sitio: requieren publicar y configurar la cuenta.
- La jugabilidad no se ha vuelto a verificar (sigue 1 destino con partida probada). No se ha probado ningún juego en Firefox.
- La compatibilidad de WebGPU se basa en documentación, no en pruebas propias.

## Servidor local

- **http://127.0.0.1:4321**: `astro preview` de la compilación final, enlazado solo a 127.0.0.1, sin ventana visible.
- **PID 29988.** Para detener solo ese proceso: `Stop-Process -Id 29988` (PowerShell).
- Antes de `npm run build` o `npm run test:e2e`, detenlo: en Windows el preview bloquea `dist/` (EPERM), y Astro admite un solo preview por proyecto.
