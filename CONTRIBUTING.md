# Contributing

## Develop locally

Use Node.js 22 or later and Chrome or Edge. Load `extension/` as an unpacked extension and reload its browser entry after changing the code. Refresh any open YouTube tabs after a runtime change.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the unit tests for settings, rendering, and storage. |
| `npm run preview` | Open the canvas at `http://127.0.0.1:8765` with local browser storage. |
| `npm run test:browser` | Exercise the canvas with the installed extension. |
| `npm run test:extension` | Exercise the installed extension against YouTube fixtures. |
| `npm run themes:check` | Validate the theme gallery files. |
| `npm run package` | Build the installable ZIP in `dist/`. |

The browser suites use Playwright and open a temporary Edge profile. Install Playwright with `npm install --no-save --package-lock=false playwright`. Set `CHROME_CHANNEL=chrome` to use Chrome instead. To test an extracted release, set `YTS_EXTENSION_ROOT` to the directory containing its manifest.

Start with [the architecture notes](docs/architecture.md) when changing code shared by the editor and the YouTube runtime. For an extension change, include the affected workflow and verification in the pull request.

## Submit a theme

Open a [theme submission](https://github.com/t0rqopii/Yt_Skins/issues/new?template=theme_submission.yml) and attach your export and a screenshot, or send a pull request.

1. In the extension, choose **Share theme → Download theme**.
2. Add the export as `themes/<slug>/<slug>.json`, using a lowercase, hyphenated slug. Keep the format, version, settings, and assets from the export. Add a top-level `meta` object with a display name, description, GitHub username, tags, and a date.

   ```json
   {
     "name": "Ocean Glass",
     "description": "Deep blue panels and mint title glow.",
     "author": "your-github-username",
     "tags": ["dark", "glass"],
     "added": "2026-12-10"
   }
   ```

3. Add a screenshot named `preview.png`, `preview.jpg`, `preview.webp`, or `preview.gif` in the same folder. Use imagery and fonts you can share. Keep the theme file under 5 MiB.
4. Run `npm run themes:check` and `npm run themes:gallery`, then include the generated gallery changes in your pull request.

## Release

1. Update the version in `package.json` and `extension/manifest.json`. Add a matching section in [CHANGELOG.md](CHANGELOG.md).
2. Run the tests and build the ZIP. Extract it and load the extracted folder once to verify the install path.
3. Push the commit and a matching tag such as `v8.3.0`. The Release workflow verifies the tag, builds the ZIP, and publishes it as the GitHub release asset.

Keep generated ZIPs in GitHub Releases and screenshots in `docs/screenshots/` or the associated theme folder.
