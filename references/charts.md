# Charts and computed numbers (`charts`)

Add `<script data-oe-lib="charts"></script>` once (anywhere in `<body>`); `office.py install` fills it in.

## A chart bound to a table

```html
<table id="monthly">
  <thead><tr><th>月份</th><th>今年</th><th>去年</th></tr></thead>
  <tbody><tr><td>7月</td><td>3,900</td><td>3,400</td></tr> … </tbody>
</table>
<figure data-chart="bar" data-source="monthly">
  <figcaption>各月收入（万元）</figcaption>
</figure>
```

- First row = series names, first column = labels; numbers are read from the cell text. A column headed 说明 / 详情 / 备注 / notes / details becomes the tooltip.
- Edit a number in the table and the chart redraws. The chart's SVG is inserted as the first child of the figure and is never saved.
- Instead of a table you can put the data in a child `<script type="application/json">{"labels":[…],"series":[{"name":"今年","values":[…]}]}</script>` (optional `notes`, and `children` for click-to-drill-down). Double-clicking the chart then opens a data editor.

## Options

| Attribute | Meaning |
|---|---|
| `data-chart` | `bar` (default) · `stack` · `hbar` · `line` · `area` · `pie` · `donut` · `radar` · `funnel` · `ring` · `bar3d` |
| `data-series="今年,去年"` | which series to show |
| `data-pick="name"` | filter by the value of that radio / input (`全部` = all) |
| `data-plain` | no gradients or decorative animation |
| `data-max` | maximum for `ring` (default 100) |
| `data-views="bar \| bar sort \| stack"` | change the chart step by step while presenting (adds steps to the slide) |
| `data-play="adjust"` | while presenting, drag bars to change the table |

Colours come from `--chart-1` … `--chart-6`; `--chart-font` is the label size in px (a plain number, default 12).

## Computed numbers

- `<b data-name="base">12,800</b>` names a number on the page (controls are named by their `id`, radios by `name`).
- `<b data-calc="base*(1+g/100)" data-format="0,0"></b>` shows a computed value (a JavaScript expression over those names; `Math` functions allowed) and updates when the inputs change.
- `<p data-show="g>=20">` is shown only while the expression is true.
- `<output for="g">` mirrors a control's value.
