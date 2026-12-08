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

- `GET /f/<page>` returns the file's revision atomically in the `Server-Timing: oe-rev;desc="<oeRev>"` header (falling back to `GET <page>?oe-rev=1` → `{oeRev}` if a proxy strips `Server-Timing`). Only when the server confirms this protocol does Ctrl+S post the full HTML to `POST <page>?oe-save=1&rev=<oeRev>` with header `X-OE: 1`. On static sites or any HTTP(S) host that does not speak this protocol, Ctrl+S never posts the HTML body and falls straight back to local file saving (file picker or download).
- All `POST` endpoints (`/f/...` and `/api/*`) require the custom header `X-OE: 1`, reject cross-site `Sec-Fetch-Site`, and validate `Origin` / `Referer` (scheme, hostname, and effective port) against `http://<Host>` by default to prevent local CSRF attacks.
- Behind a reverse proxy that overwrites forwarding headers, set `OE_TRUST_PROXY=1` so `X-Forwarded-Proto` and `X-Forwarded-Host` are used for origin validation, or set `OE_ALLOWED_ORIGINS` (comma-separated origins, e.g. `https://office.example.com`).
- **Trust boundary**: `/api/import` preserves page `<script>` tags and `home.html` opens pages in a same-origin iframe so the editor API and page scripts work normally. Only import or open HTML files you trust in the local home server (this is separate from cross-site CSRF protection).
- **Upgrading existing pages**: after updating Web Office, run `python3 tool/office.py upgrade files` and reopen any open tabs so existing pages embed the latest editor (including `X-OE: 1` on save). Pages restored from Trash (`/api/restore`) or reverted from history (`/api/revert`) are upgraded automatically.
- `{oeSaved, rev}` — saved; the old copy went into history.
- `{oeConflict}` — someone saved since it was opened; the user chooses overwrite (`&mode=force`), save a copy (`&mode=copy` → `{copy}`) or cancel.
- If you write a page file directly while someone has it open, their next save reports a conflict — tell them to refresh first.
- Opened from disk or a static site instead of the home server, Ctrl+S writes to the chosen file (Chrome / Edge) or downloads a copy.
