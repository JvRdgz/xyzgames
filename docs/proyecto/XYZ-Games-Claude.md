# XYZ Games · Arquitectura y diseño para Claude

## Encargo
Implementa la plataforma completa en el proyecto XYZ Games y arráncala en localhost. Entrega la URL real, los comandos reproducibles, los resultados de las pruebas y el inventario de juegos comprobados. El objetivo es descubrir un título por nombre o consola y llegar al dominio jugable en un clic. La cobertura crece por versiones verificadas. No publiques cifras de cobertura total.

## Arquitectura
Usa Astro y TypeScript con generación estática, CSS compartido y JavaScript limitado al buscador, filtros y selector de idioma. Guarda los datos en Git y valídalos durante la compilación. Genera HTML para listados paginados y fichas, y un índice compacto por idioma que se descarga al buscar. Las páginas deben poder recorrerse con enlaces HTML desde la primera carga. No precargues ni incrustes motores de terceros. El botón de juego es un enlace directo en una pestaña nueva mediante target="_blank" y rel="noopener noreferrer"; el catálogo conserva su posición y filtros.

| Entidad | Campos y reglas |
|---|---|
| Juego | ID estable, slug invariable, título, alias, género, plataformas históricas documentadas, fuente de cada asociación, prioridad editorial, motivo y fecha de revisión |
| Edición web | ID de juego, nombre visible, variante (original, adaptación, multijugador, demo), plataforma de la versión adaptada si se conoce, requisitos de teclado, mando, archivos propios o cuenta, dispositivos probados |
| Destino | ID de edición, proveedor, URL HTTPS de lanzamiento, variantes de URL por idioma verificadas, fuente, estado, última comprobación técnica y última prueba de interacción |
| Traducción | Diccionarios de interfaz y descripciones por ID en los ocho idiomas. Mantener marcas y títulos oficiales. Exigir todas las claves antes de compilar |

Un juego admite varias ediciones y cada edición varios dominios. Al añadir uno, normaliza hostname y puertos estándar, conserva rutas y parámetros funcionales y elimina tracking conocido. Evita duplicar el título por cada dominio. La plataforma histórica sirve al filtro PS2, PS3, PC u otras; la ficha explica qué edición concreta se abre. No inferir compatibilidad PS3 por pertenecer a la misma saga.

## Catálogo inicial y mantenimiento
| Juego o edición | Destino inicial | Evidencia y tarea |
|---|---|---|
| Tetris | https://play.tetris.com/ | La página oficial enlaza al juego. Probar inicio y controles |
| Minecraft Classic | https://classic.minecraft.net/ | La página informa de teclado, WebGL y WebRTC. Probar escritorio |
| GTA San Andreas · SA-MP | https://play.samp.directory/es | El proveedor describe multijugador en navegador. Probar entrada en una partida. Usar otras rutas de idioma solo si se verifican |
| Need for Speed Underground 2 | https://nfsu2.xyz/ | El repositorio https://github.com/th0mk/nfsu2-web identifica el proyecto. El acceso directo quedó sin verificar en la revisión de diseño |

Importa íntegramente catalogo-ps2.json como inventario principal. Los cuatro ejemplos anteriores ilustran el catálogo general. En desarrollo amplía el inventario buscando por título y generación en sitios de editores y proyectos de ports. Guarda candidatos pendientes en datos separados. Para publicar «Jugar» abre el destino y verifica una interacción real, con fecha, navegador y dispositivo. Cuando la URL de lanzamiento esté documentada, permite abrirla desde el listado con «Abrir juego ↗». Registra por separado las pruebas propias. Un destino retirado o que redirija a una portada genérica queda fuera de las acciones de lanzamiento. Cuando un destino falle, ofrece los alternativos probados. Si ninguno funciona, muestra el estado. Un error transitorio activa revisión, no borrado automático.

Orden inicial de catálogo mediante un entero editorial ascendente asignado al título, con menor valor para los de mayor reconocimiento general. Documenta el motivo (p. ej., ventas o alcance documentados del título, o apreciación editorial explícita sin cifras). Desempata por título localizado e ID. Los clics miden interés dentro del portal y no cambian ese orden. Con consulta activa, prioriza coincidencia exacta de título o alias, luego prefijo y luego coincidencia parcial; conserva el orden editorial dentro de cada grupo.

## Diseño de pantallas
**Inicio y catálogo** · Cabecera de 64 px con marca XYZ Games a la izquierda y selector de idioma a la derecha. Contenedor centrado de 1184 px. Título «Juegos de navegador», buscador «Buscar juego o saga», filtros de plataforma y género y recuento de resultados. La primera fila de juegos debe verse al abrir en móvil. Rejilla de cuatro columnas en escritorio, dos en tablet y una lista compacta en móvil. Cada tarjeta incluye imagen, título, plataforma histórica y acción «Jugar» con dominio visible. La portada, el título y Jugar abren directamente el primer destino del juego en una pestaña nueva. La ficha solo se abre desde Detalles. Si hay alternativas, añade «Ver versiones (n)». No anidar enlaces. El filtro debe admitir «Todas» y permitir limpiar la selección.

**Ficha** · Migas de navegación, título y lista de ediciones. Cada fila muestra modalidad, dominio, requisitos conocidos y última prueba. Prioriza el destino probado compatible con el dispositivo si se conoce; permite ver todas las opciones. Si no hay resultados de búsqueda, muestra la consulta y una acción para limpiar filtros. Si falta imagen, usa una composición tipográfica local a partir del título.

**Estilo** · Fondo azul tinta #10151D, superficie #1A2330, texto #F1F4F8, secundario #BAC4D0, botón lima #C6F36A con texto #10151D. Instrument Sans con respaldo de sistema y cirílico comprobado. Títulos de 36 px en escritorio y 28 px en móvil. Tarjetas con borde discreto, radio de 12 px e imágenes 16:9 de tamaño reservado. Usar material gráfico con procedencia registrada. Foco visible, etiquetas de texto, controles de al menos 44 px y soporte de movimiento reducido. Evitar carruseles automáticos.

## Navegación e idiomas
Rutas /{locale}/ y /{locale}/juego/{slug}/. Mantener q, plataforma, género y página en la URL; reiniciar página al cambiar filtros. El desplegable nativo muestra Español, English, Français, Deutsch, Português, Русский, Polski e Italiano. La ruta explícita manda. En / usar la preferencia guardada, después el idioma del navegador y finalmente español. Cambiar de idioma conserva juego, consulta y filtros. Separar idioma del portal e idioma del juego. Traducir estados, filtros, requisitos, textos accesibles y metadatos. Generar lang, canonical y hreflang para cada ruta. Buscar sin distinguir mayúsculas ni tildes y admitir alias como GTA SA, NFSU2 y Play 2.

## Aceptación y entrega local
1. Implementa primero los datos y validación, luego catálogo y ficha, después idiomas y comprobación de dominios. Incluye ambos proyectos solicitados aunque su prueba siga pendiente.
2. Prueba cambio de idioma desde una ficha y una búsqueda filtrada, teclado, Atrás, consulta sin resultados, dominio caído y edición con dos destinos. Comprueba anchos de 360, 768 y 1440 px, alemán y cirílico sin desbordamientos.
3. Objetivos del portal de catálogo en una medición local de producción con perfil móvil documentado: LCP ≤ 2,5 s, CLS ≤ 0,1 y JS inicial propio ≤ 60 KB comprimidos. Las páginas de los proveedores quedan fuera de esta medición. Anota valores medidos y pendientes.
4. Entrega scripts npm para desarrollo, validación, build y preview, lockfile, versión de Node probada y README breve. Ejecuta build y preview en 127.0.0.1, comprueba respuestas de las ocho portadas y una ficha por idioma. Informa del puerto efectivo y deja la web accesible localmente.
