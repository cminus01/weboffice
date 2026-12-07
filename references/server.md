# The home page server (optional)

`python3 server.py 4180` (Python 3 standard library only) serves `http://127.0.0.1:4180/`. It listens on localhost only; put a reverse proxy with authentication in front to share it.

## Files

| Path | What |
|---|---|
| `files/` | all pages; folders are real folders. Drop an installed `.html` here and it appears on the home page |
| `files/.history/<path with / → __>/` | the previous copy from before each save (up to 30 per page) |
| `files/.history/<…>/改动.diff` | diff of every save and restore (last 30), newest at the end — read it before editing a page |
| `files/.trash/` | recycle bin (delete = move here) |
| `files/.thumbs/` | thumbnail cache (optional: `npm install playwright-core` and chromium; `CHROME_PATH` if not default) |

## Adding a page

```bash
python3 tool/office.py install made.html files/报告/三季度.html
```

The home page can also create pages from templates and import pages from elsewhere (the editor is added automatically).

## How saving works

- The page asks `GET <page>?oe-rev=1` → `{oeRev}` when it opens, and on Ctrl+S posts the full HTML to `POST <page>?oe-save=1&rev=<oeRev>`.
- `{oeSaved, rev}` — saved; the old copy went into history.
- `{oeConflict}` — someone saved since it was opened; the user chooses overwrite (`&mode=force`), save a copy (`&mode=copy` → `{copy}`) or cancel.
- If you write a page file directly while someone has it open, their next save reports a conflict — tell them to refresh first.
- Opened from disk instead of the server, Ctrl+S uses the browser's save dialog (Chrome / Edge) or downloads the file.
