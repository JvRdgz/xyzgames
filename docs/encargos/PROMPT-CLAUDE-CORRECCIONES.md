# Encargo para Claude: corregir auditoría, completar portadas y entregar en local

Trabaja sobre la implementación actual de XYZ Games. Corrige los fallos de AUDITORIA-PREPRODUCCION.md, integra las imágenes pendientes y deja la web preparada para otra revisión en http://127.0.0.1:4321. Ejecuta el trabajo completo; no entregues únicamente un plan.

## Alcance y reglas de trabajo

1. Lee AUDITORIA-PREPRODUCCION.md, SEO-IMPLEMENTATION.md, PROMPT-CLAUDE-SEO.md, README.md y las instrucciones aplicables del repositorio. Revisa git status: hay trabajo sin commit que debes conservar. No restaures ni sobrescribas cambios ajenos.
2. Esta autorización cubre edición, investigación de fuentes públicas, descarga de recursos permitidos, pruebas y servidor LOCAL. No hagas push, publicación, despliegue remoto, cambios de DNS, envío a Search Console ni ejecutes workflows remotos. No crees túneles ni expongas el servidor fuera de 127.0.0.1. No hagas commit salvo petición posterior.
3. Conserva Astro estático, TypeScript, los ocho idiomas, IDs y slugs publicados, fuentes de datos y funcionalidades existentes. El dominio canónico sigue siendo https://xyzgamesonline.com.
4. Mantén la apertura directa de juegos: portada, título y botón abren el proveedor en otra pestaña con noopener noreferrer. No añadas un paso obligatorio por la ficha. Conserva favoritos, historial, filtros y restauración de posición.
5. No necesitas volver a pedir confirmación para decisiones ordinarias de implementación dentro de este alcance. Si una dependencia externa impide completar una parte, continúa con las demás y documenta la limitación concreta. No afirmes que todo está terminado si quedan imágenes o verificaciones pendientes.

## A. Corregir paginación, historial y SEO dinámico

Fallo reproducido: entrar directamente en /es/pagina/2/, pulsar 3 y después Atrás. La URL vuelve a página 2, pero se muestran los juegos de página 1. La causa está en readState/popstate de src/scripts/catalog.ts: se usa 1 como valor de respaldo y no se interpreta la página de la ruta.

- Define una única interpretación del estado de navegación: ruta estática, parámetros, filtros y página. Establece precedencia explícita y normaliza páginas inválidas sin dejar URL, controles y resultados contradictorios.
- Para paginación SIN filtros, utiliza enlaces y navegación a /{locale}/pagina/{n}/; la página 1 es /{locale}/. Preferimos esta solución simple: cada navegación carga su HTML y sus metadatos correctos. Respeta clic modificado, abrir en pestaña nueva y funcionamiento sin JavaScript.
- Mantén búsqueda y filtros dinámicos con estado en URL, conservando compatibilidad con URLs existentes como ?pagina=2. Si normalizas URLs antiguas, hazlo de forma coherente, sin bucles ni redirecciones fingidas de servidor.
- Al filtrar, buscar, limpiar, cambiar idioma o usar Atrás/Adelante, sincroniza resultados, contador, página activa, controles y posición según corresponda.

Segundo fallo: entrar en /es/ y pulsar 2 mantiene .home-blocks y el ItemList de la página 1, aunque cambie la rejilla.

- Los bloques editoriales de portada deben mostrarse únicamente en el catálogo general sin filtros, página 1. Su presencia debe ser coherente también después de limpiar filtros y de navegar con Atrás/Adelante.
- El ItemList debe describir los juegos efectivamente mostrados. Para estados dinámicos filtrados, actualízalo o retira específicamente el marcado de listado que dejó de ser válido; no borres indiscriminadamente otros datos estructurados.
- Mantén canonical autorreferente para cada página estática paginada y hreflang entre sus equivalentes. No canonicalices toda la paginación a la primera página. Las búsquedas y combinaciones de filtros no deben generar nuevas páginas indexables.
- Revisa src/components/Catalog.astro, CatalogPage.astro, src/scripts/catalog.ts y el código de retorno desde fichas. Corrige la causa compartida, no solo el recorrido español del ejemplo.

Pruebas de regresión obligatorias:

1. Entrada directa a páginas 2 y 4; navegación, Atrás, Adelante y recarga. Compara URL, IDs de tarjetas y página activa.
2. Página 2 → ficha → volver al catálogo y Atrás del navegador; conserva página y estado.
3. Buscar por alias, filtrar, paginar resultados, cambiar idioma y limpiar. Comprobar también cero resultados.
4. Portada → página 2: bloques de portada ausentes; ItemList coherente con la rejilla. Volver a portada: bloques restaurados.
5. Comprobar estado filtrado: no quedan elementos de listado obsoletos en JSON-LD.
6. Repetir navegación básica sin JavaScript y comprobar enlaces a páginas estáticas.

## B. Corregir la guía de compatibilidad

src/content/guias/es/problemas-de-carga.md dice que Firefox tiene WebGPU desactivado por defecto, sin distinguir sistema operativo ni versión. La afirmación general es falsa: Mozilla documenta WebGPU habilitado en Windows desde Firefox 141.

- Consulta documentación oficial vigente y corrige la guía. Punto de partida: https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/141 y las notas oficiales de Firefox.
- Distingue soporte del navegador, sistema operativo/hardware y compatibilidad real de cada proveedor. No deduzcas que un juego funciona solo porque el navegador implemente WebGPU.
- Revisa la ficha de Most Wanted y otros textos que repitan la advertencia del proveedor. Si mantienes una cita, atribúyela y contextualiza que puede estar desactualizada; no la presentes como una limitación universal de Firefox.
- Registra fuentes y fecha real de revisión. No marques todos los contenidos como actualizados por cambiar un único texto.
- Revisa la redacción de las ocho fichas ampliadas para eliminar contradicciones internas evidentes. Por ejemplo, Tetris se describe como la única edición oficial y después se menciona Minecraft Classic como otra edición oficial: usa formulaciones consistentes.

## C. Corregir enlaces editoriales entre idiomas

Fallo reproducido: /en/novedades/ → “Extended game page: Grand Theft Auto: San Andreas” abre la ficha inglesa sin ampliación, cuando la ampliación existe en español.

- Para cada evento editorial, resuelve en qué idiomas existe realmente el contenido. Si existe en el idioma actual, enlaza a él; si solo existe en otro, enlaza a esa versión y muestra de forma accesible el idioma de destino.
- Aplica la misma resolución a Selección editorial, novedades compactas de portada, lista de novedades y guías. No selecciones siempre la primera traducción por orden de archivos.
- No copies texto español bajo lang de otro idioma ni anuncies traducciones que no existen. Usa hreflang y lang con el significado correcto; una etiqueta de idioma no debe ser solo decorativa o invisible para lectores de pantalla.
- Añade pruebas que sigan los enlaces desde inglés, alemán y español y confirmen la presencia del contenido ampliado en el destino. Incluye una prueba de resolución para contenido con más de una traducción, sin publicar páginas de prueba.

## D. Completar portadas e imágenes reales

Este es un objetivo de implementación, no solo de infraestructura. Actualmente hay 0 imágenes de juegos integradas de 82. Investiga e integra material adecuado para todo el catálogo, empezando por los 24 juegos de la primera página. No cierres el bloque diciendo únicamente que el sistema está preparado.

### Obtención y trazabilidad

- Revisa cada título y su edición. Busca portadas o material oficial con condiciones de reutilización documentadas: recursos del editor/desarrollador, kits de prensa, repositorios de medios y bibliotecas con licencia identificada. Revisa las condiciones del archivo concreto; una etiqueta genérica de un sitio no basta.
- Si no encuentras una portada utilizable, busca una captura de juego permitida por las directrices del titular. Una captura propia no queda automáticamente libre de restricciones: comprueba las condiciones antes de usarla.
- Reintenta consultar las directrices de Minecraft mediante fuentes oficiales. Un timeout de una consulta anterior no es una conclusión sobre sus permisos.
- No uses como conclusión para 80 títulos una misma frase genérica. Registra fuentes consultadas, condiciones encontradas y motivo específico de los casos que no puedas resolver.
- No tomes imágenes de Google Images ni de Wikipedia suponiendo que son reutilizables; no extrapoles licencias del código a imágenes del juego. No inventes permisos, no borres marcas de agua y no presentes imágenes generadas o de otro juego como portadas auténticas.
- No compres recursos, crees cuentas, solicites autorizaciones por mensajes a terceros ni introduzcas dependencias de claves privadas. Si para una imagen se necesita material del propietario, identifica exactamente qué archivo o autorización falta.
- Mantén un manifiesto por ID con imagen, edición representada, fuente, titular, licencia/condiciones y su URL, atribución, fecha y dimensiones. Añade un registro de investigación por título para los pendientes reales.
- Integra inmediatamente las imágenes válidas que encuentres; un caso bloqueado no debe impedir el resto. Si finalmente quedan pendientes, conserva su fallback y entrega el recuento exacto: no declares completado el catálogo visual ni reduzcas silenciosamente el objetivo.

### Integración visual y técnica

- Guarda los archivos autorizados en el proyecto; sin hotlinking ni consultas remotas por visita o build. Genera formatos y tamaños optimizados.
- Usa un marco visual consistente, contain para cajas verticales y un recorte razonable para capturas horizontales; nunca deformes una portada. Identifica si la imagen representa la edición histórica y no la versión web.
- Propaga historicCover y los datos necesarios de la edición al modelo visual y a las traducciones. No dejes esa información únicamente en el manifiesto o en créditos.
- Separa dimensiones del original, variantes optimizadas e imagen social. Actualmente images.ts devuelve dimensiones originales para un src reducido a un máximo de 640 px, y la ficha las reutiliza en Open Graph. Los metadatos de la imagen social deben describir el archivo realmente servido.
- Ajusta sizes según el contexto real: tarjeta y portada grande de ficha no tienen el mismo ancho. Comprueba nitidez en móvil y escritorio con densidad de píxeles alta sin descargar archivos innecesariamente grandes.
- Verifica src/srcset, alt, tamaño reservado, lazy loading fuera del primer viewport y ausencia de lazy en la imagen LCP. No pongas prioridad alta a todas las portadas.
- Comprueba el recorrido completo: HTML estático, índice JSON, búsqueda, filtros, paginación, fichas, favoritos, historial, idiomas, créditos y metadatos sociales.
- Crea pruebas de procesamiento real con un recurso de prueba propio si hace falta, fuera del catálogo publicado. Las pruebas deben detectar dimensiones incorrectas, archivos ausentes y discrepancias entre render estático y dinámico; no limitarse a buscar la cadena <picture>.

## E. Verificación final y entrega

- Usa Node compatible con .nvmrc. En esta máquina ya existe Node portable en %LOCALAPPDATA%/node-portable/node-v24.10.0-win-x64; compruébalo antes de descargar o instalar nada.
- Ejecuta npm run validate, npm test, npm run build, npm run check:dist y npm run test:e2e -- --workers=2. Conserva las pruebas anteriores y añade las regresiones necesarias. No modifiques aserciones para ocultar fallos. El número de páginas puede variar justificadamente; no fuerces el recuento anterior de 798.
- Comprueba que las e2e se ejecutan contra la compilación recién generada, no contra una instancia antigua o un servidor de desarrollo. Reutiliza el puerto 4321 solo si verificas qué proceso y proyecto lo sirven. No cierres procesos ajenos.
- Revisa visualmente 360×800, 768 y 1440 px, incluyendo español, alemán y ruso; menú, foco, Escape, títulos largos y ausencia de desbordamientos. La primera tarjeta debe empezar a verse sin desplazamiento en móvil.
- Ejecuta npm run perf después de integrar imágenes, sobre portada, ficha con imagen real y una página temática. Documenta perfil y resultados observados. Objetivos: LCP ≤ 2,5 s, CLS ≤ 0,1 y JS propio inicial ≤ 60 KB gzip. Si no se cumplen, investiga y optimiza; si queda una limitación, declárala. No presentes datos de laboratorio como métricas reales de usuarios.
- Verifica robots.txt, sitemap, RSS, assets y rutas inexistentes; canonical y hreflang sin localhost; noindex de favoritos; imágenes sociales con URL absoluta. No abras ni alteres producción para validar los cambios locales.
- No conviertas una respuesta HTTP 200 ni un mock en “partida probada”. No es necesario volver a probar los 116 destinos para este encargo; conserva la evidencia real y señala qué compatibilidad de juegos no se ha verificado.
- Deja la compilación de producción sirviéndose en http://127.0.0.1:4321, o comunica el puerto real si está ocupado. En Windows, inicia procesos auxiliares sin ventanas visibles. Entrega cómo detener únicamente el proceso que dejes funcionando.
- Actualiza SEO-IMPLEMENTATION.md y crea RESULTADO-CORRECCIONES.md con: cada hallazgo y su solución; pruebas ejecutadas y resultados; imágenes reales integradas sobre el total, separando las primeras 24; portadas frente a capturas; fuentes/permisos y pendientes por título; rendimiento; URL local; capturas de portada y ficha en móvil/escritorio; limitaciones que quedan.
- Conserva AUDITORIA-PREPRODUCCION.md como registro de la revisión original; no lo reescribas para hacer desaparecer los hallazgos.

Tu respuesta final debe decir qué está corregido y qué no, con evidencia. La entrega está lista para volver a probarse cuando las correcciones y las imágenes disponibles estén integradas, las comprobaciones hayan terminado y el servidor local funcione. No publiques en producción.
