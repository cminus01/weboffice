# Slides

Start from `tool/templates/ppt.html` unless you need a different look; it already has the CSS below, layouts and examples of every feature.

## Pages

- One `<section class="slide">` per page, fixed size (the template uses 1280×720), as direct children of `<body>` or one wrapper.
- Scale pages to the window with the variable the editor sets on `<html>`:

```css
.slide { position: relative; width: 1280px; height: 720px; overflow: hidden;
  transform: scale(var(--oe-k, 1)); transform-origin: 0 0;
  margin: 0 0 calc(32px + 720px * (var(--oe-k, 1) - 1)) calc((100% - 1280px * var(--oe-k, 1)) / 2); }
```

- Place things inside a slide with `position: absolute` and percentages, or with normal flow; both can be dragged.

## Step-by-step builds

- `data-at="N"` on an element: it appears at step N while presenting. The page's step count is the largest `data-at`, or set `data-steps="N"` on the slide.
- Waiting elements get class `.oe-wait` (default: transparent, slightly smaller, blurred) — restyle it if you like. The slide gets `data-step="k"` and fires `oe:step` with `{step, page}`.
- Animate builds with `opacity` / `transform`, e.g. `html.oe-present [data-at] { transition: opacity .5s ease }`.

## Speaker notes

`<aside data-notes hidden>说的话</aside>` as a direct child of the slide. The presenter sees them in the presenter window (C) and the overlay (S).

## Layouts for new pages

`<template data-oe-page="标题 + 要点"> <section class="slide">…</section> </template>` — each one appears in the new-page menu (Ctrl+M or "+" in the thumbnail strip). Without layouts a new page copies the current slide's tag with a heading and a paragraph.

## Presenting

F5 from page 1, Shift+F5 from the current page; arrows / space to step; B / W blank the screen, V freezes animation. The current slide gets `.oe-cur` and is scaled to fit the screen.

Things that only happen while presenting (everything is reset afterwards):

- `data-play="drag"` — the audience can drag it (class `.oe-hold` while held).
- `data-play="edit"` — its text can be edited live.
- `data-demo="drag 96 0" | "type 文字" | "click"` — played automatically on the last step; `data-demo-delay="ms"` on the slide sets the wait.
- Charts with `data-play="adjust"` let you drag bars to change the numbers ([charts.md](charts.md)).
