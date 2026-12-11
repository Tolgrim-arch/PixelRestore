<div align="center">

<a href="https://tolgrim-arch.github.io/PixelRestore/"><img src="assets/pixelrestore-banner.gif" alt="PixelRestore animated banner showing a moving original versus restored pixel-art comparison" width="100%" /></a>

# PixelRestore

### Bring clarity back to every pixel.

**An open-source pixel-art restoration studio for your browser.**<br />
Recover pixel structure, refine palettes, compare results and prepare sprites for export.

[![Open PixelRestore](https://img.shields.io/badge/OPEN_THE_STUDIO-78BBD3?style=for-the-badge&logo=googlechrome&logoColor=101418)](https://tolgrim-arch.github.io/PixelRestore/)
[![MIT License](https://img.shields.io/badge/LICENSE-MIT-24292f?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/BUILT_WITH-TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Restore · Refine · Compare · Export**

**Language / Idioma:** [English](README.md) · [Español](README.es.md)<br /><br />[Features](#a-focused-studio-for-pixel-art) · [Workflow](#from-import-to-export) · [Run locally](#run-locally) · [Report an issue](https://github.com/Tolgrim-arch/PixelRestore/issues)

</div>

<br />

<p align="center">
  <img src="assets/screenshots/pixelrestore-comparison.png" alt="PixelRestore showing the original image on the left and restored pixel art on the right, with an adjustable A/B divider and JPEG recovery controls." width="100%" />
  <br />
  <sub><b>See the difference, pixel by pixel.</b> Original and restored artwork share one canvas. Interface shown in Spanish; English is also available.</sub>
</p>

---

## A focused studio for pixel art

PixelRestore is a browser-based **pixel-art restoration tool and sprite editor** for artists and game developers working with blurred, rescaled or compression-damaged images. Its desktop-style workspace brings image analysis, restoration controls, palette tools and export options into one place.

| Restore structure | Refine the details | Prepare your assets |
| :--- | :--- | :--- |
| Choose conservative, balanced or aggressive restoration profiles. | Inspect original and restored images with A/B comparison and 1:1 viewing. | Work with spritesheets and export packed sprites with atlas metadata. |
| Use dedicated bilinear recovery and JPEG artifact cleanup controls. | Adjust palettes, color reduction and dithering, including Bayer patterns. | Export images, palettes and project data for your workflow. |
| Analyze pixel structure and compression artifacts before tuning the result. | Navigate with zoom, a miniature preview and editing history. | Switch between restoration, editing, spritesheet and export workspaces. |

> **Made for deliberate restoration.** Results depend on the source image and settings. Use the original/restored comparison to judge edges, color clusters and detail before exporting.

## From import to export

| Step | Your workflow |
| :--- | :--- |
| **01 — Import** | Open an image or explore one of the included sample assets. |
| **02 — Restore** | Select a restoration profile and adjust the controls for your source. |
| **03 — Refine** | Inspect at 1:1, compare with the original and fine-tune colors or individual pixels. |
| **04 — Export** | Save the restored image, prepare a spritesheet or export a palette for further work. |

<p align="center">
  <img src="assets/screenshots/pixelrestore-interface.png" alt="PixelRestore desktop-style interface with a pixel-art canvas, editing controls and restoration panels." width="100%" />
  <br />
  <sub><b>A workspace built around the canvas.</b> Keep restoration, inspection and editing controls close to the artwork.</sub>
</p>


### Tune the dithering

<p align="center">
  <img src="assets/screenshots/pixelrestore-dithering.png" alt="PixelRestore palette workspace showing Bayer 2×2 dithering controls, strength and density settings beside an A/B pixel-art comparison." width="100%" />
  <br />
  <sub><b>Shape the texture with dithering.</b> Choose a Bayer pattern and tune its strength and density while comparing the result against the original.</sub>
</p>

### Export pixel art at your chosen scale

<p align="center">
  <img src="assets/screenshots/pixelrestore-export.png" alt="PixelRestore export dialog previewing a pixel-art image at 4× nearest-neighbor scale with WebP format and transparency controls." width="100%" />
  <br />
  <sub><b>Preview every export before saving.</b> Choose a pixel-perfect nearest-neighbor scale, image format and transparency options.</sub>
</p>
## Tools at a glance

| Area | Capabilities |
| :--- | :--- |
| **Restoration** | Automatic restoration, bilinear recovery, JPEG cleanup and palette preservation profiles. |
| **Inspection** | Image diagnostics, original/restored comparison, zoom, navigator and 1:1 viewing. |
| **Color** | Palette analysis and reduction, dithering controls and palette import/export. |
| **Asset output** | PNG/WebP image output, spritesheet packing and JSON atlas metadata. |
| **Palette output** | GPL, HEX, JSON and PNG palettes. |
| **Workspace** | Dockable panels, multiple workspace layouts, document history and project serialization. |
| **Languages** | English and Spanish interface. |
| **Stack** | React · TypeScript · Vite · Tailwind CSS. |

## Run locally

You can [open the hosted studio](https://tolgrim-arch.github.io/PixelRestore/) without installing the development tools.

For local development, install a Node.js version supported by Vite 6 and npm, then run:

```bash
git clone https://github.com/Tolgrim-arch/PixelRestore.git
cd PixelRestore
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

### Build and preview

```bash
npm run build
npm run preview
```

The build runs TypeScript checks and generates production files in `dist/`. The preview command serves that build locally.

<details>
<summary><b>Explore the project structure</b></summary>

```text
components/   UI panels, controls and editor surfaces
engine/       Pixel analysis, restoration, editing and export logic
documents/    Document state and project data models
docking/      Workspace and panel layout state
i18n/         English and Spanish translations
platform/     Browser/platform adapters
services/     Persistence, naming and view-mode services
styles/       Shared visual tokens
assets/       Sample assets and interface screenshots
```

</details>

## Feedback and contributions

Found a restoration issue or have an idea for the studio? [Open an issue](https://github.com/Tolgrim-arch/PixelRestore/issues) with the steps to reproduce it, your settings and a sample image you have permission to share. For code contributions, describe the change and check that `npm run build` passes.

## License

PixelRestore is released under the **[MIT License](LICENSE)**. Third-party software retains its respective licenses; see [Third-Party Notices](THIRD_PARTY_NOTICES.md). Artwork shown in screenshots belongs to its respective rights holders.

---

<p align="center">
  <b>Give every pixel its place.</b><br />
  <a href="https://tolgrim-arch.github.io/PixelRestore/">Open PixelRestore →</a>
</p>
