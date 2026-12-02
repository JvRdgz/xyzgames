# Resultado del despliegue (PROMPT-CLAUDE-DESPLIEGUE.md)

Fecha: 2 de diciembre de 2026.

- **Producción:** https://xyzgamesonline.com (GitHub Pages).
- **Despliegue:** commit `02be1c8` en `main`; el workflow [Deploy XYZ Games to GitHub Pages #46916991984](https://github.com/JvRdgz/xyzgames/actions/runs/46916991984) terminó con éxito (build y deploy).
- **Referencia de recuperación:** commit anterior desplegado `ff9a3fc`, con el workflow [#46781350180](https://github.com/JvRdgz/xyzgames/actions/runs/46781350180). Para volver a él: `git revert` de los commits nuevos y push a `main`, sin force push.
- `main` no está protegida, así que el push fue directo, sin PR. El remoto estaba en `ff9a3fc`: no se sobrescribió trabajo ajeno.

## AdSense: qué cambió respecto a la revisión anterior

La revisión anterior exigía `PUBLIC_ADSENSE_CMP=google-published` en el build. Eso obligaba a declarar en el código que el mensaje de consentimiento estaba publicado, y a redesplegar para ello. Se ha retirado esa condición.

| Antes | Ahora |
|---|---|
| Cargador desactivado salvo `PUBLIC_ADSENSE_MODE=auto` **y** `PUBLIC_ADSENSE_CMP=google-published` (ninguna estaba en el workflow) | Modo versionado `auto`. El workflow pasa `PUBLIC_ADSENSE_MODE: ${{ vars.ADSENSE_MODE \|\| 'auto' }}`. Sin variables de consentimiento ni de aprobación |
| Para activar había que redesplegar | Aprobación, anuncios automáticos y mensaje de la CMP se gestionan en la cuenta y llegan por el mismo tag, sin redesplegar |
| — | **Apagado de emergencia:** variable del repositorio `ADSENSE_MODE=off` y volver a ejecutar el workflow, sin tocar código. También se pueden desactivar los anuncios automáticos en la cuenta. Un valor desconocido apaga la publicidad |

Lo que se mantiene igual:
- una sola etiqueta por documento, en `<head>`, con `async`, `crossorigin="anonymous"` e ID exacto;
- solo en `xyzgamesonline.com` y `www.xyzgamesonline.com`; nunca en localhost, 127.0.0.1 ni `astro preview`;
- solo en las 8 fichas ampliadas y las 3 guías;
- sin `data-ad-slot`;
- el botón de ajustes de la CMP;
- meta de verificación y `ads.txt`.

**Qué se carga realmente en producción:** en esas 11 páginas, el navegador descarga `adsbygoogle.js` de Google, y ese script hace sus propias peticiones a Google. Esto ocurre ya, **antes** de que Google apruebe el sitio y sin un mensaje de consentimiento publicado. No se promete ausencia de peticiones a Google en esas páginas. Google indica que, sin una CMP certificada con TCF, no se sirven anuncios personalizados en el EEE, el Reino Unido y Suiza. Publicar el mensaje es el primer paso pendiente.

El texto de privacidad (`/{idioma}/proyecto/#publicidad`, 8 idiomas) dice ahora:
- qué páginas cargan AdSense;
- que contacta con Google y puede usar cookies o identificadores;
- que los anuncios dependen de la aprobación y de la configuración de la cuenta;
- que en el EEE, el Reino Unido y Suiza el consentimiento se pedirá con el mensaje de Google «cuando ese mensaje esté activo».

Favoritos e historial siguen solo en el navegador. No se ha inventado aprobación, identidad legal ni contacto.

## Imágenes

Se revisaron las dudas documentadas en la revisión anterior. No se pudieron resolver con evidencia suficiente, así que se marcaron como pendientes (motivo `provenance-doubt`), con la portada tipográfica, y se borraron sus archivos:
- **Resident Evil 4** (`g006`): «4» con relieve que puede superar el umbral de originalidad;
- **FIFA 11** (`g033`): incluye la insignia de EA SPORTS y procede de SteamGridDB;
- **PES 2012** (`g054`): la procedencia en Commons no cuadra.

**Recuento definitivo: 19 de 82 juegos con imagen, todas logotipos; 9 de las 24 de la primera página. 0 portadas, 0 capturas.** Las tarjetas los identifican con la etiqueta «Logotipo».

## Validación previa (local)

| Comprobación | Resultado |
|---|---|
| `npm run validate` | OK, 2 avisos conocidos; modo publicitario `auto` |
| `npm test` | 89/89, con pruebas del modo por defecto, el apagado de emergencia, la ausencia de condiciones de consentimiento en el build y la variable del workflow |
| `npm run build` | 0 errores, 798 páginas |
| `npm run check:dist` | 0 errores. Comprueba que el artefacto lleva el modo configurado. Se probó con `PUBLIC_ADSENSE_MODE=off` (artefacto `off`, texto «desactivada») y con `auto`, como Actions |
| `npm run test:e2e -- --workers=2` | 93/93 con la compilación de producción (modo `auto`) en 127.0.0.1:4322. **0 peticiones publicitarias** en local. La rama de carga se probó en el dominio simulado con un stub interceptado antes de navegar: un único cargador con los atributos exactos; ninguno en páginas excluidas; ninguno con el apagado de emergencia |
| Revisión visual a 360, 768 y 1440 px (es/de/ru) | Sin desbordamientos ni imágenes rotas; 0 peticiones externas desde local |

## Verificación pública (después del despliegue)

Comprobado contra https://xyzgamesonline.com sin tocar la cuenta de AdSense. En el navegador, toda la red publicitaria se interceptó antes de navegar: el cargador recibió un stub local y nada llegó a Google. No hubo impresiones ni clics.

- **Versión servida:** `Last-Modified` del 2 de diciembre de 2026, 15:39 GMT. El HTML contiene lo nuevo: `/ads.txt`, la configuración `mode: auto` y el texto de publicidad. No es la versión anterior en caché.
- **Páginas (todas 200):** `/es/`, `/de/`, `/es/pagina/2/`, `/es/genero/carreras/`, la ficha de GTA San Andreas, la guía de problemas de carga, favoritos y novedades. Una URL inexistente devuelve **404**.
- **robots.txt:** 200, permite todo y apunta al sitemap.
- **sitemap.xml:** 200, 788 URL, sin localhost.
- **ads.txt:** 200 `text/plain`, con `google.com, pub-2723602559746005, DIRECT, f08c47fec0942fa0`.
- **RSS:** 200.
- **CSS, JS e imágenes:** 0 respuestas ≥ 400 y 0 peticiones fallidas del sitio; 0 imágenes rotas; la fuente propia se carga.
- **Canonical y hreflang:** autorreferentes en el dominio de producción; 0 hreflang fuera de `https://xyzgamesonline.com/`.
- **AdSense:**
  - en la ficha y la guía elegibles: **un único** `<script>` en `<head>` con `src` exacto (`…adsbygoogle.js?client=ca-pub-2723602559746005`), `async` y `crossorigin="anonymous"`. El cargador se ejecutó una vez (stub);
  - en `/es/`, la página 2, el género, favoritos, novedades y la ficha sin texto ampliado `/en/juego/tetris/`: ningún intento de carga;
  - meta `google-adsense-account` con el ID exacto en el HTML publicado.
- **Muestra funcional:**
  - la búsqueda por alias «NFSU2» da 1 juego;
  - página 2 → ficha → «Juegos» apunta a `/es/pagina/2/`, y Atrás vuelve a la página 2 activa;
  - a 360 px en ruso, el menú recibe el foco y se cierra con Escape;
  - sin desbordamiento a 360, 768 ni 1440 px.

## Estado exacto de AdSense

- **Tag:** integrado y cargable en producción, en 11 páginas elegibles (las 8 fichas ampliadas y las 3 guías, en español).
- **Excluidas:** catálogo y paginación, géneros, plataformas, novedades, proyecto, fichas sin texto ampliado, favoritos, 404, selector raíz y páginas `noindex`.
- **Pendiente fuera del código:**
  - verificar el sitio y que Google lo apruebe;
  - publicar el mensaje de consentimiento (CMP de Google);
  - activar los anuncios automáticos.
- **No se puede prometer** que haya anuncios inmediatamente después de la aprobación. Depende de la configuración de la cuenta, del consentimiento y de la disponibilidad de anuncios de Google.

## Pasos pendientes en la cuenta (en orden; no se ha hecho ninguno)

1. **Conectar y verificar el sitio:** AdSense → Sitios → añadir `xyzgamesonline.com`. Verificar con la metaetiqueta, que ya está publicada, con ads.txt o con el código, que ya se carga en las páginas elegibles. Después, solicitar la revisión.
2. **Mensaje de consentimiento:** en Privacidad y mensajes, crear y publicar el mensaje de regulaciones europeas con la CMP de Google para el sitio. Al conectar el sitio se puede elegir la CMP de Google para que se cree automáticamente. Las opciones del mensaje conviene decidirlas con asesoría. Opcionalmente, el mensaje de leyes estatales de EE. UU.
3. **Anuncios automáticos:** activarlos en Anuncios → Por sitio, elegir formatos y, si se desea, excluir páginas. El código ya solo se carga en las 11 elegibles.
4. **Comprobar tras publicar el mensaje:** abrir una ficha elegible con `?fc=alwaysshow&fctype=gdpr` para ver el mensaje, y revisar que el botón «Ajustes de privacidad y cookies» aparece en el EEE.
5. **Revisar el texto de privacidad** con asesoría y completar la identidad y el contacto si la normativa lo exige.
6. **Medir** Core Web Vitals con anuncios reales cuando se sirvan.

## Archivos excluidos del commit

- `PROMPT-*.md` (encargos) y `output/` (salidas de la auditoría).
- Ignorados por `.gitignore`: `node_modules/`, `dist/`, `test-results/` y las imágenes y JSON generados.
- No hay secretos ni `.env`.
- En los informes se sustituyeron las rutas locales que incluían el nombre de usuario del equipo, porque el repositorio es público.
