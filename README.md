<h1 align="center">Web Office</h1>

<p align="center">
  <b>Use web pages like Office documents: open, edit in place, Ctrl+S saves back to the file.</b><br>
  Plain web pages, slides, docs, long reports, spreadsheets and Markdown — each one is a single self-contained HTML file.
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Runs in any browser" src="https://img.shields.io/badge/runs_in-any_browser-orange.svg">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-none-brightgreen.svg">
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="docs/images/demo.gif" alt="Open a plain web page and edit text and colors right away; or start from a slide template" width="900">
</p>

<p align="center">
  <a href="https://cminus01.github.io/weboffice/docs/demo.mp4">▶ Watch the full demo (1 min)</a> · <a href="https://cminus01.github.io/weboffice/examples/cases/quickstart.html">✎ Try editing a page online</a>
</p>

<p align="center">
  Or make any HTML file editable in one command: <code>python3 tool/office.py install page.html editable.html</code>
</p>

## Install

Web Office is a skill. Once installed, your agent follows it whenever it builds a web page, and every page it makes is editable the moment you open it.

Paste this to your agent (Claude Code, Codex, …):

```text
Install https://github.com/cminus01/weboffice as a skill named web-office.
```

Then just ask, for example:

- "Make an editable slide deck for our Q3 business review."
- "Turn these notes into a long report page."
- "Make this HTML file editable."

<details>
<summary>Install by hand</summary>

Claude Code (all projects):

```bash
git clone https://github.com/cminus01/weboffice ~/.claude/skills/web-office
```

Other agents: download the repo into the agent's skills folder and have it read `SKILL.md`.
</details>

## Why

LLMs are great at writing web pages — a deck, a report or a dashboard takes minutes. But once it is generated, fixing one word, moving one box or changing one color means either asking the model to rewrite it or digging through the HTML yourself. Web Office makes those pages **editable right in the browser**.

- **Lightweight** — the editor lives inside the HTML file as plain JavaScript. No framework, no rendering engine, no database, no network access.
- **Send it, and it is still editable** — share the HTML file; the recipient double-clicks it and edits in the browser. In Chrome / Edge, the first Ctrl+S asks where to save (pick the original file to overwrite it) and later saves go straight there; other browsers download the edited copy.
- **Just a browser** — nothing to install, no sign-up, no login. Works on desktop and mobile, with a bilingual English / Chinese UI (auto-detected from `<html lang>` and browser language, with a manual switcher).
- **Works with any HTML** — pages written by a model, by hand, or saved from the web become editable once the editor is added. No need to rewrite them.
- **Saves clean HTML** — content drawn at runtime by the page's own scripts is never written back, so a model can keep working on the same file next time.

## How it works

When a page opens, the editor reads the page's original source and keeps a clean copy of it. Every edit you make on screen — text, dragging, colors, table rows — is applied to that copy as well. Ctrl+S saves the copy, not whatever the browser is currently rendering. Animations, charts and other things generated at runtime therefore never leak into the file: what you save is the original HTML plus your edits.

**Where Ctrl+S saves:**

- **Online demo / static site**: never sends your HTML back to the site — writes to a local file you pick (Chrome / Edge) or downloads a copy.
- **Double-clicked local `.html`**: writes to the file you choose (Chrome / Edge; pick the original file to overwrite it) or downloads an edited copy — reopen the saved file to keep editing.
- **Local home server (`server.py`)**: saves directly back to `files/` and keeps version history + diffs.

## Three layers

<p align="center"><img src="docs/images/architecture.png" alt="Three layers: editor (required), templates & components (optional), management (optional)" width="900"></p>

- **Editor layer only**: a single HTML file that can be edited, saved and shared.
- **+ Templates & components**: start from ready-made templates; charts are bound to tables; `/` inserts blocks defined by the template.
- **+ Management layer**: one home page for all pages, with history and a diff of every save.

## Two ways to use it

**With a template** — click **New** on the home page and pick slides, doc, report, spreadsheet, Markdown or a blank canvas. Layout and charts are already there; just edit.

**Without a template** — let a model write any page from scratch, or take an existing page, and add the editor:

```bash
python3 tool/office.py install generated.html editable.html
```

The product page below is not from a template. It is an ordinary web page, opened in the browser after adding the editor:

<p align="center"><img src="docs/images/plain.png" alt="A plain web page: edited title, recolored button and cards" width="900"></p>

## Templates and examples

Each one below is a single HTML file with the editor already inside. **Click to open it and edit right in your browser** — click to select, drag, double-click to edit text, and Ctrl+S saves a copy to your computer.

### Templates

<table>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/slides.html"><img src="docs/images/examples/slides.jpg" width="280" alt="Slides"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/slides.html">Slides</a></b><br>Decks and pitches: present mode, step-by-step builds, drag bars to change numbers</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/doc.html"><img src="docs/images/examples/doc.jpg" width="280" alt="Doc"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/doc.html">Doc</a></b><br>Reports, proposals, weekly notes; tables drive charts</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/report.html"><img src="docs/images/examples/report.jpg" width="280" alt="Report"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/report.html">Report</a></b><br>Long reports: outline, key numbers, foldable tables, print to PDF</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/spreadsheet.html"><img src="docs/images/examples/spreadsheet.jpg" width="280" alt="Spreadsheet"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/spreadsheet.html">Spreadsheet</a></b><br>Formulas, multiple sheets, sort & filter, Excel copy-paste</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/markdown.html"><img src="docs/images/examples/markdown.jpg" width="280" alt="Markdown"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/markdown.html">Markdown</a></b><br>Like a GitHub README: headings, lists, code, tables</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/blank.html"><img src="docs/images/examples/blank.jpg" width="280" alt="Blank canvas"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/blank.html">Blank canvas</a></b><br>An empty page where everything can be dragged anywhere</td></tr>
</table>

### Examples

<table>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/thread.html"><img src="docs/images/examples/thread.jpg" width="280" alt="Claude · One Thread"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/thread.html">Claude · One Thread</a></b><br>A single line runs through the page and follows your scroll; drag things and it routes around them</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/tech-doc.html"><img src="docs/images/examples/tech-doc.jpg" width="280" alt="Web Office · Design Doc"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/tech-doc.html">Web Office · Design Doc</a></b><br>The design doc of this project — and the page itself is editable</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/intro.html"><img src="docs/images/examples/intro.jpg" width="280" alt="Web Office · Viewing Is Editing"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/intro.html">Web Office · Viewing Is Editing</a></b><br>Intro: a beautiful web page you can edit like a PPT</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/hello-claude.html"><img src="docs/images/examples/hello-claude.jpg" width="280" alt="Hello, I'm Claude"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/hello-claude.html">Hello, I'm Claude</a></b><br>Ten thousand particles reshape as you scroll</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/this-year.html"><img src="docs/images/examples/this-year.jpg" width="280" alt="This Year"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/this-year.html">This Year</a></b><br>Particles form a yearly trend, then split by region; edit the table and they move</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/live.html"><img src="docs/images/examples/live.jpg" width="280" alt="A Report That Draws Itself"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/live.html">A Report That Draws Itself</a></b><br>Charts drawn by the page itself — interactive, and bound to editable tables</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/paper.html"><img src="docs/images/examples/paper.jpg" width="280" alt="One Page, One Line"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/paper.html">One Page, One Line</a></b><br>Starts from a classic slide; change a number and the line follows</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/alive.html"><img src="docs/images/examples/alive.jpg" width="280" alt="The Page Comes Alive"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/alive.html">The Page Comes Alive</a></b><br>A 3D camera flies through the page; every card is still editable</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/paper-plane.html"><img src="docs/images/examples/paper-plane.jpg" width="280" alt="Paper Planes"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/paper-plane.html">Paper Planes</a></b><br>Sea, sun and flying pages; edit a number and the tower grows</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/transformer.html"><img src="docs/images/examples/transformer.jpg" width="280" alt="Transformer: Attention Is All You Need"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/transformer.html">Transformer: Attention Is All You Need</a></b><br>A visual guide to the Transformer architecture</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/plain-page.html"><img src="docs/images/examples/plain-page.jpg" width="280" alt="Lumen Lamp"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/plain-page.html">Lumen Lamp</a></b><br>A plain web page — not from a template — made editable</td></tr>
</table>

## Features

### One home for all your pages

Folders, search, recently edited, templates and a recycle bin. Rename, duplicate, drag into folders, or import pages from elsewhere.

<p align="center"><img src="docs/images/home.png" alt="Home" width="900"></p>

### Slides: select, drag, edit

Click to select, hold to drag with snapping guides, drag corners to resize, double-click to edit text. The toolbar handles font size, weight, color and alignment. Thumbnails on the left, F5 to present, a presenter view and step-by-step builds.

<p align="center"><img src="docs/images/slides.png" alt="Editing slides" width="900"></p>

### Docs and reports: tables, charts, outline

Markdown shortcuts work while typing (`## `, `- `, `> `, `**bold**`). Tables support adding/removing rows and columns, merging cells and fill colors. Charts are bound to tables — edit a number and the chart updates. The outline on the left follows your headings.

<p align="center"><img src="docs/images/table.png" alt="Filling a table row with color" width="900"></p>

### Spreadsheets: formulas, multiple sheets, Excel copy-paste

`=SUM`, `=AVERAGE`, `=COUNTIF` and more, plus sorting, filters, conditional formatting, frozen header row and export to Excel.

<p align="center"><img src="docs/images/excel.png" alt="Spreadsheet" width="900"></p>

### History: what changed in each save

Every save keeps the previous copy (up to 30 per page). Open **History** to see what each save changed — additions in green, deletions in red — view the page as it was, or restore it from the home page. If two people edit the same page, the second one to save is warned first.

<p align="center"><img src="docs/images/history.png" alt="History panel" width="900"></p>

Also: undo/redo, find and replace, themes (colors and fonts), and inserting text boxes, shapes, images and tables.

## Using it without an agent

**Single file** (no server):

```bash
git clone https://github.com/cminus01/weboffice.git
cd weboffice
python3 tool/office.py install your-page.html editable.html
# open editable.html in a browser, edit, press Ctrl+S
```

**With the home page** (manage all pages, keep history) — Python 3 only, no dependencies:

```bash
python3 server.py 4180
```

Open <http://127.0.0.1:4180/> and click **New** to start from a template. The server only listens on localhost and validates request origin (scheme, host, port) + `X-OE: 1` on all `POST` requests to prevent local CSRF; to reach it from other machines, put a reverse proxy with authentication in front and start the server with `OE_TRUST_PROXY=1` (or set `OE_ALLOWED_ORIGINS`).

> **Trust boundary:** imported and saved pages keep their own scripts and open in a same-origin iframe on the home page. **Only import or open HTML files you trust** in the local home server.

If you are upgrading an existing `files/` folder from an earlier version, run `python3 tool/office.py upgrade files` and reopen open pages so they embed the latest editor (pages restored from Trash or version history are upgraded automatically).

<details>
<summary>Page thumbnails on the home page (optional)</summary>

Thumbnails are taken with a headless browser. Without it everything still works; you just see placeholders.

```bash
npm install playwright-core   # and install chromium
export CHROME_PATH=/path/to/chrome   # only if chromium is not where playwright expects it
```
</details>

## Working with models

Each save appends the diff between the old and new version to `files/.history/<page>/改动.diff`, so a model can read it before editing and know what a human changed.

## Project layout

| Path | What it is |
|---|---|
| `SKILL.md` | Skill entry point: the workflow your agent follows |
| `references/` | Authoring rules — exactly what the editor supports (plus slides, charts, spreadsheets, server) |
| `tool/office.js` | Editor layer: the editor added to every page |
| `tool/office.py` | Adds or upgrades the editor in a page |
| `tool/templates/` | Templates |
| `tool/lib/` | Components: charts `charts.js`, spreadsheets `sheet.js` |
| `server.py` | Management layer backend: listing, saving, history, recycle bin, thumbnails |
| `home.html` | Home page |
| `examples/` | Templates and examples with the editor already inside — open them in a browser |
| `files/` | Your pages (created on first run, not tracked by git) |

## Acknowledgments

Several editor interactions in `tool/office.js` are inspired by great open-source projects:

- **[Excalidraw](https://github.com/excalidraw/excalidraw)** (MIT License) — snapping alignment and equal-spacing guides
- **[Milkdown](https://github.com/Milkdown/milkdown)** (MIT License, Copyright (c) 2020-present Mirone) — table row/column drag handles and edge `+` controls
- **[BlockNote](https://github.com/TypeCellOS/BlockNote)** — `/` slash menu and block insertion flow

## License

[MIT](LICENSE)
