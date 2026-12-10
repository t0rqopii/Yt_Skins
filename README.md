# YouTube Theme Studio

Edit YouTube’s colors, typography, and layout from a live side panel or a standalone canvas. Save a few looks and switch between them whenever you want.

**[Download for Chrome or Edge](https://github.com/t0rqopii/Yt_Skins/releases/latest)** · [Theme gallery](themes/) · [Editing guide](docs/effects.md)

![Theme Studio canvas showing the Dusk preset, its YouTube preview, and the palette controls](docs/screenshots/theme-canvas.png)

## What you can do

- **Style a specific part of YouTube.** Use Smart pick on a title, sidebar label, icon, or watch button to open the controls for that part.
- **Build a look from scratch or start with a preset.** Change the palette, type and surfaces, then add an image, a muted video, or a shader as the backdrop.
- **Tune the feed and watch page.** Hide Shorts, comments, or recommendations, change the layout, or turn thumbnail images into pixels or ASCII.
- **Save and share themes.** Switch between saved profiles from the canvas header. Send one theme as a `.yts-theme.json` file with its fonts, artwork, and effects.

<details>
<summary>See thumbnail effects on the watch page</summary>

![Watch-page preview with Terminal title glow, an ASCII recommendation thumbnail, and effect controls](docs/screenshots/watch-effects.png)

</details>

## Install

1. Download and extract the extension ZIP from the [latest release](https://github.com/t0rqopii/Yt_Skins/releases/latest).
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`.
4. Open or refresh YouTube, then click the extension icon. **Open canvas** opens the standalone editor from the side panel.

To update, extract the new release into the same unpacked folder, reload the existing extension entry, then refresh YouTube. Keeping the same extension entry preserves access to your saved profiles.

## Make your first theme

1. In the canvas, choose **New theme** and start from a blank draft or a preset.
2. Edit the draft and choose **Save theme**. Switch between saved looks with **Active theme**.
3. To share the result, choose **Share theme → Download theme**. The recipient chooses **Import theme** from the same menu.

The [editing guide](docs/effects.md#create-and-save-a-theme) covers saving a copy, updating an existing profile, and matching a custom header or sidebar to the palette. Theme settings and uploaded files are stored in the browser.

## Project

Load [`extension/`](extension/) directly while developing. It contains the Manifest V3 entry points, separate [editor](extension/editor/), [runtime](extension/runtime/), and [shared](extension/shared/) modules, and the bundled assets. [Contributing](CONTRIBUTING.md) covers the test and release commands. See the [architecture notes](docs/architecture.md) and [changelog](CHANGELOG.md) for more detail.

[GPL-3.0](LICENSE). Independent of YouTube and Google.
