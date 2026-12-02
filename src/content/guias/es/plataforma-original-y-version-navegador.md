---
{
  "title": "Plataforma original y versión de navegador: en qué se diferencian",
  "description": "Por qué un juego «de PS2» puede abrirse como edición de PSP, PC o Xbox 360 en el navegador, y cómo lo indica el catálogo.",
  "reviewedAt": "2026-12-02",
  "order": 2,
  "games": ["g006", "g032", "g003", "g001", "g081"],
  "sources": [
    { "url": "https://es.wikipedia.org/wiki/Resident_Evil_4", "title": "Resident Evil 4 — Wikipedia en español", "accessed": "2026-12-02" },
    { "url": "https://residentevil4.gamingretro.online/", "title": "Resident Evil 4 Online — gamingretro.online", "accessed": "2026-12-02" },
    { "url": "https://github.com/th0mk/nfsu2-web", "title": "th0mk/nfsu2-web — GitHub", "accessed": "2026-12-02" },
    { "url": "https://play.tetris.com/", "title": "Play the Official Tetris Game — play.tetris.com", "accessed": "2026-12-02" }
  ]
}
---

Cada tarjeta muestra dos datos que parecen iguales y no lo son:

- **Salió en**: la plataforma en la que se publicó el juego (PS2, PC, PS3 u otras). Es la que usa el filtro «Plataforma».
- **Versión web**: la edición que se ejecuta realmente al pulsar «Abrir juego», cuando el proveedor la documenta.

## Por qué no coinciden

Un juego publicado en varias consolas puede llegar al navegador a partir de cualquiera de sus ediciones. En el catálogo hay cuatro casos:

1. **Recompilación de la edición original.** Algunos proyectos traducen el ejecutable de PS2 a WebAssembly y dibujan los gráficos con WebGPU. Es el caso de [Resident Evil 4](/es/juego/resident-evil-4/) en gamingretro, que el proveedor identifica como «versión europea con español» de PS2.
2. **Otra edición del mismo juego.** Varios títulos de la plataforma PS2 se abren con su edición de **PSP**. Por ejemplo, el destino de [FIFA 10](/es/juego/fifa-10/) está documentado como PSP. La tarjeta lo indica como «Versión web: PSP», con la modalidad «Adaptación».
3. **Versión de PC con añadidos.** [Need for Speed: Underground 2](/es/juego/need-for-speed-underground-2/) salió en PS2, pero su destino principal ejecuta el código de la versión de PC, con conducción libre online.
4. **Modos que no existían en la consola.** El destino SA-MP de [GTA San Andreas](/es/juego/grand-theft-auto-san-andreas/) es multijugador, basado en la versión de PC, no la campaña de PS2.

Además, un juego puede tener como plataforma original una consola distinta de la que figura en el catálogo. *Resident Evil 4* salió primero en GameCube (enero de 2005) y después en PS2. El catálogo lo agrupa en PS2 porque la edición que se ejecuta en el navegador es esa.

## Cómo lo indica el catálogo

- **Modalidad**: Original (la edición de la plataforma original), Adaptación (otra edición), Multijugador, Demo o «sin especificar».
- **Versión web**: la plataforma de la edición que se ejecuta, si se conoce.
- La página [Juegos de PS2 con versiones web](/es/plataforma/ps2/) reúne los juegos que **salieron en PS2**. No promete que todas las versiones sean emulación de PS2.

## Ediciones oficiales y proyectos de terceros

Casi todos los destinos del catálogo son proyectos de terceros, sin relación con los editores originales. Las excepciones son [Tetris](/es/juego/tetris/) y [Minecraft Classic](/es/juego/minecraft-classic/), que se ejecutan en dominios de sus titulares. Esto influye en la estabilidad: un proyecto de fans puede desaparecer o cambiar de dominio. Por eso el catálogo guarda la fuente de cada enlace y marca los destinos retirados en lugar de borrarlos.
