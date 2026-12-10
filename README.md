<div align="center">
  <img src="extension/icons/icon-128.png" width="64" height="64" alt="">
  <h1>YouTube Theme Studio</h1>
  <p>Make and share YouTube themes, with a live side panel and a canvas for previewing your edits.</p>

  <p>
    <a href="https://github.com/t0rqopii/Yt_Skins/stargazers"><img src="https://img.shields.io/github/stars/t0rqopii/Yt_Skins?style=flat-square&logo=github&label=Stars&labelColor=1e2534&color=f3b889" alt="GitHub stars"></a>
    <a href="https://github.com/t0rqopii/Yt_Skins/releases/latest"><img src="https://img.shields.io/github/v/release/t0rqopii/Yt_Skins?style=flat-square&label=Release&labelColor=1e2534&color=b6ccff" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/t0rqopii/Yt_Skins?style=flat-square&label=License&labelColor=1e2534&color=cce796" alt="GPL-3.0 license"></a>
  </p>

  <p>
    <strong><a href="https://github.com/t0rqopii/Yt_Skins/releases/latest">Download for Chrome or Edge</a></strong>
    &nbsp;·&nbsp; <a href="themes/">Browse themes</a>
    &nbsp;·&nbsp; <a href="docs/effects.md">Editing guide</a>
  </p>
</div>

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

## Theme gallery

<table>
  <tr>
    <td width="50%"><a href="themes/midnight-tide/"><img src="themes/midnight-tide/preview.png" alt="Midnight Tide with deep teal panels and a dark backdrop"></a></td>
    <td width="50%"><a href="themes/paper-light/"><img src="themes/paper-light/preview.png" alt="Paper with a warm light backdrop and terracotta accents"></a></td>
  </tr>
  <tr>
    <td><a href="themes/midnight-tide/"><strong>Midnight Tide</strong></a></td>
    <td><a href="themes/paper-light/"><strong>Paper</strong></a></td>
  </tr>
</table>

[Browse the gallery](themes/) · [Submit a theme](https://github.com/t0rqopii/Yt_Skins/issues/new?template=theme_submission.yml)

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
