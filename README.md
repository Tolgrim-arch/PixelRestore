# PixelRestore

<p align="center">
  <strong>Browser-based pixel-art restoration studio</strong><br />
  Restore, refine, compare and export pixel art with a focused desktop-style workflow.
</p>

<p align="center">
  <a href="https://tolgrim-arch.github.io/PixelRestore/"><strong>▶ Open PixelRestore on GitHub Pages</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Tolgrim-arch/PixelRestore">View source on GitHub</a>
</p>

![PixelRestore interface preview](assets/screenshots/pixelrestore-interface.png)

## What is PixelRestore?

PixelRestore is a web application for restoring and preparing pixel-art assets. It provides a studio-style interface for working with images, palettes, dithering, diagnostics, spritesheets and export workflows.

The interface includes:

- A non-destructive original/restored comparison view.
- Pixel-perfect editing tools with zoom and navigator controls.
- Palette analysis and reduction controls.
- Dithering configuration, including Bayer patterns.
- Restoration, editing, spritesheet and export workspaces.
- English and Spanish localization.

## Run locally

Requirements: Node.js 18 or newer and npm.

```bash
npm install
npm run dev
```

Then open the local URL shown by Vite, normally `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The production files are generated in `dist/`.

## Project structure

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

## License and notices

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party attribution information.
