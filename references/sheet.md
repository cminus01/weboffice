# Spreadsheets (`sheet`)

Start from `tool/templates/excel.html` (it sets `data-oe-noshow` on `<html>` and has a full example). Add `<script data-oe-lib="sheet"></script>` once.

```html
<div data-sheet data-oe-live>
  <table data-name="销售">
    <colgroup><col style="width:160px"><col style="width:90px"></colgroup>
    <tr><td>产品</td><td>单价</td><td>数量</td><td>金额</td></tr>
    <tr><td>标准版</td><td data-t="n">199</td><td data-t="n">320</td><td data-f="=B2*C2" data-fmt="#,##0"></td></tr>
    <tr><td>合计</td><td></td><td data-f="=SUM(C2:C7)"></td><td data-f="=SUM(D2:D7)"></td></tr>
  </table>
  <table data-name="月度">…</table>
</div>
```

- Each `<table data-name>` is one sheet tab. Cell text is the displayed value.
- `data-f="=…"` formula · `data-v` raw value · `data-t="n"` number · `data-fmt="#,##0.00"` number format · `<col style="width">` column widths.
- Table options: `data-freeze` (frozen header), `data-filter` (JSON), `data-cf` (conditional formatting, JSON). Row `data-hide`, merged cell `data-mg`. Embedded charts: `<figure data-oes-chart data-of data-range data-kind>`.
- The whole sheet is `data-oe-live`, so the spreadsheet handles its own clicks and keys; every change is saved as one undoable step.
- Colours: `--oes-line`, `--oes-head`, `--oes-ink`, `--oes-accent` on `.oes`.
