<div align="center">

<a href="https://tolgrim-arch.github.io/PixelRestore/"><img src="assets/pixelrestore-banner.gif" alt="PixelRestore animated banner showing a moving original versus restored pixel-art comparison" width="100%" /></a>

<br />

<img src="assets/PixelRestore-logo-128x128.png" alt="PixelRestore logo" width="128" height="128" />

# PixelRestore

### Turn AI pixel art into clean, grid-aligned sprites.

**Repair AI-generated and rescaled pixel art in your browser.**<br />
Rebuild inconsistent pixel grids, sharpen blurry artwork, refine palettes and export clean sprites.

[![Open PixelRestore](https://img.shields.io/badge/OPEN_THE_STUDIO-78BBD3?style=for-the-badge&logo=googlechrome&logoColor=101418)](https://tolgrim-arch.github.io/PixelRestore/)
[![Personal use](https://img.shields.io/badge/LICENSE-PERSONAL_USE_ONLY-24292f?style=for-the-badge)](LICENSE)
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

## Repair pixel art from AI or the web

Image generators often produce artwork that looks like pixel art but does not follow a consistent pixel grid. Images downloaded from Pinterest and other sites may also be enlarged, resampled or blurred. PixelRestore is a browser-based **pixel-art repair studio** that helps you find a cleaner logical resolution, reconstruct crisp pixel structure, refine colors and export a pixel-perfect result.

| Restore structure | Refine the details | Prepare your assets |
| :--- | :--- | :--- |
| Reconstruct a consistent pixel grid from AI-generated or rescaled images. | Compare the source and repair using A/B and 1:1 views. | Export sharp PNG/WebP images with nearest-neighbor scaling. |
| Reduce blur, interpolation and JPEG artifacts while tuning logical dimensions. | Refine color palettes and apply dithering, including Bayer 2×2, 4×4 and 8×8. | Save named palette-and-dithering presets for one-click reuse. |
| Inspect likely pixel structure and adjust the result instead of trusting a blind upscale. | Edit pixels, manage palettes and review each change in history. | Prepare spritesheets and export atlas metadata. |

> **Designed for practical cleanup, not magic upscaling.** Results depend on the source image and settings. Compare at 1:1, tune the logical grid and palette, then export with nearest-neighbor scaling to avoid adding blur.

### See the repair in motion

The comparison below shows a higher-resolution source image and the restored sprite as PixelRestore rebuilds its grid, outline and dithering. The divider sweeps continuously between both versions.

<p align="center">
  <img src="assets/pixelrestore-cat-comparison.gif" alt="Animated comparison showing a higher-resolution cat image and its restored pixel-art sprite with an outline and dithering." width="512" />
</p>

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

### Reuse a palette and its dithering

If reducing the palette creates bands in a gradient, try **Bayer 2×2** under **Palettes → Dithering**. It alternates tones in a regular pattern to suggest intermediate colors. Compare Bayer 4×4 and 8×8 at 1:1, or try Floyd–Steinberg and Atkinson for a less regular texture.

1. Open **My presets**, enter a name and click **Save** or press Enter.
2. Open another sprite and click **Apply** beside the preset. This restores the palette and dithering mode while keeping the current pattern size, strength and density.
3. Edit the name and press Enter to rename it, or click **Delete** to remove it. Presets live in this browser and disappear if you clear site data.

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
| **Presets** | Save, rename, delete and reapply named palette + dithering-mode combinations locally. Dither pattern size is intentionally not stored. |
| **Workspace** | Dockable panels, multiple workspace layouts, document history, project serialization and configurable aspect ratio (free layout by default). |
| **Languages** | English and Spanish interface. |
| **Stack** | React · TypeScript · Vite · Tailwind CSS. |

## Editor size

The editor fills the window by default. In **Preferences → General** (Ctrl + ,), enable **Limit editor size** and choose an aspect ratio such as 16:9 or 4:3, or a resolution of 1280 × 720, 1280 × 960, 1600 × 900, 1920 × 1080 or 2560 × 1440. The editor scales down to fit smaller windows. Sprite and export dimensions remain independent.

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

## Feedback

## Contributors

This release was prepared collaboratively with Codex and Claude.

Found a repair issue or have an idea for the studio? [Open an issue](https://github.com/Tolgrim-arch/PixelRestore/issues) with the steps to reproduce it, your settings and a sample image you have permission to share.

## License

PixelRestore is free to use for personal, non-commercial purposes. **Commercial use, redistribution, sublicensing and modification are not permitted** without prior written permission. This is a custom restrictive license, not an open-source license. See [LICENSE](LICENSE) for the full terms. Third-party software retains its respective licenses; see [Third-Party Notices](THIRD_PARTY_NOTICES.md). Artwork shown in screenshots belongs to its respective rights holders.

---

<p align="center">
  <b>Repair the grid. Restore the pixel.</b><br />
  <a href="https://tolgrim-arch.github.io/PixelRestore/">Open PixelRestore →</a>
</p>
