# ecu-highlight

Highlight in several colors inside Obsidian, each color with a meaning: important, question,
idea, source, to do, definition, or whatever you set. Pick a color from a small menu over the
selection, see every highlight of a note or of the whole vault in a side panel, and collect them
into a summary note.

[![Release](https://img.shields.io/github/v/release/erencanucarr/ecu-highlight?label=release)](https://github.com/erencanucarr/ecu-highlight/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![Desktop and mobile](https://img.shields.io/badge/platform-desktop%20%7C%20mobile-lightgrey)

![A note with highlights in six colours and the highlights panel in the right sidebar](docs/hero.png)

## Features

### Colors that mean something

Six colors come ready: **Important**, **Question**, **Idea**, **Source**, **To do** and
**Definition**. Rename them, change their color, reorder them, add your own or remove the ones you
don't use. Colors are taken from your theme, so they look right in light and dark mode and change
with the theme; a custom color can be any hex value.

### Highlight the way you like

- **Floating menu**: select text in the editor and a row of colors appears above it. One click
  highlights, another click on a different color changes it. The eraser removes it. It can be
  turned off.
- **Right-click**: **Highlight** with a submenu of colors, plus **Change highlight color** and
  **Remove highlight** when the cursor is on one.
- **Commands and hotkeys**: one command per color, so `Ctrl+1` can be Important and `Ctrl+2`
  Question. With nothing selected, the command highlights the word under the cursor, or recolors
  the highlight the cursor is in.

Highlighting text that is already highlighted replaces the old highlight instead of nesting a
second one inside it. A selection over several lines highlights each line on its own, after its
heading, list, task or quote marker, so lists and headings keep working. Code blocks, tables and
block IDs are left alone, and a link or inline code that is only partly selected is highlighted
whole.

### Every highlight in one place

![The highlights panel in the right sidebar, grouped by color](docs/panel.png)

The panel in the right sidebar lists the highlights of the note you are in, grouped by color.
Click one to jump to it. Filter by color with the chips at the top, or type to search. Switch to
**Vault** to see the highlights of every note; the list follows as you edit.

### A summary note

**Collect highlights into a note** writes a note with every highlight grouped by color, each with
a link back to the heading it sits under. Run it for the current note or for the whole vault, or
from the button in the panel. Running it again updates the same note.

### And also

- Works with notes highlighted by **Highlightr**: `<mark style="background: …">` and its CSS
  class mode are listed, grouped by their color, and can be recolored or removed.
- Plain `==text==` highlights are listed too, and can be recolored into a colored highlight.
- Colors show while you edit the raw markup, not only in Live Preview and Reading view.
- English and Turkish interface.

## Install

1. From the [latest release](https://github.com/erencanucarr/ecu-highlight/releases/latest),
   download `main.js`, `manifest.json` and `styles.css` into
   `<your vault>/.obsidian/plugins/ecu-highlight/`.
2. In Obsidian, open **Settings > Community plugins**, turn off Restricted mode if needed, and
   enable **ecu-highlight**.
3. Select some text and pick a color, or click the highlighter icon in the ribbon to open the
   panel.

## Commands

| Command | |
| --- | --- |
| Highlight: *color* | One for each color. Highlights the selection, the word under the cursor, or recolors the highlight the cursor is in. |
| Highlight with… | Choose the color from a list. |
| Change highlight color | Moves the highlight under the cursor to the next color. |
| Remove highlight | Removes the highlights under the cursor or in the selection and keeps the text. |
| Open highlights panel | Opens the panel in the right sidebar. |
| Collect highlights of this note into a note | |
| Collect highlights of the whole vault into a note | |

None has a hotkey by default; assign one under **Settings > Hotkeys**. A color added later gets
its command right away; a renamed color shows its new name in the command list after Obsidian is
reloaded.

## Settings

| Setting | Default | |
| --- | --- | --- |
| Language | Auto | Follows Obsidian's language, or English or Turkish. |
| Floating color menu | On | The row of colors over selected text. |
| Markup | Class | **Class** follows the theme and your color settings. **Class with inline color** also writes the color into the note, see below. |
| Opacity | 0.4 | How strong the colors are. |
| List plain highlights | On | Include `==text==` and `<mark>` without a color in the panel and the summary. |
| Summary folder | Vault root | Where the summary notes are written. |
| Colors | Six colors | Name, color, order. Add and delete. |

## The markdown it writes

A highlight is a `<mark>` element with a class named after the color:

```html
The meeting is on <mark class="ecu-hl-important">Friday at 10</mark>.
```

Why this and not something else:

- **It shows without the plugin.** `<mark>` is the HTML element for highlighted text. Obsidian
  shows it as a highlight in Live Preview and Reading view, and so do GitHub, most Markdown
  editors and every browser. Without the plugin you lose the color, not the highlight.
- **It follows the theme.** The note says what the highlight *means* (`important`), not which
  exact color it was painted with. The color comes from the plugin's styles, built from your
  theme's palette, so the same note looks right in light and dark mode, in any theme, and changes
  everywhere at once when you change a color in the settings.
- **Formatting inside keeps working.** Bold, italics, links and inline code inside a `<mark>` are
  rendered as usual.
- **It's not `==text==`.** Obsidian's own highlight has a single color and no room for more
  information.

The class name of each color is shown under it in the settings, and stays the same when you
rename the color, so renaming never touches your notes.

With **Markup: Class with inline color**, the color is written into the note too:

```html
<mark class="ecu-hl-important" style="background: rgba(var(--color-yellow-rgb), 0.4);">Friday at 10</mark>
```

This keeps the color where the plugin isn't installed, in Obsidian on another device for
example, at the price of a longer line, and changing the color later in the settings no longer
changes highlights already written. Custom hex colors are written as plain `rgba()` values.

The plugin also reads:

| Markup | From |
| --- | --- |
| `<mark style="background: #FFB86CA6;">` | Highlightr, inline style mode |
| `<mark class="hltr-orange">` | Highlightr, CSS class mode |
| `==text==` and `<mark>` | Obsidian and plain HTML |

These are listed in the panel and the summary, and **Remove highlight** and **Change highlight
color** work on them. Changing the color of one turns it into the markup above. Nothing is
converted unless you ask.

Highlights inside code blocks, inline code, math blocks, comments and front matter are ignored.

## Disclosures

The plugin only reads and writes notes through Obsidian's vault API.

- It changes a note only when you highlight, recolor or remove a highlight, and when you run
  **Collect highlights**, which writes the summary note (and replaces it the next time, recognized
  by `ecu-highlight: summary` in its front matter; any other note with the same name is left
  alone and a new name is chosen).
- The colors of your settings are applied with a stylesheet the plugin builds from them; the
  plugin's other styles are in `styles.css`.
- No network requests, no telemetry, no clipboard access.

## Platforms

Desktop (Linux, macOS, Windows) and mobile (Android, iOS). On a phone or tablet the floating menu
sits under the selection, out of the way of the system's own selection menu.

## Development

```sh
npm install
npm run build
npm test
```

`src/marks.js` finds, applies and removes highlight markup and is covered by the tests;
`src/main.js` is the Obsidian part: commands, menus, the panel and the settings.

## License

[MIT](LICENSE)
