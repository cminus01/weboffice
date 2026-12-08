
/* 电子表格 —— 这是「网页自己带的程序」，不是编辑功能的一部分。
 * 网页里留一个写着 data-oe-lib="sheet" 的空程序块，装编辑功能时会把这段程序填进去。
 *
 * 写法：<div data-sheet data-oe-live> 里放一张或几张真的 <table data-name="表名">，每张是一个工作表。
 *   格子里的字就是显示出来的值；公式存在格子的 data-f 上（如 data-f="=SUM(B2:B9)"）；
 *   带格式的数另存原始值 data-v 和格式 data-fmt（如 "#,##0.00"、"0%"）；列宽存在 <col style="width:…">。
 * 行号列标、选框、输入框、工具条都是这段程序临时画的，不进文件。
 * 每做完一步，交给编辑功能（__oe.api.commit）记进文件并能撤销；没装编辑功能时照样能算，只是存不下来。 */
(function () {
  var D = document, W = window;
  if (W.__oeSheet) return; W.__oeSheet = true;
  function langOf() {
    if (W.__oe && W.__oe.lang) return W.__oe.lang;
    try { var sp = new URLSearchParams(location.search), q = sp.get('oe-lang') || sp.get('lang'); if (q === 'en' || q === 'zh') return q; } catch (e) {}
    try { if (W.parent && W.parent !== W && (W.parent.__oeLang === 'en' || W.parent.__oeLang === 'zh')) return W.parent.__oeLang; } catch (e) {}
    try { var s = localStorage.getItem('oe-lang'); if (s === 'en' || s === 'zh') return s; } catch (e) {}
    var hl = (D.documentElement.getAttribute('lang') || '').trim().toLowerCase();
    if (hl) return /^zh\b/.test(hl) ? 'zh' : 'en';
    return /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en';
  }
  function isEn() { return langOf() === 'en'; }
  var EN = {
    '表': 'Sheet', '改表格': 'Edit sheet', '改格子': 'Edit cell', '改列宽': 'Resize column', '填充': 'Fill',
    '自动列宽': 'Auto-fit column', '表的名字': 'Sheet name', '改表名': 'Rename sheet', '填进选中的格子': 'Fill selection',
    '填日期': 'Insert date', '清空': 'Clear', '剪切': 'Cut', '粘贴': 'Paste',
    '这几行里有合并的格子，先取消合并再排序': 'Unmerge cells in these rows before sorting.',
    '删除线': 'Strikethrough', '斜体': 'Italic', '下划线': 'Underline', '加粗': 'Bold', '对齐': 'Align',
    '颜色': 'Color', '数字格式': 'Number format', '小数位': 'Decimals', '插入行': 'Insert row',
    '插入列': 'Insert column', '删除行': 'Delete row', '删除列': 'Delete column', '排序': 'Sort',
    '取消合并': 'Unmerge', '合并': 'Merge', '这一片里已经有合并的格子，先取消它': 'Selection already contains merged cells. Unmerge first.',
    '冻结首行': 'Freeze top row', '自动换行': 'Wrap text', '清除': 'Clear', '求和': 'Sum',
    '这个文件里没有读到表': 'No sheets found in this file.', '导入 Excel': 'Import Excel', '没能读这个文件：': 'Failed to read file: ',
    '导入': 'Import', '不是 Excel 文件': 'Not a valid Excel file', '这个浏览器太旧，读不了 Excel 文件': 'This browser is too old to read Excel files',
    '表格': 'Spreadsheet', '大于多少就标红？': 'Highlight red when greater than:', '小于多少就标红？': 'Highlight red when less than:',
    '条件格式': 'Conditional formatting', '先选中要画成图的那一片格子（带上表头和名字那一列）': 'Select a range to chart first (including headers and labels).',
    '插入图表': 'Insert chart', '改图表': 'Edit chart', '挪图表': 'Move chart', '筛选': 'Filter',
    '至少留一张表': 'At least one sheet is required.', '删除表': 'Delete sheet', '加一张表': 'Add sheet'
  };
  function msg(s) { return isEn() ? (EN[s] || s) : s; }
  var ROW_H = 26, DEF_W = 96, HEAD_W = 46;
  function el(tag, attrs, html) { var e = D.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function gen(tag, cls, html) { return el(tag, { 'data-oe-gen': '', class: cls || '' }, html); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; }
  function colIdx(n) { var x = 0; n = n.toUpperCase(); for (var i = 0; i < n.length; i++) x = x * 26 + n.charCodeAt(i) - 64; return x - 1; }
  function addr(r, c) { return colName(c) + (r + 1); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 数和格式 ---------- */
  function parseNum(t) {
    var s = String(t).trim().replace(/^[¥￥$]/, '').replace(/[,，]/g, ''), pct = /[%％]$/.test(s); if (pct) s = s.slice(0, -1);
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
    var n = +s; return pct ? n / 100 : n;
  }
  function fmtNum(v, fmt) {
    if (typeof v !== 'number' || !isFinite(v)) return String(v);
    if (!fmt) return String(+v.toPrecision(12));
    var pre = (/^[^0#]*/.exec(fmt) || [''])[0], pct = /%\s*$/.test(fmt), dec = ((/\.(0+)/.exec(fmt) || [])[1] || '').length, comma = fmt.indexOf(',') >= 0;
    var x = pct ? v * 100 : v, neg = x < 0, t = Math.abs(x).toFixed(dec);
    if (comma) { var p = t.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); t = p.join('.'); }
    return (neg ? '-' : '') + pre + t + (pct ? '%' : '');
  }
  function Err(code) { return { err: code }; }
  function isErr(v) { return v && typeof v === 'object' && v.err; }
  function show(v, fmt) { return isErr(v) ? v.err : v === true ? 'TRUE' : v === false ? 'FALSE' : typeof v === 'number' ? fmtNum(v, fmt) : v == null ? '' : String(v); }

  /* ---------- 公式 ---------- */
  var TOK = /\s*(?:(?:((?:'[^']+'|[A-Za-z_一-龥][\w一-龥]*))!)?(?:(\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d+:\$?\d+)(?![\w(])|(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?(?![\w(]))|(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|"((?:[^"]|"")*)"|([A-Za-z_一-龥][\w.一-龥]*)|(<=|>=|<>|[-+*\/^&=<>(),%]))/y;
  function tokenize(src) {
    src = src.replace(/（/g, '(').replace(/）/g, ')').replace(/，/g, ',').replace(/：/g, ':').replace(/[“”]/g, '"');
    var out = [], m; TOK.lastIndex = 0;
    while (TOK.lastIndex < src.length) {
      if (/^\s*$/.test(src.slice(TOK.lastIndex))) break;
      m = TOK.exec(src); if (!m) throw Err('#ERROR!');
      var sh = m[1] ? m[1].replace(/^'|'$/g, '') : null;
      if (m[2] != null) out.push({ t: 'ref', sheet: sh, whole: m[2].replace(/\$/g, '') });
      else if (m[3] != null) out.push({ t: 'ref', sheet: sh, a: m[3], b: m[4] || null });
      else if (m[5] != null) out.push({ t: 'num', v: +m[5] });
      else if (m[6] != null) out.push({ t: 'str', v: m[6].replace(/""/g, '"') });
      else if (m[7] != null) out.push({ t: 'id', v: m[7].toUpperCase() });
      else out.push({ t: 'op', v: m[8] });
    }
    return out;
  }
  function refRC(a) { var m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(a); return { c: colIdx(m[1]), r: +m[2] - 1 }; }
  function toNum(v) { if (isErr(v)) throw v; if (v && v.range) v = v.rows[0][0]; if (typeof v === 'number') return v; if (v === '' || v == null) return 0; if (v === true) return 1; if (v === false) return 0; var n = parseNum(v); if (n == null) throw Err('#VALUE!'); return n; }
  function toStr(v) { if (isErr(v)) throw v; if (v && v.range) v = v.rows[0][0]; return show(v); }
  function scalar(v) { if (v && v.range) v = v.rows[0][0]; if (isErr(v)) throw v; return v; }
  function flat(args, all) { var out = []; args.forEach(function (a) { if (a && a.range) a.rows.forEach(function (r) { r.forEach(function (x) { if (isErr(x)) throw x; if (typeof x === 'number' || (all && x !== '' && x != null)) out.push(x); }); }); else { if (isErr(a)) throw a; out.push(all ? a : toNum(a)); } }); return out; }
  function crit(c) { // SUMIF / COUNTIF 的条件：">10"、"<>甲"、"甲"、10
    c = scalar(c); var m = typeof c === 'string' ? /^(<=|>=|<>|=|<|>)(.*)$/.exec(c) : null, op = m ? m[1] : '=', rhs = m ? m[2] : c, n = typeof rhs === 'number' ? rhs : parseNum(rhs);
    return function (x) {
      var a = x, b = rhs; if (n != null) { a = typeof x === 'number' ? x : parseNum(x); b = n; if (a == null) return op === '<>'; } else { a = String(x).toLowerCase(); b = String(rhs).toLowerCase(); }
      return op === '=' ? a === b : op === '<>' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    };
  }
  function cells(a) { if (!a || !a.range) return [a]; return [].concat.apply([], a.rows); }
  var FN = {
    SUM: function (a) { return flat(a).reduce(function (x, y) { return x + y; }, 0); },
    AVERAGE: function (a) { var f = flat(a); if (!f.length) throw Err('#DIV/0!'); return f.reduce(function (x, y) { return x + y; }, 0) / f.length; },
    MIN: function (a) { var f = flat(a); return f.length ? Math.min.apply(null, f) : 0; },
    MAX: function (a) { var f = flat(a); return f.length ? Math.max.apply(null, f) : 0; },
    COUNT: function (a) { return flat(a).length; },
    COUNTA: function (a) { return flat(a, true).length; },
    MEDIAN: function (a) { var f = flat(a).sort(function (x, y) { return x - y; }), n = f.length; if (!n) throw Err('#VALUE!'); return n % 2 ? f[(n - 1) / 2] : (f[n / 2 - 1] + f[n / 2]) / 2; },
    PRODUCT: function (a) { return flat(a).reduce(function (x, y) { return x * y; }, 1); },
    SUMPRODUCT: function (a) { var cs = a.map(cells), s = 0; for (var i = 0; i < cs[0].length; i++) { var p = 1; cs.forEach(function (c) { p *= typeof c[i] === 'number' ? c[i] : 0; }); s += p; } return s; },
    IF: function (a) { return toBool(a[0]) ? (a.length > 1 ? scalar(a[1]) : true) : (a.length > 2 ? scalar(a[2]) : false); },
    IFERROR: null, // 特殊处理
    AND: function (a) { return flat(a, true).every(toBool); }, OR: function (a) { return flat(a, true).some(toBool); }, NOT: function (a) { return !toBool(a[0]); },
    ROUND: function (a) { var k = Math.pow(10, a.length > 1 ? toNum(a[1]) : 0), v = toNum(a[0]); return Math.sign(v) * Math.round(Math.abs(v) * k + 1e-9) / k; },
    ROUNDUP: function (a) { var k = Math.pow(10, a.length > 1 ? toNum(a[1]) : 0), v = toNum(a[0]); return Math.sign(v) * Math.ceil(Math.abs(v) * k - 1e-9) / k; },
    ROUNDDOWN: function (a) { var k = Math.pow(10, a.length > 1 ? toNum(a[1]) : 0), v = toNum(a[0]); return Math.sign(v) * Math.floor(Math.abs(v) * k + 1e-9) / k; },
    INT: function (a) { return Math.floor(toNum(a[0])); }, ABS: function (a) { return Math.abs(toNum(a[0])); }, SQRT: function (a) { return Math.sqrt(toNum(a[0])); },
    POWER: function (a) { return Math.pow(toNum(a[0]), toNum(a[1])); }, MOD: function (a) { var d = toNum(a[1]); if (!d) throw Err('#DIV/0!'); var n = toNum(a[0]); return n - d * Math.floor(n / d); },
    SUMIF: function (a) { var c = cells(a[0]), t = crit(a[1]), s = a[2] ? cells(a[2]) : c, x = 0; c.forEach(function (v, i) { if (t(v) && typeof s[i] === 'number') x += s[i]; }); return x; },
    COUNTIF: function (a) { var t = crit(a[1]); return cells(a[0]).filter(function (v) { return v !== '' && t(v); }).length; },
    AVERAGEIF: function (a) { var c = cells(a[0]), t = crit(a[1]), s = a[2] ? cells(a[2]) : c, x = 0, n = 0; c.forEach(function (v, i) { if (t(v) && typeof s[i] === 'number') { x += s[i]; n++; } }); if (!n) throw Err('#DIV/0!'); return x / n; },
    VLOOKUP: function (a) { var k = scalar(a[0]), rows = a[1].rows, ci = toNum(a[2]) - 1, exact = a.length > 3 ? !toBool(a[3]) : false, hit = null, kl = typeof k === 'string' ? k.toLowerCase() : k;
      for (var i = 0; i < rows.length; i++) { var x = rows[i][0], xl = typeof x === 'string' ? x.toLowerCase() : x; if (xl === kl) { hit = rows[i]; break; } if (!exact && typeof x === 'number' && typeof k === 'number' && x <= k) hit = rows[i]; }
      if (!hit || ci < 0 || ci >= hit.length) throw Err('#N/A'); return hit[ci]; },
    CONCAT: function (a) { return flat(a, true).map(function (x) { return show(x); }).join(''); }, CONCATENATE: function (a) { return FN.CONCAT(a); },
    LEN: function (a) { return toStr(a[0]).length; }, LEFT: function (a) { return toStr(a[0]).slice(0, a.length > 1 ? toNum(a[1]) : 1); }, RIGHT: function (a) { var s = toStr(a[0]), n = a.length > 1 ? toNum(a[1]) : 1; return n ? s.slice(-n) : ''; },
    MID: function (a) { return toStr(a[0]).substr(toNum(a[1]) - 1, toNum(a[2])); }, UPPER: function (a) { return toStr(a[0]).toUpperCase(); }, LOWER: function (a) { return toStr(a[0]).toLowerCase(); }, TRIM: function (a) { return toStr(a[0]).trim(); },
    TEXT: function (a) { return fmtNum(toNum(a[0]), toStr(a[1])); }, VALUE: function (a) { return toNum(a[0]); },
    TODAY: function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); },
    NOW: function () { var d = new Date(); return FN.TODAY() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); },
    YEAR: function (a) { return new Date(toStr(a[0])).getFullYear(); }, MONTH: function (a) { return new Date(toStr(a[0])).getMonth() + 1; }, DAY: function (a) { return new Date(toStr(a[0])).getDate(); },
    PI: function () { return Math.PI; }, RAND: function () { return Math.random(); }
  };
  FN.AVG = FN.AVERAGE;
  function toBool(v) { v = scalar(v); if (typeof v === 'string') { if (/^true$/i.test(v)) return true; if (/^false$/i.test(v) || v === '') return false; throw Err('#VALUE!'); } return !!v; }
  function evalFormula(src, look) { // look(sheet名或null, r, c) → 值
    var tk = tokenize(src), i = 0;
    function peek(v) { return tk[i] && tk[i].t === 'op' && tk[i].v === v; }
    function take(v) { if (peek(v)) { i++; return true; } return false; }
    function cmp() { var a = cat(); while (tk[i] && tk[i].t === 'op' && /^(=|<>|<|>|<=|>=)$/.test(tk[i].v)) { var op = tk[i++].v, b = cat(), x = scalar(a), y = scalar(b);
        if (typeof x === 'string' && typeof y === 'string') { x = x.toLowerCase(); y = y.toLowerCase(); } else if (typeof x !== typeof y) { var nx = x === '' ? 0 : x, ny = y === '' ? 0 : y; x = nx; y = ny; }
        a = op === '=' ? x === y : op === '<>' ? x !== y : op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y; } return a; }
    function cat() { var a = add(); while (take('&')) a = toStr(a) + toStr(add()); return a; }
    function add() { var a = mul(); for (;;) { if (take('+')) a = toNum(a) + toNum(mul()); else if (take('-')) a = toNum(a) - toNum(mul()); else return a; } }
    function mul() { var a = pow(); for (;;) { if (take('*')) a = toNum(a) * toNum(pow()); else if (take('/')) { var d = toNum(pow()); if (!d) throw Err('#DIV/0!'); a = toNum(a) / d; } else return a; } }
    function pow() { var a = un(); while (take('^')) a = Math.pow(toNum(a), toNum(un())); return a; }
    function un() { if (take('-')) return -toNum(un()); if (take('+')) return toNum(un()); var a = prim(); while (take('%')) a = toNum(a) / 100; return a; }
    function prim() {
      var t = tk[i++]; if (!t) throw Err('#ERROR!');
      if (t.t === 'num' || t.t === 'str') return t.v;
      if (t.t === 'ref' && t.whole) { var sz = look(t.sheet, -1, -1), wp = t.whole.split(':'), isCol = /[A-Za-z]/.test(wp[0]), x0 = isCol ? colIdx(wp[0]) : +wp[0] - 1, x1 = isCol ? colIdx(wp[1]) : +wp[1] - 1, rws = [];
        for (var wr = isCol ? 0 : Math.min(x0, x1); wr <= (isCol ? sz.r - 1 : Math.min(Math.max(x0, x1), sz.r - 1)); wr++) { var wrow = []; for (var wc = isCol ? Math.min(x0, x1) : 0; wc <= (isCol ? Math.min(Math.max(x0, x1), sz.c - 1) : sz.c - 1); wc++) wrow.push(look(t.sheet, wr, wc)); rws.push(wrow); } return { range: true, rows: rws.length ? rws : [['']] }; }
      if (t.t === 'ref') { var p = refRC(t.a); if (!t.b) return look(t.sheet, p.r, p.c); var q = refRC(t.b), rows = [];
        for (var r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) { var row = []; for (var c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) row.push(look(t.sheet, r, c)); rows.push(row); } return { range: true, rows: rows }; }
      if (t.t === 'id') {
        if (t.v === 'TRUE') return true; if (t.v === 'FALSE') return false;
        if (!take('(')) throw Err('#NAME?');
        if (t.v === 'IFERROR') { var v; try { v = scalar(cmp()); } catch (e) { if (!isErr(e)) throw e; var depth = 0; while (tk[i] && !(depth === 0 && peek(','))) { if (peek('(')) depth++; if (peek(')')) { if (!depth) break; depth--; } i++; } v = e; }
          var alt = ''; if (take(',')) { if (isErr(v)) alt = scalar(cmp()); else { var d2 = 0; while (tk[i] && !(d2 === 0 && peek(')'))) { if (peek('(')) d2++; if (peek(')')) d2--; i++; } } } if (!take(')')) throw Err('#ERROR!'); return isErr(v) ? alt : v; }
        var args = []; if (!take(')')) { do { args.push(peek(',') || peek(')') ? '' : cmp()); } while (take(',')); if (!take(')')) throw Err('#ERROR!'); }
        var fn = FN[t.v]; if (!fn) throw Err('#NAME?'); return fn(args);
      }
      if (t.t === 'op' && t.v === '(') { var x = cmp(); if (!take(')')) throw Err('#ERROR!'); return x; }
      throw Err('#ERROR!');
    }
    var out = cmp(); if (i < tk.length) throw Err('#ERROR!'); return scalar(out);
  }
  // 把公式里的格子地址整体挪一下（往下填、粘贴、插入行列时用）；fn(r, c, 行锁, 列锁) → [r, c] 或 null
  function mapRefs(f, fn) {
    return f.replace(/("(?:[^"]|"")*")|((?:'[^']+'|[A-Za-z_一-龥][\w一-龥]*)!)?(\$?)\b([A-Za-z]{1,3})(\$?)(\d+)\b(?![\w(])/g, function (all, str, sh, ca, cn, ra, rn) {
      if (str) return str; if (sh) return all;
      var p = fn(+rn - 1, colIdx(cn), !!ra, !!ca); if (!p) return '#REF!'; if (p[0] < 0 || p[1] < 0) return '#REF!';
      return ca + colName(p[1]) + ra + (p[0] + 1);
    });
  }
  function shiftF(f, dr, dc) { return mapRefs(f, function (r, c, ar, ac) { return [ar ? r : r + dr, ac ? c : c + dc]; }); }

  /* ---------- 一个表格区 ---------- */
  function Sheet(box) {
    var S = this, cur = 0, sel = { r: 0, c: 0, r2: 0, c2: 0 }, editing = null, busy = false, clip = null, uid = 'oes' + Math.random().toString(36).slice(2, 7);
    box.classList.add('oes'); box.setAttribute('data-oes', uid);
    var css = gen('style'); D.head.appendChild(css);
    var bar = gen('div', 'oes-bar'), corner = gen('div', 'oes-corner'), cols = gen('div', 'oes-cols'), rows = gen('div', 'oes-rows'), over = gen('div', 'oes-over'), tabs = gen('div', 'oes-tabs'), menu = gen('div', 'oes-menu');
    var selBox = gen('div', 'oes-sel'), actBox = gen('div', 'oes-act'), fillH = gen('div', 'oes-fill'), fillBox = gen('div', 'oes-fillbox'), inp = gen('textarea', 'oes-in');
    inp.setAttribute('spellcheck', 'false'); inp.setAttribute('autocomplete', 'off'); inp.setAttribute('rows', '1'); inp.setAttribute('wrap', 'off'); menu.hidden = true; fillBox.hidden = true;
    var copyBox = gen('div', 'oes-copy'); copyBox.hidden = true;
    [selBox, actBox, copyBox, fillBox, fillH, inp].forEach(function (x) { over.appendChild(x); });
    function tables() { return [].slice.call(box.querySelectorAll(':scope > table')); }
    function T() { var t = tables(); cur = clamp(cur, 0, Math.max(0, t.length - 1)); return t[cur]; }
    function nR(t) { return (t || T()).rows.length; }
    function nC(t) { t = t || T(); return t.rows[0] ? t.rows[0].cells.length : 0; }
    function cell(r, c, t) { t = t || T(); return t.rows[r] ? t.rows[r].cells[c] || null : null; }
    function newTable(name, r, c) { var t = el('table', { 'data-name': name }), b = el('tbody'); t.appendChild(b); for (var i = 0; i < r; i++) { var tr = el('tr'); for (var j = 0; j < c; j++) tr.appendChild(el('td')); b.appendChild(tr); } return t; }
    function normalize() { // 每行格子数补齐
      if (!tables().length) box.appendChild(newTable(msg('表') + '1', 60, 20));
      tables().forEach(function (t, i) {
        if (!t.getAttribute('data-name')) t.setAttribute('data-name', msg('表') + (i + 1));
        if (!t.rows.length) { var b = t.tBodies[0] || t.appendChild(el('tbody')); b.appendChild(el('tr')); }
        var n = 1; [].forEach.call(t.rows, function (r) { n = Math.max(n, r.cells.length); });
        [].forEach.call(t.rows, function (r) { while (r.cells.length < n) r.appendChild(el('td')); });
      });
    }
    function ensure(r, c) { var t = T(); while (nR(t) <= r) { var tr = el('tr'); for (var j = 0; j < nC(t); j++) tr.appendChild(el('td')); (t.tBodies[t.tBodies.length - 1] || t).appendChild(tr); } while (nC(t) <= c) [].forEach.call(t.rows, function (x) { x.appendChild(el('td')); }); }
    function colW(c, t) { t = t || T(); var cg = t.querySelector(':scope > colgroup'), co = cg && cg.children[c], w = co ? parseFloat(co.style.width) : 0; return w || DEF_W; }
    function setColW(c, w) { var t = T(), cg = t.querySelector(':scope > colgroup'); if (!cg) { cg = el('colgroup'); t.insertBefore(cg, t.firstChild); } while (cg.children.length <= c) cg.appendChild(el('col')); cg.children[c].style.width = Math.round(w) + 'px'; }

    /* 取值、重算 */
    function raw(td) { if (!td) return ''; var f = td.getAttribute('data-f'); if (f) return f; var v = td.getAttribute('data-v'); if (v != null) { var fm = td.getAttribute('data-fmt') || ''; return /%/.test(fm) ? fmtNum(+v, '0.' + '0'.repeat(Math.max(0, (String(+(+v * 100).toPrecision(12)).split('.')[1] || '').length)) + '%').replace(/\.%$/, '%') : String(+v); } return td.textContent; }
    function recalc() {
      var ts = tables(), cache = {}, doing = {}, names = ts.map(function (t) { return t.getAttribute('data-name'); });
      function look(si) { return function (sh, r, c) { var k = si; if (sh != null) { k = names.indexOf(sh); if (k < 0) throw Err('#REF!'); } if (r < 0) return { r: nR(ts[k]), c: nC(ts[k]) }; return val(k, r, c); }; }
      function val(si, r, c) {
        var key = si + ',' + r + ',' + c; if (key in cache) return cache[key];
        var td = cell(r, c, ts[si]), v; if (!td) return '';
        var f = td.getAttribute('data-f');
        if (f) { if (doing[key]) throw Err(isEn() ? '#CYCLE!' : '#循环!'); doing[key] = 1; try { v = evalFormula(f.slice(1), look(si)); if (typeof v === 'number' && !isFinite(v)) v = Err('#NUM!'); } catch (e) { v = isErr(e) ? e : Err('#ERROR!'); } doing[key] = 0; }
        else if (td.hasAttribute('data-v')) v = +td.getAttribute('data-v');
        else { var t = td.textContent, n = td.getAttribute('data-t') === 'n' ? parseNum(t) : null; v = n != null ? n : t; }
        cache[key] = v; return v;
      }
      ts.forEach(function (t, si) { [].forEach.call(t.querySelectorAll('td[data-f],th[data-f]'), function (td) {
        var v = val(si, td.parentNode.rowIndex, td.cellIndex), s = show(v, td.getAttribute('data-fmt'));
        if (td.textContent !== s) td.textContent = s;
        if (typeof v === 'number') td.setAttribute('data-t', 'n'); else if (isErr(v)) td.setAttribute('data-t', 'e'); else td.removeAttribute('data-t');
      }); });
      S.val = val;
    }
    function setRaw(td, text) { // 用户往格子里填东西
      text = String(text == null ? '' : text); ['data-f', 'data-v', 'data-t'].forEach(function (a) { td.removeAttribute(a); });
      if (text[0] === "'") { td.textContent = text.slice(1); return; } // 开头一个 '：后面的原样当成字（比如 001）
      if (/^[=＝+]/.test(text) && text.length > 1 && !(text[0] === '+' && parseNum(text) != null)) { var fm0 = '=' + (text[0] === '+' ? text : text.slice(1)), open = fm0.replace(/"(?:[^"]|"")*"/g, '').split('(').length - fm0.replace(/"(?:[^"]|"")*"/g, '').split(')').length; if (open > 0) fm0 += ')'.repeat(open); td.setAttribute('data-f', fm0); return; }
      if (text.indexOf('\n') >= 0) { td.style.whiteSpace = 'pre-wrap'; td.style.height = 'auto'; td.textContent = text; return; }
      var n = text.trim() === '' ? null : parseNum(text), fm = td.getAttribute('data-fmt');
      if (n == null) { td.textContent = text; return; }
      if (!fm && /[%％]\s*$/.test(text)) { fm = '0' + (/\.(\d+)/.test(text) ? '.' + '0'.repeat(/\.(\d+)/.exec(text)[1].length) : '') + '%'; td.setAttribute('data-fmt', fm); }
      else if (!fm && /^\s*[¥￥$]/.test(text)) { fm = text.trim()[0].replace('￥', '¥') + '#,##0' + (/\.(\d+)/.test(text) ? '.' + '0'.repeat(/\.(\d+)/.exec(text)[1].length) : ''); td.setAttribute('data-fmt', fm); }
      else if (!fm && /\d,\d{3}/.test(text)) { fm = '#,##0' + (/\.(\d+)/.test(text) ? '.' + '0'.repeat(/\.(\d+)/.exec(text)[1].length) : ''); td.setAttribute('data-fmt', fm); }
      td.setAttribute('data-t', 'n');
      if (fm) { td.setAttribute('data-v', String(n)); td.textContent = fmtNum(n, fm); } else td.textContent = String(+n.toPrecision(15));
    }
    function reshow(td) { var fm = td.getAttribute('data-fmt'); if (td.hasAttribute('data-f')) return; var n = td.hasAttribute('data-v') ? +td.getAttribute('data-v') : td.getAttribute('data-t') === 'n' ? parseNum(td.textContent) : null; if (n == null) return; if (fm) { td.setAttribute('data-v', String(n)); td.textContent = fmtNum(n, fm); } else { td.removeAttribute('data-v'); td.textContent = String(+n.toPrecision(15)); } }
    function done(label) { // 一步做完：重算、画、交给编辑功能记下来
      if ((label !== '粘贴' && label !== 'Paste') || (clip && clip.cut)) copyAt = null;
      recalc(); layout(); draw();
      var api = W.__oe && W.__oe.api; if (api && api.commit) { busy = true; try { if (api.commit(box, msg(label || '改表格'))) S.at = Date.now(); } finally { busy = false; } }
    }

    /* 画：行号列标、选框 */
    function layout() {
      var t = T(), ts = tables(), rule = '';
      ts.forEach(function (x, i) { rule += '[data-oes="' + uid + '"] > table:nth-of-type(' + (i + 1) + '){display:' + (i === cur ? 'block' : 'none') + '}'; for (var c = 0; c < nC(x); c++) { var w = colW(c, x); if (w !== DEF_W) rule += '[data-oes="' + uid + '"] > table:nth-of-type(' + (i + 1) + ') tr > *:nth-child(' + (c + 1) + '){width:' + w + 'px;min-width:' + w + 'px;max-width:' + w + 'px}'; } });
      ts.forEach(function (x, i) { if (x.hasAttribute('data-freeze')) rule += '[data-oes="' + uid + '"] > table:nth-of-type(' + (i + 1) + ') tr:first-child > *{position:sticky;top:0;z-index:3;box-shadow:0 1px 0 var(--oes-line),0 3px 6px -3px rgba(0,0,0,.25)}'; });
      ts.forEach(function (x, i) { rule += cfRules(x, i); });
      var spN = 0, endR = Math.min(nR(t) - 1, dataEnd(t)); // 只管眼前这张表
      for (var sr = 0; sr <= endR && spN < 400; sr++) { var trS = t.rows[sr]; for (var sc = 0; sc < trS.cells.length - 1; sc++) { var tdS = trS.cells[sc]; if (!tdS.firstChild || tdS.getAttribute('data-t') || tdS.hasAttribute('data-mg') || tdS.colSpan > 1 || /wrap|normal/.test(tdS.style.whiteSpace) || tdS.style.textAlign === 'center' || tdS.style.textAlign === 'right') continue; var nxS = trS.cells[sc + 1]; if (nxS.firstChild || nxS.hasAttribute('data-mg')) continue; if (tdS.scrollWidth <= tdS.clientWidth + 1) continue; rule += '[data-oes="' + uid + '"] > table:nth-of-type(' + (cur + 1) + ') tr:nth-child(' + (sr + 1) + ') > :nth-child(' + (sc + 1) + '){overflow:visible;position:relative;z-index:1}'; spN++; } }
      if (css.textContent !== rule) css.textContent = rule;
      chartDraw();
      var fz = bar.querySelector('[data-a=freeze]'); if (fz) fz.classList.toggle('on', t.hasAttribute('data-freeze'));
      var h = ''; for (var c = 0; c < nC(t); c++) h += '<div class="oes-ch" data-c="' + c + '">' + colName(c) + '<i data-rs="' + c + '"></i></div>'; if (cols.__h !== h) { cols.innerHTML = h; cols.__h = h; }
      var hr = ''; for (var r = 0; r < nR(t); r++) hr += '<div class="oes-rh" data-r="' + r + '">' + (r + 1) + '</div>'; if (rows.__h !== hr) { rows.innerHTML = hr; rows.__h = hr; }
      var th = ts.map(function (x, i) { return '<button class="oes-tab' + (i === cur ? ' on' : '') + '" data-tab="' + i + '">' + esc(x.getAttribute('data-name')) + '</button>'; }).join('') + '<button class="oes-tab add" data-tab="+" title="' + esc(msg('加一张表')) + '">＋</button><span class="oes-stat"></span>';
      if (tabs.__h !== th) { tabs.innerHTML = th; tabs.__h = th; }
    }
    function anchorOf(td) { if (td && td.hasAttribute('data-mg')) { var a = td.getAttribute('data-mg').split(','); return cell(+a[0], +a[1]) || td; } return td; }
    function rectOf(r, c, r2, c2) { var a = anchorOf(cell(r, c)), b = anchorOf(cell(r2 == null ? r : r2, c2 == null ? c : c2)); if (!a || !b) return null; var o = over.getBoundingClientRect(), x = a.getBoundingClientRect(), y = b.getBoundingClientRect(), L = Math.min(x.left, y.left), Tp = Math.min(x.top, y.top); return { left: L - o.left, top: Tp - o.top, width: Math.max(x.right, y.right) - L, height: Math.max(x.bottom, y.bottom) - Tp }; }
    function remerge(t) { // 按锚点上的跨几行几列，重新标一遍哪些格子被盖住
      t = t || T(); [].forEach.call(t.querySelectorAll('[data-mg]'), function (x) { x.removeAttribute('data-mg'); });
      [].forEach.call(t.querySelectorAll('td[colspan],td[rowspan],th[colspan],th[rowspan]'), function (a) {
        var r = a.parentNode.rowIndex, c = a.cellIndex, rs = Math.min(a.rowSpan, nR(t) - r), cs = Math.min(a.colSpan, nC(t) - c);
        if (rs < 2 && cs < 2) { a.removeAttribute('rowspan'); a.removeAttribute('colspan'); return; }
        if (rs > 1) a.setAttribute('rowspan', rs); else a.removeAttribute('rowspan'); if (cs > 1) a.setAttribute('colspan', cs); else a.removeAttribute('colspan');
        for (var i = r; i < r + rs; i++) for (var j = c; j < c + cs; j++) if (i !== r || j !== c) { var x = cell(i, j, t); if (x) { x.removeAttribute('colspan'); x.removeAttribute('rowspan'); x.setAttribute('data-mg', r + ',' + c); } }
      });
    }
    function spanFix(isRow, at, cnt) { // 插入（cnt>0）或删除（cnt<0）行列之前：跨过这里的合并，跟着变长变短
      [].forEach.call(T().querySelectorAll('td[colspan],td[rowspan],th[colspan],th[rowspan]'), function (a) {
        var p = isRow ? a.parentNode.rowIndex : a.cellIndex, sp = isRow ? a.rowSpan : a.colSpan, nm = isRow ? 'rowspan' : 'colspan'; if (sp < 2) return;
        if (cnt > 0) { if (at > p && at < p + sp) a.setAttribute(nm, sp + cnt); }
        else { var lo = Math.max(at, p + 1), hi = Math.min(at - cnt, p + sp), cut = Math.max(0, hi - lo); if (cut) a.setAttribute(nm, sp - cut); }
      });
    }
    function place(e, q, pad) { if (!q) { e.hidden = true; return; } e.hidden = false; e.style.left = q.left - (pad || 0) + 'px'; e.style.top = q.top - (pad || 0) + 'px'; e.style.width = q.width + (pad || 0) * 2 + 'px'; e.style.height = q.height + (pad || 0) * 2 + 'px'; }
    function norm() { return { r: Math.min(sel.r, sel.r2), c: Math.min(sel.c, sel.c2), r2: Math.max(sel.r, sel.r2), c2: Math.max(sel.c, sel.c2) }; }
    function draw() {
      var t = T(); if (!t) return; sel.r = clamp(sel.r, 0, nR() - 1); sel.r2 = clamp(sel.r2, 0, nR() - 1); sel.c = clamp(sel.c, 0, nC() - 1); sel.c2 = clamp(sel.c2, 0, nC() - 1);
      var n = norm(), o = over.getBoundingClientRect(), first = t.rows[0], filt = filterOf(t);
      var plain = function (x) { return x && !x.hasAttribute('data-mg') && !x.hasAttribute('colspan') && !x.hasAttribute('rowspan'); }, vrow = null;
      for (var vi = 0; vi < t.rows.length && !vrow; vi++) if (!t.rows[vi].hasAttribute('data-hide')) vrow = t.rows[vi];
      [].forEach.call(cols.children, function (d, c) { var cc = (vrow || first).cells[c]; if (!plain(cc)) for (var i = 0; i < t.rows.length; i++) if (!t.rows[i].hasAttribute('data-hide') && plain(t.rows[i].cells[c])) { cc = t.rows[i].cells[c]; break; } var x = cc.getBoundingClientRect(); d.style.left = x.left - o.left + 'px'; d.style.width = x.width + 'px'; d.classList.toggle('on', c >= n.c && c <= n.c2); d.classList.toggle('flt', !!filt[c]); });
      [].forEach.call(rows.children, function (d, r) { var tr = t.rows[r], cc = tr.cells[0]; if (!plain(cc)) for (var j = 0; j < tr.cells.length; j++) if (plain(tr.cells[j])) { cc = tr.cells[j]; break; } var x = cc.getBoundingClientRect(); d.style.display = tr.hasAttribute('data-hide') ? 'none' : ''; d.style.top = x.top - o.top + 'px'; d.style.height = x.height + 'px'; d.classList.toggle('on', r >= n.r && r <= n.r2); });
      place(copyBox, copyAt && copyAt.t === t ? rectOf(copyAt.r, copyAt.c, copyAt.r2, copyAt.c2) : null);
      place(selBox, rectOf(n.r, n.c, n.r2, n.c2)); place(actBox, rectOf(sel.r, sel.c));
      var q = rectOf(n.r, n.c, n.r2, n.c2); if (q && !editing) { fillH.hidden = false; fillH.style.left = q.left + q.width - 4 + 'px'; fillH.style.top = q.top + q.height - 4 + 'px'; } else fillH.hidden = true;
      place(inp, editing ? rectOf(editing.r, editing.c) : rectOf(sel.r, sel.c), 0); inp.hidden = false; inp.classList.toggle('idle', !editing); if (editing) { var ln = inp.value.split('\n').length; if (ln > 1) inp.style.height = Math.max(parseFloat(inp.style.height) || 0, ln * 22 + 6) + 'px'; }
      var td = cell(sel.r, sel.c), nm = bar.querySelector('.oes-name'), fx = bar.querySelector('.oes-fx');
      if (nm) nm.textContent = n.r === n.r2 && n.c === n.c2 ? addr(sel.r, sel.c) : addr(n.r, n.c) + ':' + addr(n.r2, n.c2);
      if (fx && D.activeElement !== fx && !editing) fx.value = raw(td);
      var bb = bar.querySelector('[data-a=bold]'); if (bb && td) bb.classList.toggle('on', /bold|[6-9]00/.test(td.style.fontWeight));
      var fs = bar.querySelector('.oes-fmt'); if (fs && td) fs.value = td.getAttribute('data-fmt') || '';
      var st = tabs.querySelector('.oes-stat'), nums = [], cnt = 0;
      if (st) { if (n.r !== n.r2 || n.c !== n.c2) { each(function (x) { if (x.textContent !== '') cnt++; var v = x.hasAttribute('data-v') ? +x.getAttribute('data-v') : x.getAttribute('data-t') === 'n' ? parseNum(x.textContent) : null; if (v != null) nums.push(v); }); var sm = nums.reduce(function (a, b) { return a + b; }, 0); st.textContent = nums.length ? (isEn() ? 'Sum ' + fmtNum(+sm.toPrecision(12), '#,##0.##'.replace('.##', sm % 1 ? '.00' : '')) + '  Avg ' + fmtNum(sm / nums.length, '#,##0.00') + '  Count ' + cnt : '求和 ' + fmtNum(+sm.toPrecision(12), '#,##0.##'.replace('.##', sm % 1 ? '.00' : '')) + '　平均 ' + fmtNum(sm / nums.length, '#,##0.00') + '　计数 ' + cnt) : cnt ? (isEn() ? 'Count ' + cnt : '计数 ' + cnt) : ''; } else st.textContent = ''; }
    }
    function each(fn) { var n = norm(); for (var r = n.r; r <= n.r2; r++) for (var c = n.c; c <= n.c2; c++) { var td = cell(r, c); if (td) fn(td, r, c); } }
    function reveal() { var td = cell(sel.r2, sel.c2), t = T(); if (!td) return; var a = td.getBoundingClientRect(), b = t.getBoundingClientRect(); if (a.left < b.left) t.scrollLeft -= b.left - a.left; else if (a.right > b.left + t.clientWidth) t.scrollLeft += a.right - b.left - t.clientWidth; if (a.top < b.top) t.scrollTop -= b.top - a.top; else if (a.bottom > b.top + t.clientHeight) t.scrollTop += a.bottom - b.top - t.clientHeight; }
    function go(r, c, extend) { r = Math.max(0, r); c = Math.max(0, c); ensure(extend ? Math.min(r, nR() - 1) : r, extend ? Math.min(c, nC() - 1) : c); r = Math.min(r, nR() - 1); c = Math.min(c, nC() - 1);
      if (!extend) { var dr = Math.sign(r - sel.r), dc = Math.sign(c - sel.c), tg = cell(r, c), cur0 = sel.r + ',' + sel.c;
        if (tg && tg.getAttribute('data-mg') === cur0 && (dr || dc)) while (cell(r + dr, c + dc) && cell(r, c).getAttribute('data-mg') === cur0) { r += dr; c += dc; }
        while (dr && !dc && T().rows[r].hasAttribute('data-hide') && T().rows[r + dr]) r += dr;
        tg = cell(r, c); if (tg && tg.hasAttribute('data-mg')) { var mg = tg.getAttribute('data-mg').split(','); r = +mg[0]; c = +mg[1]; } }
      if (extend) { sel.r2 = r; sel.c2 = c; } else sel = { r: r, c: c, r2: r, c2: c }; layout(); reveal(); draw(); }

    /* 改格子 */
    function startEdit(text, keep) {
      var td = cell(sel.r, sel.c); if (!td) return; editing = { r: sel.r, c: sel.c, old: raw(td), mode: text == null ? 'edit' : 'enter' };
      if (text !== true) { inp.value = text != null ? text : editing.old; if (keep) inp.select(); else inp.setSelectionRange(inp.value.length, inp.value.length); } // true：字已经打进输入框里了
      inp.style.textAlign = 'left'; draw(); focus();
      var fx = bar.querySelector('.oes-fx'); if (fx) fx.value = inp.value;
    }
    function endEdit(save, dr, dc) {
      if (!editing) return; var e = editing, v = inp.value; editing = null; inp.value = ''; focus();
      if (save && v !== e.old) { setRaw(cell(e.r, e.c), v); sel = { r: e.r, c: e.c, r2: e.r, c2: e.c }; done('改格子'); }
      if (dr || dc) go(e.r + (dr || 0), e.c + (dc || 0)); else draw();
    }
    function focus() { if (D.activeElement !== inp) inp.focus({ preventScroll: true }); }
    inp.addEventListener('input', function () { if (!editing) { if (inp.value === '') return; startEdit(true); } var fx = bar.querySelector('.oes-fx'); if (fx) fx.value = inp.value; });
    inp.addEventListener('compositionstart', function () { if (!editing) startEdit(true); });
    inp.addEventListener('blur', function () { setTimeout(function () { if (editing && D.activeElement !== inp) endEdit(true); }, 0); });
    ['keyup', 'keypress'].forEach(function (k) { inp.addEventListener(k, function (e) { e.stopPropagation(); }); });

    /* 鼠标 */
    function under(td, x) { while (td && td.nextElementSibling && x > td.getBoundingClientRect().right) td = td.nextElementSibling; return td; } /* 点在盖过来的长字上：算底下那一格 */
    function hit(e) { var td = e.target.closest ? e.target.closest('td,th') : null; if (td && td.closest('table') === T()) td = under(td, e.clientX); return td && td.closest('table') === T() ? { r: td.parentNode.rowIndex, c: td.cellIndex } : null; }
    function hitXY(x, y) { var t = T(), o = t.getBoundingClientRect(); x = clamp(x, o.left + 1, o.left + t.clientWidth - 2); y = clamp(y, o.top + 1, o.top + t.clientHeight - 2); var e = D.elementFromPoint(x, y), td = e && e.closest ? e.closest('td,th') : null; if (td && td.closest('table') === t) td = under(td, x); return td && td.closest('table') === t ? { r: td.parentNode.rowIndex, c: td.cellIndex } : null; }
    var touchAt = null, lastTouch = 0;
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 1 && e.target.closest && e.target.closest('td,th,.oes-ch,.oes-rh')) touchAt = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.target }; else touchAt = null; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      lastTouch = Date.now(); var a = touchAt, p = e.changedTouches[0]; touchAt = null; if (!a || Math.abs(p.clientX - a.x) + Math.abs(p.clientY - a.y) > 10) return; // 手指挪过了：是在滚动
      var td = a.t.closest('td,th'); if (td) td = under(td, p.clientX); var ch = a.t.closest('.oes-ch'), rh = a.t.closest('.oes-rh'); e.preventDefault(); if (editing) endEdit(true);
      if (ch) { sel = { r: 0, c: +ch.dataset.c, r2: nR() - 1, c2: +ch.dataset.c }; return draw(); } if (rh) { sel = { r: +rh.dataset.r, c: 0, r2: +rh.dataset.r, c2: nC() - 1 }; return draw(); }
      if (!td || td.closest('table') !== T()) return; var r = td.parentNode.rowIndex, c = td.cellIndex, same = sel.r === r && sel.c === c && sel.r2 === r && sel.c2 === c;
      sel = { r: r, c: c, r2: r, c2: c }; draw(); if (same) startEdit(); // 已经选中的格子再点一下：开始改
    }, { passive: false });
    var dragging = null, tabCol = null, copyAt = null;
    box.addEventListener('mousedown', function (e) {
      tabCol = null;
      if (Date.now() - lastTouch < 700) return; // 手指点出来的那一下，上面已经处理过
      if (e.target.closest('.oes-bar,.oes-tabs,.oes-menu') || e.target === inp) return;
      menu.hidden = true;
      if (e.target === fillH) { e.preventDefault(); dragging = { fill: norm() }; return; }
      var rs = e.target.getAttribute && e.target.getAttribute('data-rs');
      if (rs != null) { e.preventDefault(); dragging = { resize: +rs, x: e.clientX, w: colW(+rs) }; return; }
      var ch = e.target.closest('.oes-ch'), rh = e.target.closest('.oes-rh'), h = hit(e);
      if (editing && h && /^[=＝]/.test(inp.value)) { e.preventDefault(); var p = inp.selectionStart, a = addr(h.r, h.c); inp.value = inp.value.slice(0, p) + a + inp.value.slice(inp.selectionEnd); inp.setSelectionRange(p + a.length, p + a.length); inp.dispatchEvent(new Event('input')); return; }
      if (editing) endEdit(true);
      if (e.button === 2 && h) { var n = norm(); if (h.r >= n.r && h.r <= n.r2 && h.c >= n.c && h.c <= n.c2) return; }
      if (e.target === corner) { sel = { r: 0, c: 0, r2: nR() - 1, c2: nC() - 1 }; }
      else if (ch) { var c = +ch.dataset.c; sel = e.shiftKey ? { r: 0, c: sel.c, r2: nR() - 1, c2: c } : { r: 0, c: c, r2: nR() - 1, c2: c }; dragging = { col: true }; }
      else if (rh) { var r = +rh.dataset.r; sel = e.shiftKey ? { r: sel.r, c: 0, r2: r, c2: nC() - 1 } : { r: r, c: 0, r2: r, c2: nC() - 1 }; dragging = { row: true }; }
      else if (h) { if (e.shiftKey) { sel.r2 = h.r; sel.c2 = h.c; } else sel = { r: h.r, c: h.c, r2: h.r, c2: h.c }; dragging = { cell: true }; }
      else return;
      if (h && !e.shiftKey && !ch && !rh) { var mt = cell(h.r, h.c); if (mt && (mt.rowSpan > 1 || mt.colSpan > 1)) { sel.r2 = h.r + mt.rowSpan - 1; sel.c2 = h.c + mt.colSpan - 1; } }
      e.preventDefault(); focus(); draw();
    });
    W.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      if (dragging.resize != null) { setColW(dragging.resize, Math.max(30, dragging.w + e.clientX - dragging.x)); layout(); draw(); return; }
      var h = hitXY(e.clientX, e.clientY); if (!h) return;
      if (dragging.fill) { var n = dragging.fill, down = h.r > n.r2, right = h.c > n.c2 && !down; dragging.to = down ? { r: n.r, c: n.c, r2: h.r, c2: n.c2 } : right ? { r: n.r, c: n.c, r2: n.r2, c2: h.c } : null; place(fillBox, dragging.to ? rectOf(dragging.to.r, dragging.to.c, dragging.to.r2, dragging.to.c2) : null); return; }
      if (dragging.col) sel.c2 = h.c; else if (dragging.row) sel.r2 = h.r; else { sel.r2 = h.r; sel.c2 = h.c; }
      draw();
    });
    W.addEventListener('mouseup', function () {
      var d = dragging; dragging = null; if (!d) return;
      if (d.resize != null) return done('改列宽');
      if (d.fill) { fillBox.hidden = true; if (d.to) { fill(d.fill, d.to); sel = { r: d.to.r, c: d.to.c, r2: d.to.r2, c2: d.to.c2 }; done('填充'); } }
    });
    box.addEventListener('dblclick', function (e) {
      var rsd = e.target.getAttribute && e.target.getAttribute('data-rs'); if (rsd != null) { var cx = D.createElement('canvas').getContext('2d'), t0 = T(), wmax = 40; [].forEach.call(t0.rows, function (tr) { var td = tr.cells[+rsd]; if (!td || !td.textContent || td.colSpan > 1 || td.hasAttribute('data-mg')) return; var st = getComputedStyle(td); cx.font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily; wmax = Math.max(wmax, cx.measureText(td.textContent).width + 16); }); setColW(+rsd, Math.min(480, Math.ceil(wmax))); return done('自动列宽'); }
      var h = hit(e); if (h && !editing) { sel = { r: h.r, c: h.c, r2: h.r, c2: h.c }; startEdit(); } var tb = e.target.closest('.oes-tab'); if (tb && tb.dataset.tab !== '+') { var t = tables()[+tb.dataset.tab], nm = prompt(msg('表的名字'), t.getAttribute('data-name')); if (nm && nm.trim()) { renameSheet(t, nm.trim()); done('改表名'); } } });
    function renameSheet(t, nm) { var old = t.getAttribute('data-name'); nm = nm.replace(/[!'"]/g, ''); t.setAttribute('data-name', nm); tables().forEach(function (x) { [].forEach.call(x.querySelectorAll('[data-f]'), function (td) { var f = td.getAttribute('data-f'); if (f.indexOf(old + '!') >= 0) td.setAttribute('data-f', f.split(old + '!').join(nm + '!')); }); }); }
    function fill(src, to, plainCopy) { // 往下或往右拖着填：公式跟着挪，等差的数接着排，别的照抄
      var down = to.r2 > src.r2, h = src.r2 - src.r + 1, w = src.c2 - src.c + 1; ensure(to.r2, to.c2);
      function series(list) { var ns = list.map(function (td) { return td.hasAttribute('data-f') ? null : td.hasAttribute('data-v') ? +td.getAttribute('data-v') : td.getAttribute('data-t') === 'n' ? parseNum(td.textContent) : null; }); if (ns.length < 2 || ns.some(function (x) { return x == null; })) return null; var st = ns[1] - ns[0]; for (var i = 2; i < ns.length; i++) if (Math.abs(ns[i] - ns[i - 1] - st) > 1e-9) return null; return { last: ns[ns.length - 1], step: st }; }
      function bump(a, k) { if (plainCopy || a.hasAttribute('data-f') || a.getAttribute('data-t') === 'n') return null; var m = /^(.*?)(\d+)(\D*)$/.exec(a.textContent); return m ? m[1] + String(+m[2] + k).padStart(m[2].length, '0') + m[3] : null; }
      function copy(a, b, dr, dc, sv) { var f = a.getAttribute('data-f'); ['style', 'data-fmt'].forEach(function (k) { if (a.hasAttribute(k)) b.setAttribute(k, a.getAttribute(k)); else b.removeAttribute(k); }); if (sv != null) setRaw(b, String(sv)); else setRaw(b, f ? shiftF(f, dr, dc) : raw(a)); }
      if (down) for (var c = src.c; c <= src.c2; c++) { var list = []; for (var r = src.r; r <= src.r2; r++) list.push(cell(r, c)); var se = series(list); for (var r2 = src.r2 + 1; r2 <= to.r2; r2++) { var k = (r2 - src.r) % h, a = cell(src.r + k, c); copy(a, cell(r2, c), r2 - (src.r + k), 0, plainCopy ? null : h === 1 && bump(a, r2 - src.r) != null ? bump(a, r2 - src.r) : se ? +(se.last + se.step * (r2 - src.r2)).toPrecision(12) : null); } }
      else for (var r3 = src.r; r3 <= src.r2; r3++) { var l2 = []; for (var c2 = src.c; c2 <= src.c2; c2++) l2.push(cell(r3, c2)); var s2 = series(l2); for (var c3 = src.c2 + 1; c3 <= to.c2; c3++) { var k2 = (c3 - src.c) % w, a2 = cell(r3, src.c + k2); copy(a2, cell(r3, c3), 0, c3 - (src.c + k2), plainCopy ? null : w === 1 && bump(a2, c3 - src.c) != null ? bump(a2, c3 - src.c) : s2 ? +(s2.last + s2.step * (c3 - src.c2)).toPrecision(12) : null); } }
    }

    /* 键盘 */
    inp.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return;
      var mod = e.ctrlKey || e.metaKey, k = e.key;
      if (editing) {
        if (k === 'Enter' && e.altKey) { e.preventDefault(); var ps = inp.selectionStart; inp.value = inp.value.slice(0, ps) + '\n' + inp.value.slice(inp.selectionEnd); inp.setSelectionRange(ps + 1, ps + 1); inp.dispatchEvent(new Event('input')); draw(); }
        else if (k === 'Enter' && mod) { e.preventDefault(); var v0 = inp.value, e0 = editing, nn0 = norm(); editing = null; inp.value = ''; for (var rr0 = nn0.r; rr0 <= nn0.r2; rr0++) for (var cc0 = nn0.c; cc0 <= nn0.c2; cc0++) { var tdc = cell(rr0, cc0); if (tdc && !tdc.hasAttribute('data-mg')) setRaw(tdc, /^[=＝]/.test(v0) ? shiftF('=' + v0.slice(1), rr0 - e0.r, cc0 - e0.c) : v0); } done('填进选中的格子'); }
        else if (k === 'Enter') { e.preventDefault(); var er = editing.r, ec = editing.c; endEdit(true); if (tabCol != null && !e.shiftKey) { go(er + 1, tabCol); tabCol = null; } else go(er + (e.shiftKey ? -1 : 1), ec); }
        else if (k === 'Tab') { e.preventDefault(); if (tabCol == null) tabCol = editing.c; endEdit(true, 0, e.shiftKey ? -1 : 1); }
        else if (k === 'F2') { e.preventDefault(); editing.mode = editing.mode === 'edit' ? 'enter' : 'edit'; }
        else if (k === 'F4' && /^[=＝]/.test(inp.value)) { e.preventDefault(); var pos = inp.selectionStart, re = /\$?[A-Za-z]{1,3}\$?\d+/g, mm; var hitM = null; while ((mm = re.exec(inp.value))) if (mm.index <= pos) hitM = mm; if ((mm = hitM)) for (var once = 0; once < 1; once++) { var q = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(mm[0]), nx = !q[1] && !q[3] ? '$' + q[2] + '$' + q[4] : q[1] && q[3] ? q[2] + '$' + q[4] : !q[1] && q[3] ? '$' + q[2] + q[4] : q[2] + q[4]; inp.value = inp.value.slice(0, mm.index) + nx + inp.value.slice(mm.index + mm[0].length); inp.setSelectionRange(mm.index + nx.length, mm.index + nx.length); inp.dispatchEvent(new Event('input')); } }
        else if (/^Arrow/.test(k) && editing.mode === 'enter' && !/^[=＝]/.test(inp.value)) { e.preventDefault(); var d4 = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k]; tabCol = null; endEdit(true, d4[0], d4[1]); }
        else if (k === 'Escape') { e.preventDefault(); endEdit(false); }
        else if (mod && /^s$/i.test(k)) { endEdit(true); var ap = W.__oe && W.__oe.api; if (ap && ap.save) { e.preventDefault(); ap.save(); } }
        return;
      }
      if (mod && /^s$/i.test(k)) { var ap2 = W.__oe && W.__oe.api; if (ap2 && ap2.save) { e.preventDefault(); ap2.save(); } return; }
      if (mod && /^z$/i.test(k)) { e.preventDefault(); return act(e.shiftKey ? 'redo' : 'undo'); }
      if (mod && /^y$/i.test(k)) { e.preventDefault(); return act('redo'); }
      var mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (mv || /^(Home|End|PageUp|PageDown|Escape)$/.test(k)) tabCol = null;
      if (k === 'Escape' && copyAt) { copyAt = null; return draw(); }
      if (k === ' ' && e.shiftKey && mod) { e.preventDefault(); return selRegion(); }
      if (k === ' ' && (e.shiftKey || mod)) { e.preventDefault(); sel = e.shiftKey ? { r: sel.r, c: 0, r2: sel.r2, c2: nC() - 1 } : { r: 0, c: sel.c, r2: nR() - 1, c2: sel.c2 }; return draw(); } // Shift+空格选整行，Ctrl+空格选整列
      if ((k === 'PageDown' || k === 'PageUp') && !mod && !e.altKey) { e.preventDefault(); var pgN = Math.max(1, Math.floor(T().clientHeight / ROW_H) - 1); return go(sel.r + (k === 'PageDown' ? pgN : -pgN), sel.c, e.shiftKey); }
      if (k === 'End' && mod) { e.preventDefault(); var tE = T(), lr = dataEnd(tE), lc = nC(tE) - 1; while (lc > 0 && ![].some.call(tE.rows, function (tr) { return tr.cells[lc] && tr.cells[lc].textContent !== ''; })) lc--; return go(lr, lc, e.shiftKey); }
      if (mod && /^[iu]$/i.test(k)) { e.preventDefault(); return act(/i/i.test(k) ? 'italic' : 'underline'); }
      if (mod && /^[dr]$/i.test(k)) { e.preventDefault(); var nn = norm(), dn = /d/i.test(k); if (dn ? nn.r2 > nn.r : nn.c2 > nn.c) fill(dn ? { r: nn.r, c: nn.c, r2: nn.r, c2: nn.c2 } : { r: nn.r, c: nn.c, r2: nn.r2, c2: nn.c }, nn, true); else if (dn ? nn.r > 0 : nn.c > 0) fill(dn ? { r: nn.r - 1, c: nn.c, r2: nn.r - 1, c2: nn.c2 } : { r: nn.r, c: nn.c - 1, r2: nn.r2, c2: nn.c - 1 }, dn ? { r: nn.r - 1, c: nn.c, r2: nn.r, c2: nn.c2 } : { r: nn.r, c: nn.c - 1, r2: nn.r2, c2: nn.c }, true); return done('填充'); } // Ctrl+D 向下填，Ctrl+R 向右填
      if (mod && (k === ';' || k === '；')) { e.preventDefault(); setRaw(cell(sel.r, sel.c), FN.TODAY()); return done('填日期'); }
      if (e.altKey && k === '=') { e.preventDefault(); return act('sum'); }
      if ((k === 'PageDown' || k === 'PageUp') && mod) { e.preventDefault(); var nt = cur + (k === 'PageDown' ? 1 : -1); if (nt >= 0 && nt < tables().length) { cur = nt; sel = { r: 0, c: 0, r2: 0, c2: 0 }; layout(); draw(); } return; }
      if ((k === 'PageDown' || k === 'PageUp') && e.altKey) { e.preventDefault(); var pc = Math.max(1, Math.floor(T().clientWidth / DEF_W) - 1); return go(sel.r, sel.c + (k === 'PageDown' ? pc : -pc), e.shiftKey); }
      if (mod && !e.shiftKey && k === '5') { e.preventDefault(); return act('strike'); }
      if (mod && e.shiftKey && (e.code === 'Digit5' || e.code === 'Digit4')) { e.preventDefault(); return act('fmt', e.code === 'Digit5' ? '0%' : '¥#,##0.00'); }
      if (mod && e.shiftKey && /^l$/i.test(k)) { e.preventDefault(); return act('filter'); }
      if (mod && (k === '-' || e.code === 'Minus') && !e.shiftKey) { e.preventDefault(); var nm = norm(); return act(nm.r === 0 && nm.r2 === nR() - 1 && !(nm.c === 0 && nm.c2 === nC() - 1) ? 'col-' : 'row-'); }
      if (mod && e.shiftKey && (e.code === 'Equal' || k === '+')) { e.preventDefault(); var np = norm(); return act(np.r === 0 && np.r2 === nR() - 1 && !(np.c === 0 && np.c2 === nC() - 1) ? 'col<' : 'row^'); }
      if (mod && (k === "'" || e.code === 'Quote') && sel.r > 0) { e.preventDefault(); return startEdit(raw(cell(sel.r - 1, sel.c))); }
      if (mv) { e.preventDefault(); var r = e.shiftKey ? sel.r2 : sel.r, c = e.shiftKey ? sel.c2 : sel.c; if (mod) { var filled = function (rr, cc) { var x = cell(rr, cc); return x && x.textContent !== ''; }; var rr = r + mv[0], cc = c + mv[1], st = filled(rr, cc); while (cell(rr + mv[0], cc + mv[1]) && (st ? filled(rr + mv[0], cc + mv[1]) : !filled(rr, cc))) { rr += mv[0]; cc += mv[1]; } r = clamp(rr, 0, nR() - 1); c = clamp(cc, 0, nC() - 1); } else { r += mv[0]; c += mv[1]; } return go(r, c, e.shiftKey); }
      if (k === 'Tab') { e.preventDefault(); if (tabCol == null) tabCol = sel.c; return go(sel.r, sel.c + (e.shiftKey ? -1 : 1)); }
      if (k === 'Enter') { e.preventDefault(); if (tabCol != null && !e.shiftKey) { var tc0 = tabCol; tabCol = null; return go(sel.r + 1, tc0); } return go(sel.r + (e.shiftKey ? -1 : 1), sel.c); }
      if (k === 'F2') { e.preventDefault(); return startEdit(); }
      if (k === 'Home') { e.preventDefault(); return go(mod ? 0 : sel.r, 0, e.shiftKey); }
      if (k === 'Backspace' && sel.r === sel.r2 && sel.c === sel.c2) { e.preventDefault(); return startEdit(''); } // 退格：清掉并直接开始打
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); var any = false; each(function (td) { if (raw(td) !== '') { any = true; setRaw(td, ''); } }); if (any) done('清空'); return; }
      if (mod && /^a$/i.test(k)) { e.preventDefault(); return selRegion(); }
      if (mod && /^b$/i.test(k)) { e.preventDefault(); return act('bold'); }
      // 别的键：字会直接进输入框，由上面的 input 事件接手
    });

    /* 复制、粘贴 */
    function tsv() { var n = norm(), out = []; for (var r = n.r; r <= n.r2; r++) { var row = []; for (var c = n.c; c <= n.c2; c++) { var t = cell(r, c).textContent; row.push(/[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t); } out.push(row.join('\t')); } return out.join('\n'); }
    function parseTsv(t) { var rows = [], row = [], cur = '', q = false; t = t.replace(/\r\n?/g, '\n'); for (var i = 0; i < t.length; i++) { var ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"' && cur === '') q = true; else if (ch === '\t') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; } if (cur !== '' || row.length) { row.push(cur); rows.push(row); } return rows; }
    function onCopy(e, cut) { if (editing) return; var n = norm(), text = tsv(), cellsRaw = []; for (var r = n.r; r <= n.r2; r++) { var row = []; for (var c = n.c; c <= n.c2; c++) { var td = cell(r, c); row.push({ raw: raw(td), style: td.getAttribute('style'), fmt: td.getAttribute('data-fmt') }); } cellsRaw.push(row); } copyAt = { t: T(), r: n.r, c: n.c, r2: n.r2, c2: n.c2 }; setTimeout(draw, 0); clip = { text: text, r: n.r, c: n.c, cells: cellsRaw }; e.clipboardData.setData('text/plain', text); e.preventDefault(); if (cut) { each(function (td) { setRaw(td, ''); }); clip.cut = true; done('剪切'); } }
    inp.addEventListener('copy', function (e) { e.stopPropagation(); onCopy(e, false); });
    inp.addEventListener('cut', function (e) { e.stopPropagation(); onCopy(e, true); });
    inp.addEventListener('paste', function (e) {
      e.stopPropagation(); if (editing) return; var text = e.clipboardData.getData('text/plain'); if (text == null) return; e.preventDefault();
      var mine = clip && clip.text === text.replace(/\r\n?/g, '\n').replace(/\n$/, ''), grid = mine ? clip.cells : parseTsv(text).map(function (r) { return r.map(function (x) { return { raw: x }; }); }); if (!grid.length) return;
      var n = norm(), h = grid.length, w = Math.max.apply(null, grid.map(function (r) { return r.length; })), rep = (n.r2 - n.r + 1) % h === 0 && (n.c2 - n.c + 1) % w === 0, R = rep ? n.r2 - n.r + 1 : h, C = rep ? n.c2 - n.c + 1 : w;
      ensure(n.r + R - 1, n.c + C - 1);
      for (var i = 0; i < R; i++) for (var j = 0; j < C; j++) { var s = grid[i % h][j % w] || { raw: '' }, td = cell(n.r + i, n.c + j), v = s.raw;
        if (mine) { if (s.style) td.setAttribute('style', s.style); else td.removeAttribute('style'); if (s.fmt) td.setAttribute('data-fmt', s.fmt); else td.removeAttribute('data-fmt'); if (/^=/.test(v) && !clip.cut) v = shiftF(v, n.r + i - (clip.r + i % h), n.c + j - (clip.c + j % w)); }
        setRaw(td, v); }
      sel = { r: n.r, c: n.c, r2: n.r + R - 1, c2: n.c + C - 1 }; done('粘贴');
    });

    /* 行列 */
    function fixRefs(fn) { tables().forEach(function (t) { if (t !== T()) return; [].forEach.call(t.querySelectorAll('[data-f]'), function (td) { td.setAttribute('data-f', mapRefs(td.getAttribute('data-f'), fn)); }); }); }
    function insRow(at, cnt) { var t = T(); spanFix(true, at, cnt); for (var i = 0; i < cnt; i++) { var tr = el('tr'); for (var j = 0; j < nC(t); j++) tr.appendChild(el('td')); var ref = t.rows[at]; if (ref) ref.parentNode.insertBefore(tr, ref); else (t.tBodies[t.tBodies.length - 1] || t).appendChild(tr); } remerge(t); fixRefs(function (r, c) { return [r >= at ? r + cnt : r, c]; }); }
    function delRow(at, cnt) { var t = T(); cnt = Math.min(cnt, nR(t) - 1); if (cnt < 1) return; spanFix(true, at, -cnt); for (var i = 0; i < cnt; i++) t.rows[at].remove(); remerge(t); fixRefs(function (r, c) { return r >= at && r < at + cnt ? null : [r >= at + cnt ? r - cnt : r, c]; }); }
    function insCol(at, cnt) { var t = T(); spanFix(false, at, cnt); [].forEach.call(t.rows, function (tr) { for (var i = 0; i < cnt; i++) tr.insertBefore(el('td'), tr.cells[at] || null); }); var cg = t.querySelector(':scope > colgroup'); if (cg) for (var i = 0; i < cnt; i++) cg.insertBefore(el('col'), cg.children[at] || null); remerge(t); fixRefs(function (r, c) { return [r, c >= at ? c + cnt : c]; }); }
    function delCol(at, cnt) { var t = T(); cnt = Math.min(cnt, nC(t) - 1); if (cnt < 1) return; spanFix(false, at, -cnt); [].forEach.call(t.rows, function (tr) { for (var i = 0; i < cnt; i++) tr.cells[at].remove(); }); remerge(t); var cg = t.querySelector(':scope > colgroup'); if (cg) for (var i = 0; i < cnt; i++) if (cg.children[at]) cg.children[at].remove(); fixRefs(function (r, c) { return c >= at && c < at + cnt ? null : [r, c >= at + cnt ? c - cnt : c]; }); }
    function sortRows(desc) { var n = norm(), t = T(), c = sel.c, r0 = n.r, r1 = n.r2; if (r0 === r1) { r0 = 1; r1 = 1; while (r1 + 1 < nR() && cell(r1 + 1, c).textContent !== '' && !/^(合计|总计|小计|合計|總計|total$|sum$)/i.test(cell(r1 + 1, 0).textContent.trim())) r1++; } if (r1 <= r0) return; // 只点了一个格子：排它所在的这一片（第一行当表头，「合计」那行不动）
      var list = []; for (var r = r0; r <= r1; r++) list.push(t.rows[r]); if (list.some(function (tr) { return tr.querySelector('[data-mg],[colspan],[rowspan]'); })) return alert(msg('这几行里有合并的格子，先取消合并再排序')); var key = function (tr) { var td = tr.cells[c], v = td.hasAttribute('data-v') ? +td.getAttribute('data-v') : td.getAttribute('data-t') === 'n' ? parseNum(td.textContent) : null; return v != null ? v : td.textContent; };
      var sorted = list.slice().sort(function (a, b) { var x = key(a), y = key(b); if (x === '' && y !== '') return 1; if (y === '' && x !== '') return -1; var d = typeof x === 'number' && typeof y === 'number' ? x - y : typeof x === 'number' ? -1 : typeof y === 'number' ? 1 : String(x).localeCompare(String(y), 'zh'); return desc ? -d : d; });
      var after = t.rows[r1].nextSibling, par = t.rows[r0].parentNode; sorted.forEach(function (tr) { par.insertBefore(tr, after); });
      sorted.forEach(function (tr, i) { var was = r0 + list.indexOf(tr), now = r0 + i; if (was !== now) [].forEach.call(tr.querySelectorAll('[data-f]'), function (td) { td.setAttribute('data-f', mapRefs(td.getAttribute('data-f'), function (r, cc, ar) { return [r === was && !ar ? now : r, cc]; })); }); }); } // 指着自己这一行的公式，跟着行一起走
    function act(a, v) {
      var n = norm(), h = n.r2 - n.r + 1, w = n.c2 - n.c + 1, td0 = cell(sel.r, sel.c);
      if (a === 'undo' || a === 'redo') { var api = W.__oe && W.__oe.api; if (api && api[a]) api[a](); return; }
      if (a === 'strike') { var ons = td0.style.textDecoration.indexOf('line-through') < 0; each(function (td) { td.style.textDecoration = ons ? 'line-through' : ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('删除线'); }
      if (a === 'italic') { var oni = td0.style.fontStyle !== 'italic'; each(function (td) { td.style.fontStyle = oni ? 'italic' : ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('斜体'); }
      if (a === 'underline') { var onu = td0.style.textDecoration.indexOf('underline') < 0; each(function (td) { td.style.textDecoration = onu ? 'underline' : ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('下划线'); }
      if (a === 'bold') { var on = !/bold|[6-9]00/.test(td0.style.fontWeight); each(function (td) { td.style.fontWeight = on ? 'bold' : ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('加粗'); }
      if (a === 'left' || a === 'center' || a === 'right') { each(function (td) { td.style.textAlign = a; }); return done('对齐'); }
      if (a === 'bg' || a === 'fg') { each(function (td) { td.style[a === 'bg' ? 'background' : 'color'] = v || ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('颜色'); }
      if (a === 'fmt') { each(function (td) { if (v) td.setAttribute('data-fmt', v); else td.removeAttribute('data-fmt'); reshow(td); }); return done('数字格式'); }
      if (a === 'dec+' || a === 'dec-') { each(function (td) { var fm = td.getAttribute('data-fmt') || '0', d = ((/\.(0+)/.exec(fm) || [])[1] || '').length, nd = Math.max(0, d + (a === 'dec+' ? 1 : -1)); fm = fm.replace(/\.0+/, ''); fm = fm.replace(/(0)(?!.*0)/, '0' + (nd ? '.' + '0'.repeat(nd) : '')); td.setAttribute('data-fmt', fm); reshow(td); }); return done('小数位'); }
      if (a === 'row+') { insRow(n.r2 + 1, h); return done('插入行'); } if (a === 'row^') { insRow(n.r, h); sel.r += h; sel.r2 += h; return done('插入行'); }
      if (a === 'col+') { insCol(n.c2 + 1, w); return done('插入列'); } if (a === 'col<') { insCol(n.c, w); sel.c += w; sel.c2 += w; return done('插入列'); }
      if (a === 'row-') { delRow(n.r, h); sel.r2 = sel.r = Math.min(n.r, nR() - 1); return done('删除行'); } if (a === 'col-') { delCol(n.c, w); sel.c2 = sel.c = Math.min(n.c, nC() - 1); return done('删除列'); }
      if (a === 'asc' || a === 'desc') { sortRows(a === 'desc'); return done('排序'); }
      if (a === 'merge') { if (td0.rowSpan > 1 || td0.colSpan > 1) { td0.removeAttribute('rowspan'); td0.removeAttribute('colspan'); remerge(); sel.r2 = sel.r; sel.c2 = sel.c; return done('取消合并'); }
        if (h < 2 && w < 2) return; var top = cell(n.r, n.c), clash = false; each(function (td) { if (td !== top && (td.hasAttribute('data-mg') || td.rowSpan > 1 || td.colSpan > 1)) clash = true; }); if (clash) return alert(msg('这一片里已经有合并的格子，先取消它'));
        each(function (td) { if (td !== top && raw(td) !== '') setRaw(td, ''); }); if (h > 1) top.setAttribute('rowspan', h); if (w > 1) top.setAttribute('colspan', w); if (!top.style.textAlign) top.style.textAlign = 'center'; remerge(); sel = { r: n.r, c: n.c, r2: n.r2, c2: n.c2 }; return done('合并'); }
      if (a === 'filter') return filterMenu();
      if (a === 'cf') { menu.innerHTML = isEn() ? '<div class="oes-mh">Conditional formatting (selection)</div><button data-cf="bar">Data bars</button><button data-cf="scale">Color scale (Red → Yellow → Green)</button><button data-cf="gt">Greater than… (red)</button><button data-cf="lt">Less than… (red)</button><hr><button data-cf="clear">Clear rules in selection</button>' : '<div class="oes-mh">条件格式（对选中的格子）</div><button data-cf="bar">数据条</button><button data-cf="scale">色阶（红 → 黄 → 绿）</button><button data-cf="gt">大于…标红</button><button data-cf="lt">小于…标红</button><hr><button data-cf="clear">清除选区的条件格式</button>'; return showMenuAt(bar.querySelector('[data-a=cf]')); }
      if (a === 'chart') return chartAdd();
      if (a === 'freeze') { var tt = T(); if (tt.hasAttribute('data-freeze')) tt.removeAttribute('data-freeze'); else tt.setAttribute('data-freeze', ''); return done('冻结首行'); }
      if (a === 'wrap') { var onw = !/wrap|normal/.test(td0.style.whiteSpace); each(function (td) { td.style.whiteSpace = onw ? 'pre-wrap' : ''; td.style.height = onw ? 'auto' : ''; td.style.wordBreak = onw ? 'break-all' : ''; if (!td.getAttribute('style')) td.removeAttribute('style'); }); return done('自动换行'); }
      if (a === 'xlsx') return exportXlsx();
      if (a === 'clear') { each(function (td) { setRaw(td, ''); td.removeAttribute('style'); td.removeAttribute('data-fmt'); }); return done('清除'); }
      if (a === 'sum') { var isN = function (r, c) { var x = cell(r, c); return x && (x.getAttribute('data-t') === 'n'); };
        if (h > 1 || w > 1) { if (h > 1) { ensure(n.r2 + 1, n.c2); for (var c = n.c; c <= n.c2; c++) setRaw(cell(n.r2 + 1, c), '=SUM(' + addr(n.r, c) + ':' + addr(n.r2, c) + ')'); } else { ensure(n.r2, n.c2 + 1); setRaw(cell(n.r, n.c2 + 1), '=SUM(' + addr(n.r, n.c) + ':' + addr(n.r, n.c2) + ')'); } return done('求和'); }
        var r = sel.r - 1; while (r >= 0 && isN(r, sel.c)) r--; if (r < sel.r - 1) { setRaw(td0, '=SUM(' + addr(r + 1, sel.c) + ':' + addr(sel.r - 1, sel.c) + ')'); return done('求和'); }
        var c2 = sel.c - 1; while (c2 >= 0 && isN(sel.r, c2)) c2--; if (c2 < sel.c - 1) { setRaw(td0, '=SUM(' + addr(sel.r, c2 + 1) + ':' + addr(sel.r, sel.c - 1) + ')'); return done('求和'); }
        return startEdit('=SUM()'); }
      if (a === 'csv') { var t = T(), lastR = nR() - 1, lastC = nC() - 1; while (lastR > 0 && ![].some.call(t.rows[lastR].cells, function (x) { return x.textContent !== ''; })) lastR--; while (lastC > 0 && ![].some.call(t.rows, function (tr) { return tr.cells[lastC].textContent !== ''; })) lastC--;
        var out = []; for (var i = 0; i <= lastR; i++) { var row = []; for (var j = 0; j <= lastC; j++) { var s = cell(i, j).textContent; row.push(/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s); } out.push(row.join(',')); }
        var lk = el('a', { download: t.getAttribute('data-name') + '.csv', href: URL.createObjectURL(new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv' })) }); lk.click(); return; }
      if (a === 'import') { var fi = el('input', { type: 'file', accept: '.xlsx,.csv,.tsv,.txt' }); fi.onchange = function () { var f = fi.files[0]; if (!f) return;
          if (/\.xlsx$/i.test(f.name)) return f.arrayBuffer().then(readXlsx).then(function (sheets) { if (!sheets.length) return alert(msg('这个文件里没有读到表')); tables().forEach(function (x) { x.remove(); }); sheets.forEach(function (sh) { box.insertBefore(buildTable(sh), bar); }); cur = 0; sel = { r: 0, c: 0, r2: 0, c2: 0 }; done('导入 Excel'); }).catch(function (err) { alert(msg('没能读这个文件：') + (err && err.message || err)); });
          f.text().then(function (txt) { txt = txt.replace(/^\ufeff/, ''); var grid = /\t/.test(txt.split('\n')[0]) ? parseTsv(txt) : parseTsv(csvToTsv(txt)); ensure(grid.length - 1, Math.max.apply(null, grid.map(function (r) { return r.length; })) - 1); grid.forEach(function (r, i) { r.forEach(function (x, j) { setRaw(cell(i, j), x); }); }); sel = { r: 0, c: 0, r2: 0, c2: 0 }; done('导入'); }); }; fi.click(); return; }
    }
    /* ----- 读写 Excel 文件（.xlsx 是一个压缩包，里面是几份 XML；这里不靠任何外部库） ----- */
    function buildTable(sh) {
      var R = Math.max(60, sh.rows.length + 20), C = Math.max(20, sh.cols + 4), t = newTable(sh.name, R, C);
      if (sh.widths.length) { var cg = el('colgroup'); for (var i = 0; i < Math.min(C, sh.widths.length); i++) { var co = el('col'); if (sh.widths[i]) co.style.width = Math.round(sh.widths[i]) + 'px'; cg.appendChild(co); } t.insertBefore(cg, t.firstChild); }
      sh.rows.forEach(function (row, r) { (row || []).forEach(function (c, j) { if (!c) return; var td = t.rows[r].cells[j]; if (c.bold) td.style.fontWeight = 'bold'; if (c.fmt) td.setAttribute('data-fmt', c.fmt); setRaw(td, c.f ? '=' + c.f : c.v == null ? '' : String(c.v)); if (c.text) { ['data-t', 'data-v'].forEach(function (a) { td.removeAttribute(a); }); td.textContent = String(c.v); } }); });
      if (sh.freeze) t.setAttribute('data-freeze', '');
      (sh.merges || []).forEach(function (ref) { if (!/^[A-Z]+\d+:[A-Z]+\d+$/.test(ref)) return; var g = rangeRC(ref), a = t.rows[g.r] && t.rows[g.r].cells[g.c]; if (!a || g.r2 >= R || g.c2 >= C) return; if (g.r2 > g.r) a.setAttribute('rowspan', g.r2 - g.r + 1); if (g.c2 > g.c) a.setAttribute('colspan', g.c2 - g.c + 1); });
      remerge(t);
      return t;
    }
    function inflate(u8, raw) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(raw ? 'deflate-raw' : 'deflate'))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
    function unzip(buf) {
      var u = new Uint8Array(buf), dv = new DataView(buf), i = u.length - 22; while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw new Error(msg('不是 Excel 文件'));
      var n = dv.getUint16(i + 10, true), off = dv.getUint32(i + 16, true), files = {}, jobs = [], td = new TextDecoder();
      for (var k = 0; k < n; k++) { var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), el2 = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lo = dv.getUint32(off + 42, true), name = td.decode(u.subarray(off + 46, off + 46 + nl));
        var ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u.subarray(ds, ds + csize);
        (function (name, method, data) { jobs.push((method === 8 ? inflate(data, true) : Promise.resolve(data)).then(function (d) { files[name] = td.decode(d); })); })(name, method, data);
        off += 46 + nl + el2 + cl; }
      return Promise.all(jobs).then(function () { return files; });
    }
    function xml(t) { return new DOMParser().parseFromString(t, 'application/xml'); }
    var BUILTIN = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%' };
    function cleanFmt(f) { if (!f || /general/i.test(f)) return ''; f = f.split(';')[0].replace(/\\(.)/g, '$1').replace(/"([^"]*)"/g, '$1').replace(/\[[^\]]*\]/g, '').replace(/_.|\*./g, '').trim(); if (/[ymdhs]/i.test(f) && !/[0#]/.test(f)) return 'date'; var m = /^([^0#]*)([#,]*0(?:\.0+)?)(%?)/.exec(f); return m ? (m[1].replace(/[^¥$€£]/g, '') + (m[2].indexOf(',') >= 0 ? '#,##0' : '0') + ((/\.(0+)/.exec(m[2]) || [''])[0]) + m[3]) : ''; }
    function readXlsx(buf) {
      if (!W.DecompressionStream) throw new Error(msg('这个浏览器太旧，读不了 Excel 文件'));
      return unzip(buf).then(function (z) {
        var wb = xml(z['xl/workbook.xml']), rels = {}, sst = [], fmts = [], bolds = [];
        [].forEach.call(xml(z['xl/_rels/workbook.xml.rels'] || '<a/>').getElementsByTagName('Relationship'), function (r) { rels[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
        if (z['xl/sharedStrings.xml']) [].forEach.call(xml(z['xl/sharedStrings.xml']).getElementsByTagName('si'), function (si) { sst.push([].map.call(si.getElementsByTagName('t'), function (t) { return t.parentNode.tagName === 'rPh' ? '' : t.textContent; }).join('')); });
        if (z['xl/styles.xml']) { var st = xml(z['xl/styles.xml']), custom = {}, fonts = [].map.call((st.getElementsByTagName('fonts')[0] || st).getElementsByTagName('font'), function (f) { return !!f.getElementsByTagName('b').length; });
          [].forEach.call(st.getElementsByTagName('numFmt'), function (n) { custom[n.getAttribute('numFmtId')] = n.getAttribute('formatCode'); });
          var xfs = st.getElementsByTagName('cellXfs')[0]; if (xfs) [].forEach.call(xfs.getElementsByTagName('xf'), function (x) { var id = x.getAttribute('numFmtId'); fmts.push(custom[id] != null ? cleanFmt(custom[id]) : (BUILTIN[id] || (+id >= 14 && +id <= 22 ? 'date' : ''))); bolds.push(!!fonts[+x.getAttribute('fontId')]); }); }
        return [].map.call(wb.getElementsByTagName('sheet'), function (sh) {
          var path = rels[sh.getAttribute('r:id')], d = xml(z[path] || '<worksheet/>'), out = { name: sh.getAttribute('name').replace(/[!'"]/g, ''), rows: [], cols: 0, widths: [], freeze: false };
          [].forEach.call(d.getElementsByTagName('col'), function (c) { for (var i = +c.getAttribute('min'); i <= Math.min(+c.getAttribute('max'), 200); i++) out.widths[i - 1] = Math.max(30, Math.min(420, +c.getAttribute('width') * 7.2 + 6)); });
          var pane = d.getElementsByTagName('pane')[0]; out.freeze = !!(pane && +pane.getAttribute('ySplit') >= 1);
          [].forEach.call(d.getElementsByTagName('c'), function (c) {
            var ref = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r') || ''); if (!ref) return; var r = +ref[2] - 1, ci = colIdx(ref[1]); if (r > 5000 || ci > 200) return;
            var t = c.getAttribute('t'), vEl = c.getElementsByTagName('v')[0], fEl = c.getElementsByTagName('f')[0], si = +c.getAttribute('s') || 0, v = vEl ? vEl.textContent : '', o = { fmt: fmts[si] || '', bold: bolds[si] };
            if (t === 's') { v = sst[+v] || ''; o.text = true; } else if (t === 'inlineStr') { v = [].map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join(''); o.text = true; } else if (t === 'str') o.text = !fEl; else if (t === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
            if (o.fmt === 'date') { o.fmt = ''; if (v !== '' && !isNaN(+v)) { var dt = new Date(Math.round((+v - 25569) * 86400000)); v = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2); o.text = true; } }
            if (fEl && fEl.textContent) o.f = fEl.textContent; o.v = v;
            (out.rows[r] = out.rows[r] || [])[ci] = o; out.cols = Math.max(out.cols, ci + 1);
          });
          for (var i = 0; i < out.rows.length; i++) out.rows[i] = out.rows[i] || [];
          out.merges = [].map.call(d.getElementsByTagName('mergeCell'), function (m) { return m.getAttribute('ref'); });
          return out;
        });
      });
    }
    var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
    function zip(files) { // 不压缩，直接打包
      var enc = new TextEncoder(), parts = [], cd = [], off = 0;
      files.forEach(function (f) { var nm = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
        parts.push(new Uint8Array(h.buffer), nm, data);
        var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
        cd.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length; });
      var cdLen = cd.reduce(function (a, x) { return a + x.length; }, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdLen, true); e.setUint32(16, off, true);
      return new Blob(parts.concat(cd, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    function xe(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''); }
    function xlFmt(f) { return f.replace(/^([¥$€£])/, '"$1"'); }
    function buildXlsx() {
      var ts = tables(), styles = [{ fmt: '', bold: false }], sIdx = {}, fmtIds = {}, nextFmt = 164, sheetsXml = [];
      function styleOf(fmt, bold) { var k = fmt + '|' + bold; if (k === '|false') return 0; if (!(k in sIdx)) { sIdx[k] = styles.length; styles.push({ fmt: fmt, bold: bold }); } return sIdx[k]; }
      ts.forEach(function (t) {
        var lastR = t.rows.length - 1, lastC = nC(t) - 1; while (lastR > 0 && ![].some.call(t.rows[lastR].cells, function (x) { return x.textContent !== '' || x.hasAttribute('data-f'); })) lastR--; while (lastC > 0 && ![].some.call(t.rows, function (tr) { return tr.cells[lastC] && tr.cells[lastC].textContent !== ''; })) lastC--;
        var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
        x += '<sheetViews><sheetView workbookViewId="0">' + (t.hasAttribute('data-freeze') ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews><cols>';
        for (var c = 0; c <= lastC; c++) x += '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + (Math.round((colW(c, t) - 6) / 7.2 * 100) / 100) + '" customWidth="1"/>';
        x += '</cols><sheetData>';
        for (var r = 0; r <= lastR; r++) { var row = '';
          for (var c2 = 0; c2 <= lastC; c2++) { var td = t.rows[r].cells[c2]; if (!td) continue; var f = td.getAttribute('data-f'), txt = td.textContent, isN = td.getAttribute('data-t') === 'n', v = td.hasAttribute('data-v') ? +td.getAttribute('data-v') : isN ? parseNum(txt) : null, bold = /bold|[6-9]00/.test(td.style.fontWeight), fm = td.getAttribute('data-fmt') || '';
            if (!f && txt === '' && !bold) continue; var st = styleOf(isN || f ? fm : '', bold), a = ' r="' + addr(r, c2) + '"' + (st ? ' s="' + st + '"' : '');
            if (f) { var fx2 = xe(f.slice(1)); row += v != null && isFinite(v) ? '<c' + a + '><f>' + fx2 + '</f><v>' + v + '</v></c>' : '<c' + a + ' t="str"><f>' + fx2 + '</f><v>' + xe(txt) + '</v></c>'; }
            else if (v != null && isFinite(v)) row += '<c' + a + '><v>' + v + '</v></c>';
            else row += '<c' + a + ' t="inlineStr"><is><t xml:space="preserve">' + xe(txt) + '</t></is></c>'; }
          if (row) x += '<row r="' + (r + 1) + '">' + row + '</row>'; }
        var mgs = [].map.call(t.querySelectorAll('td[colspan],td[rowspan],th[colspan],th[rowspan]'), function (a) { var r0 = a.parentNode.rowIndex, c0 = a.cellIndex; return '<mergeCell ref="' + addr(r0, c0) + ':' + addr(r0 + a.rowSpan - 1, c0 + a.colSpan - 1) + '"/>'; });
        sheetsXml.push(x + '</sheetData>' + (mgs.length ? '<mergeCells count="' + mgs.length + '">' + mgs.join('') + '</mergeCells>' : '') + '</worksheet>');
      });
      var numFmts = '', xfs = ''; styles.forEach(function (s) { var id = 0; if (s.fmt) { var code = xlFmt(s.fmt); if (!(code in fmtIds)) { fmtIds[code] = nextFmt++; numFmts += '<numFmt numFmtId="' + fmtIds[code] + '" formatCode="' + xe(code) + '"/>'; } id = fmtIds[code]; } xfs += '<xf numFmtId="' + id + '" fontId="' + (s.bold ? 1 : 0) + '" fillId="0" borderId="0" xfId="0"' + (id ? ' applyNumberFormat="1"' : '') + (s.bold ? ' applyFont="1"' : '') + '/>'; });
      var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', files = [
        { name: '[Content_Types].xml', text: H + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ts.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
        { name: '_rels/.rels', text: H + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
        { name: 'xl/workbook.xml', text: H + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships"><sheets>' + ts.map(function (t, i) { return '<sheet name="' + xe(t.getAttribute('data-name').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
        { name: 'xl/_rels/workbook.xml.rels', text: H + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + ts.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (ts.length + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
        { name: 'xl/styles.xml', text: H + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main">' + (numFmts ? '<numFmts count="' + (nextFmt - 164) + '">' + numFmts + '</numFmts>' : '') + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + styles.length + '">' + xfs + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
      ].concat(sheetsXml.map(function (x, i) { return { name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: x }; }));
      return zip(files);
    }
    function exportXlsx() { var nm = (D.title || msg('表格')).replace(/[\\/:*?"<>|]/g, ' ').trim() || msg('表格'), lk = el('a', { download: nm + '.xlsx', href: URL.createObjectURL(buildXlsx()) }); D.body.appendChild(lk); lk.click(); lk.remove(); }
    S.xlsx = { build: buildXlsx, read: readXlsx, load: function (buf) { return readXlsx(buf).then(function (sheets) { tables().forEach(function (x) { x.remove(); }); sheets.forEach(function (sh) { box.insertBefore(buildTable(sh), bar); }); cur = 0; sel = { r: 0, c: 0, r2: 0, c2: 0 }; done('导入 Excel'); }); } };
    /* ----- 筛选：按某一列的值，只留下勾中的那些行 ----- */
    function filterOf(t) { try { return JSON.parse((t || T()).getAttribute('data-filter') || '{}'); } catch (e) { return {}; } }
    function dataEnd(t) { var r = nR(t) - 1; while (r > 0 && ![].some.call(t.rows[r].cells, function (x) { return x.textContent !== ''; })) r--; return r; }
    function applyFilter(t) { var f = filterOf(t), cols2 = Object.keys(f), end = dataEnd(t); [].forEach.call(t.rows, function (tr, r) { var hide = r > 0 && r <= end && cols2.some(function (c) { return f[c].indexOf(tr.cells[+c] ? tr.cells[+c].textContent : '') < 0; }); if (hide) tr.setAttribute('data-hide', ''); else tr.removeAttribute('data-hide'); }); }
    function filterMenu() {
      var t = T(), c = sel.c, f = filterOf(t), end = dataEnd(t), vals = [], seen = {};
      for (var r = 1; r <= end; r++) { var v = t.rows[r].cells[c].textContent; if (!seen[v]) { seen[v] = 1; vals.push(v); } }
      vals.sort(function (a, b) { var x = parseNum(a), y = parseNum(b); return x != null && y != null ? x - y : String(a).localeCompare(String(b), 'zh'); });
      var on = f[c] || vals;
      var colLabel = t.rows[0].cells[c].textContent || (isEn() ? 'Column ' + colName(c) : colName(c) + ' 列');
      menu.innerHTML = '<div class="oes-mh">' + (isEn() ? 'Filter by “' + esc(colLabel) + '”' : '按「' + esc(colLabel) + '」筛选') + '</div><div class="oes-ml">' + vals.map(function (v, i) { return '<label><input type="checkbox" data-i="' + i + '"' + (on.indexOf(v) >= 0 ? ' checked' : '') + '> ' + (v === '' ? (isEn() ? '(Blank)' : '（空的）') : esc(v)) + '</label>'; }).join('') + '</div><hr><button data-fl="all">' + (isEn() ? 'Select all' : '全选') + '</button><button data-fl="none">' + (isEn() ? 'Clear all' : '全不选') + '</button><button data-fl="ok" class="p">' + (isEn() ? 'OK' : '确定') + '</button>' + (Object.keys(f).length ? '<button data-fl="clear">' + (isEn() ? 'Clear all filters' : '清除全部筛选') + '</button>' : '');
      menu.__vals = vals; menu.__col = c; showMenuAt(bar.querySelector('[data-a=filter]'));
    }
    function showMenuAt(btn) { menu.hidden = false; var o = box.getBoundingClientRect(), b = btn.getBoundingClientRect(); menu.style.left = Math.max(4, Math.min(b.left - o.left, o.width - menu.offsetWidth - 6)) + 'px'; menu.style.top = (b.bottom - o.top + 4) + 'px'; }
    /* ----- 条件格式：数据条、色阶、大于 / 小于某个数就标出来（规则存在表上，颜色是临时画的） ----- */
    function cfOf(t) { try { return JSON.parse((t || T()).getAttribute('data-cf') || '[]'); } catch (e) { return []; } }
    function rangeRC(a) { var p = a.split(':'), x = refRC(p[0]), y = refRC(p[1] || p[0]); return { r: Math.min(x.r, y.r), c: Math.min(x.c, y.c), r2: Math.max(x.r, y.r), c2: Math.max(x.c, y.c) }; }
    function numOf(td) { return !td ? null : td.hasAttribute('data-v') ? +td.getAttribute('data-v') : td.getAttribute('data-t') === 'n' ? parseNum(td.textContent) : null; }
    function cfRules(t, i) {
      if (t.tBodies.length !== 1 || t.tHead) return ''; var out = '';
      cfOf(t).forEach(function (rule) {
        var g = rangeRC(rule.r), cellsN = [], lo = Infinity, hi = -Infinity;
        for (var r = g.r; r <= Math.min(g.r2, nR(t) - 1); r++) for (var c = g.c; c <= Math.min(g.c2, nC(t) - 1); c++) { var v = numOf(cell(r, c, t)); if (v != null) { cellsN.push([r, c, v]); lo = Math.min(lo, v); hi = Math.max(hi, v); } }
        cellsN.forEach(function (x) {
          var q = hi > lo ? (x[2] - lo) / (hi - lo) : 1, st = '';
          if (rule.k === 'bar') { var pc = Math.round((hi > 0 ? Math.max(0, x[2]) / hi : 0) * 100); st = 'background:linear-gradient(90deg,rgba(26,115,232,.28) 0 ' + pc + '%,transparent ' + pc + '%) #fff'; }
          else if (rule.k === 'scale') { var a = q < .5 ? [248, 105, 107] : [255, 235, 132], b2 = q < .5 ? [255, 235, 132] : [99, 190, 123], k = q < .5 ? q * 2 : (q - .5) * 2; st = 'background:rgb(' + a.map(function (u, j) { return Math.round(u + (b2[j] - u) * k); }).join(',') + ')'; }
          else if ((rule.k === 'gt' && x[2] > rule.v) || (rule.k === 'lt' && x[2] < rule.v)) st = 'background:#fde2e2;color:#c5221f;font-weight:600';
          if (st) out += '[data-oes="' + uid + '"] > table:nth-of-type(' + (i + 1) + ') tr:nth-child(' + (x[0] + 1) + ') > :nth-child(' + (x[1] + 1) + '){' + st + '}';
        });
      });
      return out;
    }
    function cfAdd(k) { var n = norm(), t = T(), list = cfOf(t), rg = addr(n.r, n.c) + ':' + addr(n.r2, n.c2), rule = { r: rg, k: k };
      if (k === 'clear') list = list.filter(function (x) { var g = rangeRC(x.r); return g.r2 < n.r || g.r > n.r2 || g.c2 < n.c || g.c > n.c2; });
      else { if (k === 'gt' || k === 'lt') { var v = parseNum(prompt(msg(k === 'gt' ? '大于多少就标红？' : '小于多少就标红？'), '') || ''); if (v == null) return; rule.v = v; } list.push(rule); }
      if (list.length) t.setAttribute('data-cf', JSON.stringify(list)); else t.removeAttribute('data-cf'); done('条件格式'); }
    /* ----- 图表：读选中的那一片格子，浮在表格上；数变了跟着变 ----- */
    var PAL = ['#1a73e8', '#ea4335', '#fbbc04', '#34a853', '#a142f4', '#24c1e0', '#ff6d01'];
    function chartsEl() { return [].slice.call(box.querySelectorAll(':scope > figure[data-oes-chart]')); }
    function chartAdd() { var n = norm(); if (n.r === n.r2 && n.c === n.c2) return alert(msg('先选中要画成图的那一片格子（带上表头和名字那一列）'));
      var f = el('figure', { 'data-oes-chart': '', 'data-of': T().getAttribute('data-name'), 'data-range': addr(n.r, n.c) + ':' + addr(n.r2, n.c2), 'data-kind': 'bar' }); f.style.cssText = 'left:' + Math.round(box.clientWidth * .42) + 'px;top:130px;width:440px;height:290px'; box.insertBefore(f, bar); done('插入图表'); }
    function chartDraw() {
      var names = tables().map(function (t) { return t.getAttribute('data-name'); }), curName = T().getAttribute('data-name');
      chartsEl().forEach(function (f) {
        var t = tables()[names.indexOf(f.getAttribute('data-of'))]; f.style.display = t && f.getAttribute('data-of') === curName ? '' : 'none'; if (!t) return;
        var g = rangeRC(f.getAttribute('data-range')), kind = f.getAttribute('data-kind') || 'bar', W2 = f.clientWidth || 440, H2 = (f.clientHeight || 290) - 34, grid = [];
        for (var r = g.r; r <= Math.min(g.r2, nR(t) - 1); r++) { if (t.rows[r].hasAttribute('data-hide')) continue; var row = []; for (var c = g.c; c <= Math.min(g.c2, nC(t) - 1); c++) row.push(cell(r, c, t)); grid.push(row); }
        var hasHead = grid.length > 1 && grid[0].slice(1).every(function (x) { return numOf(x) == null; }) , hasLab = grid[0].length > 1 && grid.slice(hasHead ? 1 : 0).every(function (rw) { return numOf(rw[0]) == null; });
        var body = grid.slice(hasHead ? 1 : 0), c0 = hasLab ? 1 : 0, labels = body.map(function (rw, i) { return hasLab ? rw[0].textContent : String(i + 1); }), series = [];
        for (var j = c0; j < grid[0].length; j++) series.push({ name: hasHead ? grid[0][j].textContent : '', vals: body.map(function (rw) { return numOf(rw[j]) || 0; }) });
        var svg = '<svg viewBox="0 0 ' + W2 + ' ' + H2 + '" width="' + W2 + '" height="' + H2 + '" style="display:block;font:11px system-ui,sans-serif;fill:#5f6368">', L = 40, Rr = 12, Tp = 22, B = 24, pw = W2 - L - Rr, ph = H2 - Tp - B, max = Math.max.apply(null, [].concat.apply([1e-9], series.map(function (x) { return x.vals; })));
        var mag = Math.pow(10, Math.floor(Math.log10(max))), top = [1, 2, 2.5, 5, 10].map(function (k) { return k * mag; }).filter(function (k) { return k >= max; })[0] || max, sh = function (v) { return Math.abs(v) >= 10000 ? Math.round(v / 100) / 10 + 'k' : String(+v.toPrecision(4)); };
        if (kind === 'pie') { var vs = (series[0] || { vals: [] }).vals, tot = vs.reduce(function (a, b2) { return a + Math.max(0, b2); }, 0) || 1, a0 = -Math.PI / 2, cx = Math.min(pw, H2) / 2 + 10, cy = H2 / 2, rr = Math.min(pw * .5, H2) / 2 - 12;
          vs.forEach(function (v, i) { var a1 = a0 + Math.max(0, v) / tot * Math.PI * 2; if (a1 - a0 > 6.2831) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + rr + '" fill="' + PAL[i % 7] + '"/>'; else if (a1 > a0) svg += '<path d="M' + cx + ' ' + cy + ' L' + (cx + Math.cos(a0) * rr) + ' ' + (cy + Math.sin(a0) * rr) + ' A' + rr + ' ' + rr + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + (cx + Math.cos(a1) * rr) + ' ' + (cy + Math.sin(a1) * rr) + ' Z" fill="' + PAL[i % 7] + '" stroke="#fff"/>';
            svg += '<rect x="' + (cx + rr + 24) + '" y="' + (16 + i * 18) + '" width="10" height="10" rx="2" fill="' + PAL[i % 7] + '"/><text x="' + (cx + rr + 40) + '" y="' + (25 + i * 18) + '">' + esc(labels[i]) + '　' + Math.round(v / tot * 100) + '%</text>'; a0 = a1; }); }
        else { for (var k = 0; k <= 4; k++) { var y = Tp + ph * (1 - k / 4); svg += '<line x1="' + L + '" x2="' + (W2 - Rr) + '" y1="' + y + '" y2="' + y + '" stroke="#e3e5e8"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + sh(top * k / 4) + '</text>'; }
          var bw = pw / (labels.length || 1); labels.forEach(function (lb, i) { svg += '<text x="' + (L + bw * (i + .5)) + '" y="' + (H2 - 7) + '" text-anchor="middle">' + esc(String(lb).slice(0, 8)) + '</text>'; });
          series.forEach(function (sr, si) { var col = PAL[si % 7];
            if (kind === 'line') { svg += '<polyline fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round" points="' + sr.vals.map(function (v, i) { return (L + bw * (i + .5)) + ',' + (Tp + ph * (1 - Math.max(0, v) / top)); }).join(' ') + '"/>'; sr.vals.forEach(function (v, i) { svg += '<circle cx="' + (L + bw * (i + .5)) + '" cy="' + (Tp + ph * (1 - Math.max(0, v) / top)) + '" r="3.5" fill="' + col + '"/>'; }); }
            else { var gw = bw * .7, w1 = gw / series.length; sr.vals.forEach(function (v, i) { var hh = ph * Math.max(0, v) / top; svg += '<rect x="' + (L + bw * i + (bw - gw) / 2 + w1 * si + 1) + '" y="' + (Tp + ph - hh) + '" width="' + Math.max(1, w1 - 2) + '" height="' + hh + '" rx="2" fill="' + col + '"/>'; }); }
            if (sr.name) svg += '<rect x="' + (L + si * 90) + '" y="4" width="10" height="10" rx="2" fill="' + col + '"/><text x="' + (L + si * 90 + 14) + '" y="13">' + esc(sr.name.slice(0, 9)) + '</text>'; }); }
        var h = '<div class="oes-chh" data-oe-gen><span>' + esc(f.getAttribute('data-range')) + '</span><button data-ck="bar"' + (kind === 'bar' ? ' class="on"' : '') + '>' + (isEn() ? 'Bar' : '柱') + '</button><button data-ck="line"' + (kind === 'line' ? ' class="on"' : '') + '>' + (isEn() ? 'Line' : '线') + '</button><button data-ck="pie"' + (kind === 'pie' ? ' class="on"' : '') + '>' + (isEn() ? 'Pie' : '饼') + '</button><button data-ck="x" title="' + (isEn() ? 'Delete chart' : '删掉这张图') + '">✕</button></div><div data-oe-gen>' + svg + '</svg></div><i class="oes-chr" data-oe-gen></i>';
        if (f.__h !== h) { f.innerHTML = h; f.__h = h; }
      });
    }
    var chDrag = null;
    box.addEventListener('mousedown', function (e) { var f = e.target.closest && e.target.closest('figure[data-oes-chart]'); if (!f) return; e.stopPropagation();
      var b = e.target.closest('button'); if (b) { e.preventDefault(); if (b.dataset.ck === 'x') f.remove(); else f.setAttribute('data-kind', b.dataset.ck); return done('改图表'); }
      e.preventDefault(); chDrag = { f: f, x: e.clientX, y: e.clientY, l: f.offsetLeft, t: f.offsetTop, w: f.offsetWidth, h: f.offsetHeight, size: e.target.classList.contains('oes-chr') }; }, true);
    W.addEventListener('mousemove', function (e) { if (!chDrag) return; var d = chDrag, dx = e.clientX - d.x, dy = e.clientY - d.y; chDrag.moved = true;
      if (d.size) { d.f.style.width = Math.max(220, d.w + dx) + 'px'; d.f.style.height = Math.max(160, d.h + dy) + 'px'; d.f.__h = null; chartDraw(); } else { d.f.style.left = Math.max(0, Math.min(box.clientWidth - 60, d.l + dx)) + 'px'; d.f.style.top = Math.max(0, Math.min(box.clientHeight - 40, d.t + dy)) + 'px'; } });
    W.addEventListener('mouseup', function () { var d = chDrag; chDrag = null; if (d && d.moved) done('挪图表'); });
    function selRegion() { /* 先选中光标所在的这一片有内容的区域，再按一次才是整张表（和 Excel 一样） */
      var t = T(), g = { r: sel.r, c: sel.c, r2: sel.r, c2: sel.c }, grew = true, full = function (r, c) { var x = cell(r, c, t); return !!x && x.textContent !== ''; };
      while (grew) { grew = false; var r, c;
        if (g.r > 0) { for (c = Math.max(0, g.c - 1); c <= Math.min(nC(t) - 1, g.c2 + 1); c++) if (full(g.r - 1, c)) { g.r--; grew = true; break; } }
        if (g.r2 < nR(t) - 1) { for (c = Math.max(0, g.c - 1); c <= Math.min(nC(t) - 1, g.c2 + 1); c++) if (full(g.r2 + 1, c)) { g.r2++; grew = true; break; } }
        if (g.c > 0) { for (r = Math.max(0, g.r - 1); r <= Math.min(nR(t) - 1, g.r2 + 1); r++) if (full(r, g.c - 1)) { g.c--; grew = true; break; } }
        if (g.c2 < nC(t) - 1) { for (r = Math.max(0, g.r - 1); r <= Math.min(nR(t) - 1, g.r2 + 1); r++) if (full(r, g.c2 + 1)) { g.c2++; grew = true; break; } } }
      var n = norm(), same = n.r === g.r && n.c === g.c && n.r2 === g.r2 && n.c2 === g.c2, single = g.r === g.r2 && g.c === g.c2;
      if (same || single) sel = { r: sel.r, c: sel.c, r2: sel.r, c2: sel.c, all: true }, sel = { r: 0, c: 0, r2: nR(t) - 1, c2: nC(t) - 1 }; else sel = { r: g.r, c: g.c, r2: g.r2, c2: g.c2 };
      draw();
    }
    function csvToTsv(t) { var out = '', q = false; for (var i = 0; i < t.length; i++) { var ch = t[i]; if (ch === '"') { q = !q; out += ch; } else if (ch === ',' && !q) out += '\t'; else out += ch; } return out; }

    /* 工具条、公式栏、右键菜单、表名 */
    function toolsHtml() {
      if (isEn()) return '<button data-a="undo" title="Undo Ctrl+Z">↶</button><button data-a="redo" title="Redo">↷</button><i></i>' +
        '<button data-a="bold" title="Bold Ctrl+B"><b>B</b></button><button data-a="italic" title="Italic Ctrl+I"><i style="all:unset;font-style:italic;font-family:Georgia,serif">I</i></button><button data-a="underline" title="Underline Ctrl+U"><u>U</u></button><button data-a="left" title="Align left">⇤</button><button data-a="center" title="Align center">↔</button><button data-a="right" title="Align right">⇥</button>' +
        '<label title="Fill color"><span style="background:#ffe9a8">Bg</span><input type="color" data-c="bg" value="#fff3bf"></label><label title="Text color"><span style="color:#d6336c">A</span><input type="color" data-c="fg" value="#d6336c"></label><button data-a="clear" title="Clear contents and formatting">Clear</button><i></i>' +
        '<select class="oes-fmt" title="Number format"><option value="">General</option><option value="0">Integer</option><option value="0.00">0.00</option><option value="#,##0">1,000</option><option value="#,##0.00">1,000.00</option><option value="0%">Percent</option><option value="0.0%">0.0%</option><option value="¥#,##0.00">¥ Currency</option><option value="$#,##0.00">$ Currency</option></select><button data-a="dec+" title="More decimals">.0→</button><button data-a="dec-" title="Fewer decimals">←.0</button><i></i>' +
        '<button data-a="row+" title="Insert row below">+Row</button><button data-a="col+" title="Insert column right">+Col</button><button data-a="row-" title="Delete selected rows">-Row</button><button data-a="col-" title="Delete selected columns">-Col</button><i></i>' +
        '<button data-a="merge" title="Merge selected cells; click again to unmerge">Merge</button><button data-a="wrap" title="Wrap long text in cells">Wrap</button><button data-a="freeze" title="Freeze top row while scrolling">Freeze row</button><i></i><button data-a="asc" title="Sort ascending by column">Sort↑</button><button data-a="desc" title="Sort descending by column">Sort↓</button><button data-a="sum" title="AutoSum">Σ</button><button data-a="filter" title="Filter by column">Filter</button><button data-a="cf" title="Data bars, color scales, highlights">Format</button><button data-a="chart" title="Create chart from selection">Chart</button><i></i>' +
        '<button data-a="import" title="Import Excel (.xlsx) or CSV">Import</button><button data-a="xlsx" title="Export as Excel (.xlsx)">Export Excel</button><button data-a="csv" title="Export as CSV">CSV</button>';
      return '<button data-a="undo" title="撤销 Ctrl+Z">↶</button><button data-a="redo" title="重做">↷</button><i></i>' +
        '<button data-a="bold" title="加粗 Ctrl+B"><b>B</b></button><button data-a="italic" title="斜体 Ctrl+I"><i style="all:unset;font-style:italic;font-family:Georgia,serif">I</i></button><button data-a="underline" title="下划线 Ctrl+U"><u>U</u></button><button data-a="left" title="靠左">⇤</button><button data-a="center" title="居中">↔</button><button data-a="right" title="靠右">⇥</button>' +
        '<label title="底色"><span style="background:#ffe9a8">底</span><input type="color" data-c="bg" value="#fff3bf"></label><label title="字的颜色"><span style="color:#d6336c">字</span><input type="color" data-c="fg" value="#d6336c"></label><button data-a="clear" title="清掉内容和格式">清除</button><i></i>' +
        '<select class="oes-fmt" title="数字格式"><option value="">常规</option><option value="0">整数</option><option value="0.00">两位小数</option><option value="#,##0">千分位</option><option value="#,##0.00">千分位.00</option><option value="0%">百分比</option><option value="0.0%">百分比.0</option><option value="¥#,##0.00">¥ 金额</option><option value="$#,##0.00">$ 美元</option></select><button data-a="dec+" title="多一位小数">.0→</button><button data-a="dec-" title="少一位小数">←.0</button><i></i>' +
        '<button data-a="row+" title="在下面插入一行">＋行</button><button data-a="col+" title="在右边插入一列">＋列</button><button data-a="row-" title="删除选中的行">－行</button><button data-a="col-" title="删除选中的列">－列</button><i></i>' +
        '<button data-a="merge" title="把选中的格子合成一个；已合并的再点一下拆开">合并</button><button data-a="wrap" title="字太长时在格子里换行">换行</button><button data-a="freeze" title="往下滚时第一行不动">冻结首行</button><i></i><button data-a="asc" title="按当前列从小到大排">排序↑</button><button data-a="desc" title="按当前列从大到小排">排序↓</button><button data-a="sum" title="求和">Σ</button><button data-a="filter" title="按当前这一列的值筛选">筛选</button><button data-a="cf" title="数据条、色阶、标红">条件格式</button><button data-a="chart" title="把选中的格子画成图">图表</button><i></i>' +
        '<button data-a="import" title="打开 Excel（.xlsx）或 CSV 文件">导入</button><button data-a="xlsx" title="存成 Excel 文件（.xlsx）">导出 Excel</button><button data-a="csv" title="导出成 CSV">CSV</button>';
    }
    bar.innerHTML = '<div class="oes-tools">' + toolsHtml() + '</div>' +
      '<div class="oes-fbar"><span class="oes-name">A1</span><span class="oes-fxl">fx</span><input class="oes-fx" spellcheck="false" autocomplete="off"></div>';
    bar.addEventListener('mousedown', function (e) { if (!/^(INPUT|SELECT|OPTION)$/.test(e.target.tagName)) e.preventDefault(); });
    bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-a]'); if (b) { if (editing) endEdit(true); act(b.dataset.a); } });
    bar.addEventListener('change', function (e) { if (e.target.classList.contains('oes-fmt')) { act('fmt', e.target.value); focus(); } if (e.target.dataset.c) { act(e.target.dataset.c, e.target.value); } });
    var fx = bar.querySelector('.oes-fx');
    fx.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { e.preventDefault(); var td = cell(sel.r, sel.c); if (fx.value !== raw(td)) { setRaw(td, fx.value); done('改格子'); } focus(); go(sel.r + 1, sel.c); } if (e.key === 'Escape') { fx.value = raw(cell(sel.r, sel.c)); focus(); } });
    fx.addEventListener('blur', function () { var td = cell(sel.r, sel.c); if (td && fx.value !== raw(td) && !editing) { setRaw(td, fx.value); done('改格子'); } });
    ['keyup', 'keypress', 'copy', 'cut', 'paste'].forEach(function (k) { fx.addEventListener(k, function (e) { e.stopPropagation(); }); });
    box.addEventListener('contextmenu', function (e) {
      var tb = e.target.closest('.oes-tab'), inGrid = hit(e) || e.target.closest('.oes-ch,.oes-rh');
      if (!tb && !inGrid) return; e.preventDefault();
      menu.innerHTML = tb && tb.dataset.tab !== '+' ? (isEn() ? '<button data-m="ren:' + tb.dataset.tab + '">Rename</button><button data-m="del:' + tb.dataset.tab + '">Delete sheet</button>' : '<button data-m="ren:' + tb.dataset.tab + '">改名</button><button data-m="del:' + tb.dataset.tab + '">删除这张表</button>')
        : (isEn() ? '<button data-a="row^">Insert row above</button><button data-a="row+">Insert row below</button><button data-a="col<">Insert column left</button><button data-a="col+">Insert column right</button><hr><button data-a="row-">Delete row</button><button data-a="col-">Delete column</button><hr><button data-a="asc">Sort ascending</button><button data-a="desc">Sort descending</button><button data-a="clear">Clear</button>' : '<button data-a="row^">上面插入行</button><button data-a="row+">下面插入行</button><button data-a="col<">左边插入列</button><button data-a="col+">右边插入列</button><hr><button data-a="row-">删除行</button><button data-a="col-">删除列</button><hr><button data-a="asc">升序排</button><button data-a="desc">降序排</button><button data-a="clear">清除</button>');
      menu.hidden = false; var o = box.getBoundingClientRect(); menu.style.left = Math.min(e.clientX - o.left, o.width - 170) + 'px'; menu.style.top = Math.min(e.clientY - o.top, o.height - menu.offsetHeight - 6) + 'px';
    });
    menu.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
    menu.addEventListener('mousedown', function (e) { if (e.target.closest('label')) e.stopImmediatePropagation(); }, true);
    menu.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fl) { var boxes = [].slice.call(menu.querySelectorAll('input[type=checkbox]')), t = T(), f = filterOf(t); if (b.dataset.fl === 'all' || b.dataset.fl === 'none') { boxes.forEach(function (x) { x.checked = b.dataset.fl === 'all'; }); return; }
        if (b.dataset.fl === 'clear') f = {}; else { var on = boxes.filter(function (x) { return x.checked; }).map(function (x) { return menu.__vals[+x.dataset.i]; }); if (on.length === menu.__vals.length) delete f[menu.__col]; else f[menu.__col] = on; }
        if (Object.keys(f).length) t.setAttribute('data-filter', JSON.stringify(f)); else t.removeAttribute('data-filter'); applyFilter(t); menu.hidden = true; return done('筛选'); }
      if (b.dataset.cf) { menu.hidden = true; return cfAdd(b.dataset.cf); }
      menu.hidden = true; if (b.dataset.a) return act(b.dataset.a); var p = b.dataset.m.split(':'), t = tables()[+p[1]];
      if (p[0] === 'ren') { var nm = prompt(msg('表的名字'), t.getAttribute('data-name')); if (nm && nm.trim()) { renameSheet(t, nm.trim()); done('改表名'); } }
      if (p[0] === 'del') { if (tables().length < 2) return alert(msg('至少留一张表')); if (confirm(isEn() ? ('Delete “' + t.getAttribute('data-name') + '”?') : ('删除「' + t.getAttribute('data-name') + '」？'))) { t.remove(); cur = 0; done('删除表'); } } });
    tabs.addEventListener('mousedown', function (e) { e.preventDefault(); });
    tabs.addEventListener('click', function (e) { var b = e.target.closest('.oes-tab'); if (!b) return; if (editing) endEdit(true);
      if (b.dataset.tab === '+') { var names = tables().map(function (t) { return t.getAttribute('data-name'); }), pfx = msg('表'), i = names.length + 1; while (names.indexOf(pfx + i) >= 0) i++; box.insertBefore(newTable(pfx + i, 60, 20), bar); cur = tables().length - 1; sel = { r: 0, c: 0, r2: 0, c2: 0 }; return done('加一张表'); }
      cur = +b.dataset.tab; sel = { r: 0, c: 0, r2: 0, c2: 0 }; layout(); draw(); focus(); });
    box.addEventListener('scroll', function (e) { if (e.target === T()) draw(); }, true);
    W.addEventListener('resize', draw);

    function mount() { [bar, corner, cols, rows, over, tabs, menu].forEach(function (x) { if (x.parentNode !== box) box.appendChild(x); }); }
    S.refresh = function () { if (busy) return; normalize(); chartsEl().forEach(function (f) { f.__h = null; }); mount(); cols.__h = rows.__h = tabs.__h = null; recalc(); layout(); draw(); };
    S.relabel = function () { var tl = bar.querySelector('.oes-tools'); if (tl) tl.innerHTML = toolsHtml(); menu.hidden = true; chartsEl().forEach(function (f) { f.__h = null; }); tabs.__h = null; layout(); draw(); };
    S.busy = function () { return busy; };
    normalize(); tables().forEach(function (t) { remerge(t); applyFilter(t); }); mount(); recalc(); layout(); draw(); setTimeout(draw, 60); setTimeout(draw, 400);
  }

  /* ---------- 启动 ---------- */
  var sheets = [];
  function start() {
    var st = gen('style');
    st.textContent =
      '.oes{--oes-line:#e3e5e8;--oes-head:#f6f7f9;--oes-ink:#1f2329;--oes-accent:#1a73e8;position:relative;display:grid;grid-template-columns:' + HEAD_W + 'px minmax(0,1fr);grid-template-rows:auto ' + ROW_H + 'px minmax(0,1fr) auto;height:560px;background:#fff;color:var(--oes-ink);font:13px/1.4 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif;border:1px solid var(--oes-line);border-radius:10px;overflow:hidden;outline:0;user-select:none;-webkit-user-select:none}' +
      '.oes > table{grid-column:2;grid-row:3;display:block;overflow:auto;border-collapse:separate;border-spacing:0;margin:0;width:auto;max-width:none;font:inherit;background:#fff;overscroll-behavior:contain}' +
      '.oes > table td,.oes > table th{box-sizing:border-box;height:' + ROW_H + 'px;width:' + DEF_W + 'px;min-width:' + DEF_W + 'px;max-width:' + DEF_W + 'px;padding:0 6px;border:0;border-right:1px solid var(--oes-line);border-bottom:1px solid var(--oes-line);white-space:nowrap;overflow:hidden;text-overflow:clip;text-align:left;font-weight:400;background:#fff;color:inherit;cursor:cell}' +
      '.oes > table [data-t=n]{text-align:right;font-variant-numeric:tabular-nums}.oes > table [data-t=e]{color:#d93025;text-align:center}' +
      '.oes-bar{grid-column:1/3;grid-row:1;border-bottom:1px solid var(--oes-line);background:var(--oes-head)}' +
      '.oes-tools{display:flex;align-items:center;gap:2px;padding:5px 8px;flex-wrap:wrap}' +
      '.oes-tools button,.oes-tools label,.oes-tools select{all:unset;box-sizing:border-box;cursor:pointer;height:26px;min-width:26px;padding:0 7px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;color:#3c4043;position:relative}' +
      '.oes-tools button:hover,.oes-tools label:hover,.oes-tools select:hover{background:rgba(0,0,0,.07)}.oes-tools button.on{background:rgba(26,115,232,.14);color:var(--oes-accent)}' +
      '.oes-tools select{border:1px solid var(--oes-line);background:#fff;padding:0 6px}.oes-tools i{width:1px;height:16px;background:var(--oes-line);margin:0 5px}' +
      '.oes-tools label span{padding:0 4px;border-radius:3px;font-weight:600}.oes-tools label input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}' +
      '.oes-fbar{display:flex;align-items:center;border-top:1px solid var(--oes-line);background:#fff;height:28px}' +
      '.oes-name{width:86px;text-align:center;font-size:12.5px;color:#3c4043;border-right:1px solid var(--oes-line);line-height:28px;flex:none}.oes-fxl{padding:0 10px;color:#9aa0a6;font-style:italic;font-family:Georgia,serif}' +
      '.oes-fx{flex:1;min-width:0;border:0;outline:0;height:100%;font:13px ui-monospace,Menlo,Consolas,"PingFang SC",monospace;color:var(--oes-ink);background:none;user-select:text;-webkit-user-select:text}' +
      '.oes-corner{grid-column:1;grid-row:2;background:var(--oes-head);border-right:1px solid var(--oes-line);border-bottom:1px solid var(--oes-line);cursor:pointer}' +
      '.oes-cols{grid-column:2;grid-row:2;position:relative;overflow:hidden;background:var(--oes-head);border-bottom:1px solid var(--oes-line)}' +
      '.oes-rows{grid-column:1;grid-row:3;position:relative;overflow:hidden;background:var(--oes-head);border-right:1px solid var(--oes-line)}' +
      '.oes-ch,.oes-rh{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#5f6368;font-size:12px;cursor:pointer}' +
      '.oes-ch{top:0;height:100%;border-right:1px solid var(--oes-line)}.oes-rh{left:0;width:100%;border-bottom:1px solid var(--oes-line)}' +
      '.oes-ch.on,.oes-rh.on{background:rgba(26,115,232,.13);color:var(--oes-accent);font-weight:600}' +
      '.oes-ch i{position:absolute;right:-3px;top:0;width:7px;height:100%;cursor:col-resize;z-index:1}' +
      '.oes-over{grid-column:2;grid-row:3;position:relative;overflow:hidden;pointer-events:none;z-index:2}' +
      '.oes-sel{position:absolute;background:rgba(26,115,232,.1);border:1px solid var(--oes-accent);box-sizing:border-box}.oes-act{position:absolute;border:2px solid var(--oes-accent);box-sizing:border-box}' +
      '.oes-fill{position:absolute;width:8px;height:8px;background:var(--oes-accent);border:1.5px solid #fff;box-sizing:border-box;pointer-events:auto;cursor:crosshair;z-index:3}.oes-fillbox{position:absolute;border:1.5px dashed var(--oes-accent);box-sizing:border-box}.oes-copy{position:absolute;box-sizing:border-box;pointer-events:none;background:linear-gradient(90deg,var(--oes-accent) 50%,transparent 50%) 0 0/10px 2px repeat-x,linear-gradient(90deg,var(--oes-accent) 50%,transparent 50%) 0 100%/10px 2px repeat-x,linear-gradient(0deg,var(--oes-accent) 50%,transparent 50%) 0 0/2px 10px repeat-y,linear-gradient(0deg,var(--oes-accent) 50%,transparent 50%) 100% 0/2px 10px repeat-y;animation:oesants .5s linear infinite}@keyframes oesants{to{background-position:10px 0,-10px 100%,0 -10px,100% 10px}}' +
      '.oes-in.idle{opacity:0;pointer-events:none;min-width:0;border-color:transparent;box-shadow:none;caret-color:transparent}' +
      '.oes-in{resize:none;overflow:hidden;white-space:pre;line-height:22px;margin:0;' + 'position:absolute;box-sizing:border-box;min-width:120px;border:2px solid var(--oes-accent);outline:0;padding:0 5px;font:inherit;color:var(--oes-ink);background:#fff;pointer-events:auto;z-index:4;box-shadow:0 4px 14px rgba(0,0,0,.18);user-select:text;-webkit-user-select:text}' +
      '.oes-tabs{grid-column:1/3;grid-row:4;display:flex;align-items:center;gap:2px;padding:4px 8px;border-top:1px solid var(--oes-line);background:var(--oes-head);overflow:auto}' +
      '.oes-tab{all:unset;cursor:pointer;padding:4px 14px;border-radius:6px;font-size:12.5px;color:#5f6368;white-space:nowrap}.oes-tab:hover{background:rgba(0,0,0,.06)}.oes-tab.on{background:#fff;color:var(--oes-accent);font-weight:600;box-shadow:0 0 0 1px var(--oes-line)}' +
      '.oes-stat{margin-left:auto;color:#5f6368;font-size:12px;white-space:nowrap;padding-left:16px;font-variant-numeric:tabular-nums}' +
      '.oes-menu{position:absolute;z-index:9;background:#fff;border:1px solid var(--oes-line);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:5px;min-width:150px}.oes-menu[hidden]{display:none}' +
      '.oes-menu button{all:unset;display:block;box-sizing:border-box;width:100%;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:13px}.oes-menu button:hover{background:var(--oes-accent);color:#fff}.oes-menu hr{border:0;border-top:1px solid var(--oes-line);margin:4px 2px}' +
      '@media (pointer:coarse){.oes-tools{flex-wrap:nowrap;overflow-x:auto}.oes-tools button,.oes-tools label,.oes-tools select{height:34px;min-width:34px;flex:none}.oes-fill{width:14px;height:14px}.oes-tab{padding:8px 16px}}' +
      '.oes > table [data-mg]{display:none}.oes > table tr > [colspan],.oes > table tr > [rowspan]{width:auto!important;max-width:none!important;min-width:0!important}.oes > table tr[data-hide]{display:none}' +
      '.oes-ch.flt::after{content:"";position:absolute;right:5px;top:9px;border:4px solid transparent;border-top-color:var(--oes-accent)}.oes-ch.flt{color:var(--oes-accent);font-weight:600}' +
      '.oes-mh{padding:5px 10px 6px;font-size:12px;color:#5f6368}.oes-ml{max-height:220px;overflow:auto;padding:0 4px}.oes-ml label{display:block;padding:4px 6px;border-radius:5px;font-size:13px;cursor:pointer;white-space:nowrap}.oes-ml label:hover{background:#f1f3f4}.oes-menu button.p{color:var(--oes-accent);font-weight:600}' +
      '.oes > figure[data-oes-chart]{position:absolute;z-index:6;margin:0;background:#fff;border:1px solid var(--oes-line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.16);overflow:hidden;cursor:move;box-sizing:border-box}' +
      '.oes-chh{display:flex;align-items:center;gap:2px;height:34px;padding:0 6px 0 12px;border-bottom:1px solid var(--oes-line);background:var(--oes-head);font-size:12px;color:#5f6368}.oes-chh span{flex:1}.oes-chh button{all:unset;cursor:pointer;padding:3px 9px;border-radius:5px}.oes-chh button:hover{background:rgba(0,0,0,.07)}.oes-chh button.on{background:rgba(26,115,232,.14);color:var(--oes-accent)}' +
      '.oes-chr{position:absolute;right:0;bottom:0;width:16px;height:16px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#c4c7cc 50%)}' +
      '.oes [hidden]{display:none!important}';
    D.head.insertBefore(st, D.head.firstChild);
    [].forEach.call(D.querySelectorAll('[data-sheet]'), function (b) { if (!b.__oes) { b.__oes = new Sheet(b); sheets.push(b.__oes); } });
  }
  var pend; D.addEventListener('oe:change', function () { sheets.forEach(function (s) { if (!s.busy()) s.dirty = true; }); clearTimeout(pend); pend = setTimeout(function () { sheets.forEach(function (s) { if (s.dirty) { s.dirty = false; s.refresh(); } }); }, 20); }); // 撤销、重做之后：照页面上的内容重画
  D.addEventListener('oe:lang', function () { sheets.forEach(function (s) { if (s.relabel) s.relabel(); }); });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
