# Writing a page the editor can edit

These are the conventions `tool/office.js` actually supports. Follow them and every word, number and box on the page can be selected, moved and edited, and Ctrl+S saves clean HTML.

## 1. Let the tool add the editor

- Write a normal HTML page with `<meta charset="utf-8">`. Run `python3 tool/office.py install` to add the editor; it goes right after `<meta charset>`.
- To use a component, write its empty tag and let `install` fill it: `<script data-oe-lib="charts"></script>` (charts, computed numbers) or `<script data-oe-lib="sheet"></script>` (spreadsheet).
- Leave `data-oe`, `data-oe-raw`, `data-oe-ce` and `data-oe-g` to the editor; it adds them itself.
- `page.html?oe=off` opens the page without the editor (useful for screenshots).

## 2. Choose the page type

The editor decides how clicks behave from the markup:

| Markup | Mode | Behaviour |
|---|---|---|
| `<section class="slide">` or `[data-page]` | slide / canvas | click selects, click again goes one level deeper, double-click edits text, drag to move |
| `<article class="doc">`, `[data-doc]`, `main.md`, `.markdown-body` | document | click text to type; blocks get a drag handle and a "+" button; `/` opens the block menu |
| `[data-page]` with `position: static` | long scrolling page | like a canvas, but "＋ 插入" adds items into the flow |
| anything else | free canvas | like slides |

- A page whose `.slide`s are not inside a document is a **deck**: thumbnails on the left, F5 to present, speaker notes. See [slides.md](slides.md).
- Put `data-oe-noshow` on `<html>` for pages that are not decks but contain `.slide` (turns off presenting and Ctrl+M).
- A scrolling page (landing page, one-pager, scrollytelling) → wrap the content in `<main data-page>` and keep it `position: static`. Everything stays draggable and inserted items land in the flow.
- Clicking on a canvas selects the outermost box under the pointer; each further click goes one level deeper (section → card → heading). Keep nesting shallow so content is easy to reach.

## 3. Put content in real elements

- Text goes in headings, paragraphs, lists and table cells. Numbers go in tables or plain text. Big styled numbers are still text: `<div class="kpi"><b>12,800</b><span>收入</span></div>`.
- Give every piece of text its own element. On a canvas, one text element per block: `<div><p>一句话</p><p>另一段</p></div>`, not `<div>一句话<p>另一段</p></div>`.
- Things that move together go in one wrapper. A wrapper without background, border or text is skipped when clicking, so give it an `id` (or `data-group`) when it should be selectable as a unit.
- Images: normal `<img>`; pasted or dropped images become data URLs (scaled to 1600px if over 400KB).

## 4. Draw with scripts, read numbers from the page

- Script-drawn things (charts, particles, diagrams) go into a container that is **empty in the source**. Mark everything the script creates with `data-oe-gen`; the editor never saves it.
- Read the numbers from the page (a table, a `data-*` attribute, a JSON `<script type="application/json">`) so that editing the page changes the drawing.
- Redraw on the editor's events — they are `CustomEvent`s that bubble, so listen on `document`:

| Event | Fires | Use it to |
|---|---|---|
| `oe:input` | every keystroke while editing text | live preview |
| `oe:change` | after any finished edit, undo/redo, theme change | redraw from the page |
| `oe:move` | every frame of drag / resize / rotate (on the element) | make shapes follow |
| `oe:remove` | before an element is deleted (on the element) | clean up timers |
| `oe:step` | a step during presenting, `detail: {step, page}` | play animations |
| `oe:present` | presenting starts / stops, `detail: {on}` | switch modes |

```html
<div id="chart"></div>
<script>
function draw() {
  var box = document.getElementById('chart');
  box.innerHTML = '';                       // clear, then read the numbers from the table and draw
  // ... box.appendChild(svg) with svg.setAttribute('data-oe-gen', '')
}
document.addEventListener('oe:change', draw); draw();
</script>
```

The bundled chart library already does all of this — prefer it: [charts.md](charts.md).

## 5. Clicks: give interactive parts back to the page

- By default a click selects instead of running the page's click handler, and links do not navigate (Ctrl/Cmd+click opens them).
- These keep working normally: `input, select, textarea, button, summary, label, option`, `[role=button]` and anything with `data-click`.
- `canvas` and anything inside `[data-oe-live]` are handed entirely to the page (pointer, keys except Ctrl+S/Z/Y). Use it for games, 3D scenes and widgets.
- Control state is saved: checked boxes, selected options, `details[open]`, input values.
- Decorative layers (glows, textures, vignettes, particle backgrounds) get `pointer-events: none` so they never block clicks on the content.

## 6. Connect boxes with lines

```html
<div class="flow" style="position:relative">
  <div id="a">…</div> <div id="b">…</div>
  <svg class="link" data-from="a" data-to="b" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible"></svg>
</div>
```

Put the boxes and the line in one container with `position: relative`, so the line's box covers the same area as the boxes.

The editor draws the line and redraws it as boxes move. `data-shape="curve|line|elbow"` (default curve), `data-arrow="none"` removes the arrowhead; the colour is `currentColor`.

## 7. Put colours and fonts in `:root`

Define them once at the top of the first `<style>` and use the variables everywhere. The theme panel lists every `--variable` in that first `:root{}` block (hex values get a colour picker) and saves edits.

```css
:root { --accent: #2563eb; --ink: #1d1d1f; --paper: #ffffff; --font: "PingFang SC", system-ui, sans-serif; }
h1 { color: var(--accent); font-family: var(--font); }
```

`--accent` is also offered in the colour palette and is the default fill of inserted shapes; `--chart-1`…`--chart-6` colour the charts.

## 8. Animate with `transform` or `opacity`

Dragging saves positions in the inline `translate` property (flow elements) or as `left`/`top` percentages (absolutely positioned elements); rotating saves `rotate`. Animate entrances and hovers with `transform` or `opacity` so the saved position always wins.

## 9. Offer ready-made blocks

In documents, `/` opens a block menu. Add your own blocks with templates; they are listed first:

```html
<template data-oe-block="提示框" data-desc="带底色的一块" data-group="这个报告的" data-keys="tip callout">
  <div data-callout style="background:#fff7d6;padding:12px 16px;border-radius:8px"><p>写要强调的内容</p></div>
</template>
```

`<div data-callout>` is a callout block: Enter on its last empty line leaves it.

## 10. Other markers

- `data-oe-quiet` — no hover outline (for page chrome such as a generated outline).
- `data-oe-off` — hidden, and skipped by find.
- `data-group` — a group (Ctrl+G makes one; it can be ungrouped).
