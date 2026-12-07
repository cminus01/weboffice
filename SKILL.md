---
name: web-office
description: Build web pages that people can edit in the browser like Office documents — slides, docs, long reports, spreadsheets, Markdown pages, or any custom HTML. Use whenever the user asks for a deck, report, document, dashboard, one-pager or "a page I can edit", or wants an existing HTML file made editable. The result is a single self-contained HTML file; open it, click to select, drag, double-click to edit text, Ctrl+S saves back to the file.
license: MIT
---

# Web Office

You write the page; `tool/office.py` adds the editor into it. The output is one HTML file that runs in any browser with no server and no dependencies.

All paths below are relative to this skill's folder (the folder containing this file).

## Workflow

1. **Pick a starting point.**
   - The request fits a template → copy it from `tool/templates/`, replace every `{{title}}`, then replace the example content with yours:
     `ppt.html` slides · `word.html` document · `report.html` long report with outline · `excel.html` spreadsheet · `markdown.html` README-style page.
     Keep the template's `<head>`, `<style>`, `<script>` tags, `<template data-oe-page>` / `<template data-oe-block>` blocks and `data-oe-lib` tags; replace only the visible example slides / sections.
   - Anything else (landing page, poster, scrollytelling, custom layout) → write the HTML from scratch. Templates are optional.
   - For ideas, `examples/` has finished pages (`examples/templates/` = the templates already filled in, `examples/cases/` = custom pages such as scrollytelling, 3D and particle pages). Read them for patterns; start new work from `tool/templates/`.
   - The user gave you an existing HTML file → keep it as it is and go to step 3.
2. **Write the page following [references/authoring.md](references/authoring.md).** Those rules are exactly what the editor supports; a page that follows them can be edited everywhere. Read the matching extra file when you use that feature:
   - slides, steps, presenting, notes → [references/slides.md](references/slides.md)
   - charts bound to tables, computed numbers → [references/charts.md](references/charts.md)
   - spreadsheets → [references/sheet.md](references/sheet.md)
3. **Add the editor:**
   ```bash
   python3 tool/office.py install page.html             # installs in place
   python3 tool/office.py install src.html out.html     # or writes a new file
   ```
   Installing in place is fine: the source stays readable and editable, and running it again replaces the old editor with the current one. Re-run it after every change to the source.
4. **Check it.** Open the file in a browser (headless is fine) and confirm:
   - no console errors, and `window.__oe` exists (the editor loaded);
   - double-clicking a piece of text lets you type into it;
   - clicking selects the outermost box under the pointer and each further click goes one level deeper — check that a card or heading can be reached and dragged;
   - `window.__oe.api.serialize()` returns the HTML that Ctrl+S would save: your test edits appear in it, and script-drawn charts or particles do not.
   Open with `?oe=off` for screenshots without the editor. Fix the source and reinstall if anything fails.
5. **Hand it over.** Give the absolute path and tell the user: open it in Chrome or Edge, edit on the page, press Ctrl+S (the first save asks where to save — pick the same file). Other browsers download the edited copy.

## Editing a page a person has already edited

- Edit the HTML source directly; it is clean HTML plus the person's edits.
- When the page lives under the home server (`files/…`), first read the end of `files/.history/<path with / replaced by __>/改动.diff`. It lists what people changed in each save, so you keep their edits and follow their wording.

## Optional: the home page

For many pages, or to keep history: `python3 server.py 4180`, then open `http://127.0.0.1:4180/`. Put pages under `files/` (folders are real folders). Details and the save protocol: [references/server.md](references/server.md).
