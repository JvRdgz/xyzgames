# Encargo autorizado: revisión final, subida y despliegue de XYZ Games

Revisa el estado actual del proyecto, prepara correctamente la integración de AdSense, sube los cambios a GitHub y despliega en producción. Después verifica la web pública. Esta vez SÍ autorizo commit, push y despliegue. La configuración de la cuenta AdSense la haremos después.

## Alcance y autorización

- Repositorio esperado: https://github.com/JvRdgz/xyzgames.git, rama de publicación main.
- Producción: https://xyzgamesonline.com.
- Publicación actual: GitHub Pages mediante .github/workflows/deploy.yml, que se ejecuta con push a main.
- Lee las instrucciones del repositorio, AUDITORIA-PREPRODUCCION.md, RESULTADO-CORRECCIONES.md, RESULTADO-REVISION-ADSENSE.md y SEO-IMPLEMENTATION.md. Las restricciones de prompts anteriores de «solo local» quedan sustituidas por esta autorización de publicar.
- Revisa git status, rama y remote antes de operar. Conserva el trabajo actual sin commit y no uses reset destructivo ni force push. No sobrescribas trabajo remoto. Si main está protegida, sigue el flujo permitido de PR y checks sin saltarte protecciones.
- Están autorizadas las correcciones necesarias, commit, push, ejecución del workflow existente y verificación posterior. No vuelvas a solicitar aprobación para esos pasos. Si falta autenticación o un permiso real, indica el bloqueo concreto; no inventes una publicación exitosa.
- No cambies DNS, proveedores de hosting ni registros de correo. No configures la cuenta de AdSense, aceptes condiciones, publiques mensajes de consentimiento ni solicites la revisión de Google en nombre del propietario: esos pasos se harán después.

## 1. Objetivo exacto de AdSense

Queremos que el sitio público tenga integrado el cargador oficial y quede preparado para servir anuncios cuando Google apruebe el sitio y terminemos los ajustes necesarios de cuenta y consentimiento, sin tener que editar código o volver a desplegar solo para quitar una bandera local.

Código del propietario:

```html
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2723602559746005"
        crossorigin="anonymous"></script>
```

El identificador correcto es ca-pub-2723602559746005.

### Revisar los bloqueos actuales

- src/config/ads.ts y src/lib/ads.ts exigen actualmente PUBLIC_ADSENSE_MODE=auto y PUBLIC_ADSENSE_CMP=google-published; el workflow inspeccionado no define esas variables. Publicar así dejaría apagado el cargador incluso tras la aprobación de Google.
- Separa «integración/carga del tag» de «estado de configuración de la CMP y permiso para servir anuncios». No pongas google-published=true ni equivalentes afirmando que el mensaje ya está publicado: todavía no lo está.
- Consulta las instrucciones oficiales de AdSense y de la CMP de Google. Implementa el flujo soportado que permita cargar el tag y recibir posteriormente la configuración publicada desde la cuenta. No inventes cadenas TCF, IDs de mensajes, consentimiento aceptado, callbacks ni parámetros de Google.
- Si la CMP elegida se entrega mediante el propio tag, evita bloquear ese tag esperando un consentimiento que nunca podría solicitar. Conserva la gestión real de señales de consentimiento y la posibilidad de revisar preferencias según la documentación oficial. No elimines requisitos de consentimiento para conseguir que aparezcan anuncios.
- El cargador debe quedar habilitado en las páginas públicas elegibles y en el hostname real de producción, una sola vez por documento, con async y crossorigin="anonymous". Conserva inicialmente la elegibilidad de fichas ampliadas y guías; no amplíes la monetización a todas las páginas sin revisar su contenido.
- La aprobación del sitio NO es una comprobación técnica de consentimiento ni una garantía de que no habrá llamadas a Google antes de aprobarse. Documenta qué se carga realmente, sin prometer ausencia de peticiones en producción.
- En localhost, 127.0.0.1 y servidores de pruebas sigue sin haber solicitudes publicitarias reales, incluso usando astro preview con build de producción. No uses únicamente import.meta.env.PROD para distinguir entornos.
- Si mantienes una variable de modo publicitario, configura el valor de producción de forma reproducible en el workflow o la configuración versionada. Comprueba el artefacto producido; una variable exportada solo en tu terminal no llega al build de GitHub Actions.
- Mantén un mecanismo documentado de apagado de emergencia. Evita cualquier condición de compilación que requiera un nuevo despliegue para declarar que Google ha aprobado el sitio o que se ha publicado su mensaje.
- No inventes data-ad-slot: el propietario ha proporcionado el cargador para anuncios automáticos, no IDs de unidades manuales.
- Si detectas que el flujo oficial exige un requisito externo que no puedes satisfacer ahora, completa el despliegue del sitio y la integración permitida, explica exactamente qué queda bloqueado y no afirmes que la activación será automática. No falsifiques estados para ocultarlo.

### Archivos y textos relacionados

- Mantén /ads.txt con la entrada verificada: google.com, pub-2723602559746005, DIRECT, f08c47fec0942fa0. Preserva otras entradas legítimas si existen.
- Conserva el metadato de cuenta cuando corresponda y comprueba el identificador en el HTML publicado.
- Actualiza README, SEO-IMPLEMENTATION.md y los textos de privacidad en los ocho idiomas. No publiques que la publicidad está desactivada si el tag ya se carga en producción. Distingue favoritos/historial locales de los servicios externos publicitarios. No inventes aprobación de Google, identidad legal, contacto o configuraciones aún no realizadas.

Fuentes oficiales de partida:
- https://support.google.com/adsense/answer/9274516
- https://support.google.com/adsense/answer/7584263
- https://support.google.com/adsense/answer/13554116
- https://support.google.com/adsense/answer/11546682

## 2. Revisión final del sitio

- Verifica que siguen corregidos los recorridos de paginación/Atrás/Adelante, retorno desde ficha, filtros, alias y cambio de idioma. ItemList y bloques editoriales deben corresponder al estado visible.
- Verifica enlaces editoriales a traducciones existentes, menú móvil, foco, favoritos e historial.
- Aceptamos publicar la mejora visual parcial: no bloquees la entrega por conseguir las 82 portadas. Distingue logotipos, capturas y portadas; no afirmes que los 22 logotipos son portadas.
- Revisa las dudas documentadas sobre FIFA 11, RE4 y PES 2012. Si no puedes resolver procedencia o condiciones con evidencia suficiente, marca únicamente los recursos afectados como pendientes y utiliza el fallback existente. No mantengas un archivo cuestionado solo para conservar el recuento 22. Informa del recuento definitivo.
- No introduzcas funcionalidades nuevas ajenas al despliegue ni rehagas el diseño completo.

## 3. Validación previa

1. Ejecuta npm run validate, npm test, npm run build, npm run check:dist y npm run test:e2e -- --workers=2. Añade o adapta las pruebas necesarias para el cambio deliberado de activación de AdSense sin debilitar las garantías de hostname, exclusiones y consentimiento.
2. Prueba la rama de producción del cargador con recursos interceptados/simulados ANTES de navegar. No generes impresiones ni hagas clic en anuncios reales para probar. Verifica una sola carga y los atributos e ID exactos.
3. Comprueba que la configuración que usará Actions habilita el tag en las páginas elegibles y que esa misma compilación no contacta con Google al servirse en localhost.
4. Comprueba 360, 768 y 1440 px, assets, rutas 404, sitemap, robots, RSS, ads.txt, canonical y hreflang. No hace falta repetir pruebas de jugabilidad de los 116 destinos; conserva las evidencias existentes.
5. Si detienes el preview local, identifica primero el PID actual y el proyecto; no uses a ciegas los PIDs de informes antiguos ni mates procesos ajenos.

## 4. Subida y despliegue

- Identifica y registra el commit anterior desplegado y su workflow, para disponer de una referencia de recuperación.
- Revisa el diff final. Incluye todos los archivos de aplicación, contenido, assets, pruebas y configuración necesarios. No subas secretos, archivos .env privados, node_modules, dist, logs, cachés ni resultados temporales de pruebas. No uses git add indiscriminado sin inspección.
- Crea un commit descriptivo, integra los cambios con el estado remoto de forma segura y haz push al flujo de publicación autorizado. Si se requiere PR, prepara título y descripción con cambios y validación y sigue las protecciones existentes.
- Sigue el workflow de GitHub Actions hasta su conclusión. Comprueba que corresponde al SHA recién publicado y que el job de despliegue termina correctamente. No te detengas al hacer push ni al arrancar Actions.
- Si falla, inspecciona el error, corrige la causa y vuelve a ejecutar las comprobaciones necesarias. No declares éxito con el workflow pendiente o fallido.

## 5. Verificación en producción

Comprueba https://xyzgamesonline.com después del despliegue, sin alterar la cuenta AdSense:

- Portada española, otra portada de idioma, una página paginada, una categoría, una ficha ampliada, una guía y favoritos cargan correctamente.
- robots.txt, sitemap.xml, ads.txt y RSS devuelven 200 con contenido correcto; una URL inexistente devuelve 404.
- CSS, JavaScript e imágenes nuevas responden sin errores; canonical/hreflang no apuntan a localhost.
- Una ficha o guía elegible tiene la configuración publicitaria esperada. Comprueba la rama de carga en navegador con intercepción de red cuando sea posible; no confundas inspeccionar el HTML con verificar que el cargador se ejecuta. En páginas excluidas no se intenta cargar publicidad.
- Comprueba búsqueda, navegación y disposición móvil mediante una muestra breve. No realices recargas masivas ni clics en anuncios.
- Confirma que el despliegue observado corresponde al nuevo commit, no a una versión anterior en caché.
- Si aparece una regresión grave atribuible al despliegue, prepara y aplica una recuperación mediante el flujo versionado normal, sin force push ni pérdida de trabajo. Informa de lo ocurrido y verifica el estado recuperado.

## 6. Entrega final

Entrega:

1. URL pública y estado real del despliegue.
2. Commit/SHA y enlace al workflow o PR utilizado.
3. Resumen de pruebas previas y comprobaciones públicas.
4. Recuento de imágenes y recursos retirados, si los hubo.
5. Estado exacto de AdSense: tag integrado/cargable, páginas elegibles, exclusiones y cualquier requisito externo pendiente. No prometas que habrá anuncios inmediatamente tras aprobarse: depende también de configuración y disponibilidad de Google.
6. Lista breve, en orden, de los pasos que haremos después en la cuenta: conexión/revisión del sitio, mensaje de consentimiento y anuncios automáticos, conforme al estado real que aún desconocemos. No afirmes que esos pasos ya están hechos.

Actualiza la documentación de implementación con las decisiones. La tarea termina cuando los cambios están publicados y verificados, o cuando hayas identificado un bloqueo externo concreto que no puedes resolver con los accesos disponibles.
