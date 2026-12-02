---
{
  "title": "Problemas de carga habituales y cómo resolverlos",
  "description": "Qué hacer si un juego de navegador no arranca, se queda cargando, no suena o no reconoce el mando: WebGPU, WebGL, almacenamiento y permisos.",
  "reviewedAt": "2026-12-02",
  "order": 3,
  "games": ["g002", "g006", "g009", "g082"],
  "sources": [
    { "url": "https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API", "title": "WebGPU API — MDN", "accessed": "2026-12-02" },
    { "url": "https://caniuse.com/webgpu", "title": "WebGPU — Can I use", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/141", "title": "Firefox 141 release notes for developers — MDN", "accessed": "2026-12-02" },
    { "url": "https://www.firefox.com/en-US/firefox/141.0/releasenotes/", "title": "Firefox 141.0 release notes — Mozilla", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/147", "title": "Firefox 147 release notes for developers — MDN", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/161", "title": "Firefox 161 release notes for developers — MDN", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API", "title": "WebGL: 2D and 3D graphics for the web — MDN", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API", "title": "Using the Gamepad API — MDN", "accessed": "2026-12-02" },
    { "url": "https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria", "title": "Storage quotas and eviction criteria — MDN", "accessed": "2026-12-02" },
    { "url": "https://developer.chrome.com/blog/autoplay", "title": "Autoplay policy in Chrome — Chrome for Developers", "accessed": "2026-12-02" }
  ]
}
---

Los juegos se ejecutan en las webs de los proveedores, no en XYZ Games. Cada proveedor usa una tecnología distinta, así que estas pautas son generales. Si un paso no funciona, prueba otra versión del mismo juego desde «Ver versiones».

## El juego no arranca o avisa de que el navegador no es compatible

**Comprueba si necesita WebGPU.** Varias recompilaciones del catálogo, como las de [Resident Evil 4](/es/juego/resident-evil-4/), [Gran Turismo 4](/es/juego/gran-turismo-4/) y una de las versiones de [Need for Speed: Most Wanted](/es/juego/need-for-speed-most-wanted-2005/), dibujan con WebGPU. MDN la marca como API de «disponibilidad limitada» y solo funciona en páginas seguras (HTTPS). El soporte depende del navegador, de su versión y del sistema operativo. Esto es lo que dicen las fuentes oficiales consultadas el 2 de diciembre de 2026:

- **Chrome y Edge** de escritorio: activado desde la versión 113.
- **Firefox**: según las notas de versión de Mozilla, WebGPU está activado **en Windows desde Firefox 141** (salvo en *service workers*) y **en Mac con procesador Apple Silicon desde Firefox 147**. Las notas de Firefox 141 a 161 (la versión estable actual, del 24 de noviembre de 2026) no lo anuncian para Linux, Android ni Mac con procesador Intel; eso no prueba que no funcione, solo que Mozilla no lo ha anunciado. La tabla de caniuse marca todas las versiones de Firefox, de escritorio y Android, como «desactivado por defecto» sin distinguir sistema operativo, lo que contradice esas notas. Damos prioridad a las de Mozilla.
- **Safari**: soporte **parcial** desde la versión 26, según caniuse.

Tres capas distintas deciden si un juego arranca, y cumplir una no garantiza las otras:

1. **El navegador implementa WebGPU** en tu sistema (la lista anterior).
2. **Tu equipo lo permite**: tarjeta gráfica y controladores compatibles, sin bloqueos de la empresa o del centro educativo.
3. **El proveedor del juego funciona con ese navegador.** Algunos proveedores solo prueban o recomiendan Chrome y Edge. Uno de los de *Most Wanted* afirma que «Firefox todavía no trae WebGPU activado por defecto». Es una advertencia suya que no distingue sistema operativo y puede estar desactualizada: no es una limitación general de Firefox. Tampoco hemos comprobado que esos juegos funcionen en Firefox.

Si un juego falla en tu navegador, prueba uno de los que recomienda el proveedor antes de descartar la versión.

**Comprueba WebGL.** Otros juegos, como [Minecraft Classic](/es/juego/minecraft-classic/), usan WebGL. MDN explica que todos los navegadores modernos lo admiten, pero que **el hardware del dispositivo también debe soportarlo**. En equipos con la aceleración por hardware desactivada, con controladores antiguos o en algunos entornos gestionados (ordenadores de empresa o de centros educativos), puede no estar disponible. Revisa la opción de aceleración por hardware en la configuración del navegador.

## Se queda cargando

- **Primera carga grande.** Algunos destinos descargan muchos datos la primera vez. Por ejemplo, web.nfsmwo.com indica unos 2 GB y recomienda usar wifi. Espera antes de recargar: si recargas, la descarga puede empezar de cero.
- **Memoria.** Un proveedor de *Most Wanted* pide 4 GB de RAM libre. Cierra pestañas y aplicaciones si el equipo va justo.
- **Extensiones.** Los bloqueadores de contenido pueden interferir con scripts o descargas del proveedor. Si sospechas de uno, prueba en una ventana sin extensiones.

## No hay sonido

Los navegadores limitan la reproducción automática de sonido. Según la política de Chrome, el sonido automático se permite cuando el usuario ya ha interactuado con el sitio (un clic o un toque), entre otros casos. Haz clic dentro del juego: el proveedor de una de las versiones de *Most Wanted* lo indica expresamente.

## El mando no responde

Según MDN, si el mando ya estaba conectado al cargar la página, el navegador lo comunica a la página **cuando pulsas un botón o mueves un stick**. En Firefox, además, solo se expone si interactúas con el mando mientras la página está visible. Conecta el mando, haz clic en el juego y pulsa un botón. Las recompilaciones de PS2 del catálogo lo indican así: «haz clic dentro de la imagen del juego y pulsa cualquier botón».

## He perdido la partida

Las partidas se guardan en el almacenamiento del navegador del proveedor o en su cuenta. Según MDN, si el dispositivo se queda sin espacio, el navegador puede borrar los datos de los sitios, y en navegación privada se suelen borrar al cerrar la sesión. Si el proveedor permite exportar la partida (por ejemplo, en formato .ps2), haz copias. Y no borres los datos del sitio si quieres conservar el progreso.

## Si nada funciona

Vuelve a la ficha del juego y prueba otro destino. Si ninguno funciona, revisa la fecha de la «Última comprobación técnica»: un destino puede haber cambiado desde entonces. XYZ Games no controla esas webs, pero los destinos retirados se marcan en la siguiente revisión.
