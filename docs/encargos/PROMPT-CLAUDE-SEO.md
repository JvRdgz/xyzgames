# Prompt para Claude: SEO, diseño y recurrencia de XYZ Games

Actúa como desarrollador senior de Astro/TypeScript, diseñador de producto y especialista en SEO técnico y editorial para videojuegos. Implementa este encargo en el repositorio actual, integra los cambios y deja una compilación de producción funcionando en localhost para que podamos probarla. No te limites a proponer un plan.

## Alcance y contexto comprobado

- El dominio correcto es https://xyzgamesonline.com; no uses xzygamesonline.com.
- Proyecto Astro + TypeScript estático, publicado con GitHub Pages mediante Actions. Un push a main publica en producción: NO hagas push, despliegues remotos, cambios de DNS ni ejecutes workflows de publicación. Trabaja únicamente en local, respetando cambios preexistentes.
- Lee README.md, XYZ-Games-Claude.md y las instrucciones aplicables del repositorio. Este encargo amplía el diseño anterior con navegación, imágenes, contenido y recurrencia; conserva sus garantías funcionales.
- Auditoría del 2 de diciembre de 2026: portada española HTTP 200, 82 juegos, 24 por página, cuatro páginas; ocho idiomas; title y H1 de portada limitados a «XYZ Games»; cabecera con marca y selector de idioma; tarjetas con ilustración tipográfica, sin portadas reales. Fichas centradas en versiones, proveedores y verificaciones, con descripción de plantilla.
- Ya existen canonical, hreflang, HTML estático, paginación enlazada, buscador, filtros y distinción entre plataforma histórica y edición web. Mejora esa base.
- /robots.txt, /sitemap.xml y /sitemap-index.xml devolvían 404. No hay generación de sitemap en la configuración inspeccionada. No interpretes la falta de robots como bloqueo de rastreo.
- No disponemos de Search Console, datos de tráfico, posiciones, volumen de búsquedas ni Core Web Vitals de usuarios reales. No inventes métricas ni presentes hipótesis como resultados.

## 1. Objetivo y prioridades

Convierte el catálogo en un portal reconocible, fácil de explorar y con información propia útil para decidir qué versión abrir. Prioriza: P0 SEO técnico y ausencia de regresiones; P1 portadas, navegación temática y fichas de calidad; P2 favoritos, accesos recientes y novedades documentadas. Implementa los tres bloques; informa con precisión de cualquier dependencia externa que impida completarlos.

No prometas posiciones, tráfico o resultados enriquecidos. Colores y favoritos mejoran experiencia y recurrencia; no los presentes como factores directos de ranking. Evita relleno, repetición artificial de palabras clave, páginas masivas casi idénticas y supuesta popularidad sin datos.

## 2. Cabecera y distribución

- Añade navegación semántica con enlaces HTML a «Juegos», «Géneros», «Plataformas», «Novedades» y «Guías»; acceso secundario a «Favoritos» y selector de idioma. En móvil usa un menú accesible, con estado expandido, foco correcto y cierre con Escape. No crees enlaces a secciones inexistentes.
- Mantén /{locale}/ como entrada al catálogo y conserva sus parámetros y paginación. No cambies IDs ni slugs publicados.
- Sustituye el H1 español de portada por «Juegos de navegador: descubre clásicos y versiones web». Usa una introducción breve que explique que los juegos se abren en proveedores externos y que las versiones y requisitos varían. Traduce de forma natural.
- Buscador protagonista, filtros visibles y accesos rápidos a géneros con contenido real. Evita un hero gigante: en 360 × 800 debe verse al menos el comienzo de la primera tarjeta sin desplazarse.
- Conserva el catálogo completo paginado. En la primera página, coloca después del catálogo bloques compactos de selección editorial, novedades y guías. No dupliques estos bloques en todas las páginas de paginación ni llenes el inicio de varias rejillas repetidas.
- Respeta el orden editorial actual. Llama a las selecciones «Destacados» o «Selección editorial», no «Más jugados» sin mediciones.
- Footer con acceso a criterios de verificación, información sobre el proyecto y créditos de imágenes. No inventes equipo, autor, contacto, afiliaciones ni trayectoria.

## 3. Dirección visual y portadas reales

- Conserva la identidad azul tinta #10151D, superficies #1A2330, texto #F1F4F8 y lima #C6F36A. Mejora jerarquía, espaciado, alineación de botones y tamaño de imágenes. Reserva el lima para acciones y estados relevantes; no añadas ruido visual, fondos animados ni carruseles automáticos.
- Cuatro columnas en escritorio cuando haya espacio, dos en tablet y tarjetas compactas en móvil. Comprueba títulos largos, alemán y cirílico. Mantén contraste AA, controles de al menos 44 px, foco visible y reduced-motion.
- Integra imágenes reales de los juegos con procedencia y condiciones de uso documentadas. Prioriza las 24 tarjetas de la primera página y después el resto del catálogo. Busca material oficial o reutilizable; una URL pública por sí sola no acredita permiso. No uses servicios de pago ni dependas de claves nuevas.
- Añade un manifiesto de imágenes por ID estable: archivo, tipo de imagen, juego/edición representada, fuente, titular/atribución, licencia o permiso documentado, dimensiones y fecha de obtención. No atribuyas a una adaptación web la portada de otro juego. Identifica una portada histórica como tal cuando corresponda.
- Descarga assets autorizados al proyecto y optimízalos; evita hotlinking y peticiones a servicios externos en cada visita o build. Si no encuentras material adecuado, usa el fallback tipográfico existente y registra el motivo. Entrega la lista real de imágenes integradas y pendientes.
- Usa img/picture con src, srcset, sizes, width, height y alt contextual sin keywords repetidas. Para cajas verticales usa contain sobre fondo coherente en un marco reservado; para capturas horizontales permite cover sin cortar información esencial. No estires portadas.
- Genera WebP/AVIF y tamaños adecuados mediante herramientas compatibles con la versión instalada de Astro. Carga diferida solo fuera del primer viewport; no apliques lazy a la imagen LCP. Prioridad alta únicamente donde aporte valor medido.
- Las imágenes deben aparecer tanto en HTML estático como después de buscar, filtrar, paginar o cambiar idioma. Actualiza el modelo CardView, el índice JSON y card-html.ts de forma coherente; no arregles únicamente la plantilla Astro.

## 4. Arquitectura temática y contenido

- Crea índices de géneros y plataformas, y páginas estáticas /{locale}/genero/{slug}/ y /{locale}/plataforma/{slug}/ para agrupaciones reales. Incluye introducción específica, recuento calculado, tarjetas, paginación si procede, migas y enlaces relacionados.
- Publica inicialmente los géneros con suficiente contenido y una página PS2 que explique expresamente «juegos publicados originalmente en PS2 con versiones web documentadas»: no sugieras que todas las versiones son emulación PS2. No crees páginas vacías para PS3 u otras plataformas.
- No multipliques rutas por todas las combinaciones de filtros. Cada página temática indexable debe aportar valor y enlaces rastreables; si una agrupación es insuficiente, mantenla como filtro o agrupación del índice.
- Desarrolla contenido original y verificable para al menos estas ocho fichas: GTA San Andreas, NFS Most Wanted (2005), NFS Underground 2, God of War, Resident Evil 4, Gran Turismo 4, Tetris y Minecraft Classic. Comprueba primero los IDs y slugs reales.
- Cada ficha enriquecida explicará qué juego es, qué edición web ofrece cada destino, cómo empezar según evidencia disponible, requisitos y controles confirmados, diferencias o limitaciones relevantes, estado de comprobación y alternativas. Añade entre 3 y 6 juegos relacionados por criterios reales, enlazando a fichas internas.
- No impongas extensión artificial ni reproduzcas textos de proveedores. Documenta las fuentes de las afirmaciones y la fecha real de revisión. No inventes compatibilidad móvil, gratuidad, ausencia de registro, funcionamiento offline, controles o pruebas propias.
- Añade tres guías útiles en español: cómo elegir una versión web, diferencia entre plataforma original y versión de navegador, y solución de problemas habituales de carga. Deben explicar pasos útiles, límites y ejemplos documentados, con enlaces a fichas relevantes; no simples listas de palabras clave.
- Mantén la interfaz de los ocho idiomas. Publica nuevas páginas editoriales en un idioma solo cuando el contenido esté realmente traducido. No copies español bajo lang de otro idioma. Adapta hreflang y navegación a las traducciones existentes; si una página no está traducida, el selector debe ofrecer una alternativa clara sin generar una URL rota.
- No modifiques catalogo-ps2.json como almacén editorial: conserva su función de inventario original y utiliza datos complementarios validados por ID.

## 5. SEO técnico

- Titles y descriptions específicos por tipo de página, idioma y contenido. Ejemplo de portada: «Juegos de navegador y clásicos online | XYZ Games». En fichas, usa el título y la propuesta real sin asegurar «gratis», «sin descargar» o «jugar ahora» cuando no esté comprobado. Evita repetir marca dos veces.
- Un H1 principal descriptivo por página y jerarquía coherente. Enlaces internos descriptivos: mejora «Detalles» a «Ficha de [juego]» o una solución visual compacta equivalente, con nombre accesible completo.
- Conserva portada, título y botón de cada tarjeta como enlaces externos directos en nueva pestaña, con noopener noreferrer: es un contrato funcional probado del proyecto. Refuerza el enlazado interno con fichas, categorías, guías, relacionados y breadcrumbs, sin añadir un paso obligatorio para abrir el juego.
- Genera sitemap XML automáticamente desde las rutas publicadas y robots.txt con referencia absoluta al sitemap. Incluye solo URLs canónicas indexables: páginas públicas reales y traducciones disponibles; excluye búsquedas, favoritos, JSON, 404 y parámetros. lastmod solo con fechas de cambios sustanciales verificables, nunca la fecha automática de cada build.
- Canonical absoluto al dominio correcto y autorreferente para cada página paginada; no canonicalices toda la paginación a la primera página. Parámetros de búsqueda/filtro deben mantener una política coherente de canonical hacia la ruta base correspondiente, sin crear combinaciones indexables. No bloquees mediante robots recursos necesarios para renderizar.
- Revisa la raíz /, que actualmente redirige por JavaScript según preferencia/idioma y canonicaliza a /es/. En hosting estático no simules redirecciones HTTP 301 con JavaScript. Conserva acceso HTML a idiomas, documenta la decisión y asegúrate de que canonical y x-default sean coherentes con ella.
- hreflang recíproco solo entre equivalentes existentes, códigos válidos y x-default consistente. Refactoriza Base.astro para recibir alternates reales cuando no haya ocho traducciones.
- Completa Open Graph y Twitter Cards: title, description, url, type e imagen absoluta con dimensiones y alt. Usa formatos de og:locale adecuados y una imagen social local de marca; por ficha utiliza imagen apropiada si está disponible.
- JSON-LD generado en build: WebSite, CollectionPage/ItemList donde proceda, BreadcrumbList en páginas con migas y VideoGame en fichas solo con propiedades verificadas. ItemList debe describir los elementos visibles de esa página y enlazar a fichas internas. Serializa con seguridad. No inventes ratings, reseñas, precios, autoría o SearchAction sin soporte real. No prometas rich results por usar VideoGame ni resultados FAQ para este portal.
- Favoritos y vistas exclusivamente personales: noindex en HTML y fuera del sitemap. Mantén la página 404 y verifica el comportamiento real del servidor; no sustituyas todas las rutas inexistentes por una portada 200.

## 6. Motivos para volver

- Favoritos por ID con localStorage, botón accesible en cada tarjeta y ficha, estado aria-pressed, página dedicada y vaciado explícito. Deben persistir al recargar y cambiar idioma; tolerar almacenamiento bloqueado o corrupto; permitir eliminar IDs retirados sin errores.
- «Abiertos recientemente», máximo 12 juegos y opción de borrar historial, guardados únicamente en este navegador. Registra el clic en los enlaces de lanzamiento sin impedir navegación. No lo llames «Seguir partida» ni sugieras que conocemos el progreso en webs externas.
- Novedades basadas en addedAt y cambios editoriales o de disponibilidad documentados. No conviertas una mera comprobación HTTP en «nuevo juego». Si no conocemos la fecha de incorporación histórica, no la inventes: distingue el catálogo inicial de futuras incorporaciones y muestra un estado vacío honesto cuando corresponda.
- Feed RSS estático de novedades editoriales reales con fechas y enlaces canónicos. No hace falta introducir cuentas, backend, notificaciones ni newsletter.

## 7. Implementación, validación y entrega local

Puntos principales a revisar: src/layouts/Base.astro; src/components/Catalog.astro; src/lib/card-html.ts, view.ts, catalog.ts y data.ts; src/scripts/catalog.ts y language.ts; src/i18n/ui.ts; src/pages/[locale]/index.astro, pagina/[page].astro y juego/[slug].astro; src/styles/global.css; src/data; scripts/validate.ts; tests y e2e; astro.config.mjs. Añade componentes y datos cuando reduzcan duplicación. Conserva Astro estático; no migres a una SPA ni añadas librerías pesadas sin necesidad.

1. Revisa git status y establece una referencia de funcionamiento. Usa la versión de Node documentada y npm ci. Si hay fallos previos, distingue cuáles ya existían.
2. Ejecuta npm run validate, npm test, npm run build y npm run test:e2e. Amplía pruebas donde los cambios lo justifiquen: metadatos/alternates/sitemap, integridad de assets y contenido, favoritos, historial, enlaces internos y render tras filtros. No debilites pruebas para ocultar regresiones.
3. Prueba en 360, 768 y 1440 px, teclado, títulos largos y cirílico. Verifica búsqueda por alias y tildes, filtros, Atrás, restauración de posición, idiomas, versiones alternativas, ausencia de resultados y proveedores no disponibles.
4. Comprueba sin JavaScript que catálogo, paginación, fichas, navegación temática y contenido editorial siguen siendo accesibles. Favoritos pueden necesitar JS, pero deben explicarlo sin romper la página.
5. Rastrea la compilación local: enlaces internos sin 404, imágenes sin roturas, canonical/hreflang válidos, sitemap parseable, JSON-LD válido y ausencia de contenido privado indexable. Mantén separados los tests simulados de proveedores de las pruebas reales de juego: un mock o HTTP 200 no acredita una partida.
6. Mide rendimiento local de producción en portada y una ficha con imágenes usando un perfil móvil documentado. Objetivos: LCP ≤ 2,5 s, CLS ≤ 0,1 y JS propio inicial ≤ 60 KB gzip. Informa valores reales y contexto; no presentes Lighthouse como Core Web Vitals de campo ni TBT como INP real. Si no puedes medir algo, márcalo pendiente.
7. Deja npm run preview funcionando en 127.0.0.1:4321 o un puerto libre documentado. En Windows, cualquier proceso auxiliar debe iniciarse sin ventana visible. No abras exposición pública ni tunnels.
8. Entrega URL local, archivos modificados, resultados de pruebas, capturas de escritorio y móvil, cobertura real de imágenes, fuentes editoriales y limitaciones. Actualiza README y crea SEO-IMPLEMENTATION.md con decisiones, rutas nuevas, mantenimiento de portadas/contenido y pasos posteriores para Search Console cuando se autorice publicar. No añadas un token ficticio de verificación ni afirmes haber enviado el sitemap a Google.

El trabajo termina cuando los cambios están integrados y se pueden revisar localmente, con evidencias de las comprobaciones y pendientes claramente identificados. La publicación en producción queda para después de nuestra revisión.

## Referencias para orientar decisiones

- SEO básico y contenido útil: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- Imágenes rastreables y contexto: https://developers.google.com/search/docs/appearance/google-images
- Lazy loading compatible con rastreo: https://developers.google.com/search/docs/crawling-indexing/javascript/lazy-loading

Consulta documentación oficial vigente cuando una decisión técnica lo requiera y adapta la implementación a las versiones del lockfile.
