<div align="center">

<a href="https://tolgrim-arch.github.io/PixelRestore/"><img src="assets/pixelrestore-banner.gif" alt="Banner animado de PixelRestore con comparación móvil entre imagen original y pixel art restaurado" width="100%" /></a>

<br />

<img src="assets/PixelRestore-logo-128x128.png" alt="Logo de PixelRestore" width="128" height="128" />

# PixelRestore

### Del pixel art de IA a un sprite con cuadrícula uniforme.

**Repara pixel art generado por IA o reescalado, directamente en tu navegador.**<br />
Reconstruye una cuadrícula coherente, mejora imágenes borrosas, ajusta paletas y exporta sprites nítidos.

[![Abrir PixelRestore](https://img.shields.io/badge/ABRIR_EL_ESTUDIO-78BBD3?style=for-the-badge&logo=googlechrome&logoColor=101418)](https://tolgrim-arch.github.io/PixelRestore/)
[![Uso personal](https://img.shields.io/badge/LICENCIA-SOLO_USO_PERSONAL-24292f?style=for-the-badge)](LICENSE)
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

## Repara pixel art de IA o de internet

Las IA suelen crear imágenes que parecen pixel art, pero no respetan una cuadrícula de píxeles coherente. Además, las imágenes descargadas de Pinterest y otros sitios pueden estar ampliadas, interpoladas o borrosas. PixelRestore es un **estudio de reparación de pixel art** que te ayuda a encontrar una resolución lógica más limpia, reconstruir píxeles nítidos, ajustar colores y exportar el resultado.

| Recupera la estructura | Ajusta los detalles | Prepara tus recursos |
| :--- | :--- | :--- |
| Reconstruye una cuadrícula coherente en imágenes generadas por IA o reescaladas. | Compara el original y la reparación con vistas A/B y 1:1. | Exporta PNG/WebP nítidos con escalado de vecino más cercano. |
| Reduce desenfoque, interpolación y artefactos JPEG mientras ajustas la resolución lógica. | Ajusta paletas y aplica dithering, incluidos Bayer 2×2, 4×4 y 8×8. | Guarda ajustes con paleta y tipo de dithering para volver a aplicarlos con un clic. |
| Inspecciona la estructura probable de píxeles y ajusta el resultado, en vez de confiar en una ampliación automática. | Edita píxeles, gestiona paletas y revisa cambios en el historial. | Prepara spritesheets y exporta metadatos de atlas. |

> **Limpieza práctica, no ampliación mágica.** El resultado depende de la imagen original y de los ajustes. Compara a escala 1:1, afina la cuadrícula lógica y la paleta, y exporta con vecino más cercano para evitar añadir desenfoque.

### Mira la reparación en movimiento

La comparación muestra una imagen original de mayor resolución y el sprite restaurado mientras PixelRestore reconstruye su cuadrícula, contorno y dithering. El divisor se desplaza continuamente entre ambas versiones.

<p align="center">
  <img src="assets/pixelrestore-cat-comparison.gif" alt="Comparación animada entre una imagen de gato de mayor resolución y su sprite restaurado con contorno y dithering." width="512" />
</p>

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

### Reutiliza una paleta y su tramado

Si al reducir la paleta aparecen franjas en un degradado, prueba **Bayer 2×2** en **Paletas → Dithering**. Alterna dos tonos en una trama regular para simular colores intermedios. Compara a escala 1:1 con Bayer 4×4 y 8×8, o prueba Floyd–Steinberg y Atkinson para obtener una textura menos regular.

1. Abre **Mis ajustes predeterminados**, escribe un nombre y pulsa **Guardar** o Intro.
2. Abre otro sprite y pulsa **Aplicar** junto al ajuste. Se recuperan la paleta y el modo de dithering. El tamaño del patrón, la intensidad y la densidad mantienen sus valores actuales.
3. Edita el nombre y pulsa Intro para cambiarlo o usa **Borrar** para eliminar el ajuste. Los ajustes se guardan en este navegador y se pierden si borras los datos del sitio.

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
| **Ajustes predeterminados** | Guarda, renombra, borra y reaplica localmente combinaciones con nombre de paleta y tipo de dithering. No se guarda el tamaño del patrón. |
| **Espacio de trabajo** | Paneles acoplables, varios diseños, historial, proyectos y proporción configurable (diseño libre predeterminado). |
| **Idiomas de la interfaz** | Español e inglés. |
| **Tecnologías** | React · TypeScript · Vite · Tailwind CSS. |

## Tamaño del editor

Por defecto, el editor ocupa toda la ventana. En **Preferencias → General** (Ctrl + ,), activa **Limitar el tamaño del editor** y elige una proporción como 16:9 o 4:3, o una resolución de 1280 × 720, 1280 × 960, 1600 × 900, 1920 × 1080 o 2560 × 1440. Si falta espacio, el editor se reduce proporcionalmente. La resolución del sprite y la exportación se ajustan por separado.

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

## Comentarios

## Colaboradores

Esta versión se preparó en colaboración con Codex y Claude.

¿Encontraste un problema con la reparación o tienes una idea para mejorar el estudio? [Abre un issue](https://github.com/Tolgrim-arch/PixelRestore/issues) e incluye los pasos para reproducirlo, los ajustes usados y una imagen de ejemplo que tengas permiso para compartir.

## Licencia

PixelRestore se puede usar gratis para fines personales y no comerciales. **No se permite el uso comercial, la redistribución, la sublicencia ni la modificación** sin permiso previo por escrito. Esta es una licencia restrictiva personalizada, no una licencia de código abierto. Consulta los términos completos en [LICENSE](LICENSE). Los componentes de terceros conservan sus respectivas licencias; revisa los [avisos de terceros](THIRD_PARTY_NOTICES.md). Las ilustraciones de las capturas pertenecen a sus respectivos titulares.

---

<p align="center">
  <b>Repara la cuadrícula. Recupera el píxel.</b><br />
  <a href="https://tolgrim-arch.github.io/PixelRestore/">Abrir PixelRestore →</a>
</p>
