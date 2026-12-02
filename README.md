# XYZ Games

Catálogo estático (Astro + TypeScript) de juegos de navegador. Cada portada, título y botón «Abrir juego ↗» es un enlace HTML directo al destino principal con `target="_blank" rel="noopener noreferrer"`; la pestaña del catálogo conserva búsqueda, filtros y posición. Diseño y reglas: [XYZ-Games-Claude.md](XYZ-Games-Claude.md).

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
| `npm run test:e2e` | Compila y ejecuta Playwright contra el preview (`npx playwright install chromium` la primera vez) |
| `npm start` | build + preview |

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

Niveles de evidencia: **enlace documentado** (la URL está en una fuente) → **página accesible** (respondió en la última comprobación) → **partida probada** (se entró en una partida real). Un destino retirado o que redirige a una portada genérica sale de las acciones de lanzamiento; un error transitorio lo deja «en revisión» detrás de las alternativas, sin borrarlo.
