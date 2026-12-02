# Encargo para Claude: segunda revisión e integración de AdSense, solo en local

Revisa y corrige la implementación actual de XYZ Games, integra el código de Google AdSense indicado abajo y deja una compilación lista para volver a probarse en localhost. Ejecuta el trabajo y entrega evidencias; no te limites a proponerlo.

## 1. Alcance

- Lee AUDITORIA-PREPRODUCCION.md, RESULTADO-CORRECCIONES.md, SEO-IMPLEMENTATION.md y las instrucciones del repositorio. Revisa git status y conserva los cambios existentes sin commit. No reescribas la auditoría histórica.
- Trabaja sobre Astro estático y TypeScript. Conserva IDs, slugs, ocho idiomas, búsqueda, filtros, navegación, favoritos y apertura directa de juegos en otra pestaña con noopener noreferrer.
- Dominio real: https://xyzgamesonline.com. Entrega local: http://127.0.0.1:4321.
- NO hagas commit, push, despliegues remotos, cambios de DNS ni envíos a Search Console. No publiques mensajes de consentimiento ni cambies ajustes de la cuenta AdSense. No crees cuentas ni aceptes contratos. Puedes investigar documentación pública e implementar todo lo que sea local.
- El código de AdSense está autorizado. El despliegue y la activación de anuncios reales en la web pública quedan pendientes de la revisión del propietario.

## 2. Segunda revisión de las correcciones

Comprueba tú mismo, contra una compilación recién generada:

1. Entrada directa a /es/pagina/2/ y /es/pagina/4/, paginar, Atrás, Adelante y recargar: URL, IDs de tarjetas y página activa deben coincidir.
2. Página 2 → ficha → enlace Juegos y Atrás del navegador: conserva página, filtros y estado previsto.
3. Sin filtros, enlaces a rutas estáticas. URLs antiguas con ?pagina se normalizan sin bucles. Búsqueda por alias, filtrado, paginación filtrada, cambio de idioma y limpiar siguen funcionando.
4. ItemList coincide con las tarjetas visibles o se retira cuando deja de describirlas. Los bloques de portada solo aparecen en página 1 sin filtros y se restauran correctamente. Canonical y hreflang siguen siendo coherentes.
5. Novedades, selección editorial y guías enlazan al idioma donde existe el contenido, con etiqueta accesible cuando es otro idioma. Verifica español, inglés y alemán siguiendo enlaces reales.
6. La guía de WebGPU distingue soporte de navegador, sistema/hardware y compatibilidad del proveedor. Contrasta las afirmaciones con documentación oficial actual; no mantengas automáticamente las conclusiones de una revisión anterior.
7. Revisa menú móvil, foco, Escape, textos largos, favoritos e historial en 360×800, 768 y 1440 px, incluyendo ruso y alemán. Conserva funcionamiento básico sin JavaScript.

Corrige cualquier regresión encontrada y añade pruebas útiles de su causa. No declares aprobado algo solo porque el test previo pasa.

## 3. Revisión visual y de recursos

Estado comunicado: 22/82 juegos con logotipos, 10/24 de la primera página; 0 portadas y 0 capturas. Verifica los recuentos en los datos y la web.

- No presentes logotipos como portadas ni como cumplimiento completo del encargo visual. Mantén identificados los tipos de imagen y la edición representada.
- Revisa los 22 recursos: fuente por archivo, atribución, condiciones documentadas y correspondencia con el juego. No conviertas una etiqueta PD-textlogo de Commons en una conclusión universal sobre marcas o uso en todos los países. Documenta dudas concretas sin inventar permisos.
- Comprueba proporciones, contraste de logotipos claros/oscuros, márgenes y ausencia de recortes. Las aclaraciones deben ser claras sin dominar visualmente cada tarjeta.
- Comprueba HTML estático y dinámico, búsqueda, favoritos, ficha, créditos y redes sociales. Dimensiones, srcset y sizes deben corresponder al contexto y al archivo servido.
- No sustituyas automáticamente los 60 pendientes por imágenes de origen incierto. Este encargo no exige repetir toda la investigación fallida: deja claramente separado qué mejora visual sigue pendiente.

## 4. Integrar AdSense con este identificador exacto

El propietario ha proporcionado el siguiente código. Los caracteres escapados del mensaje original eran de formato; el HTML correcto es:

```html
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2723602559746005"
        crossorigin="anonymous"></script>
```

- Publisher ID: ca-pub-2723602559746005. No lo cambies ni uses un ID de ejemplo.
- Implementa un componente/módulo compartido y una configuración central documentada. Integra el cargador en head en las páginas públicas elegibles, respetando la gestión de consentimiento que corresponda. En Astro, evita que el script externo sea empaquetado como un módulo de la aplicación; verifica el HTML y la carga efectiva en la modalidad habilitada.
- El recurso debe cargarse como máximo una vez por documento. Conserva async y crossorigin="anonymous". No dupliques el cargador por tarjeta, componente o interacción.
- Este fragmento es el cargador: no garantiza aprobación del sitio ni anuncios visibles. No inventes IDs de bloques data-ad-slot. Sin IDs de unidades, prepara la integración para anuncios automáticos y documenta qué configuración tendrá que revisar el propietario en AdSense.
- No insertes anuncios en favoritos, 404, selector raíz de idioma, páginas vacías ni estados sin resultados. Define y documenta una política explícita para las páginas con contenido suficiente; no conviertas la cantidad de URLs en una razón para monetizar todas.
- Si se preparan ubicaciones manuales futuras, deben estar claramente separadas de Jugar, Ver versiones, fichas, favoritos y controles. No simules botones del juego ni fomentes clics accidentales. Sin ad-slot real, no solicites bloques manuales.

### Localhost y configuración

- En desarrollo y pruebas locales NO se deben realizar solicitudes publicitarias reales. Debe estar deshabilitado por defecto en localhost, 127.0.0.1 y servidores de pruebas, también cuando se sirve un build de producción con astro preview.
- No basta import.meta.env.PROD: también es true en el preview de producción. Diseña una condición de ejecución por hostname y una configuración de activación que impida cargar el recurso real en local.
- No uses un cambio de hostname simulado para hacer peticiones reales. Prueba la rama de producción con un cargador simulado/interceptado que no contacte con Google.
- Deja una opción local explícita de previsualización visual con placeholders, solo si se definen ubicaciones. No deben parecer anuncios reales ni aparecer en el sitio público por accidente. La revisión local normal seguirá mostrando el sitio sin publicidad real.
- El código debe quedar integrado y preparado para una activación posterior documentada. No dejes una condición imposible de satisfacer ni un script comentado y lo llames integración funcional.

### Consentimiento y privacidad

- Consulta las instrucciones oficiales de Google y comprueba si el proyecto ya dispone de una CMP. Para servir anuncios personalizados en EEE, Reino Unido y Suiza, Google exige una CMP certificada integrada con TCF. No sustituyas esa integración por un banner propio de Aceptar con una bandera en localStorage.
- Prepara la integración compatible con la CMP real elegida o existente, respetando su flujo documentado. No inventes APIs, IDs de mensajes, cadenas TCF ni estados de consentimiento. No confundas consentimiento rechazado con autorización para cualquier modalidad publicitaria.
- Si falta configuración externa de la CMP, deja la carga publicitaria deshabilitada de forma segura y documenta los pasos exactos pendientes en Privacidad y mensajes de AdSense. Completa mientras tanto el componente, configuración, tests y documentación local; no detengas todo el encargo por ese requisito externo.
- No cargues anuncios antes de las condiciones de consentimiento requeridas por la integración. Evita diseños circulares donde la CMP depende de un script que bloqueas hasta recibir consentimiento: consulta cómo se inicializa realmente la solución elegida.
- Revisa el texto de privacidad actual. La web afirma que favoritos e historial permanecen en el navegador; eso puede seguir siendo cierto, pero no debe sugerir que una futura versión con publicidad nunca contactará con terceros. Explica claramente la situación local deshabilitada y la publicidad cuando se active. No inventes identidad legal, contacto ni aprobación jurídica.

### ads.txt

- Comprueba si existe public/ads.txt. Si existe, conserva vendedores legítimos y evita duplicados.
- Consulta la documentación oficial y prepara la entrada correspondiente a este publisher directo. El campo publisher de ads.txt usa pub-2723602559746005, no ca-pub-2723602559746005. Verifica el formato completo con la fuente oficial antes de escribirlo.
- Sirve el archivo desde /ads.txt como texto plano y comprueba su contenido en local. No afirmes que Google lo ha detectado: eso solo se podrá verificar después de publicar.

## 5. Pruebas y entrega

- Usa Node compatible con .nvmrc y las dependencias del lockfile. No reinstales herramientas ya disponibles sin necesidad.
- Ejecuta validate, unitarias, build, check:dist y e2e. Conserva las regresiones de paginación y enlaces editoriales. Verifica qué servidor y compilación utilizan las e2e antes de arrancarlas; si debes detener el preview, identifica su proceso actual, no reutilices ciegamente el PID de un informe antiguo. Restáuralo al terminar.
- Añade pruebas de AdSense para: publisher exacto; atributos correctos; como máximo un cargador; ausencia de solicitudes reales en localhost, incluso con build de producción; exclusión de páginas y estados; activación habilitada con carga simulada; consentimiento sin falsificar; ads.txt correcto y sin duplicados. Intercepta recursos publicitarios antes de cualquier navegación de prueba que pudiera solicitarlos.
- No hagas clic en anuncios reales ni generes impresiones para probar la integración.
- Repite rendimiento con las imágenes actuales y publicidad local deshabilitada. Declara expresamente que esa medición NO acredita el rendimiento con anuncios reales. Revisa reserva de espacio y CLS si hay ubicaciones previstas. Mantén objetivos de LCP ≤ 2,5 s, CLS ≤ 0,1 y JS propio inicial ≤ 60 KB gzip; separa JS propio de terceros.
- Verifica sitemap, robots, RSS, ads.txt, 404, canonical, hreflang y assets. No pierdas las imágenes ni las mejoras anteriores al introducir publicidad.
- Deja la web disponible en http://127.0.0.1:4321, enlazada solo a loopback y sin ventanas auxiliares visibles. Entrega PID vigente y cómo detener exclusivamente ese proceso.
- Crea RESULTADO-REVISION-ADSENSE.md y actualiza SEO-IMPLEMENTATION.md con resultados comprobados, fallos corregidos, archivos afectados, capturas, estado real de imágenes, configuración publicitaria y dependencias externas.
- En la respuesta final separa: revisión aprobada/fallos pendientes; imágenes; AdSense integrado en código; anuncios reales deshabilitados en local; acciones de cuenta/CMP necesarias antes de activarlos; URL local. No digas “AdSense activo”, “sitio aprobado” o “listo para monetizar” si no se ha verificado.

## Fuentes oficiales de partida

- Ubicación del código: https://support.google.com/adsense/answer/9274516
- Conexión del sitio: https://support.google.com/adsense/answer/7584263
- Requisitos de consentimiento: https://support.google.com/adsense/answer/13554116
- Preguntas sobre mensajes europeos: https://support.google.com/adsense/answer/11546682

Completa todo el trabajo local autorizado. La publicación y activación en producción se decidirán después de nuestra revisión.
