XYZ GAMES — AUTOMATIZACIÓN N8N EN UNA IMAGEN DOCKER

ESTADO COMPROBADO — 2026-12-08
Imagen multiarch ARM64/AMD64 construida y publicada en GHCR. Ambas arquitecturas
han superado el arranque de n8n/trabajador, versiones de Codex/Claude,
Chromium, Pillow, render de imágenes y generación de MP4 con FFmpeg.
Imagen de código comprobado:
  ghcr.io/jvrdgz/xyzgames-automation:2431a1cde9c02f16536bd597b19f704a24065957
Ejecución correcta:
  https://github.com/JvRdgz/xyzgames/actions/runs/48179025262
No se ha instalado Docker ni ninguna herramienta en el Mac.

Telegram tiene token/chat y una prueba de envío confirmada. Instagram, TikTok
y X están conectados a Buffer y sus IDs están guardados en la configuración
privada. La API de Buffer, su organización/canales y el token GitHub están validados.
La publicación manual de GTA IV en los tres canales está confirmada, con aviso
final entregado por Telegram. La incorporación automática de DOOM (demo shareware) a la web y su publicación
en los tres canales han pasado la prueba real desde el VPS.
El VPS netcup funciona con Debian 13 y Docker/Compose. El contenedor está sano,
los tres workflows están importados. El propietario de n8n está creado y
Claude y Codex están autenticados y han respondido con JSON válido. Codex
renovado el 8 de diciembre con la cuenta de suscripción, sin copiar tokens del Mac.
La comprobación
de infraestructura también ha pasado desde la interfaz real de n8n.
El flujo general, el despliegue y la publicación están habilitados en el VPS.
El planificador y el workflow de errores están publicados y activos en n8n;
el contenedor se ha reiniciado para cargar los triggers.
Las órdenes por Telegram y sus publicaciones manuales están activas en el VPS.

La acción .github/workflows/automation-image.yml construye cada arquitectura
en un runner nativo y publica la referencia multiarch solo después de que
ambas superen las pruebas. Se ejecuta manualmente o al subir cambios a
la rama automation-infrastructure. No requiere contratar n8n Cloud.
Las pruebas del pipeline simulan proveedores; no acreditan publicaciones reales
ni compatibilidad de cada juego de Internet.

PLAN ELEGIDO
Buffer Free: Instagram, X/Twitter y TikTok, sin YouTube Shorts. Tres canales.
La API está incluida. El plan limita la cola a 10 publicaciones pendientes por
canal; los huecos se liberan al publicar. No contratar Essentials para este flujo.

ARQUITECTURA
Un solo servicio Compose: n8n Community, SQLite, trabajador interno, Codex CLI,
Claude Code, Chromium/Playwright, FFmpeg, Pillow, Git y clientes HTTP.
Las instalaciones se declaran en el Dockerfile y se ejecutan al construir
la imagen, nunca al ejecutar estos comandos de verificación del código.
La web existente conserva Astro + GitHub Pages; el trabajador actualiza datos.

Los workflows n8n están en workflows/:
- pipeline.json: manual o cada 30 minutos, 51 nodos, etapas y espera/polling.
- errors.json: recoge fallos de n8n y los conserva en el registro interno.
- infrastructure.json: comprobación manual de configuración/estado.
Los archivos fuente se entregan desactivados; el VPS ya tiene publicados el
planificador y el workflow de errores. No contienen tokens ni claves API.

ETAPAS IMPLEMENTADAS
1. Buscar en GitHub con consultas de ports de juegos de consola/PC, cada 6 h.
   Se pueden añadir fuentes RSS/Atom e inbox.json. Fuentes rotatorias para
   evitar que la primera monopolice los candidatos. No rastrea toda la web.
2. Codex analiza README/página fuente y extrae título, edición web, fuentes,
   plataformas históricas y destino. Descarta emuladores genéricos, vídeos,
   descargas, cuentas obligatorias y sitios que exigen archivos propios.
3. Se comprueba que la página pública HTTPS de lanzamiento responde y no
   presenta bloqueos evidentes. Por indicación del propietario no se inicia
   una partida; los metadatos distinguen acceso comprobado de juego probado.
4. Claude Code prepara metadatos estructurados. No modifica scripts ni recibe
   credenciales de GitHub, Buffer o Telegram. Ambos clientes usan suscripciones;
   se rechaza autenticación por claves API guardadas y no hay recarga automática.
5. En una copia del repositorio se modifican solo seis archivos de datos.
   Se conserva todo lo anterior. Se ejecutan npm ci (sin scripts de instalación),
   pruebas unitarias, compilación/validación, rastreo de dist y Playwright E2E.
6. Se crea un commit local y, si está habilitado, se hace push normal a main.
   No hay force-push. Si main avanzó, se recalcula el cambio y se repiten checks.
   Un push de respuesta perdida se reconoce por el SHA remoto.
7. Se espera al workflow deploy.yml de ese SHA y se comprueba que la ficha
   pública inglesa devuelve el título y el enlace de lanzamiento esperados.
8. Los reels nuevos usan una portada identificada del juego, con el logo de
   XYZ Games en una esquina y fondo derivado de esa misma imagen. Se intenta
   Google Imágenes y, si pide JavaScript/bloquea el acceso, se consulta una
   fuente identificada del juego. Se registran fuente, búsqueda y procedencia;
   no se presenta una portada protegida como dominio público. El perfil del VPS
   exige requireGameCover=true: no sustituye una portada ausente por tipografía.
   Se generan JPG 1080x1920, JPG 1200x675 para X y MP4 vertical de 10 s.
   La música solo se incorpora si hay un archivo y permiso registrado; si no,
   se usa una pista silenciosa. No se busca ni descarga un soundtrack sin permiso.
9. Se suben archivos directamente al servicio de uploads de Buffer (tus), se
   adjuntan por asset ID y se crean Reel, vídeo TikTok y post con imagen
   en X. No requiere dominio ni archivos públicos. El servidor local de media
   sirve solo como vista previa privada y no es necesario para publicar.
   Si la comprobación de acceso tiene más de 24 h, se repite antes de anunciar.
10. Se consulta Buffer hasta confirmar sent y recuperar el enlace externo.
    Aceptado por Buffer no significa publicado. Errores de entrega reintentan
    el MISMO post ID. Un create de resultado ambiguo se reconcilia buscando
    el anuncio; no se repite a ciegas. Se comprueba también antes de crear
    cada post para reducir duplicados tras restaurar una copia anterior.
11. Cada acción conserva su registro interno. Telegram solo envía el hallazgo
    de un juego validado y una confirmación conjunta tras los tres posts sent.
    Las respuestas a preguntas/órdenes explícitas permanecen disponibles.
    Las alertas externas de caída/recuperación del VPS se conservan por petición.
    La salida permitida se reintenta si Telegram falla; una respuesta perdida
    puede duplicar un aviso, nunca crear otro anuncio social.

ALCANCE DEL CATÁLOGO EXISTENTE
El catálogo actual tiene filtros PS2, PS3, PC y Otras. Los títulos PS1/PS4/Xbox/
Nintendo siguen siendo candidatos válidos pero se clasifican como Otras; no
se cambia silenciosamente la interfaz ni se inventa compatibilidad de consola.
El título, la edición y la investigación conservan la información documentada.
La imagen de la ficha web puede seguir usando su fallback tipográfico; la
creatividad social utiliza el logo/portada encontrado después del despliegue.

CONFIGURACIÓN INICIAL, CUANDO HAYA DOCKER
  ./xyz init
  ./xyz up
Abrir http://localhost:5678 y crear el propietario de n8n. Después:
  ./xyz codex-login
  ./xyz claude-login
  ./xyz import
  ./xyz preflight

Editar .env en privado:
- GITHUB_TOKEN: acceso al repositorio, Contents read/write y Actions read.
  Las reglas de protección de main deben admitir al actor de automatización.
- BUFFER_API_KEY: lectura de cuenta/canales/posts, escritura de posts,
  assets:read y assets:write. No es una clave de OpenAI/Anthropic.
- TELEGRAM_BOT_TOKEN: crear con BotFather, abrir el bot y pulsar Start.
- TELEGRAM_CHAT_ID: chat destinatario que ya ha iniciado conversación.
- CLAUDE_CODE_OAUTH_TOKEN: opcional; claude setup-token genera un token de
  suscripción para CI/scripts. Alternativamente usar claude-login persistente.

Editar state/config/settings.json (se copia de config/ la primera vez):
- repository/branch/productionUrl/deployWorkflow ya apuntan a XYZ Games.
- bufferOrganizationId: preflight muestra organizaciones si la clave funciona.
- channels: IDs exactos de Instagram, twitter y tiktok. Preflight
  lista los canales y comprueba tipo/conexión. Desactivar acortamiento de URLs
  en Buffer para poder reconciliar anuncios por la URL estable de la ficha.
- Presupuesto inicial: 12 llamadas de agentes/día, hasta 3 anuncios de juegos/día
  (cada uno genera 3 publicaciones), una tarea pesada simultánea.
- Sources, reintentos, derechos de arte y música son configurables.

Recrear tras editar .env:
  ./xyz start
  ./xyz preflight
  ./xyz telegram-test
Conectar las tres cuentas en Buffer y verificar publicación automática.
Para activar el flujo completo, fijar XYZ_DEPLOY_ENABLED=true y
XYZ_PUBLISH_ENABLED=true, ejecutar ./xyz start y después ./xyz activate.
Se mantienen las cuotas de las suscripciones: los errores quedan registrados;
no generan avisos automáticos de pasos intermedios.
La configuración por sí sola no acredita sesiones/autorizaciones válidas.

CONTROLES
  ./xyz integrations    Estado y contadores, sin mostrar secretos
  ./xyz preflight       Herramientas, autenticación, GitHub, Buffer y Telegram
  ./xyz check           Salud de n8n y trabajador
  ./xyz pause           Detiene futuras ejecuciones; la iniciada puede continuar
  ./xyz retry ID        Reprograma un caso needs_review conservando los posts
  ./xyz stop            Para todo el contenedor
  ./xyz logs            Logs de procesos
Los códigos y resultados por etapa quedan en pipeline.sqlite, los informes
web en state/jobs/ID/checks.json, y las capturas en state/jobs/ID/playtest/.
Un caso needs_review no bloquea el resto del catálogo. Un anuncio uncertain
queda retenido para evitar un duplicado; una excepción puede necesitar revisión.
No ejecutar dos copias activas del mismo estado, local y servidor a la vez.

PORTABILIDAD MAC ARM -> NETCUP AMD64
No hay que volver a instalar aplicaciones en el servidor: van en la imagen.
Sí hacen falta Docker/Compose en el host, datos y autorizaciones iniciales.

Opción GitHub sin instalar Docker en el Mac:
1. Subir los cambios a automation-infrastructure (construcción automática)
   o incorporar la acción a main y ejecutarla manualmente desde Actions.
2. Abrir Actions -> Build XYZ automation image para seguir la construcción.
3. Esperar a build y smoke test correctos. GHCR genera una imagen multiarch:
   ghcr.io/jvrdgz/xyzgames-automation:SHA_DEL_COMMIT
4. Fijar esa referencia (preferiblemente SHA/digest) en XYZ_IMAGE de .env.
   Si el paquete es privado, autenticar docker login ghcr.io en el host.
5. ./xyz start usa esa imagen, sin reconstruir.

Opción de construcción con Docker disponible:
  docker buildx build --platform linux/arm64,linux/amd64     -t REGISTRO/xyz-automation:VERSION --push .

Migrar estado ya utilizado:
1. ./xyz backup detiene el contenedor mientras copia las dos SQLite y sesiones.
   Preserva si antes estaba parado y excluye node_modules/dist regenerables.
2. Transferir el directorio automation, el archivo de copia y la referencia de
   imagen a un directorio nuevo del servidor. La copia contiene secretos.
3. Extraer allí la copia exterior y state.tar.gz dentro de state/.
4. Conservar .env y N8N_ENCRYPTION_KEY; no regenerar esta clave en una restauración.
5. Apagar la instancia local, ejecutar ./xyz start y ./xyz check en el servidor.
6. Abrir el editor con túnel SSH:
   ssh -L 5678:127.0.0.1:5678 usuario@IP_DEL_SERVIDOR
7. Verificar sesiones/preflight. Un proveedor puede pedir reautorizar al cambiar IP.

Mantener editor/media enlazados a localhost. No es necesario exponer n8n ni
configurar HTTPS público para el flujo actual: las peticiones son salientes.
Las copias de trabajo de juegos completos se limpian pasados 7 días; el historial
para deduplicar y la evidencia se conserva. n8n poda ejecuciones tras 7 días.
Las copias cifradas fuera del VPS ya se guardan en Google Drive. Sigue pendiente
un monitor externo capaz de avisar si el VPS deja de responder.

PRUEBAS SIN INSTALAR DEPENDENCIAS
Con Node 24 ya disponible:
  npm test
  npm run verify
  bash -n xyz
Comprueban persistencia/deduplicación, ciclo simulado, tres formatos, bloqueo
antes de producción, resultados ambiguos, reintentos por ID, credenciales de
suscripción y ausencia de secretos en respuestas, entre otros contratos.
No importan Playwright ni Pillow en el Mac ni contactan redes reales.
La acción de construcción futura comprueba arranque, herramientas, navegador y render;
las autorizaciones y publicaciones reales requieren sus cuentas y prueba inicial.

PRIMER DESPLIEGUE SIN ESTADO DE DOCKER LOCAL
1. Esperar al éxito de la imagen y fijar su SHA/digest en .env (XYZ_IMAGE).
2. ./xyz bundle genera un paquete privado con .env, configuración y scripts;
   no lo subas a GitHub ni lo guardes dentro de la imagen.
3. Transferir el paquete por scp a un directorio privado del VPS y extraerlo.
4. En Ubuntu 24.04 o Debian 13: sudo bash tools/bootstrap-ubuntu.sh instala Docker
   desde el repositorio oficial si todavía no existe; no modifica macOS.
5. Si GHCR requiere acceso, sudo docker login ghcr.io; después sudo ./xyz start.
6. Abrir túnel SSH, crear propietario n8n, iniciar sesiones de agentes, importar
   flujos y completar ./xyz preflight antes de activar la programación.
Fuente de instalación Docker: https://docs.docker.com/engine/install/ubuntu/

COPIAS LOCALES DEL VPS
  sudo bash tools/install-backup-timer.sh
Instala el timer systemd xyz-games-backup.timer: cada día a las 04:15 Europe/Madrid
con hasta 5 minutos de variación. Detiene el contenedor mientras copia las SQLite
y sesiones, y recupera su estado anterior. Solo después de una copia correcta
borra los archivos xyz-state-*.tar.gz de más de 14 días. Registra el resultado
en el registro interno persistente, sin aviso rutinario por Telegram.
El directorio y las copias son privados.
Se ha probado una copia completa y se ha trasladado una copia inicial al Mac.
El respaldo externo cifrado de Google Drive está configurado y probado.
El monitor externo tiene su secret guardado y una ejecución real de GitHub
correcta, con health check y dos avisos de prueba aceptados por Telegram.

ACCESO ADMINISTRATIVO
El administrador del VPS es xyzadmin, con acceso por clave y sudo. El acceso
SSH directo de root y el de contraseña están desactivados tras probar una
sesión nueva de xyzadmin. Root se conserva para la consola de recuperación.
tools/secure-ssh.sh documenta la creación del administrador y el cambio en dos fases.

COPIAS CIFRADAS EN GOOGLE DRIVE (AUTORIZADAS Y VERIFICADAS)
La imagen incluye rclone 1.76.0 y age 1.4.0, de las publicaciones oficiales,
con SHA256 fijados por arquitectura. No se instala software en el Mac.
  sudo bash tools/setup-offsite.sh
La cuenta se autoriza con drive.file: solo archivos y carpetas creados por
esta aplicación. La carpeta se llama XYZ Games Backups. La autorización
usa temporalmente localhost:53682, accesible mediante un túnel SSH.
La clave privada de recuperación se genera en offsite/recovery.key. Hay que
exportarla a un lugar privado fuera del VPS y guardarla antes de borrarla del
servidor: las copias no se pueden descifrar sin ella. El VPS solo necesita
offsite/recipient.txt (clave pública) para las futuras copias.
Los tokens de Drive quedan en offsite/rclone.conf, fuera del volumen principal
de la aplicación y fuera de la imagen. Nunca se muestra ese archivo en logs.
Las copias se cifran con age antes de subir; se verifica tamaño y MD5 del
archivo cifrado en Drive. Solo se rotan copias .tar.gz.age de más de 14 días
en la carpeta dedicada; se envían a la papelera recuperable de Google.
La papelera puede seguir ocupando espacio hasta que Google la vacíe.
Solo se crea offsite/ENABLED después de verificar una subida y recuperación
reales. Sin ese marcador sigue funcionando únicamente la copia local.

Verificado en el VPS el 2026-12-05: archivo cifrado subido, descargado y
descifrado con comparación byte a byte correcta. La clave privada se exportó
al Mac con permisos 600 y se comparó su SHA256 antes de retirarla del VPS.
La tarea systemd completa creó otra copia cifrada sin clave privada en el
servidor, verificó la subida y entregó el aviso Telegram. El timer está activo.
Guardar la clave local state/backup-recovery.key en un lugar privado adicional
fuera del equipo: es necesaria para recuperar los archivos .age.

TAREAS POR TELEGRAM
XYZ_TELEGRAM_ENABLED=true inicia el receptor dentro del trabajador del VPS,
mediante getUpdates (long polling). No necesita el Mac ni puertos públicos.
TELEGRAM_ALLOWED_USER_ID y TELEGRAM_CHAT_ID deben identificar al propietario
y su chat privado. Otros usuarios/grupos se descartan sin ejecutar órdenes.
XYZ_TELEGRAM_PUBLISH_ENABLED habilita solo los anuncios manuales de juegos
del catálogo; no habilita el despliegue ni el programador general.

Ejemplos: «Publica GTA IV en las tres redes», «Busca este juego: https://…»,
«Estado», «Tareas pendientes» y «Reintenta la tarea 12».
Comandos sin modelo: /ayuda, /estado, /tareas, /publicar título, /buscar URL,
/reintentar número, /cancelar número. Las peticiones naturales se interpretan
con el Codex de suscripción y consumen su cuota/límite diario del trabajador.
El bot tiene un historial propio de tareas; no comparte este chat de Codex.
No admite órdenes arbitrarias del shell, borrado de posts ni cambios de acceso.

Las tareas y el cursor se guardan juntos en SQLite; se recuperan al reiniciar.
La creación social conserva IDs y reconcilia resultados inciertos sin reenviar.
Un anuncio de catálogo comprueba el despliegue web y que el enlace responde, genera arte
con procedencia y publica en Instagram/TikTok/X. Solo confirma terminado al
recibir estado sent de Buffer en todos los canales. Un fallo queda comunicado
y revisable por su número de tarea. Cancelar no retira publicaciones ya enviadas.
La búsqueda de un enlace investiga/verifica el candidato; la incorporación web
continúa sujeta a la configuración del flujo de despliegue.

Por indicación del propietario, los anuncios manuales verifican solo el acceso
a la ficha/enlace. No inician el juego ni afirman que se haya probado una partida.

La subida externa tiene hasta tres intentos completos con 20 segundos entre
ellos. Se ha comprobado recuperación automática de un fallo real de Drive
y entrega del aviso de éxito; se conservan los errores sin publicar secretos.

FLUJO AUTOMÁTICO COMPROBADO — 2026-12-06
El trabajador detectó cloudflare/doom-wasm como candidato configurado, Codex
identificó la demo con documentación enlazada y Claude preparó sus metadatos.
Validación: 89 pruebas unitarias, compilación/rastreo y 93 pruebas de interfaz;
commit 76e88d048e4f05cb77c93a43b01b7403101160c6 desplegado por GitHub Pages.
Ficha pública: https://xyzgamesonline.com/en/juego/doom/
El workflow real de n8n publicó en los tres canales y Buffer confirmó sent.
Las pruebas del catálogo ahora admiten nuevas altas y recuentos/paginación
dinámicos; no se retiran los controles del inventario original.
La verificación automática comprueba el acceso HTTPS, sin iniciar partidas ni
marcar los nuevos juegos como «partida probada».

Operación: ciclo cada 30 minutos, descubrimiento externo cada 6 horas, hasta
3 juegos anunciados por día (contador UTC). El perfil del VPS permite hasta
24 llamadas diarias reservadas a investigar juegos y ocho a vigilancia/análisis
social, con las suscripciones y sin API de pago. implementation, social-copy y cover-choice usan publishing-calls
independiente para que esa cuota no bloquee una publicación ya preparada.
Se conservan los límites de campañas, reintentos y las cuotas de suscripción.
La conversación tiene contador independiente, sin ese tope diario de aplicación.
Las fuentes incluyen proyectos de navegador y búsquedas GitHub por temática.
La investigación lee documentación enlazada, no ejecuta instrucciones de las
fuentes. En la configuración actual del VPS se exige una portada del juego;
la procedencia se registra y no se inventan licencias de imágenes.
La identidad de los anuncios se comparte con las órdenes de Telegram para no
duplicar un juego ya anunciado automáticamente.

Activación persistente comprobada tras la copia final y reinicio del contenedor.
Aviso de activación entregado por Telegram. Última copia cifrada verificada:
xyz-state-20261205T232415Z.tar.gz.age (Google Drive).

AMPLIACIÓN EDITORIAL Y MONITOR EXTERNO — 2026-12-06
El workflow incorpora una etapa editorial antes del descubrimiento (51 nodos).
En el perfil del VPS: una selección del catálogo desde las 12:00 Europe/Madrid,
en el primer ciclo disponible de 30 minutos,
además de hasta tres anuncios diarios del flujo existente. El cupo diario
editorial es independiente, con identidad persistente por fecha local y juego.
La rotación evita juegos promocionados en los últimos siete días. Los textos
hablan de una selección del catálogo, sin presentarla como un nuevo lanzamiento.
La fecha forma parte del texto y la conciliación usa el texto exacto de cada
campaña para distinguir una promoción legítima de un reenvío accidental.

Telegram permite /codex pregunta y órdenes en lenguaje natural, /analizar URL,
/vigilar URL, /dejar URL, /cuentas y /ideas. Conserva contexto de seis tareas y
consulta el catálogo/estado sin exponer claves. Es un adaptador Codex propio
del VPS, independiente de este chat; no ejecuta cambios arbitrarios de código
o administración del servidor a través de Telegram.

La vigilancia lee captions/datos estructurados públicos cuando se devuelven.
Si la plataforma bloquea el feed, puede recurrir a búsqueda web alojada de
Codex con la suscripción: resultados parciales indexados, no un feed completo.
No se infiere recencia si la fuente no da fecha. Los bloqueos se registran para consulta y no se
interpretan como «sin novedades». Hasta seis búsquedas y cuatro análisis
programados al día, dentro del límite global de modelos. Las propuestas de
noticias son borradores, no publicaciones automáticas ni copias de material.
Se buscan hasta dos cuentas afines adicionales cada día, con fuente temática.
No se importa la lista de seguidos desde Buffer ni se leen cuentas privadas.

El monitor vive en .github/workflows/external-monitor.yml de main. Un runner
estándar gratuito del repositorio público tiene programada una comprobación
cada cinco minutos (*/5) del VPS, healthcheck del contenedor y workflow activo.
Una clave SSH independiente solo puede ejecutar un comando fijo de salud;
no permite administrar ni abrir túneles. La clave y el token Telegram se guardan
únicamente en el secret de Actions XYZ_EXTERNAL_MONITOR_CONFIG. Su copia
local de preparación es state/external-monitor-config.json, privada y fuera de Git.
Tras dos fallos consecutivos avisa; repite como máximo cada seis horas y avisa
al recuperar. Guarda estado en la rama xyz-monitor-state fuera del VPS.
El input test_alert envía dos avisos claramente rotulados como prueba.
GitHub puede retrasar/omitir ejecuciones programadas: no es una garantía de
alerta inmediata. Fuente: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
Gratuidad: https://docs.github.com/en/billing/concepts/product-billing/github-actions

Perfiles iniciales comprobados y añadidos: Instagram naprincetv, pispeo.play y
puchigeek; TikTok puchigeek. Los otros dos handles aún no se han confirmado en
TikTok: no se confunden perfiles no verificados con fuentes accesibles.

AGENTE SOCIAL Y SEO — 2026-12-06
El perfil del VPS activa socialSeoEnabled y socialGrowthEnabled. Cada campaña
nueva congela sus textos antes de publicarse; el SEO incluye título canónico,
«browser games», género y plataformas documentadas, hashtags pertinentes,
texto visible en la imagen y alt text descriptivo de la imagen de X.
Los créditos se incorporan después de resolver el material gráfico. Las demos
se identifican y las selecciones diarias llevan fecha; los posts ya iniciados
conservan sus textos para no alterar su conciliación/deduplicación.

La estrategia usa el Codex de suscripción y config/social-growth-agent.md.
Recoge métricas de Buffer por canal cada 24 horas y guarda una revisión semanal,
consultable con /crecimiento. No la envía espontáneamente por Telegram. Distingue ausencia de datos de un cero y conserva sus fechas. Las
confirmaciones locales se filtran al mismo período consultado, sin equiparar
fecha de confirmación con fecha nativa de publicación. Puede seleccionar un
experimento limitado de primera línea («title-first»/«play-first») que solo se
aplica a campañas futuras; no cambia hechos, límites, horarios, licencias ni
anuncios ya preparados. No promete alcance ni atribuye causalidad a muestras
pequeñas. No usa APIs de modelos de pago ni compras/promociones.

Telegram: /crecimiento consulta el informe guardado, /estrategia solicita una
revisión, /seo título muestra textos sin publicar, /respuesta texto prepara un
borrador útil de respuesta a un comentario real. Las interacciones externas
continuas no están habilitadas; la API conectada no ofrece el inbox de comentarios.
No se automatizan señales de interacción para intentar manipular el alcance.

Instagram: cambio de Empresa a Creador confirmado en la web. Las sugerencias
de cuentas en perfiles ya estaban ON y se comprobaron tras el cambio. Este
ajuste controla sugerencias de perfiles; no garantiza distribución de los Reels.
Bio en inglés con browser games/retro gaming guardada y comprobada tras recargar.
TikTok: bio optimizada guardada (75/80 caracteres), perfil público comprobado;
la web no mostró un selector equivalente a «Creador» de Instagram. Su tipo
exacto no se da por verificado. X: bio y web guardadas; perfil profesional Creador confirmado después de
la aceptación expresa de su política por el propietario, con gasto 0 €.

Monitor comprobado desde GitHub: https://github.com/JvRdgz/xyzgames/actions/runs/47668202698
Resultado healthy=true, consecutiveFailures=0, testAlerts=true. El workflow
está active y el cron configurado; la primera ejecución schedule se verificó en la revisión del 7 de diciembre
(ver registro al final). GitHub puede retrasar ese evento.
Fuentes: https://help.x.com/en/rules-and-policies/x-automation
https://newsroom.tiktok.com/how-tiktok-counters-deceptive-behaviour
https://support.buffer.com/en-us/articles/why-arent-my-instagram-posts-sending-automatically-3RJ5BbkzZv

Verificación final del agente: informe real con estrategia title-first guardado
y entregado. /seo Doom ejecutado como tarea 8 por el bot, con aviso entregado;
no crea posts. Se mantienen los 15 posts confirmados. Tras cambiar Instagram
a Creador fue necesario refrescar Buffer; reconexión completada y preflight
de los tres canales correcto.

Copia final de esta revisión: xyz-state-20261206T162605Z.tar.gz.age, cifrada,
subida y verificada en Drive. El primer servicio falló por cuota temporal de
Drive y entregó su alerta. Tras la pausa, un nuevo servicio terminó con status 0
y aviso de éxito entregado. Se conserva la copia anterior verificada.

SELECTOR SOCIAL — 2026-12-07
/model consulta el agente; /model claude y /model chatgpt seleccionan el editor
de las próximas campañas de Instagram, TikTok y X. Claude es el valor inicial;
la elección explícita se conserva en SQLite tras reinicios. ChatGPT usa Codex
con su sesión de suscripción. No hay fallback silencioso ni APIs de pago.
Las campañas ya preparadas mantienen el modelo, texto e IDs aunque se cambie.

Instagram Agent Skill está fijada al commit d03c56bb598be770c60b201f94237e5d1a4268a6
con su licencia MIT en config/instagram-agent-skill. Se cargan ig-caption e
ig-human en la petición, y se ejecutan el humanizer y linter locales. El agente
redacta el gancho por red y elige una CTA; el adaptador conserva edición/demo,
fecha diaria, palabras clave, créditos, hashtags, cuotas y entrega por Buffer.
Instagram apunta a la bio y X conserva el enlace directo. El formato estático
autorizado prevalece sobre las propuestas genéricas de la skill. Los scores
locales de estilo son orientativos, nunca una predicción de alcance.
La revisión social y las respuestas en borrador usan también el agente elegido;
la búsqueda web de juegos/fuentes conserva su adaptador Codex y la integración
web conserva Claude, sin alterar el flujo que ya funcionaba.

Monitor: primer evento schedule confirmado, ejecución 47712495251 correcta,
2026-12-06 a las 23:50 Europe/Madrid. Healthy true, consecutiveFailures 0,
notification null y testAlerts false: comprobación automática sin falsas alertas.
https://github.com/JvRdgz/xyzgames/actions/runs/47712495251
El cron es best effort de GitHub: observar una ejecución no acredita intervalos
exactos de cinco minutos. No se promete una alerta inmediata.

Prueba real del selector: /model confirma Claude (tarea 11), vista previa de
Claude entregada (12), cambio a ChatGPT (13), vista previa con Codex entregada
(14), vuelta a Claude confirmada y entregada (15). No se añadieron posts.

Cierre del selector: Claude confirmado tras reiniciar el contenedor. Copia
xyz-state-20261207T000319Z.tar.gz.age cifrada, subida y verificada en Drive;
servicio terminado con status 0 y aviso Telegram entregado.

CONVERSACIÓN Y AVISOS — 2026-12-07
Las consultas se interpretan con presupuesto conversation-calls independiente.
No consumen las reservas de research-calls (24) ni social-agent-calls (8). La preparación de publicaciones tiene publishing-calls
independiente. Siguen aplicándose las cuotas reales de las suscripciones.
Consultas y trabajo tienen carriles de ejecución distintos: una operación
activa no bloquea /estado ni las preguntas; las mutaciones/publicaciones siguen
serializadas. El catálogo consultado por conversación tiene checkout separado.
/model conserva Claude/Codex como antes; no se modifican los IDs de posts.

Avisos espontáneos del trabajador, exclusivamente:
1. Nuevo juego válido, después de elegibilidad, deduplicación y página accesible.
2. Una confirmación conjunta con enlaces, después de posts sent en las tres redes.
Ambos hitos se deduplican por campaña. Los descartes y pasos intermedios quedan
silenciados, al igual que avisos rutinarios de backups, métricas y vigilancia.
La respuesta directa a una consulta del propietario no es un aviso espontáneo.
Los errores, cuotas y tareas pendientes siguen consultables mediante /estado,
/tareas o una pregunta; no se anuncian resultados sin confirmar.

Se conserva la excepción autorizada: el monitor externo de GitHub sigue avisando
si el VPS cae y cuando se recupera. No se ha modificado su secret ni su cron.
Los eventos silenciados conservan muted=1, delivered=0; nunca se da por enviado
un mensaje descartado. La migración SQLite es automática al cargar la imagen.
No se han reproducido ni reenviado las consultas antiguas 9 y 10.

Verificación final: evento interno 208 silenciado (muted=1, delivered=0).
Copia xyz-state-20261207T004434Z.tar.gz.age cifrada, subida y verificada en
Drive; servicio status 0. Su evento quedó registrado sin aviso Telegram, como
pide la nueva política (delivered=0). No se enviaron avisos de prueba.

PORTADAS Y DESCRIPCIONES — 2026-12-08
El propietario confirma solo reels con portada, sin alternar carruseles.
requireGameCover=true obliga a obtener la portada; los logos y la tipografía
original dejan de ser sustitutos automáticos en producción. La búsqueda de
Google Imágenes ha devuelto una pantalla enablejs desde el VPS; el respaldo
por fuente identificada se probó con la portada de BLACK (Black, video game).
Los casos con varios juegos/ediciones requieren selección del agente elegido;
no se aceptan secuelas, logos de franquicia ni resultados sin identidad fiable.
La imagen seleccionada y su procedencia se guardan en la caché persistente.
La ficha web conserva su tratamiento de imágenes independiente.

La redacción v2 genera un texto breve coherente, con el título una sola vez en
la prosa y el tipo de edición integrado en la frase. Ya no se añade una segunda
línea título: edición ni otro párrafo genérico que repita la misma idea.
El linter recibe como términos de búsqueda el juego y su edición de navegador,
sin forzar la cadena genérica «browser games» si empeora la naturalidad.
Se conservan CTA única, hashtags pertinentes y créditos cuando proceden.
Los posts ya enviados o con una creación iniciada conservan su texto/IDs.

Cierre de portadas: imagen final 75612ce, 93 pruebas y dos arquitecturas
correctas. Copia xyz-state-20261208T000117Z.tar.gz.age cifrada, subida y
verificada en Drive; servicio status 0 y aviso rutinario silenciado.

AUDITORÍA OPERATIVA — 2026-12-08
98 pruebas correctas e imagen ec985c5 desplegada. VPS, n8n, recepción Telegram,
web pública y canales Buffer disponibles. Claude ha respondido realmente.
Codex renovado con la cuenta de pago y respuesta JSON real confirmada. La sesión
queda en el VPS; el túnel/proxy temporal de autenticación se ha retirado.
No se copian tokens desde el Mac. La cuota de investigación 32/32 no se reinicia.

La campaña diaria se bloqueó por el enlace 404 de Burnout 3. Ahora se omite un
candidato sin acceso/portada y se busca otro (hasta tres por ciclo), solo si
todavía no tiene posts. Una campaña parcialmente publicada conserva sus IDs
y se reintenta, evitando duplicados. Call of Duty 4: Modern Warfare se publicó
en Instagram, TikTok y X: sent confirmado en las tres y aviso conjunto entregado.
No se ha iniciado ninguna partida. El enlace de Burnout no se ha reparado.
Las portadas identificadas admiten nombres de archivo sin la palabra cover y
alias documentados; siguen excluyéndose logos, capturas e imágenes ambiguas.

El monitor de GitHub conserva el cron */5 y su última ejecución observada
(48097034922, 8 de diciembre 16:43 Europe/Madrid) fue correcta. Los intervalos
observados llegan a 11–13 horas: NO ofrece vigilancia fiable cada cinco minutos.
Se complementa desde esta revisión con Healthchecks gratuito, probado con
alertas reales de caída/recuperación (ver configuración siguiente). La lectura
continua de feeds Instagram/TikTok también depende de bloqueos de plataforma.

MONITOR GRATUITO HEALTHCHECKS — ACTIVO Y VERIFICADO
Plan Hobbyist: 0 USD/mes, hasta 20 comprobaciones (consultado 8 diciembre 2026):
https://healthchecks.io/pricing/
Se complementa el monitor GitHub con detección externa por ausencia de señales.
El host ejecuta xyz-games-heartbeat.timer cada 60 segundos. Solo manda un POST
vacío si /usr/local/sbin/xyz-games-health confirma Docker, n8n y trabajador sanos.
Healthchecks espera Period=1 minute y Grace=3 minutes: caída aproximada a los
cuatro minutos desde la última señal, recuperación en el siguiente ping válido.
No se abren puertos ni se envían logs, credenciales o contenido de Telegram.

Cuenta gratuita creada con xyzgamesonline@gmail.com, proyecto XYZ Games.
Integración nativa vinculada al Telegram del propietario con @HealthchecksBot:
https://healthchecks.io/integrations/telegram/
Los avisos de caída/recuperación llegan de HealthchecksBot, independientemente
de XYZGamesBot y de la disponibilidad del VPS. No se comparte el token de este.
Check XYZ Games VPS activo: Period=60 s, Grace=180 s, método POST.
Solo Telegram está ON para este check; la notificación por correo está OFF.
Para reinstalar en otro VPS, recuperar la URL privada desde el servicio y
guardar su URL UUID https://hc-ping.com/... en un JSON privado (no en Git):
/opt/xyz-games/offsite/heartbeat.json con clave pingUrl y permisos root:root 600.
Después: sudo bash /opt/xyz-games/tools/install-heartbeat-timer.sh
Comprobar: sudo systemctl status xyz-games-heartbeat.timer
           sudo journalctl -u xyz-games-heartbeat.service -n 10 --no-pager

Las unidades están instaladas y verificadas; el timer está enabled y active.
La señal inicial y las posteriores han sido aceptadas por el servicio externo.
La comprobación funciona con las restricciones de systemd. Pruebas de errores y salud:
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -p '*_test.py'
La URL de ping es secreta. No ponerla en chats, documentación pública ni logs.
Si la copia nocturna detiene el contenedor más de cuatro minutos, avisará; los
reinicios breves se toleran. GitHub continúa como
monitor adicional. Healthchecks ya ha demostrado entrega real de las alertas.
Prueba del 8 de diciembre: señal suspendida sin parar el VPS; DOWN recibido en
Telegram a las 21:12:56 y UP a las 21:13:49 Europe/Madrid. Ambos identificados
como PRUEBA. Nombre normal restaurado, señales reanudadas y estado Up confirmado.
La recuperación temporal de seguridad de la prueba se retiró al terminar.
CI de scripts: 98 pruebas Node y seis Python correctas; imagen multiarch
b145eb4 verificada: https://github.com/JvRdgz/xyzgames/actions/runs/48149121027
El runtime de esa comprobación fue ec985c5; estos scripts se ejecutan en el host,
fuera del contenedor que vigilan. No requieren instalar nada en el Mac.

FUENTES Y CUOTAS INDEPENDIENTES — 2026-12-08
Fuentes: catálogo mantenido Carter54git/Ultimate-Catalog-Of-Web-Game-Ports
(https://github.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports), proyecto
ultrabolido/PrinceJS y consultas GitHub específicas de browser port/remake o
WebAssembly game. Las consultas exigen un destino HTTPS y filtran herramientas,
frameworks, listas, forks y repositorios archivados. Las entradas del catálogo
requieren enlace Play; las que declaran necesitar archivos propios se omiten.
Se recorren hasta 50 entradas por fuente/ciclo con cursor durable, deduplicación
por destino y descarte temprano de juegos ya en la web. El catálogo es una
pista: Codex sigue comprobando proyecto, edición, fuentes y acceso. No se
considera un juego válido solo por estar en una lista; no se inicia una partida.
Las fuentes nuevas se aplican en el siguiente ciclo, aunque la última búsqueda
fuera reciente. Después se conserva la cadencia de seis horas.

Cuotas nuevas por día UTC: research-calls, 24 llamadas reservadas a juegos;
social-agent-calls, 8 para vigilancia, búsqueda de cuentas y revisión social.
Se conservan publishing-calls y conversation-calls independientes. Las llamadas
de vigilancia no pueden consumir la reserva de juegos, ni al revés. El contador
antiguo agent-calls se conserva como historial; no se atribuye a los nuevos
contadores al activar esta separación. Las cuotas reales de las suscripciones
siguen aplicándose. No se usan APIs de modelos de pago ni recargas automáticas.

CATÁLOGO PENDIENTE — UNA CAMPAÑA AL DÍA
dailyCatalogUnannouncedOnly=true: cada día a partir de las 12:00 Europe/Madrid
se elige un juego del catálogo todavía sin confirmación sent en las tres redes.
Se cruza todo el historial gestionado por el sistema, incluso alias, IDs/slugs
de ficha y redes confirmadas en campañas distintas. Una vez anunciado en las
tres redes no se repite al pasar siete días. Si todos están anunciados, espera
sin crear una campaña repetida. Las publicaciones ajenas al sistema no están
representadas automáticamente en este historial.

Las campañas parciales reutilizan el job, creatividades y IDs existentes, incluso
si se retoman otro día. Solo se crean las redes que falten. Un enlace caído se
omite y se prueba otro candidato; los casos bloqueados conservan su historial
y no impiden continuar con otros juegos. La cuota del catálogo es una campaña
al día, independiente del límite de tres anuncios diarios de juegos nuevos.
No se cambia un día ya completado ni se publica otra campaña extra ese día.
No se anuncian candidatos ni pasos: se conserva el aviso conjunto al confirmar
las tres redes.

Aplicado y comprobado en el VPS: imagen fab7e90, configuración 24/8, cinco
fuentes y modo de catálogo pendiente activos. Estado actual: 86 juegos, siete
anunciados en las tres redes y 79 pendientes; uno temporalmente bloqueado por
el enlace 404 de Burnout 3. La campaña del 8 de diciembre (Call of Duty 4)
se conserva completada; siguiente selección a partir del 9 de diciembre,
12:00 Europe/Madrid. Modelo social Claude conservado.

Cierre de esta configuración: copia xyz-state-20261208T205739Z.tar.gz.age
cifrada y verificada en Drive. Contenedor sano después del reinicio.

INCORPORACIÓN COMPLETA POR TELEGRAM — 2026-12-08
El propietario puede enviar /anadir https://URL_DEL_JUEGO, /añadir, /incorporar
o /add, o pegar directamente un enlace HTTPS de juego. Los enlaces sueltos
de redes sociales se interpretan aparte. El lenguaje natural distingue una
orden de incorporación de una consulta o una instrucción negativa.

La tarea add_game continúa hasta confirmar la ficha desplegada y posts sent
en Instagram, TikTok y X: investigación, acceso a la página (sin partida),
metadatos, validación del sitio, despliegue, confirmación de producción, portada
y publicación. Comparte las etapas y el job persistido del flujo n8n: cada
avance conserva progreso, cuotas e IDs y se retoma tras reinicios. No se marca
como completada al validar el enlace ni se limita a veinte minutos de espera.
La espera por GitHub Pages se reconsulta cada minuto; otras esperas respetan
las cuotas y los plazos del pipeline. /estado y las consultas siguen disponibles.

Si el enlace corresponde a una ficha existente (española/inglesa) o a su URL
de juego, se reutiliza el anuncio; los parámetros de seguimiento conocidos no
crean otra ficha. Una campaña ya completada devuelve su resultado sin nuevos
posts. Un anuncio aún pendiente continúa conservando medios e IDs.
Solo se aceptan destinos públicos HTTPS y las tres redes; se respetan los
interruptores de despliegue, publicación y permiso de publicación de Telegram.
/anadir necesita esos permisos activos; /publicar título mantiene su función
de anunciar un juego ya existente. /buscar sigue siendo la comprobación antigua
de candidatos: para solicitar todo el proceso, utilizar /anadir o el enlace.

Cancelar antes de tramitar posts detiene también el job y evita que una fuente
actualizada o el catálogo diario lo reactive. Una orden nueva del propietario
puede reanudarlo. Si Buffer ya tiene posts tramitándose, /cancelar no promete
retirarlos: conserva su seguimiento y explica que no se ha cancelado.
Se mantiene la política de avisos: juego válido y confirmación conjunta de las
tres redes; pasos intermedios silenciados y respuestas directas a consultas.

Comprobado en el VPS: /anadir registrado, interpretación positiva/negativa con
Codex real y reutilización de GTA IV sin escrituras externas ni posts nuevos.
Imagen ca0dbc6; 120 pruebas Node y seis Python correctas en ambas arquitecturas.

Copia de cierre: xyz-state-20261208T211954Z.tar.gz.age, cifrada y verificada
en Google Drive; servicio success y sin avisos rutinarios.

PRUEBA REAL TELEGRAM — NFS PORSCHE UNLEASHED (2026-12-08)
- Tarea #19 /añadir https://nfspu.com/, trabajo d241e576c42f15c48085.
- Corregida la investigación de páginas mínimas: una búsqueda web adicional
  con Codex localiza documentación primaria, conserva la URL exacta y verifica
  las fuentes por HTTPS. Mantiene los filtros de cuenta/archivos propios y no
  inicia partidas. Usa la suscripción y el presupuesto de investigación.
- Fuentes: https://github.com/dllu/nfs5-web#readme y
  https://daniel.lawrence.lu/blog/2026-11-10-nfs-porsche-unleashed-in-browser/
- Corregida en main (959740d) una prueba de orden editorial que fijaba cinco
  NFS: ahora usa datos de prueba independientes del crecimiento del catálogo.
- 89 pruebas del sitio, build, check:dist y test:e2e correctos con el candidato.
- Despliegue 26f46e6fc828ede6f2ba77580e3425f34ebcf3b4 confirmado:
  https://github.com/JvRdgz/xyzgames/actions/runs/48171342882
- Ficha pública HTTP 200, título y enlace nfspu.com comprobados:
  https://xyzgamesonline.com/en/juego/need-for-speed-porsche-unleashed/
- Renovada la conexión existente de Instagram con Buffer. Los tres canales
  vuelven a estar conectados. Publicaciones reales confirmadas sent:
  Instagram: https://www.instagram.com/reel/DgtCM8usyNJ/
  TikTok: https://tiktok.com/@xyzgamesonline/video/7717057138786340129
  X: https://x.com/2128992635998162944/status/2130422810921046176
- Reel de portada real, MP4 H.264/AAC, 1080x1920, 10 segundos; textos de Claude.
- Trabajo complete y tarea completed. Avisos de juego válido y final de tres
  redes entregados por Telegram; los pasos rutinarios permanecen silenciados.

CONTINUIDAD AUTÓNOMA DE TAREAS TELEGRAM — 2026-12-08
- Las incorporaciones siguen esperando ante fallos temporales de red,
  timeout de agentes, cuotas y canales desconectados, aunque superen tres
  intentos. El progreso y los IDs de Buffer se conservan; no se recrean posts.
- Espera progresiva, con máximo de seis horas entre intentos. El despliegue
  pendiente conserva su comprobación cada minuto.
- La petición también se conserva si falla la lectura inicial del catálogo,
  antes de crear el trabajo. Los trabajos recuperables ligados a una tarea
  pueden salir de needs_review sin que el propietario repita la orden.
- Se mantienen los rechazos de juegos, destinos privados, cancelaciones,
  errores desconocidos, fallos de pruebas del sitio y rechazos definitivos de
  publicación. La automatización no elude esas comprobaciones ni puede
  concederse permisos de una cuenta externa si su titular debe renovarlos.
- 130 pruebas Node y 6 Python correctas; imagen AMD64/ARM64 validada:
  https://github.com/JvRdgz/xyzgames/actions/runs/48179025262
- Prueba aislada con el código desplegado en el VPS: cinco errores de red
  de etapa, recuperación automática y cinco fallos previos del adaptador de
  tareas. Resultado correcto; ninguna publicación externa de prueba.
- Comprobación real posterior: GitHub/Telegram accesibles, Codex/Claude
  autenticados y tres canales Buffer conectados, sin bloqueo ni pausa.
- Docker habilitado al iniciar, contenedor restart=unless-stopped y sano;
  workflow de descubrimiento/web/redes activo. Estado y cola en volumen.
- Uso: enviar el enlace HTTPS del juego o /anadir URL a XYZGamesBot. Se
  comprueba la página sin iniciar una partida y se procesa web + tres redes.
- Una renovación de permisos exigida por una plataforma o un fallo de código
  no se puede resolver prometiendo publicaciones confirmadas: se conserva el
  estado y la seguridad del flujo. Los avisos automáticos siguen limitados a
  juego válido, publicación completa y alertas externas de caída/recuperación.
