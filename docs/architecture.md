# Architecture

The canvas and live side panel edit the same local theme. Both preview and YouTube render it through the shared schema and CSS compiler.

| Location | Responsibility |
| --- | --- |
| [`extension/canvas.html`](../extension/canvas.html) | Entry point for the canvas and the side panel. A query parameter selects the live panel. |
| [`extension/editor/`](../extension/editor/) | Inspector tools, picker routing, uploads, profile management, undo history, and the sandboxed preview. |
| [`extension/shared/`](../extension/shared/) | Validation, legacy migration, YouTube selectors, text targets, CSS generation, and effects used in both contexts. |
| [`extension/runtime/`](../extension/runtime/) | Manifest V3 service worker, YouTube content scripts, and the live picker connection. |
| [`extension/fonts/`](../extension/fonts/), [`extension/artwork/`](../extension/artwork/), [`extension/icons/`](../extension/icons/) | Assets bundled with the extension. |
| [`tests/`](../tests/) and [`scripts/`](../scripts/) | Verification, the local preview server, release packaging, and gallery maintenance. |

## A setting from editor to page

1. The editor passes a change through [`schema.js`](../extension/shared/schema.js). The schema validates settings and migrates older profiles.
2. [`editor-state.js`](../extension/editor/editor-state.js) groups continuous input into undo steps and serializes storage writes. Starting a new theme creates a separate draft from defaults or preset settings.
3. [`theme.js`](../extension/shared/theme.js) generates CSS for the persistent preview iframe and the YouTube page. The browser runtime listens to local storage updates.
4. Page-scoped renderers handle features such as shaders, thumbnail effects, title glow, and fonts. The live picker connects to the active YouTube tab through an extension port.

## Selection and overrides

[`element-targets.js`](../extension/shared/element-targets.js) identifies watch actions, text groups, and directly selected elements. A sidebar item can expose separate label, icon, and row controls. Known targets have stable identities. An exact element rule follows its DOM path and may need to be picked again if YouTube changes the markup. Keep selectors in [`selectors.js`](../extension/shared/selectors.js).

Base palette colors feed linked surfaces and shared text roles. Independently styled surfaces and per-element rules have their own paint. Text paint and typography are separate, so a label can inherit group ink while supplying its own font. The user stylesheet is appended last.

## Storage and sharing

Settings and saved profiles live in extension local storage. Uploaded background media is keyed by ID in IndexedDB. The service worker supplies an asset to the YouTube content script, with a chunked fallback for browsers that cannot send Blobs directly. Feed snapshots are limited to rendered video metadata and stay in the preview session.

A theme export contains one settings snapshot and its referenced assets. A backup also contains the profile library. Downloads are built from the current manifest and the extension folder. The repository also contains the community theme gallery and an older Enhancer for YouTube example in [`asuka/`](../asuka/).
