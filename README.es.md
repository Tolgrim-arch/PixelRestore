<div align="center">

<a href="https://tolgrim-arch.github.io/PixelRestore/"><img src="assets/pixelrestore-banner.gif" alt="Banner animado de PixelRestore con comparación móvil entre imagen original y pixel art restaurado" width="100%" /></a>

# PixelRestore

### Devuelve claridad a cada píxel.

**Un estudio de restauración de pixel art de código abierto, directamente en tu navegador.**<br />
Recupera la estructura de los píxeles, ajusta paletas, compara resultados y prepara sprites para exportar.

[![Abrir PixelRestore](https://img.shields.io/badge/ABRIR_EL_ESTUDIO-78BBD3?style=for-the-badge&logo=googlechrome&logoColor=101418)](https://tolgrim-arch.github.io/PixelRestore/)
[![Licencia MIT](https://img.shields.io/badge/LICENCIA-MIT-24292f?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/HECHO_CON-TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Restaura · Ajusta · Compara · Exporta**

[Funciones](#un-estudio-diseñado-para-pixel-art) · [Flujo de trabajo](#de-la-importación-a-la-exportación) · [Ejecución local](#ejecución-local) · [Reportar un problema](https://github.com/Tolgrim-arch/PixelRestore/issues)

**Idioma / Language:** [Español](README.es.md) · [English](README.md)

</div>

<br />

<p align="center">
  <img src="assets/screenshots/pixelrestore-comparison.png" alt="PixelRestore muestra la imagen original a la izquierda y el pixel art restaurado a la derecha, con un divisor A/B ajustable y controles de recuperación JPEG." width="100%" />
  <br />
  <sub><b>Compara cada píxel.</b> La imagen original y la restaurada comparten un mismo lienzo con divisor ajustable. Interfaz en español; también disponible en inglés.</sub>
</p>

---

## Un estudio diseñado para pixel art

PixelRestore es una **herramienta de restauración de pixel art y edición de sprites** que funciona en el navegador. Está pensada para artistas y desarrolladores de videojuegos que trabajan con imágenes borrosas, reescaladas o dañadas por compresión. Su espacio de trabajo reúne análisis de imagen, controles de restauración, herramientas de paleta y opciones de exportación.

| Recupera la estructura | Ajusta los detalles | Prepara tus recursos |
| :--- | :--- | :--- |
| Elige perfiles de restauración conservadores, equilibrados o agresivos. | Inspecciona el original y el resultado con la comparación A/B y la vista 1:1. | Organiza spritesheets y exporta sprites junto con metadatos de atlas. |
| Usa controles especializados de recuperación bilineal y limpieza de artefactos JPEG. | Ajusta paletas, reducción de colores y tramado, incluidos los patrones Bayer. | Exporta imágenes, paletas y datos de proyecto para tu flujo de trabajo. |
| Analiza la estructura de los píxeles y los artefactos de compresión antes de ajustar el resultado. | Navega con zoom, vista en miniatura e historial de edición. | Cambia entre los espacios de restauración, edición, spritesheet y exportación. |

> **Restauración con control.** El resultado depende de la imagen original y de los ajustes. Usa la comparación del original con el resultado para revisar los bordes, los grupos de color y los detalles antes de exportar.

## De la importación a la exportación

| Paso | Tu flujo de trabajo |
| :--- | :--- |
| **01 — Importa** | Abre una imagen o prueba uno de los recursos de ejemplo incluidos. |
| **02 — Restaura** | Selecciona un perfil y ajusta los controles según tu imagen. |
| **03 — Perfecciona** | Inspecciona la imagen a escala 1:1, compárala con el original y afina los colores o cada píxel. |
| **04 — Exporta** | Guarda la imagen restaurada, prepara un spritesheet o exporta una paleta. |

<p align="center">
  <img src="assets/screenshots/pixelrestore-interface.png" alt="Interfaz de escritorio de PixelRestore con un lienzo de pixel art, herramientas de edición y paneles de restauración." width="100%" />
  <br />
  <sub><b>Un espacio de trabajo organizado alrededor del lienzo.</b> Ten a mano los controles de restauración, inspección y edición.</sub>
</p>


### Ajusta el tramado

<p align="center">
  <img src="assets/screenshots/pixelrestore-dithering.png" alt="Espacio de paletas de PixelRestore con controles de tramado Bayer 2×2, intensidad y densidad junto a una comparación A/B de pixel art." width="100%" />
  <br />
  <sub><b>Define la textura con tramado.</b> Elige un patrón Bayer y ajusta su intensidad y densidad mientras comparas el resultado con el original.</sub>
</p>

### Exporta pixel art a la escala que elijas

<p align="center">
  <img src="assets/screenshots/pixelrestore-export.png" alt="Diálogo de exportación de PixelRestore con una vista previa de pixel art a escala 4× por vecino más cercano, formato WebP y controles de transparencia." width="100%" />
  <br />
  <sub><b>Revisa cada exportación antes de guardarla.</b> Elige una escala de vecino más cercano que conserve los píxeles, el formato de imagen y las opciones de transparencia.</sub>
</p>
## Herramientas de un vistazo

| Área | Funciones |
| :--- | :--- |
| **Restauración** | Restauración automática, recuperación bilineal, limpieza JPEG y perfiles de preservación de paleta. |
| **Inspección** | Diagnóstico de imagen, comparación original/restaurada, zoom, navegador y vista 1:1. |
| **Color** | Análisis y reducción de paletas, controles de tramado e importación y exportación de paletas. |
| **Exportación de recursos** | Imágenes PNG/WebP, empaquetado de spritesheets y metadatos de atlas JSON. |
| **Exportación de paletas** | Formatos GPL, HEX, JSON y PNG. |
| **Espacio de trabajo** | Paneles acoplables, varios diseños, historial de documentos y serialización de proyectos. |
| **Idiomas de la interfaz** | Español e inglés. |
| **Tecnologías** | React · TypeScript · Vite · Tailwind CSS. |

## Ejecución local

[Abre el estudio en el navegador](https://tolgrim-arch.github.io/PixelRestore/) sin instalar herramientas de desarrollo.

Para desarrollar en local, instala Node.js en una versión compatible con Vite 6 y npm; luego ejecuta:

```bash
git clone https://github.com/Tolgrim-arch/PixelRestore.git
cd PixelRestore
npm install
npm run dev
```

Abre la dirección local que indique Vite, normalmente `http://localhost:5173`.

### Crear y previsualizar la versión de producción

```bash
npm run build
npm run preview
```

La compilación ejecuta las comprobaciones de TypeScript y genera los archivos de producción en `dist/`. El comando de previsualización sirve esa compilación en local.

<details>
<summary><b>Explora la estructura del proyecto</b></summary>

```text
components/   Paneles, controles y superficies del editor
engine/       Análisis de píxeles, restauración, edición y exportación
documents/    Estado de documentos y modelos de datos de proyecto
docking/      Espacio de trabajo y disposición de paneles
i18n/         Traducciones al inglés y al español
platform/     Adaptadores de plataforma y navegador
services/     Persistencia, nombres y servicios de visualización
styles/       Estilos y tokens visuales compartidos
assets/       Recursos de ejemplo y capturas de pantalla
```

</details>

## Comentarios y contribuciones

¿Encontraste un problema con la restauración o tienes una idea para mejorar el estudio? [Abre un issue](https://github.com/Tolgrim-arch/PixelRestore/issues) e incluye los pasos para reproducirlo, los ajustes usados y una imagen de ejemplo que tengas permiso para compartir. Para contribuir con código, describe el cambio y comprueba que `npm run build` finalice correctamente.

## Licencia

PixelRestore se distribuye bajo la **[licencia MIT](LICENSE)**. Los componentes de terceros conservan sus respectivas licencias; consulta los [avisos de terceros](THIRD_PARTY_NOTICES.md). Las ilustraciones que aparecen en las capturas pertenecen a sus respectivos titulares.

---

<p align="center">
  <b>Dale a cada píxel el lugar que merece.</b><br />
  <a href="https://tolgrim-arch.github.io/PixelRestore/">Abrir PixelRestore →</a>
</p>
