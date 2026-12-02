# Auditoría de la implementación SEO de Claude

Fecha: 2 de diciembre de 2026. Revisión de código y pruebas sobre http://127.0.0.1:4321. No se han aplicado correcciones ni desplegado cambios.

## Veredicto

La implementación aporta navegación, contenidos y SEO técnico reales. No debe darse por completado el encargo visual: no hay ninguna portada de videojuego integrada. Antes de publicar esta entrega recomiendo corregir los cuatro problemas siguientes y añadir pruebas de regresión para los recorridos afectados. No he encontrado un bloqueo general de indexación ni una caída del catálogo.

## Fallos reproducidos o comprobados

### 1. P2 — Atrás restaura una página distinta de la URL

- Reproducción: entrar directamente en `/es/pagina/2/`; el primer juego es Dragon Ball Z: Budokai. Pulsar 3 y después Atrás.
- Resultado observado: la URL vuelve a `/es/pagina/2/`, pero el primer juego pasa a GTA San Andreas y la paginación dice «Página 1 de 4».
- Causa: `src/scripts/catalog.ts:134` reconstruye el estado con `readState(new URL(location.href), 1)`. La función lee `?pagina`, pero no el número de la ruta estática.
- Corrección: derivar la página de la URL completa, con una regla coherente para parámetros y rutas, y comprobar Atrás/Adelante desde las páginas estáticas 2–4.
- Procedencia: el defecto ya estaba en el código anterior; esta entrega lo mantiene. No es una regresión atribuible a los nuevos bloques.

### 2. P2 — Paginación dinámica desincronizada con el nuevo SEO y los bloques

- Reproducción: entrar en `/es/` y pulsar 2.
- Resultado observado: la URL pasa a `/es/?pagina=2` y cambia el listado, pero `.home-blocks` permanece visible. El JSON-LD ItemList sigue enumerando GTA San Andreas, Most Wanted y los demás juegos de la página 1.
- Causa: `src/components/Catalog.astro:77` decide los bloques solo durante el build; `src/components/CatalogPage.astro` genera el marcado una vez. `src/scripts/catalog.ts`, en `render()`, actualiza rejilla, contador y paginación, pero no esos elementos.
- Consecuencia: el HTML tras interacción no coincide con los datos estructurados; la afirmación «bloques solo en la primera página» tampoco se cumple en la navegación normal con JavaScript. No afirmo que esto produzca una penalización de Google.
- Corrección preferida: usar navegación a las rutas estáticas para la paginación sin filtros. Para búsqueda/filtrado dinámico, actualizar o retirar el ItemList que ya no representa el contenido mostrado y mantener coherentes los bloques de portada. Añadir comprobaciones del DOM después de interactuar, no solo del HTML en dist.

### 3. P2 — La nueva guía contiene una afirmación falsa de compatibilidad

- `src/content/guias/es/problemas-de-carga.md:26` afirma sin matices que Firefox tiene WebGPU desactivado por defecto. La línea 29 refuerza esa idea con el texto de un proveedor.
- Mozilla documenta WebGPU habilitado en Windows desde Firefox 141. La afirmación general de la guía no es correcta, aunque un proveedor concreto recomiende Chrome o aunque existan restricciones por sistema operativo y hardware.
- Fuentes primarias: https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/141 y https://www.firefox.com/en-US/firefox/141.0/releasenotes/
- Corrección: distinguir soporte de la API por versión/sistema de compatibilidad real del juego. En la ficha de Most Wanted, contextualizar la cita del proveedor como una advertencia suya que puede estar desactualizada, sin convertirla en un hecho universal.

### 4. P2 — Novedades anuncian ampliaciones que no existen en el idioma enlazado

- Reproducción: `/en/novedades/` → «Extended game page: Grand Theft Auto: San Andreas».
- Resultado observado: abre `/en/juego/grand-theft-auto-san-andreas/`, que no tiene contenido `.prose`; solo una nota que remite a la ampliación española.
- Causa: `src/components/NewsList.astro:16` construye siempre el enlace de un evento editorial con el idioma de la página, sin comprobar dónde está publicada la ampliación. El mismo patrón afecta a los idiomas sin traducción editorial.
- Corrección: resolver el idioma de la ampliación; enlazar a la versión real y etiquetarla «en español», o filtrar las novedades editoriales por idioma. Aplicar la misma coherencia a «Selección editorial», que actualmente selecciona las fichas españolas para todos los idiomas.

## Pendientes antes de dar por terminado el encargo

- **Portadas: 0/82.** Confirmado por el manifiesto, `validate` y la inspección visual. Priorizar material con condiciones de uso documentadas para las primeras 24 tarjetas. Si se publica sin él, debe considerarse una entrega parcial expresamente aceptada.
- **Validar el circuito real de imágenes.** Las pruebas actuales verifican plantillas y manifiestos, pero no hay una imagen integrada que pruebe todo el recorrido de generación, búsqueda, ficha y redes sociales. En `src/lib/images.ts:30` se guardan las dimensiones del original aunque `src` apunta a un WebP reducido a un máximo de 640 px; la ficha usa esas mismas dimensiones en Open Graph. Corregir la separación de dimensiones antes de incorporar originales grandes. El campo `historicCover` tampoco llega al modelo visual: añadir una identificación útil de la edición representada.
- **Rendimiento con imágenes.** Las cifras de Claude pertenecen al estado sin portadas. Repetir las mediciones después de integrarlas. Esta revisión no vuelve a certificar sus cifras de LCP/CLS.
- **Pruebas reales de destinos.** Los datos registran 1 destino con partida probada y 115 con página accesible. Los tests simulados no prueban jugabilidad. No es obligatorio jugar los 116 para publicar un catálogo que lo explica, pero sí conviene comprobar los destinos destacados y mantener la distinción de evidencia.
- **Después del despliegue autorizado:** comprobar respuestas, assets y canonical en el dominio real; verificar Search Console y enviar sitemap si no se ha hecho. No confundir las comprobaciones locales con estas acciones en producción.

## Comprobaciones independientes realizadas

- `npm run validate`: correcto, con dos avisos por relacionados insuficientes de Tetris y Minecraft Classic. Son avisos razonables; no conviene inventar relacionados para eliminarlos.
- `npm test`: 61/61 correctas.
- `npm run check:dist`: 798 páginas, 788 en sitemap, 9 noindex; sin errores reportados.
- `npm run build`: astro check sin errores, advertencias ni hints; 798 páginas generadas.
- `npm run test:e2e -- --workers=2`: 58/58 correctas (1,3 minutos de pruebas). Proveedores externos simulados; no acredita partidas reales.
- HTTP local: robots.txt, sitemap.xml y RSS devuelven 200; una ruta inexistente devuelve 404.
- Navegador: favoritos y persistencia español→inglés, alias NFSU2 (un resultado correcto), menú móvil y Escape, vista a 360×800, paginación/Atrás y novedades en inglés. La primera tarjeta aparece completa en la vista móvil española inspeccionada.
- La revisión visual confirma mejoras de cabecera y jerarquía, pero el elemento gráfico principal sigue siendo un bloque de texto sobre degradado.

Los tests automatizados no sustituyen los recorridos anteriores: una suite verde puede coexistir con defectos que todavía no tienen prueba.
