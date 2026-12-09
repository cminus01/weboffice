#!/usr/bin/env python3
"""网页办公室首页：列出、管理、打开所有做好的网页。只听本机 127.0.0.1，要从别处访问就在前面加一层转发。
所有网页都放在 ./files/ 下，文件夹就是真的目录。删除 = 挪进 files/.trash；每次保存前留一份到 files/.history。"""
import difflib, json, os, re, shutil, subprocess, sys, tempfile, threading, queue, hashlib, time, html, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.realpath(__file__))
FILES = os.path.realpath(os.path.join(HERE, 'files'))
# 装编辑功能的工具、模板、图表库都在本目录的 tool/ 下
TOOL = os.path.join(HERE, 'tool')
sys.path.insert(0, TOOL)
import office  # noqa: E402

TEMPLATES = [
    {'id': 'ppt', 'name': '幻灯片', 'desc': '一页一页的汇报、路演、课件。带放映、分步出现、现成图表示例。',
     'name_en': 'Slides', 'desc_en': 'Slide decks for talks, pitches, and lessons. Present mode, step-by-step builds, and ready-made charts.'},
    {'id': 'word', 'name': '文档', 'desc': '像 Word 的一张白纸：报告、方案、周报。点字就改，段落能上下换位置。',
     'name_en': 'Document', 'desc_en': 'A clean Word-like page for reports, proposals, and notes. Click to edit and drag blocks to reorder.'},
    {'id': 'report', 'name': '报告', 'desc': '长报告：左边固定目录，开头一句话结论和大数字，分部分横幅，长表能折起来，打印成 PDF。',
     'name_en': 'Report', 'desc_en': 'Long-form report with a fixed outline, key metrics, section banners, foldable tables, and PDF print styling.'},
    {'id': 'excel', 'name': '表格', 'desc': '像 Excel 的电子表格：公式、格式、多张表、排序、填充，能和 Excel 互相复制粘贴。',
     'name_en': 'Spreadsheet', 'desc_en': 'Excel-like sheets with formulas, formatting, multiple tabs, sorting, autofill, and Excel copy-paste.'},
    {'id': 'markdown', 'name': 'Markdown', 'desc': '像 GitHub 说明页：标题、列表、代码块、表格。',
     'name_en': 'Markdown', 'desc_en': 'Like a GitHub README: headings, lists, code blocks, and tables.'},
    {'id': 'blank', 'name': '空白画布', 'desc': '什么都没有的一页，每样东西都能随便拖。给模型或自己从零开始做。',
     'name_en': 'Blank Canvas', 'desc_en': 'An empty page where everything can be dragged freely. Start from scratch or hand it to an agent.'},
]
BLANK = '''<!DOCTYPE html>
<html lang="zh" data-oe-noshow>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{{title}}</title>
<style>
:root{--bg:#faf9f6;--ink:#1c1c1a;--muted:#6b6b66;--accent:#d2603a;--font:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
html,body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font)}
section{min-height:100vh;box-sizing:border-box;padding:12vh 8vw}
h1{font-size:64px;margin:0 0 16px}
p{font-size:20px;line-height:1.7;color:var(--muted);max-width:640px}
</style>
</head>
<body>
<section>
  <h1>{{title}}</h1>
  <p>这是一张空白画布。点一下选中，按住就拖，再点一下改字。</p>
</section>
</body>
</html>
'''
BLANK_EN = '''<!DOCTYPE html>
<html lang="en" data-oe-noshow>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{{title}}</title>
<style>
:root{--bg:#faf9f6;--ink:#1c1c1a;--muted:#6b6b66;--accent:#d2603a;--font:system-ui,-apple-system,"Segoe UI",sans-serif}
html,body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font)}
section{min-height:100vh;box-sizing:border-box;padding:12vh 8vw}
h1{font-size:64px;margin:0 0 16px}
p{font-size:20px;line-height:1.7;color:var(--muted);max-width:640px}
</style>
</head>
<body>
<section>
  <h1>{{title}}</h1>
  <p>This is a blank canvas. Click to select, drag to move, double-click to edit text.</p>
</section>
</body>
</html>
'''
_EN = {
    '路径不对': 'Invalid path',
    '没有这一份': 'Version not found',
    '还没拍好': 'Thumbnail not ready',
    '没有这个模板': 'Template not found',
    '不是能直接改的网页，没有存': 'Not an editable page; nothing was saved',
    '找不到要挪的东西': 'Item to move not found',
    '不能把文件夹挪进它自己里面': 'Cannot move a folder into itself',
    '找不到这个网页': 'Page not found',
    '找不到': 'Not found',
    '回收站里没有这个': 'Item not found in Trash',
    '请求来源无效，已拒绝': 'Forbidden: invalid request origin',
    '无效的请求长度': 'Invalid Content-Length',
}


def _origin_key(scheme, netloc):
    scheme = (scheme or '').split(',')[0].strip().lower()
    netloc = (netloc or '').split(',')[0].strip()
    if scheme not in ('http', 'https') or not netloc:
        return None
    try:
        u = urllib.parse.urlsplit('%s://%s' % (scheme, netloc))
        host = u.hostname
        port = u.port
    except ValueError:
        return None
    if not host or u.username is not None or u.password is not None or u.path or u.query or u.fragment:
        return None
    return (scheme, host.lower(), port if port is not None else (443 if scheme == 'https' else 80))


def _extra_origins():
    out = set()
    for raw in (os.environ.get('OE_ALLOWED_ORIGINS') or '').split(','):
        raw = raw.strip()
        if not raw:
            continue
        u = urllib.parse.urlsplit(raw)
        if u.path in ('', '/') and not u.query and not u.fragment:
            k = _origin_key(u.scheme, u.netloc)
            if k:
                out.add(k)
    return out


_FILE_LOCKS = [threading.Lock() for _ in range(64)]


def _file_lock(path):
    key = os.path.realpath(path).encode('utf-8', 'surrogateescape')
    return _FILE_LOCKS[int.from_bytes(hashlib.blake2b(key, digest_size=2).digest(), 'big') & 63]


def _atomic_write(path, data, mode=None):
    d = os.path.dirname(path) or '.'
    if mode is None:
        try:
            mode = os.stat(path).st_mode & 0o777
        except OSError:
            mode = None
    fd, tmp = tempfile.mkstemp(prefix='.oe-tmp-', dir=d)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
        if mode is not None:
            try:
                os.chmod(tmp, mode)
            except OSError:
                pass
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _create_unique_file(path, data, mode=0o600):
    base, ext = os.path.splitext(path)
    cand = path
    i = 2
    while True:
        try:
            fd = os.open(cand, os.O_CREAT | os.O_EXCL | os.O_WRONLY, mode)
        except FileExistsError:
            cand = '%s %d%s' % (base, i, ext)
            i += 1
            continue
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(data)
        except Exception:
            try:
                os.unlink(cand)
            except OSError:
                pass
            raise
        return cand


def _upgrade_editable_file(path):
    if not path.lower().endswith(('.html', '.htm')) or not os.path.isfile(path):
        return True
    try:
        with _file_lock(path):
            src = open(path, encoding='utf-8', errors='replace').read()
            if 'data-oe-editor' not in src[:4000]:
                return True
            upgraded = office.install(src)
            if upgraded != src:
                _atomic_write(path, upgraded.encode('utf-8'))
        return True
    except Exception as e:
        print('恢复后升级失败', path, e, file=sys.stderr)
        return False


def _upgrade_path(path):
    failed = []
    if os.path.isfile(path):
        if not _upgrade_editable_file(path):
            failed.append(os.path.relpath(path, FILES).replace(os.sep, '/'))
    elif os.path.isdir(path):
        for root, dirs, names in os.walk(path):
            dirs[:] = [d for d in dirs if not d.startswith('.')]
            for name in names:
                if not name.startswith('.'):
                    p = os.path.join(root, name)
                    if not _upgrade_editable_file(p):
                        failed.append(os.path.relpath(p, FILES).replace(os.sep, '/'))
    return failed
TITLE_RE = re.compile(r'<title>(.*?)</title>', re.S | re.I)
_title_cache = {}


def safe(rel):
    """把网页里传来的路径变成 files/ 下的真实路径；越界、点开头的都不认。"""
    rel = urllib.parse.unquote(rel or '').strip('/')
    parts = [p for p in rel.split('/') if p]
    if any(p in ('.', '..') or p.startswith('.') or '\\' in p or '\0' in p for p in parts):
        raise ValueError('路径不对')
    full = os.path.realpath(os.path.join(FILES, *parts))
    if full != FILES and not full.startswith(FILES + os.sep):
        raise ValueError('路径不对')
    return full, '/'.join(parts)


def title_of(path):
    st = os.stat(path)
    key = (path, st.st_mtime_ns)
    if key not in _title_cache:
        try:
            src = open(path, encoding='utf-8', errors='replace').read()
            m = TITLE_RE.search(office.LIB_RE.sub('', office.BLOCK_RE.sub('', src)))
            _title_cache[key] = html.unescape(m.group(1).strip()) if m else ''
        except Exception:
            _title_cache[key] = ''
    return _title_cache[key]


def tree():
    folders, files = [], []
    for root, dirs, names in os.walk(FILES):
        dirs[:] = sorted(d for d in dirs if not d.startswith('.'))
        rel = os.path.relpath(root, FILES)
        rel = '' if rel == '.' else rel.replace(os.sep, '/')
        if rel:
            folders.append(rel)
        for n in sorted(names):
            if n.startswith('.') or not n.lower().endswith(('.html', '.htm')):
                continue
            p = os.path.join(root, n)
            st = os.stat(p)
            files.append({'path': (rel + '/' if rel else '') + n, 'versions': len([x for x in os.listdir(hist_dir((rel + '/' if rel else '') + n)) if x.endswith('.html')]) if os.path.isdir(hist_dir((rel + '/' if rel else '') + n)) else 0, 'folder': rel, 'name': n, 'title': title_of(p), 'mtime': int(st.st_mtime), 'size': st.st_size, 'thumb': thumb_state(p), 'v': st.st_mtime_ns})
    tps = [dict(t, thumb=thumb_state(template_file(t['id']))) for t in TEMPLATES]
    return {'folders': folders, 'files': files, 'templates': tps, 'trash': len(trash_list())}


# ---------- 小图：后台一张张拍，拍好了首页就显示 ----------
THUMBS = os.path.join(FILES, '.thumbs')
_q, _queued = queue.Queue(), set()


def thumb_path(full):
    st = os.stat(full)
    return os.path.join(THUMBS, hashlib.md5(('%s|%d|%d' % (full, st.st_mtime_ns, st.st_size)).encode()).hexdigest() + '.jpg')


def thumb_state(full):
    """ready / failed / pending（pending 时顺手排上队）"""
    t = thumb_path(full)
    if os.path.exists(t):
        return 'ready' if os.path.getsize(t) > 0 else 'failed'
    if t not in _queued:
        _queued.add(t)
        _q.put((full, t))
    return 'pending'


def _worker():
    os.makedirs(THUMBS, exist_ok=True)
    while True:
        full, t = _q.get()
        try:
            if os.path.exists(full) and not os.path.exists(t):
                tmp = t + '.tmp.jpg'
                r = subprocess.run(['node', os.path.join(HERE, 'thumb.js'), full, tmp], capture_output=True, timeout=70)
                if r.returncode == 0 and os.path.exists(tmp):
                    os.replace(tmp, t)
                else:
                    open(t, 'wb').close()  # 拍不出来：留个空的记号，别反复拍
        except Exception:
            try:
                open(t, 'wb').close()
            except Exception:
                pass
        finally:
            _queued.discard(t)


def template_file(tid):
    d = os.path.join(THUMBS, '_tpl')
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, tid + '.html')
    src = template_src(tid, '模板预览')
    if not os.path.exists(f) or open(f, encoding='utf-8').read() != src:
        open(f, 'w', encoding='utf-8').write(src)
    return f


TRASH = os.path.join(FILES, '.trash')
HIST = os.path.join(FILES, '.history')


def set_title(full, title):
    """改名时把网页里的标题也改成新名字（侧栏显示的是它）。脚本里的字不动。"""
    src = open(full, encoding='utf-8', errors='replace').read()
    spans = [m.span() for m in re.finditer(r'<script\b.*?</script>', src, re.S | re.I)]
    for m in TITLE_RE.finditer(src):
        if not any(a <= m.start() < b for a, b in spans):
            new = src[:m.start()] + '<title>' + html.escape(title) + '</title>' + src[m.end():]
            if new != src:
                open(full, 'w', encoding='utf-8').write(new)
            return True
    return False


def rev_of(full):
    return str(os.stat(full).st_mtime_ns)


def hist_dir(rel):
    return os.path.join(HIST, rel.replace('/', '__'))


def keep_old(full, rel):
    """存之前把现在这份留进历史（每个网页最多 30 份）"""
    d = hist_dir(rel)
    os.makedirs(d, exist_ok=True)
    n = time.strftime('%Y%m%d-%H%M%S') + '-%03d' % int(time.time() * 1000 % 1000)
    while os.path.exists(os.path.join(d, n + '.html')):
        n += '0'
    shutil.copy2(full, os.path.join(d, n + '.html'))
    for old in sorted(x for x in os.listdir(d) if x.endswith('.html'))[:-30]:
        os.remove(os.path.join(d, old))


CHANGES = '改动.diff'  # 和历史版本放在同一个文件夹里，改名、挪动网页时跟着走
_BREAK_RE = re.compile(r'(</(?:p|li|tr|td|th|h[1-6]|div|section|table|details|summary|ul|ol|blockquote)>)', re.I)


def _lines(raw):
    """比之前先去掉编辑功能和库的内容，再在段落、格子结尾断行：浏览器存的页面常常一整段挤在一行，不断开的话改一个字整段都算改了"""
    s = office.LIB_RE.sub(lambda m: m.group(1) + m.group(4), office.BLOCK_RE.sub('', raw.decode('utf-8', 'replace')))
    s = re.sub(r'(\s[\w:-]+)=""', r'\1', s).replace("&gt;", ">")  # 浏览器存的写成 data-x=""、字里的 > 写成 &gt;，和模型写的是同一个意思，不算改动
    s = re.sub(r'>\s*<(?=/?(?:html|head|body|meta|link|style|script|nav|article|main)\b)', '>\n<', s)
    return [x.strip() for x in _BREAK_RE.sub(r'\1\n', s).split('\n') if x.strip()]


def change_of(rel, v):
    """第 v 份历史之后那一次保存改了什么：拿这份和紧跟着的下一份（没有就是现在的文件）比"""
    d = hist_dir(rel)
    vs = sorted(x[:-5] for x in os.listdir(d) if x.endswith('.html'))
    if v not in vs:
        raise ValueError('没有这一份')
    i = vs.index(v)
    nxt = os.path.join(d, vs[i + 1] + '.html') if i + 1 < len(vs) else os.path.join(FILES, rel)
    return list(difflib.unified_diff(_lines(open(os.path.join(d, v + '.html'), 'rb').read()), _lines(open(nxt, 'rb').read()), lineterm='', n=0))[2:]


def log_change(full, rel, old, new, how):
    """每次存进来，把新旧两份的差别追加到历史文件夹的「改动.diff」，模型改网页前看这一个文件就知道人改了什么，不用自己翻历史去比。
    只留最近 30 次；只动了编辑功能、没动内容的不记。"""
    try:
        diff = list(difflib.unified_diff(_lines(old), _lines(new), lineterm='', n=1))[2:]
        if not diff:
            return
        if len(diff) > 400:  # 整页重做那种：全记下来模型也看不完，留个头，完整的去历史版本里比
            diff = diff[:400] + ['…… 这次改了 %d 行，只记了前 400 行；完整的拿历史版本和现在这份比' % len(diff)]
        d = hist_dir(rel)
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, CHANGES)
        prev = open(p, encoding='utf-8').read() if os.path.isfile(p) else ''
        entry = '=== %s %s %s\n' % (time.strftime('%Y-%m-%d %H:%M:%S'), how, rel) + '\n'.join(diff) + '\n'
        parts = [x for x in re.split(r'(?m)^(?==== )', prev + entry) if x.strip()]
        open(p, 'w', encoding='utf-8').write(''.join(parts[-30:]))
    except Exception as e:  # 记不下来也不能耽误保存
        print('改动记录没写成', rel, e, file=sys.stderr)


def fresh(full):
    """新建出来的网页：同名的旧历史不该算到它头上"""
    d = hist_dir(os.path.relpath(full, FILES).replace(os.sep, '/'))
    if os.path.isdir(d):
        shutil.rmtree(d)


def trash_index():
    try:
        return json.load(open(os.path.join(TRASH, '.index.json'), encoding='utf-8'))
    except Exception:
        return {}


def trash_list():
    idx, out = trash_index(), []
    if not os.path.isdir(TRASH):
        return out
    for n in sorted(os.listdir(TRASH), reverse=True):
        if n.startswith('.') or n == 'old_index.html':
            continue
        p = os.path.join(TRASH, n)
        m = re.match(r'(\d{8})-(\d{6})_(.*)$', n)
        isdir = os.path.isdir(p)
        cnt = sum(1 for _, _, fs in os.walk(p) for f in fs if f.lower().endswith('.html')) if isdir else 1
        out.append({'id': n, 'name': m.group(3) if m else n, 'when': int(time.mktime(time.strptime(m.group(1) + m.group(2), '%Y%m%d%H%M%S'))) if m else int(os.stat(p).st_mtime),
                    'dir': isdir, 'count': cnt, 'from': idx.get(n, '')})
    return out


def uniq(path):
    if not os.path.exists(path):
        return path
    base, ext = os.path.splitext(path)
    i = 2
    while os.path.exists('%s %d%s' % (base, i, ext)):
        i += 1
    return '%s %d%s' % (base, i, ext)


def clean_name(name, ext='', default='未命名'):
    name = re.sub(r'[\\/:*?"<>|\0]', ' ', (name or '').strip()).strip('. ')[:80] or default
    if ext and not name.lower().endswith(ext):
        name += ext
    return name


def template_src(tid, title, lang='zh'):
    if tid == 'blank':
        tpl = BLANK_EN if lang == 'en' else BLANK
        return office.install(tpl.replace('{{title}}', html.escape(title)))
    src = open(os.path.join(TOOL, 'templates', tid + '.html'), encoding='utf-8').read().replace('{{title}}', html.escape(title))
    return office.install(src)


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def lang(self):
        v = (self.headers.get('X-OE-Lang') or '').strip().lower()
        if not v:
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            v = (q.get('oe-lang', [''])[0] or q.get('lang', [''])[0] or '').strip().lower()
        if v.startswith('en'):
            return 'en'
        if v.startswith('zh'):
            return 'zh'
        al = (self.headers.get('Accept-Language') or '').lower()
        if al and not re.match(r'\s*zh\b', al):
            return 'en'
        return 'zh'

    def tr(self, msg):
        if self.lang() == 'en':
            return _EN.get(msg, msg)
        return msg

    def origin_ok(self):
        """防跨站伪造写请求：要求自定义头 X-OE: 1，并校验同源 Origin / Referer（含协议与端口；反代需显式设置 OE_TRUST_PROXY=1）。"""
        if self.headers.get('X-OE') != '1':
            return False
        sfs = (self.headers.get('Sec-Fetch-Site') or '').strip().lower()
        if sfs and sfs not in ('same-origin', 'none'):
            return False
        origin = (self.headers.get('Origin') or '').strip()
        src = origin or (self.headers.get('Referer') or '').strip()
        if src:
            if src.lower() == 'null':
                return False
            u = urllib.parse.urlsplit(src)
            if origin and (u.path or u.query or u.fragment):
                return False
            src_key = _origin_key(u.scheme, u.netloc)
            if not src_key:
                return False
            allowed = _extra_origins()
            host = self.headers.get('Host')
            if os.environ.get('OE_TRUST_PROXY') == '1':
                proto = (self.headers.get('X-Forwarded-Proto') or 'http').split(',')[0].strip().lower()
                fwd = self.headers.get('X-Forwarded-Host') or host
                k = _origin_key(proto, fwd)
                if k:
                    allowed.add(k)
            else:
                k = _origin_key('http', host)
                if k:
                    allowed.add(k)
            if not allowed or src_key not in allowed:
                return False
        return True

    def send(self, code, body, ctype='application/json; charset=utf-8', extra=None):
        if isinstance(body, dict) and isinstance(body.get('error'), str):
            body = dict(body, error=self.tr(body['error']))
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False)
        if isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def body(self):
        vals = self.headers.get_all('Content-Length')
        if not vals:
            return b''
        if len(vals) > 1:
            raise ValueError('无效的请求长度')
        raw = vals[0].strip()
        if not re.fullmatch(r'[0-9]+', raw):
            raise ValueError('无效的请求长度')
        n = int(raw)
        return self.rfile.read(n) if n else b''

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        try:
            if path in ('/', '/index.html'):
                return self.send(200, open(os.path.join(HERE, 'home.html'), 'rb').read(), 'text/html; charset=utf-8')
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if path == '/api/tree':
                return self.send(200, tree())
            if path == '/api/trash':
                return self.send(200, {'items': trash_list()})
            if path == '/api/history':
                full, rel = safe(q.get('path', [''])[0])
                d = hist_dir(rel)
                vs = []
                for n in sorted((x for x in os.listdir(d) if x.endswith('.html')), reverse=True) if os.path.isdir(d) else []:
                    m = re.match(r'(\d{8})-(\d{6})', n)
                    st = os.stat(os.path.join(d, n))
                    vs.append({'v': n[:-5], 'when': int(time.mktime(time.strptime(m.group(1) + m.group(2), '%Y%m%d%H%M%S'))) if m else int(st.st_mtime), 'size': st.st_size})
                if q.get('stat'):  # 网页里的「历史」按钮要每一份后面改了几行
                    for x in vs:
                        try:
                            df = change_of(rel, x['v'])
                            x['add'] = sum(1 for ln in df if ln[:1] == '+')
                            x['del'] = sum(1 for ln in df if ln[:1] == '-')
                        except Exception:
                            pass
                return self.send(200, {'versions': vs})
            if path == '/api/diff':  # 某一份之后那次保存具体改了哪几行
                full, rel = safe(q.get('path', [''])[0])
                v = re.sub(r'[^0-9-]', '', q.get('v', [''])[0])
                return self.send(200, {'lines': change_of(rel, v)[:600]})
            if path.startswith('/h/'):  # 看某一份旧的（只看不改）
                full, rel = safe(path[3:])
                v = re.sub(r'[^0-9-]', '', q.get('v', [''])[0])
                old = os.path.join(hist_dir(rel), v + '.html')
                if not v or not os.path.isfile(old):
                    return self.send(404, {'error': '没有这一份'})
                return self.send(200, open(old, 'rb').read(), 'text/html; charset=utf-8')
            if path.startswith('/thumb/'):
                rest = path[7:]
                full = template_file(rest[5:]) if rest.startswith('_tpl/') and rest[5:] in [t['id'] for t in TEMPLATES] else safe(rest)[0]
                if not os.path.isfile(full) or thumb_state(full) != 'ready':
                    return self.send(404, {'error': '还没拍好'})
                return self.send(200, open(thumb_path(full), 'rb').read(), 'image/jpeg')
            if path.startswith('/t/'):
                tid = path[3:].split('.')[0]
                if tid not in [t['id'] for t in TEMPLATES]:
                    return self.send(404, {'error': '没有这个模板'})
                lg = self.lang()
                return self.send(200, template_src(tid, 'Template Preview' if lg == 'en' else '模板预览', lg), 'text/html; charset=utf-8')
            if path.startswith('/f/'):
                full, rel = safe(path[3:])
                with _file_lock(full):
                    if not os.path.isfile(full):
                        msg = '<meta charset="utf-8">This page no longer exists. <a href="../">Back to home</a>.' if self.lang() == 'en' else '<meta charset="utf-8">这个网页不在了，回<a href="../">首页</a>看看。'
                        return self.send(404, msg, 'text/html; charset=utf-8')
                    if 'oe-rev' in q:  # 编辑功能打开时问一下：现在是哪一版
                        return self.send(200, {'oeRev': rev_of(full)})
                    with open(full, 'rb') as f:
                        data = f.read()
                        rev = str(os.fstat(f.fileno()).st_mtime_ns)
                return self.send(200, data, 'text/html; charset=utf-8', extra={'Server-Timing': 'oe-rev;desc="%s"' % rev})
            return self.send(404, {'error': 'not found'})
        except ValueError as e:
            return self.send(400, {'error': str(e)})

    do_HEAD = do_GET

    def save_file(self, path):  # 编辑功能按 Ctrl+S：存回原处，存之前留一份旧的；打开之后被别人改过，就先问
        try:
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            full, rel = safe(path[3:])
            data = self.body()
            if not os.path.isfile(full) or b'data-oe-editor' not in data[:4000] or len(data) < 500:
                return self.send(400, {'error': '不是能直接改的网页，没有存'})
            base = q.get('rev', [''])[0]
            mode = q.get('mode', [''])[0]
            if mode == 'copy':  # 另存一份，不动原来的（独占选名并继承原件权限上限）
                stem, ext = os.path.splitext(full)
                suffix = ' my copy' if self.lang() == 'en' else ' 我的改动'
                try:
                    src_mode = os.stat(full).st_mode & 0o666
                except OSError:
                    src_mode = 0o600
                dst = _create_unique_file(stem + suffix + ext, data, src_mode)
                return self.send(200, {'ok': True, 'oeSaved': True, 'copy': os.path.relpath(dst, FILES).replace(os.sep, '/'), 'rev': rev_of(dst)})
            with _file_lock(full):
                if not os.path.isfile(full):
                    return self.send(400, {'error': '不是能直接改的网页，没有存'})
                if base and base != rev_of(full) and mode != 'force':
                    return self.send(200, {'oeConflict': True, 'rev': rev_of(full), 'when': int(os.stat(full).st_mtime)})
                old = open(full, 'rb').read()
                keep_old(full, rel)
                _atomic_write(full, data)
                log_change(full, rel, old, data, '网页里保存')
                return self.send(200, {'ok': True, 'oeSaved': True, 'rev': rev_of(full)})
        except ValueError as e:
            return self.send(400, {'error': str(e)})

    def do_POST(self):
        if not self.origin_ok():
            return self.send(403, {'error': '请求来源无效，已拒绝'})
        path = urllib.parse.urlparse(self.path).path
        if path.startswith('/f/'):
            return self.save_file(path)
        lg = self.lang()
        dname = 'Untitled' if lg == 'en' else '未命名'
        try:
            a = json.loads(self.body().decode('utf-8') or '{}')
            if path == '/api/mkdir':
                parent, _ = safe(a.get('folder', ''))
                full = uniq(os.path.join(parent, clean_name(a.get('name'), default=dname)))
                os.makedirs(full)
                return self.send(200, {'ok': True, 'path': os.path.relpath(full, FILES).replace(os.sep, '/')})
            if path == '/api/new':
                tid = a.get('template', 'blank')
                if tid not in [t['id'] for t in TEMPLATES]:
                    return self.send(400, {'error': '没有这个模板'})
                parent, _ = safe(a.get('folder', ''))
                title = (a.get('name') or '').strip() or dname
                full = uniq(os.path.join(parent, clean_name(title, '.html', default=dname)))
                open(full, 'w', encoding='utf-8').write(template_src(tid, title, lg))
                fresh(full)
                return self.send(200, {'ok': True, 'path': os.path.relpath(full, FILES).replace(os.sep, '/')})
            if path == '/api/import':  # 把别处的网页放进来：顺手装上编辑功能
                parent, _ = safe(a.get('folder', ''))
                full = uniq(os.path.join(parent, clean_name(a.get('name'), '.html', default=dname)))
                open(full, 'w', encoding='utf-8').write(office.install(a.get('content') or ''))
                fresh(full)
                return self.send(200, {'ok': True, 'path': os.path.relpath(full, FILES).replace(os.sep, '/')})
            if path == '/api/move':  # 改名、挪到别的文件夹，都是它
                src, srel = safe(a.get('from', ''))
                if not srel or not os.path.exists(src):
                    return self.send(400, {'error': '找不到要挪的东西'})
                parent, prel = safe(a.get('folder', ''))
                if os.path.isdir(src) and (parent == src or parent.startswith(src + os.sep)):
                    return self.send(400, {'error': '不能把文件夹挪进它自己里面'})
                name = clean_name(a.get('name') or os.path.basename(src), '.html' if os.path.isfile(src) else '', default=dname)
                dst = os.path.join(parent, name)
                if os.path.realpath(dst) != src:
                    dst = uniq(dst)
                    os.rename(src, dst)
                    if os.path.isfile(dst) and a.get('name') and os.path.basename(dst) != os.path.basename(src):
                        set_title(dst, re.sub(r'\.html?$', '', os.path.basename(dst), flags=re.I))
                    if os.path.isfile(dst) and os.path.isdir(hist_dir(srel)):
                        nd = hist_dir(os.path.relpath(dst, FILES).replace(os.sep, '/'))
                        if not os.path.exists(nd):
                            os.rename(hist_dir(srel), nd)
                return self.send(200, {'ok': True, 'path': os.path.relpath(dst, FILES).replace(os.sep, '/')})
            if path == '/api/copy':
                src, srel = safe(a.get('path', ''))
                if not os.path.isfile(src):
                    return self.send(400, {'error': '找不到这个网页'})
                base, ext = os.path.splitext(src)
                dst = uniq(base + (' copy' if lg == 'en' else ' 副本') + ext)
                shutil.copy2(src, dst)
                fresh(dst)
                return self.send(200, {'ok': True, 'path': os.path.relpath(dst, FILES).replace(os.sep, '/')})
            if path == '/api/delete':  # 不真删：挪进 .trash
                src, srel = safe(a.get('path', ''))
                if not srel or not os.path.exists(src):
                    return self.send(400, {'error': '找不到'})
                os.makedirs(TRASH, exist_ok=True)
                tid = time.strftime('%Y%m%d-%H%M%S_') + os.path.basename(src)
                while os.path.exists(os.path.join(TRASH, tid)):
                    tid = tid.replace('_', '-1_', 1)
                os.rename(src, os.path.join(TRASH, tid))
                idx = trash_index()
                idx[tid] = srel
                json.dump(idx, open(os.path.join(TRASH, '.index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
                return self.send(200, {'ok': True})
            if path in ('/api/restore', '/api/purge'):
                tid = os.path.basename(a.get('id', ''))
                src = os.path.join(TRASH, tid)
                if not tid or tid.startswith('.') or not os.path.exists(src):
                    return self.send(400, {'error': '回收站里没有这个'})
                idx = trash_index()
                if path == '/api/purge':  # 彻底删掉（它的历史版本也一起清掉）
                    orig0 = idx.get(tid) or ''
                    rels = [orig0] if os.path.isfile(src) else [orig0 + '/' + os.path.relpath(os.path.join(r, f), src).replace(os.sep, '/') for r, _, fs in os.walk(src) for f in fs]
                    for rel0 in rels:
                        if rel0 and not os.path.exists(os.path.join(FILES, rel0)) and os.path.isdir(hist_dir(rel0)):
                            shutil.rmtree(hist_dir(rel0))
                    shutil.rmtree(src) if os.path.isdir(src) else os.remove(src)
                    idx.pop(tid, None)
                    json.dump(idx, open(os.path.join(TRASH, '.index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
                    return self.send(200, {'ok': True})
                orig = idx.get(tid) or re.sub(r'^\d{8}-\d{6}(-\d+)*_', '', tid)
                try:
                    parent = safe(os.path.dirname(orig))[0]
                except ValueError:
                    parent = FILES
                if not os.path.isdir(parent):
                    parent = FILES  # 原来的文件夹没了：放回最外层
                dst = uniq(os.path.join(parent, os.path.basename(orig)))
                os.rename(src, dst)
                failed = _upgrade_path(dst)
                idx.pop(tid, None)
                json.dump(idx, open(os.path.join(TRASH, '.index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
                rel_dst = os.path.relpath(dst, FILES).replace(os.sep, '/')
                res = {'ok': True, 'path': rel_dst}
                if failed:
                    res['upgradeFailed'] = failed
                    res['warning'] = (
                        'Restored %s, but editor upgrade failed — run python3 tool/office.py upgrade files before saving' % rel_dst
                        if lg == 'en' else
                        '已放回 %s，但内嵌编辑器升级失败；请运行 python3 tool/office.py upgrade files 后再保存' % rel_dst
                    )
                return self.send(200, res)
            if path == '/api/revert':  # 换回某一份旧的（现在这份先留进历史）
                full, rel = safe(a.get('path', ''))
                v = re.sub(r'[^0-9-]', '', a.get('v', ''))
                old = os.path.join(hist_dir(rel), v + '.html')
                with _file_lock(full):
                    if not os.path.isfile(full) or not v or not os.path.isfile(old):
                        return self.send(400, {'error': '没有这一份'})
                    data = open(old, 'rb').read()
                    cur = open(full, 'rb').read()
                    if b'data-oe-editor' in data[:4000]:
                        data = office.install(data.decode('utf-8', 'replace')).encode('utf-8')
                    keep_old(full, rel)
                    _atomic_write(full, data)
                    log_change(full, rel, cur, data, '换回历史版本 ' + v)
                return self.send(200, {'ok': True})
            return self.send(404, {'error': 'not found'})
        except ValueError as e:
            return self.send(400, {'error': str(e)})
        except Exception as e:  # noqa
            prefix = 'Error: ' if lg == 'en' else '出错了：'
            return self.send(500, {'error': '%s%s' % (prefix, e)})


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4180
    os.makedirs(FILES, exist_ok=True)
    threading.Thread(target=_worker, daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
