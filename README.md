# XYZ Games

Catálogo estático (Astro + TypeScript) de juegos de navegador. Cada portada, título y botón «Abrir juego ↗» es un enlace HTML directo al destino principal con `target="_blank" rel="noopener noreferrer"`; la pestaña del catálogo conserva búsqueda, filtros y posición. Diseño y reglas: [XYZ-Games-Claude.md](docs/proyecto/XYZ-Games-Claude.md). Toda la documentación (implementación, informes y encargos) está en [docs/](docs/README.md).

Node probado: **24.10.0** (`.nvmrc`). Requiere Node ≥ 22.12.

```bash
npm ci
npm run build      # valida datos + astro check + compilación estática en dist/
npm run preview    # sirve dist/ en http://127.0.0.1:4321
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en 127.0.0.1 |
| `npm run validate` | Títulos, slugs, duplicados, URLs HTTPS, destinos principales y traducciones (falla con errores; los avisos no bloquean) |
| `npm run check:links` | Comprobación técnica de todos los destinos → `src/data/link-status.json` (un proveedor caído no bloquea al resto) |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run test:e2e` | Compila y ejecuta Playwright contra un preview propio en 127.0.0.1:4322 (nunca reutiliza otro servidor) (`npx playwright install chromium` la primera vez) |
| `npm start` | build + preview |
| `npm run check:dist` | Rastrea `dist/`: enlaces internos, assets, canonical, hreflang recíproco, JSON-LD, H1, sitemap ↔ páginas indexables, noindex, robots y RSS |
| `npm run perf` | Medición de laboratorio local (perfil móvil documentado) contra el preview |
| `npm run og:image` | Regenera la imagen social de marca `public/og/xyz-games.png` |
| `npm run images:build` | (lo ejecuta `build`) genera variantes AVIF/WebP e imagen social de cada imagen integrada, sin red, en `public/img/games/` (ignorado por Git) |
| `npm run images:research` | Mantenimiento con red: busca en Wikimedia Commons logotipos PD-textlogo por título → `src/data/image-research.json` |
| `npm run images:fetch` | Mantenimiento con red: descarga lo aprobado en `src/data/image-selection.json` a `src/assets/games/` y actualiza `images.json` |
| `node --experimental-strip-types scripts/images/contrast-report.ts [--write]` | Sin red: contraste de cada logotipo contra el panel claro y el oscuro (`--write` aplica el mejor) |

**Publicidad (Google AdSense):** el cargador oficial (`ca-pub-2767671557190616`) se inserta una vez en `<head>` de las fichas ampliadas y guías, solo en `xyzgamesonline.com`; nunca en localhost, 127.0.0.1 ni `astro preview`. El modo lo fija el workflow desde la variable del repositorio `ADSENSE_MODE` (por defecto `auto`; `off` lo apaga sin tocar código). Aprobación, anuncios automáticos y consentimiento se gestionan en la cuenta de AdSense. Detalles: `src/config/ads.ts`, [SEO-IMPLEMENTATION.md](docs/implementacion/SEO-IMPLEMENTATION.md) y [RESULTADO-DESPLIEGUE.md](docs/informes/RESULTADO-DESPLIEGUE.md). `public/ads.txt` contiene la línea del publisher.

En Windows, detén el preview antes de `npm run build`: mientras sirve `dist/`, Astro no puede vaciar la carpeta (EPERM).

Además del catálogo y las fichas, el portal tiene páginas de géneros y plataformas con contenido suficiente, novedades con RSS en español, guías en español, una página del proyecto (criterios de verificación y créditos de imágenes) y favoritos e historial guardados solo en el navegador. Decisiones SEO, rutas y mantenimiento de portadas y contenido: [SEO-IMPLEMENTATION.md](docs/implementacion/SEO-IMPLEMENTATION.md).

## Publicación

URL de producción: https://xyzgamesonline.com (sitio servido desde `/`).
GitHub Pages usa **GitHub Actions** como fuente. El workflow
`.github/workflows/deploy.yml` publica `dist/` con cada push a `main` y permite
ejecución manual. Usa Node de `.nvmrc`, `npm ci`, validación del catálogo,
pruebas unitarias y compilación. `npm run check:links` se ejecuta por separado:
la disponibilidad de proveedores externos no bloquea la publicación.

El dominio personalizado se configura en Settings → Pages del repositorio.
Con Actions no hace falta un archivo `CNAME`. Mantener el TXT de verificación
de la cuenta en IONOS y los registros de correo al modificar el DNS web.

## Datos
- `catalogo-ps2.json` — inventario principal (copia literal del original).
- `src/data/other-platforms.json` — ejemplos del diseño (Tetris, Minecraft Classic).
- `src/data/editorial.json` — ID y slug estables, género y alias por título.
- `src/data/link-status.json` — última comprobación técnica («página accesible»).
- `src/data/playtests.json` — pruebas propias de partida («partida probada» solo con `result: "pass"`).
- `src/data/candidates.json` — candidatos pendientes, no publicados.
- `src/data/images.json` — manifiesto de imágenes por ID (procedencia y licencia, o motivo de que esté pendiente).
- `src/data/changelog.json` — novedades documentadas. El catálogo inicial no se presenta como nuevo.
- `src/content/fichas/{locale}/` y `src/content/guias/{locale}/` — contenido editorial en Markdown con frontmatter JSON. Solo se publica en los idiomas en que existe.

Niveles de evidencia: **enlace documentado** (la URL está en una fuente) → **página accesible** (respondió en la última comprobación) → **partida probada** (se entró en una partida real). Un destino retirado o que redirige a una portada genérica sale de las acciones de lanzamiento; un error transitorio lo deja «en revisión» detrás de las alternativas, sin borrarlo.
