# Effects in YouTube Theme Studio

Use the **Theme canvas** to try effects on the Home feed and Watch page. Open the extension from a YouTube tab to work on the live page. In either editor, **Smart pick** opens the controls for a title, label, button, or surface. **Exact element** opens controls for the specific element you click. Use **Browse** to test hover effects, links, keyboard focus, and the custom cursor.

## Create and save a theme

### Start a clean draft

1. If you want to return to the look currently on the canvas, save it first. Choose **Save theme** for a draft, **Save as new** to keep a separate copy of a profile, or **Profiles → Update saved profile** to store edits in that profile.
2. Choose **New theme** in the canvas header. Select **Blank theme** for Studio's base colors and default layout, or choose a preset such as **Terminal** or **Rose**. Click **Start draft**. You can also preview presets in **Palette → Colorways → Theme presets** and choose **Start from preset**.
3. Check that **Active theme** shows a draft. A fresh draft starts with its own colors, surface fills, typography, and layout. Use **Undo** if you want to bring back the previous look and its profile selection.
4. Tune **Palette → Page** for base colors, **All tools → Surface finish** for the header and sidebar, and **Text styles** for title and label color or glow. Use **Layout** and **Visibility** for placement and hidden items. Preview both **Home feed** and **Watch page** before saving.
5. Choose **Save theme**, enter a profile name, and click **Save profile**. The profile appears under **Active theme** and becomes selected.

### Choose what to edit or save

| Goal | Control |
| --- | --- |
| Make a separate theme | **New theme → Start draft** |
| Start from coordinated colors and glow | **Palette → Colorways → Theme presets → Start from preset** |
| Change the base colors of the theme you're editing | **Palette → Colorways → Colors only → Recolor current theme** |
| Load a previously saved look | **Active theme** |
| Store the current draft in the library | **Save theme → Save profile** |
| Keep an edited profile as a separate look | **Save as new → Save profile** |
| Store the current edits in the selected profile | **Profiles → Update saved profile** |
| Share one complete look with another person | **Share theme → Download theme** |

Edits update the preview and open YouTube pages as you work. A saved profile is a snapshot. If you switch profiles before saving edits, use **Undo** to bring back the previous working look. In the live sidebar, open **Themes** to create or save a draft.

### Match a header or sidebar to the palette

**Colors only** applies the base colors for the page, panels, search, categories, and player. Independent surface fills and individual element styles have their own controls.

- **Header or sidebar fill.** Open **All tools → Surface finish** and select **Header** or **Sidebar**. Set **Color source** to **Own colors**, then choose **Follow palette** under **Fill**.
- **One sidebar label.** Smart pick the label. Choose **Reset style** in the label inspector to use its text group's color and font.
- **A row that's shifted or too wide.** Pick the sidebar row, open **Row → Geometry**, and clear the active movement or padding overrides. Check **Compact sidebar** as well as the expanded view.
- **A mixed look you already saved.** Load the profile to fix particular overrides with the controls above, then choose **Update saved profile**. For a clean rebuild, start a new draft and save it under a new name.

Filter colorways with **Dark** or **Light**. Select a swatch to preview it before applying. Use **Page**, **Titles**, **Search**, or **Categories** in Palette to tune individual colors.

The Wada collection includes Dusk, Terminal, Honey, Violet, Plum, Slate, Butter, Porcelain, Sea Glass, Lilac, Rose, and Parchment. The preview shows the reference combination number in **Colors**. Surface and ink tones are adapted for legibility. [A Dictionary of Color Combinations by Sanzo Wada](https://colors.elwyn.co/)

## Text, titles, and terminal glow

| What you want to style | Where to start |
| --- | --- |
| Video titles across Home, Watch, and related videos | Click a title or use **Text styles → Text group → Video titles**. |
| Sidebar labels, headings, channel names, descriptions, views, or dates | Choose the corresponding **Text group**. |
| One label, such as Subscriptions | Click the label, or find it in **Text styles → Individual label**. |
| A watch button | Use **Watch buttons**. Select **Label**, **Count**, **Icon**, or **Button** as available for that control. |
| A text container, row, or element | Choose **Text block**, **Row**, or **Element** from the selection, or open **Elements & text blocks**. |

**Text styles → Color → Text presets** includes Terminal glow, Dusk, Violet, Porcelain, Rose, and the existing Rainbow neon, Blue hour, Copper, Marquee, and Title reveal effects. A text preset changes the current target's paint. It can be edited immediately using the controls below it.

### Build a terminal look

1. Choose **Palette → Colorways → Theme presets → Terminal → Start from preset** for coordinated green phosphor on video titles, sidebar labels, and headings. To add the glow to your current theme, apply **Terminal glow** to each desired text target.
2. Open **Finish** and adjust **Glow radius**. Start around 3–5 px for titles and use a smaller radius for sidebar labels.
3. Choose **Type** to try a bundled monospace font. VT323 works for a compact terminal look. Space Mono has more regular letterforms for longer titles.
4. Open **Related** in the canvas or **Style → Recommendations** in the live panel. Choose **ASCII** and set **Character color** to a green that fits your palette. The text glow and thumbnail effect have separate controls.

### Build a custom text effect

1. In **Color**, choose **Solid** or **Gradient**. A gradient can be linear, radial, or conic. Add 2–8 stops, then choose each color, position, and opacity. Edit the angle for linear or conic fills.
2. In **Finish**, choose a glow radius, use a custom glow color or **Match glow to ink**, then open **Outline and shading** for a stroke or shadow. **Text opacity** fades the ink and its finish together.
3. In **Motion**, choose a movement and playback trigger. Use **Continuously** for a running effect, **While visible on screen** to limit it to visible text, or **On hover or focus** for interactive emphasis. Adjust **Cycle time** and, for flow and color cycling, **Direction**.
4. Check a long title and small metadata in the preview. **Reset group** or **Reset style** removes the selected text styling and type overrides. An individual label reset also restores its visibility.

| Motion | Result |
| --- | --- |
| Still | Holds the chosen fill and finish in place. |
| Continuous flow | Moves a repeating gradient through the letters. |
| Gradient sweep | Moves the gradient back and forth. |
| Marquee sheen | Passes a bright band through the fill. |
| Title reveal | Wipes on the text as the effect starts. |
| Color cycle | Steps the solid ink through the selected palette. |
| Breathe | Varies the text opacity. |

**Glow from thumbnail**, under title **Motion** or **Recommendations**, uses YouTube's hover tint or the loaded thumbnail to color a card title while you hover or focus the card. The runtime adjusts the ink for contrast. Switch it off if you want the title group's regular preset glow while hovering. The main watch title uses the title group's finish.

## Recommendations and thumbnail effects

Open **Related** in the canvas or **Style → Recommendations** in the live panel. In the canvas, use the **Watch page** preview for related videos and **Home feed** for feed thumbnails.

| Control | Behavior |
| --- | --- |
| Hide related videos | Hides the watch-page recommendations. Playlists and chat can stay in the side column when available. |
| Hide end-screen suggestions | Hides the suggestion overlays at the end of a video. |
| Pixelate | Resamples the thumbnail into visible square blocks. Try 20–28 columns for a coarser treatment. |
| ASCII | Converts thumbnail brightness to a grid of characters on a dark field. Choose a character color and try 32–48 columns for a more recognizable image. |
| Original | Restores thumbnail art. |
| Apply to | Choose **Related videos**, **Outside related videos**, or **All thumbnails**. |
| Detail | Sets the number of columns. Lower values make larger pixels or characters. |

The image treatments apply to loaded thumbnail photos in view. The player video and thumbnail badges keep their own appearance. ASCII displays the original thumbnail when its image pixels are unavailable, such as when the image host blocks access. **Performance → Low power** pauses these treatments and text motion. **Balanced** restores the saved choices. Text animation also follows your system's reduced-motion setting.

Use **Gradient map** to remap photo shadows, midtones, and highlights. Set the stops from darkest to lightest, and start at partial **Map strength** if you want detail from the original colors. The map can target thumbnail images, the uploaded backdrop, or both. When Pixelate and a thumbnail gradient map are both active, the blocks receive the map. ASCII uses its own character color.

The **Visibility** tool groups hide options for the watch page, feed, and navigation. For an individual element, click **Hide an element on the page**, then select it. Return to **Visibility** and choose **Restore** next to that element. For a selected label or icon, use **Show label** or **Show icon** in its inspector.

## Other effects and where to find them

| Tool | Controls |
| --- | --- |
| **Backdrop** | **Fill & media** selects a solid, gradient, shader, image, or video. **Effects** adjusts brightness, saturation, contrast, tint, vignette, texture, and blur. |
| **Shader** | Controls the shape, camera, three-color palette, distortion, and texture of the backdrop. Turn off motion for a fixed composition. |
| **Surface finish** | Styles the search bar, header, sidebar, menus, categories, or player controls with opacity, blur, and optional gradient drift. |
| **Sidebar icons** or a selected **Icon** | Changes a glyph, uploads artwork, adjusts color and glow, or cycles a palette. |
| **Elements & text blocks → Finish** | Adds shadows, glow, and other finishes to the selected element. Choose **Resting** or **On hover** first. |
| **Hover & button effects** | Adds an image or GIF beside a hovered thumbnail, or sets button and category glow. |
| **Brand & logo path** | Animates the logo or brand name, including Signal bounce and Studio reveal. |
| **Playback** | Adjusts player glow, progress color, radius, and blending. |
| **Custom CSS** | Adds stylesheet rules through the editor. Check both the canvas and live page if your selectors depend on YouTube's markup. |

## Save and reuse an effect

1. Select a text target and build the effect. Open **Reusable effects**, enter a name, and choose **Save**.
2. Open another text, icon, backdrop, surface, or element inspector. Choose the saved effect and select **Apply**. Text can carry the fill, outline, shading, glow, and motion. Other targets use the colors and motion their controls support.
3. To send a recipe, choose **Reusable effects → Open effect library → Export**. The recipient uses **Import effect** in the same library and applies it to a target.

For a text effect, you can also open **Color → Import or export colors → Export effect**. To import there, choose **Open file**, or paste 2–8 hex colors such as `#051230, #f48067, #ffd3b8` and choose **Apply palette**. A hex list provides the colors. A Theme Studio effect JSON also carries the text finish and playback settings.

## Share the whole theme

1. Open **Share theme** from the canvas toolbar or from **Themes** in the live panel. Enter a name and click **Download theme**. Post or send the resulting `.yts-theme.json` file. It includes the active theme's settings, thumbnail and text effects, uploaded fonts and artwork, and referenced image or video backdrop. Use fonts and artwork you have permission to share.
2. The recipient opens **Share theme → Import theme** in Theme Studio and picks the file. It becomes their active theme immediately. **Undo** brings back their previous active theme. To keep the imported look for later, choose **Save as new** in the canvas header.

Use **Back up your library** to transfer the active theme and saved profiles together. Effect recipes are shared through the effect library. Use **Export code** for a standalone integration. Combine the generated CSS and JavaScript there for text effects, thumbnail effects, gradient maps, or shaders.
