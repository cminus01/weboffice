
/* 现成图表和数据效果 —— 这是「网页自己带的程序」，不是编辑功能的一部分。
 * 网页里留一个写着 data-oe-lib="charts" 的空程序块，装编辑功能时会把这段程序填进去。
 * 它认这些标记：data-chart（十一种图）、data-views（一张图换几种看法）、data-calc / data-show（算出来的数）、
 * data-count（数字滚动）、data-detail（点开看详情）、data-fly（飞到下一页）、data-tilt（跟着鼠标倾斜）、data-play="adjust"（拖数据点改数）。
 * 数字都从页面上的表格或文字里读；编辑功能说「内容变了」（oe:change）就重画，放映翻页（oe:step）就重播。 */
(function () {
  var D = document, W = window, SVGNS = 'http://www.w3.org/2000/svg';
  if (W.__oeCharts) return; W.__oeCharts = true;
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
  var presenting = false, adj = null, uidN = 0;
  function interactive() { return presenting || !D.querySelector('oe-ui'); } // 放映时，或者没装编辑功能时：点击归图表
  function cs(e) { return getComputedStyle(e); }
  function rectOf(e) { return e.getBoundingClientRect(); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function uidOf(f) { return f.__oeUid || (f.__oeUid = 'c' + (++uidN)); }
  function el(doc, tag, attrs, html) { var e = doc.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function syncCharts() { [].slice.call(D.querySelectorAll('[data-chart]')).forEach(function (f) { if (f.__oeSeen) renderCharts(f); else if (booted && !f.__oeWait) { f.__oeSeen = true; renderCharts(f, true); } }); } // 后来才放进页面的图：直接画
  var booted = false;
  var saved = [];
  function saveStyle(x) { for (var i = 0; i < saved.length; i++) if (saved[i].e === x) return; saved.push({ e: x, style: x.getAttribute('style') }); }
  var tipEl = null;
  function tip(html, x, y, pin) {
    if (!tipEl) { tipEl = el(D, 'div', { class: 'oe-tip', 'data-oe-gen': '' }); D.documentElement.appendChild(tipEl); }
    if (!html) { tipEl.hidden = true; return; }
    if (tipEl.__h !== html || tipEl.hidden) { tipEl.innerHTML = html; tipEl.__h = html; }
    tipEl.hidden = false; tipEl.classList.toggle('pin', !!pin);
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight; tipEl.style.transform = 'translate(' + Math.max(8, Math.min(innerWidth - w - 8, x + 16)) + 'px,' + Math.max(8, Math.min(innerHeight - h - 8, y + 16)) + 'px)';
  }
  var PALETTE = ['#4f6bed', '#16a394', '#f08c2e', '#d9488b', '#8a5cf6', '#64748b'];
  function num(t) { // 「12,800」「+18%」「−12%」「3.4 亿」都取出数字
    var m = /-?\d+(?:\.\d+)?/.exec(String(t).replace(/[,，\s]/g, '').replace(/[−–—]/g, '-'));
    return m ? +m[0] : 0;
  }
  var NOTE_RE = /^(说明|详情|备注|notes?|details?)$/i;
  function tableData(t, pick) { // 表格第一行是各组名字，每行第一格是类别
    var rows = [].slice.call(t.rows).filter(function (r) { return r.cells.length; });
    if (!rows.length) return {};
    var head = [].slice.call(rows[0].cells).map(function (c) { return c.textContent.trim(); });
    var cols = [];
    var noteCol = -1;
    for (var j = 1; j < head.length; j++) { if (NOTE_RE.test(head[j])) { noteCol = j; continue; } if (!pick || pick.indexOf(head[j]) >= 0) cols.push(j); }
    var d = { labels: [], series: cols.map(function (j) { return { name: head[j], values: [] }; }) };
    if (noteCol >= 0) d.notes = rows.slice(1).map(function (r) { return r.cells[noteCol] ? r.cells[noteCol].textContent.trim() : ''; });
    rows.slice(1).forEach(function (r) {
      d.labels.push(r.cells[0] ? r.cells[0].textContent.trim() : '');
      cols.forEach(function (j, k) { d.series[k].values.push(num(r.cells[j] ? r.cells[j].textContent : '')); });
    });
    return d;
  }
  function sourceOf(f) { var id = f.getAttribute('data-source'); return id ? D.getElementById(id) : null; }
  function chartData(f) {
    var t = sourceOf(f);
    var pk = f.getAttribute('data-series'), by = f.getAttribute('data-pick');
    if (by) { var pv = scope()[by]; if (pv != null && pv !== '' && pv !== '全部' && !/^all$/i.test(String(pv))) pk = String(pv); } // 筛选按钮选了哪一组
    var pick = pk ? pk.split(/[,，]\s*/) : null;
    if (t) return tableData(t, pick);
    var s = f.querySelector('script[type="application/json"]'), d;
    try { d = JSON.parse(s ? s.textContent : '{}'); } catch (e) { d = {}; }
    (f.__oePath || []).forEach(function (nm) { if (d.children && d.children[nm]) d = d.children[nm]; }); // 钻到第几层
    if (pick && d.series) d = Object.assign({}, d, { series: d.series.filter(function (x) { return pick.indexOf(x.name) >= 0; }) });
    return d;
  }
  function drill(f, name) { // name 为空：退回上一层；数字：退到第几层
    var path = f.__oePath || [];
    f.__oePath = name == null ? path.slice(0, -1) : typeof name === 'number' ? path.slice(0, name) : path.concat([name]);
    f.__oeHot = null; crumb(f); renderCharts(f, true);
  }
  function crumb(f) { // 图上面那行「全部 › 华东 › 上海」，点哪一层回哪一层
    var c = f.querySelector(':scope > .oe-crumb'), path = f.__oePath || [];
    if (!path.length) { if (c) c.remove(); return; }
    if (!c) { c = el(D, 'div', { class: 'oe-crumb', 'data-oe-gen': '' }); f.insertBefore(c, f.firstChild); c.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) drill(f, +b.value); }); }
    c.innerHTML = [isEn() ? 'All' : '全部'].concat(path).map(function (nm, i) { return i === path.length ? '<b>' + esc(nm) + '</b>' : '<button value="' + i + '">' + esc(nm) + '</button>'; }).join('<i>›</i>');
  }

  /* ---------- 活的数：滑块、开关、表格里的数 → 算出来的数、图、结论，一起跟着变 ----------
     给数起名字：控件写 id（或单选的 name），普通数字写 data-name="base"。
     要算出来的数：<b data-calc="base*(1+g/100)" data-format="0,0">；只在某种情况下出现的话：<p data-show="g>=20">。 */
  function scope() {
    var o = {};
    [].slice.call(D.querySelectorAll('input,select')).forEach(function (x) {
      var k = x.type === 'radio' ? x.name : x.id; if (!k) return;
      if (x.type === 'radio') { if (x.checked) o[k] = isNaN(+x.value) || x.value === '' ? x.value : +x.value; else if (!(k in o)) o[k] = ''; }
      else if (x.type === 'checkbox') o[k] = x.checked ? 1 : 0;
      else o[k] = x.value !== '' && !isNaN(+x.value) ? +x.value : x.value;
    });
    [].slice.call(D.querySelectorAll('[data-name]')).forEach(function (x) { if (!x.hasAttribute('data-calc')) o[x.getAttribute('data-name')] = num(x.textContent); });
    return o;
  }
  var exprs = {};
  function evalExpr(src, sc) {
    try { var fn = exprs[src] || (exprs[src] = new Function('s', 'with(Math){with(s){return (' + src + ')}}')); return fn(sc); } catch (e) { return null; }
  }
  function formatNum(v, pat) {
    if (typeof v !== 'number' || !isFinite(v)) return v == null ? '' : String(v);
    var m = /^(.*?)(0(?:,0)?(?:\.0+)?)(.*)$/.exec(pat || '0,0.##');
    if (!m) return full(v);
    var dec = (m[2].split('.')[1] || '').length, t = v.toFixed(dec);
    if (m[2].indexOf(',') >= 0) t = (+t).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return m[1] + t + m[3];
  }
  var calcBusy = false;
  function calcAll() {
    var cl = [].slice.call(D.querySelectorAll('[data-calc]')), sh = [].slice.call(D.querySelectorAll('[data-show]'));
    if ((!cl.length && !sh.length) || calcBusy) return;
    calcBusy = true;
    var sc = scope();
    for (var pass = 0; pass < 3; pass++) cl.forEach(function (x) {
      if (x.closest('[contenteditable=true]')) return;
      var v = evalExpr(x.getAttribute('data-calc'), sc); if (v == null) return;
      var nm = x.getAttribute('data-name'); if (nm) sc[nm] = v;
      var t = x.hasAttribute('data-format') ? formatNum(v, x.getAttribute('data-format')) : typeof v === 'number' ? full(v) : String(v);
      if (x.textContent !== t) { x.textContent = t; if (pass === 0) { x.classList.remove('oe-tick'); x.offsetWidth; x.classList.add('oe-tick'); } }
    });
    sh.forEach(function (x) { var on = !!evalExpr(x.getAttribute('data-show'), sc); if (on) x.removeAttribute('data-oe-off'); else x.setAttribute('data-oe-off', ''); });
    [].slice.call(D.querySelectorAll('output[for]')).forEach(function (x) { var c = D.getElementById(x.getAttribute('for')); if (c && x.textContent !== c.value) x.textContent = c.value; });
    syncCharts(); calcBusy = false;
  }
  D.addEventListener('input', function () { calcAll(); }, true);
  D.addEventListener('change', function (e) { calcAll(); if (presenting && e.target.type === 'range') e.target.blur(); }, true);
  // 立体柱子：一根根真的网页块，高度变了靠过渡动画长过去
  function renderBars3D(f, d, zero) {
    var box = f.querySelector(':scope > .oe-b3');
    var labels = d.labels || [], series = d.series || [], shape = labels.length + 'x' + series.length;
    var vs = cs(f), colors = PALETTE.map(function (c, i) { return vs.getPropertyValue('--chart-' + (i + 1)).trim() || c; });
    if (!box || box.__shape !== shape) {
      if (box) box.remove();
      box = el(D, 'div', { class: 'oe-b3', 'data-oe-gen': '' });
      var h = series.length > 1 ? '<div class="lg">' + series.map(function (s, i) { return '<span><i style="--c:' + colors[i % colors.length] + '"></i>' + esc(s.name || '') + '</span>'; }).join('') + '</div>' : '';
      h += labels.map(function (lb, i) {
        return '<div class="g">' + series.map(function (s, si) { return '<div class="bar" data-m="' + i + ',' + si + '" style="--c:' + colors[si % colors.length] + '"><i class="f"></i><i class="t"></i><i class="s"></i><b></b></div>'; }).join('') + '<span>' + esc(lb) + '</span></div>';
      }).join('');
      box.innerHTML = h; box.__shape = shape; f.insertBefore(box, f.firstChild);
      zero = true;
    }
    var max = maxOf(d), bars = box.querySelectorAll('.bar'), k = 0;
    function set(z) { k = 0; labels.forEach(function (lb, i) { series.forEach(function (s, si) { var b = bars[k++], v = (s.values || [])[i] || 0; b.style.setProperty('--h', z ? '0%' : r2(Math.max(0, v) / max * 100) + '%'); b.querySelector('b').textContent = fmt(v); }); }); }
    [].slice.call(box.querySelectorAll('.g > span')).forEach(function (sp, i) { if (sp.textContent !== String(labels[i])) sp.textContent = labels[i]; }); // 月份这类名字改了，下面的字跟着变
    [].slice.call(box.querySelectorAll('.lg > span')).forEach(function (sp, i) { var t = sp.lastChild; if (t && series[i] && t.data !== series[i].name) t.data = series[i].name || ''; });
    if (zero) { set(true); box.offsetWidth; requestAnimationFrame(function () { set(false); }); } else set(false);
  }
  // 数字变了，图平滑地变过去；第一次出现时从零长出来
  function renderCharts(root, fromZero) {
    var list = root && root.matches && root.matches('[data-chart]') ? [root] : [].slice.call((root || D).querySelectorAll ? (root || D).querySelectorAll('[data-chart]') : []);
    list.forEach(function (f) {
      if (f.hasAttribute('data-views')) return renderMorph(f, fromZero);
      var d = chartData(f), key = JSON.stringify(d) + cs(f).getPropertyValue('--chart-1') + cs(f).color;
      if (f.getAttribute('data-chart') === 'bar3d') { if (fromZero || f.__oeKey !== key) { f.__oeKey = key; renderBars3D(f, d, fromZero); } return; }
      if (!fromZero && f.__oeKey === key && f.querySelector(':scope > svg[data-oe-gen]')) return;
      f.__oeKey = key;
      var prev = fromZero || !f.__oeNow ? zeroLike(d) : reshape(f.__oeNow, d);
      var t0 = performance.now(), dur = f.__oeFast ? 1 : fromZero ? 1400 : 380;
      cancelAnimationFrame(f.__oeRaf);
      (function step(now) {
        var k = Math.min(1, ((now || t0) - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        var cur = fromZero ? lerpData(d, d, 1) : lerpData(prev, d, e); cur.k = fromZero ? k : 1; cur.grow = !!fromZero; if (fromZero) cur.max = maxOf(d); f.__oeNow = cur;
        drawChart(f, cur, d);
        if (k < 1) f.__oeRaf = requestAnimationFrame(step);
      })(t0);
    });
  }
  function zeroLike(d) { return { labels: (d.labels || []).slice(), series: (d.series || []).map(function (s) { return { name: s.name, values: (s.values || []).map(function () { return 0; }) }; }), max: 0 }; }
  function reshape(p, d) { // 行或组变多变少时，新出现的从零开始
    return { labels: (d.labels || []).slice(), max: p.max, series: (d.series || []).map(function (s, i) {
      var ps = (p.series || [])[i] || { values: [] };
      return { name: s.name, values: (s.values || []).map(function (v, j) { return ps.values[j] || 0; }) };
    }) };
  }
  function maxOf(d) { var m = 0; (d.series || []).forEach(function (s) { (s.values || []).forEach(function (v) { m = Math.max(m, +v || 0); }); }); return niceMax(m); }
  function lerpData(a, b, e) {
    var am = a.max || maxOf(b), bm = maxOf(b);
    return { labels: b.labels || [], max: am + (bm - am) * e, series: (b.series || []).map(function (s, i) {
      var av = ((a.series || [])[i] || { values: [] }).values;
      return { name: s.name, values: (s.values || []).map(function (v, j) { var x = av[j] || 0; return x + ((+v || 0) - x) * e; }) };
    }) };
  }
  /* 图表：都是网页自己的图形（SVG），没有外部库。data-chart 可以写：
     bar 柱 / stack 叠起来的柱 / hbar 横条 / line 折线 / area 面积 / pie 饼 / donut 环 / radar 雷达 / funnel 漏斗 / ring 进度环 / bar3d 立体柱
     每个数据点都带 data-m="第几行,第几组"，鼠标移上去会亮起来并显示详情。 */
  function smoothPath(pts) { // 折线变成顺滑的曲线
    if (pts.length < 3) return 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ' C' + r2(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + r2(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + r2(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + r2(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0] + ' ' + p2[1];
    }
    return d;
  }
  function drawChart(f, d, target) {
    var old = f.querySelector(':scope > svg[data-oe-gen]');
    var labels = d.labels || [], series = d.series || [], type = f.getAttribute('data-chart') || 'bar';
    var vs = cs(f), colors = PALETTE.map(function (c, i) { return vs.getPropertyValue('--chart-' + (i + 1)).trim() || c; });
    var fs = parseFloat(vs.getPropertyValue('--chart-font')) || 12, Wd = 640, H = 300, L = 30 + fs * 2, R = 12, T = 16 + fs, B = 22 + fs, max = d.max || 1, k = d.k == null ? 1 : d.k;
    var hot = f.__oeHot, uid = 'oeg' + (uidOf(f) || ''), n = labels.length || 1, plain = f.hasAttribute('data-plain');
    var ke = 1 - Math.pow(1 - k, 3), reveal = /^(line|area)$/.test(type);
    // 出现时一根一根长出来，带一点回弹
    var G = function (i) { if (!d.grow || k >= 1 || reveal) return 1; var t = Math.max(0, Math.min(1, k * 1.6 - (i / n) * .6)), u = t - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
    if (d.grow && k < 1 && !reveal) series = series.map(function (x) { return { name: x.name, values: (x.values || []).map(function (v, i) { return v * G(i); }) }; });
    var tv = function (si, i) { return ((target.series || [])[si] || { values: [] }).values[i]; };
    var col = function (i) { return colors[i % colors.length]; };
    var grad = function (i) { return plain ? col(i) : 'url(#' + uid + 'c' + (i % colors.length) + ')'; };
    var dim = function (i, si) { return hot && !(hot.i === i && (hot.s == null || hot.s === si)); };
    var mk = function (i, si) { return ' class="m" data-m="' + i + ',' + si + '"' + (dim(i, si) ? ' opacity=".25"' : '') + ' style="cursor:pointer;transition:opacity .2s"'; };
    var txt = function (x, y, t, anchor, extra) { return '<text x="' + r2(x) + '" y="' + r2(y) + '" text-anchor="' + (anchor || 'middle') + '"' + (extra || '') + '>' + esc(t) + '</text>'; };
    var sync = function (ms) { return 'animation-delay:-' + Math.round(performance.now() % ms) + 'ms'; }; // 重画时动画接着走，不从头跳
    var ping = function (x, y, c, r) { return plain ? '' : '<circle cx="' + r2(x) + '" cy="' + r2(y) + '" r="' + (r || 5) + '" fill="none" stroke="' + c + '" stroke-width="2" class="oe-ping" style="' + sync(1800) + '" pointer-events="none"/>'; };
    var lab = function (i) { return d.grow && k < 1 ? ' opacity="' + r2(Math.max(0, Math.min(1, k * 2.4 - 1.2 - (i / n) * .2))) + '"' : ''; };
    var svg = '<svg data-oe-gen viewBox="0 0 ' + Wd + ' ' + H + '" style="width:100%;height:auto;display:block;font:' + fs + 'px system-ui,sans-serif;fill:currentColor;overflow:visible" role="img"><defs>';
    colors.forEach(function (c, i) {
      svg += '<linearGradient id="' + uid + 'c' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity=".55"/></linearGradient>';
      svg += '<linearGradient id="' + uid + 'a' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".42"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient>';
      svg += '<radialGradient id="' + uid + 'r' + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".05"/><stop offset="1" stop-color="' + c + '" stop-opacity=".4"/></radialGradient>';
    });
    svg += '</defs>';
    var legend = function (names, x, y, vert, vals) {
      names.forEach(function (nm, i) {
        var lx = vert ? x : x + i * (fs * 8), ly = vert ? y + i * (fs * 2.1) : y;
        svg += '<rect x="' + lx + '" y="' + (ly - fs + 2) + '" width="' + (fs - 2) + '" height="' + (fs - 2) + '" rx="' + (fs / 2) + '" fill="' + col(i) + '"' + (vert && dim(i, 0) ? ' opacity=".25"' : '') + '/>' + txt(lx + fs + 4, ly, nm, 'start', vert && dim(i, 0) ? ' opacity=".35"' : '') + (vals ? txt(x + 190, ly, vals[i], 'end', ' fill-opacity=".6"') : '');
      });
    };
    var grid = function (top) { for (var g = 0; g <= 4; g++) { var y = T + (H - T - B) * (1 - g / 4); svg += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-opacity="' + (g ? .08 : .25) + '"' + (g ? ' stroke-dasharray="3 5"' : '') + '/>' + txt(L - 6, y + 4, fmt(top * g / 4), 'end', ' fill-opacity=".5"'); } };
    var bw = (Wd - L - R) / n, ph = H - T - B;
    var xl = function () { labels.forEach(function (lb, i) { svg += txt(L + bw * (i + .5), H - B + fs + 6, lb, 'middle', ' fill-opacity="' + (hot && hot.i === i ? 1 : .7) + '"' + (hot && hot.i === i ? ' font-weight="700"' : '')); }); };
    var first = (series[0] || { values: [] }).values || [], tfirst = ((target.series || [])[0] || { values: [] }).values || [];
    var sum = function (a) { return a.reduce(function (x, y) { return x + Math.max(0, +y || 0); }, 0); };

    if (type === 'pie' || type === 'donut') {
      var cx = 170, cy = 150, r = 118, r0 = type === 'donut' ? 76 : 0, tot = sum(tfirst) || 1, ttot = tot, a0 = -Math.PI / 2, gap = tfirst.length > 1 ? .022 : 0;
      if (!plain) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 13) + '" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="2 9" stroke-linecap="round" class="oe-spin" style="transform-origin:' + cx + 'px ' + cy + 'px;' + sync(40000) + '"/>';
      tfirst.forEach(function (v, i) {
        var fr = Math.max(0, v) / tot, a1 = a0 + fr * Math.PI * 2 * ke, am = (a0 + a1) / 2, sA = a0 + gap / 2, eA = a1 - gap / 2, big = eA - sA > Math.PI ? 1 : 0;
        var off = hot && hot.i === i ? 10 : 0, ox = cx + Math.cos(am) * off, oy = cy + Math.sin(am) * off;
        var P = function (rr, a) { return r2(ox + Math.cos(a) * rr) + ' ' + r2(oy + Math.sin(a) * rr); };
        if (fr > 0.9995 && ke > 0.9995) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r0 ? (r + r0) / 2 : r / 2) + '" fill="none" stroke="' + col(i) + '" stroke-width="' + (r0 ? r - r0 : r) + '"' + mk(i, 0) + '/>';
        else if (eA - sA > 0.001) svg += '<path d="M' + P(r, sA) + ' A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + P(r, eA) + (r0 ? ' L' + P(r0, eA) + ' A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + P(r0, sA) : ' L' + r2(ox) + ' ' + r2(oy)) + ' Z" fill="' + col(i) + '" stroke="' + col(i) + '" stroke-width="' + (r0 ? 5 : 1) + '" stroke-linejoin="round"' + mk(i, 0) + '/>';
        if (fr > 0.06 && ke > 0.9) svg += txt(ox + Math.cos(am) * (r0 ? (r + r0) / 2 : r * .62), oy + Math.sin(am) * (r0 ? (r + r0) / 2 : r * .62) + fs * .35, Math.round(Math.max(0, tfirst[i]) / ttot * 100) + '%', 'middle', ' fill="#fff" font-weight="700" pointer-events="none"');
        a0 = a1;
      });
      if (r0) { var hv = hot && tfirst[hot.i] != null; svg += txt(cx, cy - 2, hv ? full(tfirst[hot.i]) : full(Math.round(sum(tfirst) * ke)), 'middle', ' font-size="' + (fs * 2.2) + '" font-weight="800"') + txt(cx, cy + fs * 1.6, hv ? labels[hot.i] : (isEn() ? 'Total' : '合计'), 'middle', ' fill-opacity=".6"'); }
      legend(labels, 350, 150 - (labels.length - 1) * fs * 1.05 + fs * .4, true, tfirst.map(full));
    } else if (type === 'radar') {
      var rcx = 190, rcy = 158, rr = 112, N = Math.max(3, labels.length), ang = function (i) { return -Math.PI / 2 + i / N * Math.PI * 2; };
      for (var g = 1; g <= 4; g++) svg += '<polygon points="' + labels.map(function (_, i) { return r2(rcx + Math.cos(ang(i)) * rr * g / 4) + ',' + r2(rcy + Math.sin(ang(i)) * rr * g / 4); }).join(' ') + '" fill="currentColor" fill-opacity="' + (g % 2 ? .035 : 0) + '" stroke="currentColor" stroke-opacity=".14"/>';
      labels.forEach(function (lb, i) { var c = Math.cos(ang(i)), sn = Math.sin(ang(i)); svg += '<line x1="' + rcx + '" y1="' + rcy + '" x2="' + r2(rcx + c * rr) + '" y2="' + r2(rcy + sn * rr) + '" stroke="currentColor" stroke-opacity=".14"/>' + txt(rcx + c * (rr + 12), rcy + sn * (rr + 14) + fs * .35, lb, c > .3 ? 'start' : c < -.3 ? 'end' : 'middle', ' fill-opacity="' + (hot && hot.i === i ? 1 : .75) + '"' + (hot && hot.i === i ? ' font-weight="700"' : '')); });
      // 一道扫过去的光，像雷达在转
      if (!plain) svg += '<g class="oe-spin" style="transform-origin:' + rcx + 'px ' + rcy + 'px;animation-duration:7s;' + sync(7000) + '" pointer-events="none"><path d="M' + rcx + ' ' + rcy + ' L' + (rcx + rr) + ' ' + rcy + ' A' + rr + ' ' + rr + ' 0 0 0 ' + r2(rcx + Math.cos(-.9) * rr) + ' ' + r2(rcy + Math.sin(-.9) * rr) + ' Z" fill="url(#' + uid + 'r0)" opacity=".5"/><line x1="' + rcx + '" y1="' + rcy + '" x2="' + (rcx + rr) + '" y2="' + rcy + '" stroke="' + col(0) + '" stroke-width="1.5" stroke-opacity=".8"/></g>';
      series.forEach(function (s, si) {
        var pts = (s.values || []).map(function (v, i) { var q = Math.max(0, v) / max; return [r2(rcx + Math.cos(ang(i)) * rr * q), r2(rcy + Math.sin(ang(i)) * rr * q)]; });
        var off = hot && hot.s != null && hot.s !== si;
        svg += '<polygon points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '" fill="' + (plain ? col(si) : 'url(#' + uid + 'r' + (si % colors.length) + ')') + '" fill-opacity="' + (off ? .15 : plain ? .18 : 1) + '" stroke="' + col(si) + '" stroke-width="2.5" stroke-linejoin="round"' + (off ? ' stroke-opacity=".3"' : '') + (plain ? '' : ' class="oe-breathe" style="transform-origin:' + rcx + 'px ' + rcy + 'px;' + sync(4000 + si * 900) + ';animation-duration:' + (4000 + si * 900) + 'ms"') + '/>';
        pts.forEach(function (p, i) { svg += (si === 0 && !hot ? ping(p[0], p[1], col(si), 4) : '') + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (hot && hot.i === i && hot.s === si ? 7 : 4.5) + '" fill="' + col(si) + '" stroke="var(--paper,#fff)" stroke-width="1.5"' + mk(i, si) + '/>'; });
      });
      legend(series.map(function (x) { return x.name || ''; }), 400, 150 - (series.length - 1) * fs, true);
    } else if (type === 'funnel') {
      var fh = (H - 20) / n, fmax = Math.sqrt(Math.max.apply(null, tfirst.concat([1]))), fx = 170, fw = Wd - fx - 110, fq = function (v) { return Math.sqrt(Math.max(0, v)); };
      first.forEach(function (v, i) {
        var w = fw * fq(v) / fmax, nx = first[i + 1] == null ? w * .8 : fw * fq(first[i + 1]) / fmax, y = 10 + fh * i, c = fx + fw / 2;
        svg += '<path d="M' + r2(c - w / 2) + ' ' + r2(y) + ' L' + r2(c + w / 2) + ' ' + r2(y) + ' L' + r2(c + nx / 2) + ' ' + r2(y + fh - 4) + ' L' + r2(c - nx / 2) + ' ' + r2(y + fh - 4) + ' Z" fill="' + col(0) + '" stroke="' + col(0) + '" stroke-width="3" stroke-linejoin="round" fill-opacity="' + r2(1 - i * .7 / n) + '" stroke-opacity="' + r2(1 - i * .7 / n) + '"' + mk(i, 0) + '/>';
        svg += txt(fx - 14, y + fh / 2 + fs * .2, labels[i], 'end', ' fill-opacity=".8"') + txt(c, y + fh / 2 + fs * .2, full(tfirst[i]), 'middle', ' fill="#fff" font-weight="700" pointer-events="none" paint-order="stroke" stroke="' + col(0) + '" stroke-width="3"' + lab(i));
        if (i > 0 && tfirst[i - 1]) svg += txt(fx + fw + 16, y + fs * .3, '↓ ' + Math.round(tfirst[i] / tfirst[i - 1] * 100) + '%', 'start', ' fill-opacity=".6"' + lab(i));
      });
    } else if (type === 'ring') {
      var top = +f.getAttribute('data-max') || 100, cw = Wd / n, rad = Math.min(cw / 2 - 26, 92), sw = Math.max(10, rad * .2), C = 2 * Math.PI * rad;
      first.forEach(function (v, i) {
        var x = cw * (i + .5), y = 132, q = Math.max(0, Math.min(1, v / top)), ha = -Math.PI / 2 + q * Math.PI * 2, hx = x + Math.cos(ha) * rad, hy = y + Math.sin(ha) * rad;
        svg += '<circle cx="' + r2(x) + '" cy="' + y + '" r="' + r2(rad) + '" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="' + sw + '"/>';
        svg += '<circle cx="' + r2(x) + '" cy="' + y + '" r="' + r2(rad) + '" fill="none" stroke="' + col(i) + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + r2(C * q) + ' ' + r2(C) + '" transform="rotate(-90 ' + r2(x) + ' ' + y + ')"' + (plain ? '' : ' filter="drop-shadow(0 3px 7px ' + col(i) + '88)"') + mk(i, 0) + '/>';
        if (q > .02) svg += '<circle cx="' + r2(hx) + '" cy="' + r2(hy) + '" r="' + r2(sw * .28) + '" fill="#fff" pointer-events="none"/>' + (dim(i, 0) ? '' : ping(hx, hy, col(i), sw * .5));
        svg += txt(x, y + fs * .9, Math.round(v) + (top === 100 ? '%' : ''), 'middle', ' font-size="' + r2(Math.min(fs * 2.6, rad * .55)) + '" font-weight="800" pointer-events="none"') + txt(x, y + rad + sw + fs * 1.5, labels[i], 'middle', ' fill-opacity=".75"');
      });
    } else if (type === 'hbar') {
      var LL = Math.max.apply(null, labels.map(function (x) { return String(x).length; }).concat([2])) * fs + 16, rh = (H - 14 - (series.length > 1 ? fs + 8 : 0)) / n, y0 = series.length > 1 ? fs + 12 : 6, pw = Wd - LL - 56;
      labels.forEach(function (lb, i) { svg += txt(LL - 10, y0 + rh * (i + .5) + fs * .35, lb, 'end', ' fill-opacity="' + (hot && hot.i === i ? 1 : .8) + '"' + (hot && hot.i === i ? ' font-weight="700"' : '')); });
      series.forEach(function (s, si) {
        var bh = rh * .62 / series.length;
        (s.values || []).forEach(function (v, i) {
          var w = pw * Math.max(0, Math.min(1.1, v / max)), y = y0 + rh * i + rh * .19 + bh * si, rx = Math.max(0, Math.min(bh / 2 - 1, w / 2));
          if (si === 0) svg += '<rect x="' + LL + '" y="' + r2(y + 1) + '" width="' + pw + '" height="' + r2(Math.max(2, bh * series.length - 2)) + '" rx="' + r2(Math.min(bh * series.length / 2 - 1, 12)) + '" fill="currentColor" fill-opacity=".05"/>';
          svg += '<rect x="' + LL + '" y="' + r2(y + 1) + '" width="' + r2(Math.max(1, w)) + '" height="' + r2(Math.max(2, bh - 2)) + '" rx="' + r2(rx) + '" fill="' + col(si) + '"' + mk(i, si) + '/>' + txt(LL + w + 7, y + bh / 2 + fs * .32, fmt(tv(si, i)), 'start', ' font-size="' + (fs - 1) + '" font-weight="600"' + lab(i));
        });
      });
      if (series.length > 1) legend(series.map(function (x) { return x.name || ''; }), LL, fs);
    } else {
      var stack = type === 'stack', top2 = stack ? niceMax(Math.max.apply(null, labels.map(function (_, i) { return sum((target.series || []).map(function (x) { return (x.values || [])[i]; })); }).concat([0]))) : maxOf(target);
      if (stack) max = top2;
      grid(top2); xl();
      if (hot && !stack && !reveal) svg += '<rect x="' + r2(L + bw * hot.i + bw * .06) + '" y="' + T + '" width="' + r2(bw * .88) + '" height="' + ph + '" rx="8" fill="currentColor" fill-opacity=".05"/>';
      if (hot && reveal) svg += '<line x1="' + r2(L + bw * (hot.i + .5)) + '" x2="' + r2(L + bw * (hot.i + .5)) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="3 4"/>';
      var base = labels.map(function () { return 0; });
      series.forEach(function (s, si) {
        var c = col(si), vals = s.values || [];
        if (reveal) {
          var pts = vals.map(function (v, i) { return [r2(L + bw * (i + .5)), r2(T + ph * (1 - Math.max(0, v) / max))]; }), path = smoothPath(pts), off = hot && hot.s != null && hot.s !== si;
          if (type === 'area' && pts.length) svg += '<path d="' + path + ' L' + pts[pts.length - 1][0] + ' ' + (H - B) + ' L' + pts[0][0] + ' ' + (H - B) + ' Z" fill="url(#' + uid + 'a' + (si % colors.length) + ')" opacity="' + r2(off ? .2 : Math.max(0, ke * 1.4 - .4)) + '"/>';
          svg += '<path d="' + path + '" pathLength="1" fill="none" stroke="' + c + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="' + r2(1 - ke) + '"' + (off ? ' opacity=".3"' : plain ? '' : ' filter="drop-shadow(0 4px 6px ' + c + '66)"') + '/>';
          pts.forEach(function (p, i) {
            var show = ke >= (i + .3) / n || k >= 1; if (!show) return;
            var on = hot && hot.i === i && (hot.s == null || hot.s === si);
            svg += (i === pts.length - 1 && !hot && k >= 1 ? ping(p[0], p[1], c, 5) : '') + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (on ? 7 : 4) + '" fill="' + (on ? c : 'var(--paper,#fff)') + '" stroke="' + c + '" stroke-width="2.5"/>' + txt(p[0], p[1] - 11, fmt(tv(si, i)), 'middle', ' font-size="' + (fs - 1) + '" pointer-events="none"' + (on ? ' font-weight="700"' : '')) + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="14" fill="transparent"' + mk(i, si) + '/>';
          });
        } else if (stack) {
          var sw2 = bw * .52, last = si === series.length - 1;
          vals.forEach(function (v, i) {
            var hh = ph * Math.max(0, v) / max, x = L + bw * i + (bw - sw2) / 2, y = H - B - base[i] - hh; base[i] += hh;
            svg += last && hh > 8 ? '<path d="M' + r2(x) + ' ' + r2(y + hh - 1) + ' V' + r2(y + 7) + ' q0 -7 7 -7 H' + r2(x + sw2 - 7) + ' q7 0 7 7 V' + r2(y + hh - 1) + ' Z" fill="' + c + '"' + mk(i, si) + '/>' : '<rect x="' + r2(x) + '" y="' + r2(y) + '" width="' + r2(sw2) + '" height="' + r2(Math.max(0, hh - 1)) + '" fill="' + c + '"' + mk(i, si) + '/>';
            if (hh > fs * 1.5) svg += txt(x + sw2 / 2, y + hh / 2 + fs * .32, fmt(tv(si, i)), 'middle', ' fill="#fff" font-size="' + (fs - 1) + '" pointer-events="none"' + lab(i));
          });
        } else {
          var gw = bw * 0.66, w = gw / Math.max(1, series.length);
          vals.forEach(function (v, i) {
            var hh = ph * Math.max(0, Math.min(1.25, v / max)), x = L + bw * i + (bw - gw) / 2 + w * si, y = H - B - hh, ww = Math.max(1, w - 3), rx = Math.min(7, ww / 2, hh);
            svg += '<path d="M' + r2(x + 1.5) + ' ' + (H - B) + ' V' + r2(y + rx) + ' q0 ' + (-rx) + ' ' + rx + ' ' + (-rx) + ' H' + r2(x + 1.5 + ww - rx) + ' q' + rx + ' 0 ' + rx + ' ' + rx + ' V' + (H - B) + ' Z" fill="' + grad(si) + '"' + mk(i, si) + '/>' + txt(x + w / 2, y - 6, fmt(tv(si, i)), 'middle', ' font-size="' + (fs - 1) + '" font-weight="600" pointer-events="none"' + lab(i));
          });
        }
      });
      if (series.length > 1) legend(series.map(function (x) { return x.name || ''; }), L, fs - 1);
    }
    svg += '</svg>';
    if (old) old.outerHTML = svg; else f.insertAdjacentHTML('afterbegin', svg);
  }
  /* ---------- 一张图讲完一个故事：同一批数据，按一下换一种看法，图形自己变过去 ----------
     <figure data-chart data-views="bar | bar sort | stack | hbar sort | line">，放映时每按一下换到下一种。
     每种看法：bar 柱 / stack 叠柱 / hbar 横条 / line 折线，后面可以加 sort（从大到小排）、only=今年（只看一组）。 */
  function viewsOf(f) { return (f.getAttribute('data-views') || '').split('|').map(function (x) { return x.trim(); }).filter(Boolean); }
  function morphLayout(f, d, view) {
    var vs = cs(f), colors = PALETTE.map(function (c, i) { return vs.getPropertyValue('--chart-' + (i + 1)).trim() || c; });
    var fs = parseFloat(vs.getPropertyValue('--chart-font')) || 12, Wd = 640, H = 300, L = 30 + fs * 2, R = 12, T = 16 + fs, B = 22 + fs, ph = H - T - B;
    var w = view.split(/\s+/), type = w[0], sort = w.indexOf('sort') >= 0, only = (/only=(\S+)/.exec(view) || [])[1];
    var labels = d.labels || [], series = d.series || [], n = labels.length || 1, bw = (Wd - L - R) / n;
    var act = series.map(function (x) { return !only || x.name === only; }), na = Math.max(1, act.filter(Boolean).length);
    var tot = labels.map(function (_, i) { var t = 0; series.forEach(function (x, si) { if (act[si]) t += Math.max(0, +(x.values || [])[i] || 0); }); return t; });
    var order = labels.map(function (_, i) { return i; }); if (sort) order.sort(function (a, b) { return tot[b] - tot[a]; });
    var rank = []; order.forEach(function (i, r) { rank[i] = r; });
    var vmax = 0; series.forEach(function (x, si) { if (act[si]) (x.values || []).forEach(function (v) { vmax = Math.max(vmax, +v || 0); }); });
    var max = niceMax(type === 'stack' ? Math.max.apply(null, tot.concat([0])) : vmax) || 1;
    var out = { rects: {}, texts: {}, lines: [], fs: fs };
    var rect = function (k, x, y, ww, hh, r, fill, o, m) { out.rects[k] = { x: x, y: y, w: ww, h: hh, r: r, fill: fill, o: o == null ? 1 : o, m: m }; };
    var text = function (k, x, y, t, o, sz, fill) { out.texts[k] = { x: x, y: y, t: String(t), o: o == null ? 1 : o, sz: sz || fs, fill: fill || '' }; };
    if (type !== 'hbar') for (var g = 0; g <= 4; g++) { var gy = T + ph * (1 - g / 4); rect('g' + g, L, gy, Wd - L - R, 1, 0, 'currentColor', .12); text('a' + g, L - 6 - fs, gy + 4, fmt(max * g / 4), .6); }
    var LL = Math.max.apply(null, labels.map(function (x) { return String(x).length; }).concat([2])) * fs + 16, rh = (H - 14 - fs - 8) / n, y0 = fs + 12, pw = Wd - LL - 56;
    var si2 = -1;
    series.forEach(function (sr, si) {
      var c = colors[si % colors.length], on = act[si]; if (on) si2++;
      var pts = [];
      (sr.values || []).forEach(function (v0, i) {
        var v = Math.max(0, +v0 || 0), k = i + ',' + si, r = rank[i], o = on ? 1 : 0;
        if (type === 'hbar') {
          var bh = rh * .7 / na, ww = pw * v / max, y = y0 + rh * r + rh * .15 + bh * Math.max(0, si2);
          rect(k, LL, y + 1, Math.max(1, ww), Math.max(2, bh - 2), Math.min(6, bh / 2 - 1), c, o, k); text('v' + k, LL + ww + 7 + fs, y + bh / 2 + fs * .32, fmt(v), o, fs - 1);
        } else if (type === 'stack') {
          var sw = bw * .56, hh = ph * v / max, base = 0; series.forEach(function (x2, s2) { if (s2 < si && act[s2]) base += ph * Math.max(0, +(x2.values || [])[i] || 0) / max; });
          rect(k, L + bw * r + (bw - sw) / 2, H - B - base - hh, sw, Math.max(0, hh - 1), 0, c, o, k); text('v' + k, L + bw * (r + .5), H - B - base - hh / 2 + fs * .32, fmt(v), on && hh > fs * 1.5 ? 1 : 0, fs - 1, '#fff');
        } else if (type === 'line') {
          var px = L + bw * (r + .5), py = T + ph * (1 - v / max); pts[r] = [px, py];
          rect(k, px - 5, py - 5, 10, 10, 5, c, o, k); text('v' + k, px, py - 10, fmt(v), o, fs - 1);
        } else {
          var gw = bw * .72, w1 = gw / na, hb = ph * v / max, x = L + bw * r + (bw - gw) / 2 + w1 * Math.max(0, si2);
          rect(k, x + 1, H - B - hb, Math.max(1, w1 - 2), hb, 3, c, o, k); text('v' + k, x + w1 / 2, H - B - hb - 5, fmt(v), o, fs - 1);
        }
      });
      if (type === 'line' && on) out.lines.push({ pts: pts, col: c });
      text('l' + si, L + si * fs * 8 + fs * 3, fs - 1, sr.name || '', series.length > 1 ? (on ? 1 : .25) : 0);
      rect('lb' + si, L + si * fs * 8, 1, fs - 2, fs - 2, 2, c, series.length > 1 ? (on ? 1 : .25) : 0);
    });
    labels.forEach(function (lb, i) {
      if (type === 'hbar') text('c' + i, LL - 10 - String(lb).length * fs / 2, y0 + rh * (rank[i] + .5) + fs * .35, lb, .8);
      else text('c' + i, L + bw * (rank[i] + .5), H - B + fs + 6, lb, .75);
    });
    return out;
  }
  function mixLayout(a, b, e) {
    var out = { rects: {}, texts: {}, lines: b.lines, lo: e, fs: b.fs }, k;
    var mix = function (p, q, t) { return p + (q - p) * t; };
    var keys = {}; for (k in a.rects) keys[k] = 1; for (k in b.rects) keys[k] = 1;
    var n = Object.keys(keys).length || 1, idx = 0;
    for (k in keys) {
      var p = a.rects[k] || Object.assign({}, b.rects[k], { o: 0 }), q = b.rects[k] || Object.assign({}, p, { o: 0 });
      var t = k[0] === 'g' || k[0] === 'l' ? e : Math.max(0, Math.min(1, e * 1.5 - (idx++ / n) * .5)); t = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      out.rects[k] = { x: mix(p.x, q.x, t), y: mix(p.y, q.y, t), w: mix(p.w, q.w, t), h: mix(p.h, q.h, t), r: mix(p.r, q.r, t), o: mix(p.o, q.o, t), fill: q.fill, m: q.m };
    }
    keys = {}; for (k in a.texts) keys[k] = 1; for (k in b.texts) keys[k] = 1;
    for (k in keys) {
      var p2 = a.texts[k] || Object.assign({}, b.texts[k], { o: 0 }), q2 = b.texts[k] || Object.assign({}, p2, { o: 0 });
      var same = p2.t === q2.t, t2 = e < .5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
      out.texts[k] = { x: mix(p2.x, q2.x, t2), y: mix(p2.y, q2.y, t2), sz: q2.sz, fill: q2.fill, t: same || e > .5 ? q2.t : p2.t, o: same ? mix(p2.o, q2.o, t2) : (e > .5 ? q2.o * (e - .5) * 2 : p2.o * (1 - e * 2)) };
    }
    return out;
  }
  function drawMorph(f, lay) {
    var old = f.querySelector(':scope > svg[data-oe-gen]'), hot = f.__oeHot, k;
    var svg = '<svg data-oe-gen viewBox="0 0 640 300" style="width:100%;height:auto;display:block;font:' + lay.fs + 'px system-ui,sans-serif;fill:currentColor;overflow:visible" role="img">';
    (lay.lines || []).forEach(function (ln) { svg += '<polyline points="' + ln.pts.filter(Boolean).map(function (p) { return r2(p[0]) + ',' + r2(p[1]); }).join(' ') + '" fill="none" stroke="' + ln.col + '" stroke-width="2.5" stroke-linejoin="round" opacity="' + r2(Math.max(0, ((lay.lo == null ? 1 : lay.lo) - .6) / .4)) + '"/>'; });
    for (k in lay.rects) { var q = lay.rects[k]; if (q.o < .01) continue; var dimmed = q.m && hot && !(q.m === hot.i + ',' + hot.s || (hot.s == null && q.m.split(',')[0] == hot.i));
      svg += '<rect x="' + r2(q.x) + '" y="' + r2(q.y) + '" width="' + r2(Math.max(0, q.w)) + '" height="' + r2(Math.max(0, q.h)) + '" rx="' + r2(q.r) + '" fill="' + q.fill + '" opacity="' + r2(dimmed ? q.o * .25 : q.o) + '"' + (q.m ? ' data-m="' + q.m + '" style="cursor:pointer"' : '') + '/>'; }
    for (k in lay.texts) { var t = lay.texts[k]; if (t.o < .01) continue; svg += '<text x="' + r2(t.x) + '" y="' + r2(t.y) + '" text-anchor="middle" font-size="' + t.sz + '" opacity="' + r2(t.o) + '"' + (t.fill ? ' fill="' + t.fill + '"' : '') + ' pointer-events="none">' + esc(t.t) + '</text>'; }
    svg += '</svg>';
    if (old) old.outerHTML = svg; else f.insertAdjacentHTML('afterbegin', svg);
  }
  function renderMorph(f, fromZero) {
    var d = chartData(f), views = viewsOf(f), view = views[Math.min(views.length - 1, f.__oeView || 0)] || 'bar', key = view + JSON.stringify(d);
    if (!fromZero && f.__oeKey === key && f.querySelector(':scope > svg[data-oe-gen]')) return;
    var sameView = f.__oeViewKey === view; f.__oeKey = key; f.__oeViewKey = view;
    var to = morphLayout(f, d, view), from = fromZero || !f.__oeM ? morphLayout(f, zeroLike(d), view) : f.__oeM;
    if (fromZero || !f.__oeM) for (var k in from.rects) if (k[0] !== 'g' && k[0] !== 'l') { var q = to.rects[k]; if (q) { from.rects[k].x = q.x; if (view.indexOf('hbar') !== 0) { from.rects[k].y = q.y + q.h; from.rects[k].h = 0; } else from.rects[k].w = 0; } }
    var t0 = performance.now(), dur = f.__oeFast ? 1 : fromZero ? 900 : sameView ? 380 : 1100;
    cancelAnimationFrame(f.__oeRaf);
    (function step(now) {
      var e = Math.min(1, Math.max(0, ((now || t0) - t0) / dur));
      f.__oeM = e >= 1 ? to : mixLayout(from, to, e); f.__oeNow = d; drawMorph(f, f.__oeM);
      if (e < 1) f.__oeRaf = requestAnimationFrame(step);
    })(t0);
  }
  function full(v) { v = +v || 0; return (Math.round(v * 100) / 100).toLocaleString('en-US'); }

  /* ---------- 数据点的详情：移上去亮起来、显示这一行的数和说明；表格那一行也跟着亮 ---------- */
  var hotF = [], pinned = null;
  function markAt(t) {
    var m = t && t.closest && t.closest('[data-m]'), f = m && m.closest('[data-chart]'); if (!f) return null;
    var p = m.getAttribute('data-m').split(','); return { f: f, i: +p[0], s: +p[1] };
  }
  function setHot(f, h) {
    var o = f.__oeHot; if ((!o && !h) || (o && h && o.i === h.i && o.s === h.s)) return;
    f.__oeHot = h; if (h && hotF.indexOf(f) < 0) hotF.push(f);
    if (f.getAttribute('data-chart') === 'bar3d') [].slice.call(f.querySelectorAll('.oe-b3 .bar')).forEach(function (b) { var p = b.getAttribute('data-m').split(','); b.style.opacity = h && !(+p[0] === h.i && (h.s == null || +p[1] === h.s)) ? .25 : ''; });
    else if (f.__oeM && f.hasAttribute('data-views')) drawMorph(f, f.__oeM);
    else if (f.__oeNow && !f.__oeBusy) drawChart(f, f.__oeNow, chartData(f));
    var t = sourceOf(f); if (t) [].slice.call(t.rows).forEach(function (r, ri) { if (h && ri === h.i + 1) r.setAttribute('data-oe-hot', ''); else r.removeAttribute('data-oe-hot'); });
  }
  function clearHot() { hotF.forEach(function (f) { setHot(f, null); }); hotF = []; }
  function tipHtml(m) {
    var d = chartData(m.f), lb = (d.labels || [])[m.i], type = m.f.getAttribute('data-chart'), vs = cs(m.f);
    var colors = PALETTE.map(function (c, i) { return vs.getPropertyValue('--chart-' + (i + 1)).trim() || c; });
    var one = /^(pie|donut|funnel|ring)$/.test(type), h = '<b>' + esc(lb == null ? '' : lb) + '</b>';
    (d.series || []).forEach(function (s, si) {
      if (one && si) return;
      var v = (s.values || [])[m.i], extra = '';
      if (/^(pie|donut)$/.test(type)) { var tot = (s.values || []).reduce(function (a, b) { return a + Math.max(0, +b || 0); }, 0) || 1; extra = (isEn() ? '' : '占 ') + Math.round(v / tot * 1000) / 10 + '%'; }
      else if (type !== 'ring' && type !== 'radar' && m.i > 0 && (s.values || [])[m.i - 1]) { var p = (v - s.values[m.i - 1]) / Math.abs(s.values[m.i - 1]) * 100; extra = (type === 'funnel' ? (isEn() ? 'Kept ' : '留下 ') + Math.round(v / s.values[m.i - 1] * 100) + '%' : (p >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(p * 10) / 10) + '%'); }
      h += '<div class="r' + (!one && m.s === si ? ' on' : '') + '"><i style="background:' + colors[(one ? m.i : si) % colors.length] + '"></i><span>' + esc(one ? (s.name || '') : (s.name || '')) + '</span><em>' + full(v) + '</em><u>' + extra + '</u></div>';
    });
    var note = (d.notes || [])[m.i]; if (note) h += '<p>' + esc(note) + '</p>';
    if (d.children && d.children[lb]) h += '<p>' + (isEn() ? 'Click to drill into “' + esc(lb) + '”' : '点一下，看「' + esc(lb) + '」里面') + '</p>';
    else if (m.f.matches('[data-play~=adjust]') && sourceOf(m.f)) h += '<p>' + (isEn() ? 'Drag up or down to adjust' : '按住上下拖，改这个数') + '</p>';
    return h;
  }
  D.addEventListener('pointermove', function (e) {
    if (adj || e.buttons || e.pointerType === 'touch') return;
    var t = e.target.nodeType === 1 ? e.target : e.target.parentNode, m = markAt(t);
    if (!m) { var tr = t && t.closest && t.closest('tr'), tb = tr && tr.closest('table'), cl = tb && !D.querySelector('[contenteditable=true]') ? chartsOf(tb) : []; if (cl.length && tr.rowIndex > 0) { hotF.forEach(function (f) { if (cl.indexOf(f) < 0) setHot(f, null); }); cl.forEach(function (f) { setHot(f, { i: tr.rowIndex - 1, s: null }); }); if (!pinned) tip(null); return; } }
    if (pinned) return;
    if (!m) { if (hotF.length) clearHot(); tip(null); return; }
    hotF.forEach(function (f) { if (f !== m.f) setHot(f, null); });
    setHot(m.f, { i: m.i, s: m.s }); tip(tipHtml(m), e.clientX, e.clientY);
  }, true);
  function pinAt(t, x, y) { // 放映时点一下：详情留在那儿；再点别处收起
    var m = markAt(t), dt = !m && t.closest && t.closest('[data-detail]');
    if (pinned) { pinned = null; clearHot(); tip(null); }
    if (m) { pinned = m; setHot(m.f, { i: m.i, s: m.s }); tip(tipHtml(m), x, y, true); return true; }
    if (dt) { pinned = { el: dt }; tip('<p class="big">' + esc(dt.getAttribute('data-detail')).replace(/\n|\\n/g, '<br>') + '</p>', x, y, true); return true; }
    return false;
  }

  /* ---------- 数字滚动：写了 data-count 的数字，放映到这一页时从 0 滚到位 ---------- */
  var counting = [];
  function countStop() { counting.forEach(function (c) { cancelAnimationFrame(c.raf); c.e.textContent = c.txt; }); counting = []; }
  function countUp(p) {
    countStop();
    [].slice.call(p.querySelectorAll('[data-count]')).forEach(function (e) {
      if (e.children.length || e.classList.contains('oe-wait')) return;
      var txt = e.textContent, m = /-?\d[\d,]*(?:\.\d+)?/.exec(txt); if (!m) return;
      var to = +m[0].replace(/,/g, ''), dec = (m[0].split('.')[1] || '').length, comma = m[0].indexOf(',') >= 0, c = { e: e, txt: txt }, t0 = performance.now(), dur = +e.getAttribute('data-count') || 1400;
      counting.push(c);
      (function f(now) {
        var k = Math.min(1, Math.max(0, (now - t0) / dur)), v = to * (1 - Math.pow(1 - k, 4)), sv = v.toFixed(dec);
        if (comma) sv = (+sv).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        e.textContent = k < 1 ? txt.slice(0, m.index) + sv + txt.slice(m.index + m[0].length) : txt;
        if (k < 1) c.raf = requestAnimationFrame(f); else counting.splice(counting.indexOf(c), 1);
      })(t0);
    });
  }
  function chartsOf(table) { return table && table.id ? [].slice.call(D.querySelectorAll('[data-chart][data-source="' + table.id + '"]')) : []; }
  function niceMax(v) { if (!v) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), s = [1, 2, 2.5, 5, 10]; for (var i = 0; i < s.length; i++) if (s[i] * p >= v) return s[i] * p; return 10 * p; }
  function fmt(v) { v = +v || 0; return Math.abs(v) >= 1000 ? (Math.round(v / 100) / 10) + 'k' : String(Math.round(v * 100) / 100); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cellFor(f, i, si) { // 图上第 i 行第 si 组，对应表格里哪一格
    var t = sourceOf(f); if (!t) return null;
    var rows = [].slice.call(t.rows).filter(function (r) { return r.cells.length; }), head = rows[0], row = rows[i + 1]; if (!row) return null;
    var pk = f.getAttribute('data-series'), by = f.getAttribute('data-pick'), pv = by && scope()[by]; if (pv && pv !== '全部' && !/^all$/i.test(String(pv))) pk = String(pv);
    var pick = pk ? pk.split(/[,，]\s*/) : null, cols = [];
    for (var j = 1; j < head.cells.length; j++) { var hn = head.cells[j].textContent.trim(); if (!NOTE_RE.test(hn) && (!pick || pick.indexOf(hn) >= 0)) cols.push(j); }
    var c = row.cells[cols[si]]; return c && !c.hasAttribute('data-calc') ? c : null;
  }
  // 卡片跟着鼠标微微倾斜（data-tilt）：只给出鼠标在它身上的位置，样子由页面的样式决定
  var tilted = null;
  function tilt(e) {
    var t = e.target.nodeType === 1 ? e.target : e.target.parentNode, x = t && t.closest ? t.closest('[data-tilt]') : null;
    if (tilted && tilted !== x) { ['--tx', '--ty', '--mx', '--my'].forEach(function (p) { tilted.style.removeProperty(p); }); tilted = null; }
    if (!x || e.pointerType === 'touch') return;
    saveStyle(x); tilted = x; var r = rectOf(x), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    x.style.setProperty('--tx', r2(u * 2 - 1)); x.style.setProperty('--ty', r2(v * 2 - 1)); x.style.setProperty('--mx', r2(u * 100) + '%'); x.style.setProperty('--my', r2(v * 100) + '%');
  }

  /* ---------- 放映时（或没装编辑功能时）点图表：钻进去、拖着改数、留住详情 ---------- */
  W.addEventListener('pointerdown', function (e) {
    if (!interactive() || e.button !== 0) return;
    var t = e.target.nodeType === 1 ? e.target : e.target.parentNode; if (!t || !t.closest || t.closest('oe-ui')) return;
    var m = markAt(t);
    if (m && !m.f.hasAttribute('data-views')) {
      var dd = chartData(m.f), lb = (dd.labels || [])[m.i];
      if (dd.children && dd.children[lb]) { pinned = null; tip(null); return drill(m.f, lb); }
      var cell = m.f.matches('[data-play~=adjust]') && cellFor(m.f, m.i, m.s);
      if (cell && m.f.__oeNow) {
        e.preventDefault(); pinned = null;
        if (!cell.__oeWas) { cell.__oeWas = cell.textContent; adjusted.push(cell); }
        var sv = m.f.querySelector('svg[data-oe-gen]'), fs0 = parseFloat(cs(m.f).getPropertyValue('--chart-font')) || 12;
        adj = { f: m.f, cell: cell, m: m, y: e.clientY, id: e.pointerId, v0: num(cell.textContent), per: (m.f.__oeNow.max || maxOf(dd)) / ((300 - 38 - fs0 * 2) * rectOf(sv).height / 300) };
        m.f.__oeFast = true; return;
      }
    }
    pinAt(t, e.clientX, e.clientY);
  }, true);
  var adjusted = [];
  W.addEventListener('pointermove', function (e) {
    if (!adj) { if (interactive()) tilt(e); return; }
    if (e.pointerId !== adj.id) return;
    var nv = Math.max(0, adj.v0 - (e.clientY - adj.y) * adj.per), stp = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, adj.v0))) - 1));
    nv = Math.round(nv / stp) * stp; if (String(nv) !== adj.cell.textContent) { adj.cell.textContent = String(nv); calcAll(); syncCharts(); }
    setHot(adj.f, { i: adj.m.i, s: adj.m.s }); tip(tipHtml(adj.m), e.clientX, e.clientY);
  }, true);
  function adjEnd() { if (adj) { adj.f.__oeFast = false; adj = null; tip(null); clearHot(); } }
  W.addEventListener('pointerup', adjEnd, true); W.addEventListener('pointercancel', adjEnd, true);

  /* ---------- 和编辑功能配合：内容变了重画；放映翻页重播；退出放映恢复原样 ---------- */
  var lastPage = null, flyFrom = {};
  D.addEventListener('oe:change', function () { calcAll(); syncCharts(); });
  D.addEventListener('oe:lang', function () { [].slice.call(D.querySelectorAll('[data-chart]')).forEach(function (f) { crumb(f); f.__oeKey = null; if (f.__oeSeen) renderCharts(f); }); if (pinned) { pinned = null; clearHot(); tip(null); } });
  D.addEventListener('input', function () { syncCharts(); }, true); // 正在改表格里的数：边打边变
  D.addEventListener('oe:present', function (e) {
    presenting = !!(e.detail && e.detail.on); lastPage = null; flyFrom = {};
    if (!presenting) {
      countStop(); pinned = null; clearHot(); tip(null); adjEnd();
      adjusted.forEach(function (c) { if (c.__oeWas != null) { c.textContent = c.__oeWas; c.__oeWas = null; } }); adjusted = [];
      saved.forEach(function (s) { if (s.style == null) s.e.removeAttribute('style'); else s.e.setAttribute('style', s.style); }); saved = []; tilted = null;
      [].slice.call(D.querySelectorAll('[data-chart]')).forEach(function (f) { if (f.__oePath && f.__oePath.length) { f.__oePath = []; crumb(f); } f.__oeView = 0; f.__oeFast = false; if (f.hasAttribute('data-views') && f.__oeM) renderMorph(f); });
      calcAll(); syncCharts();
    }
  });
  D.addEventListener('oe:step', function (e) {
    var p = e.target, st = e.detail.step, fresh = p !== lastPage;
    [].slice.call(p.querySelectorAll('[data-views]')).forEach(function (f) { if (f.__oeView !== st) { f.__oeView = st; if (f.__oeM && !fresh) renderMorph(f); } });
    if (fresh) {
      lastPage = p; pinned = null; clearHot(); tip(null);
      [].slice.call(p.querySelectorAll('[data-chart]')).forEach(function (f) { f.__oeSeen = true; renderCharts(f, true); });
      countUp(p);
      var from = flyFrom; // 上一页和这一页都有、名字一样的东西：从原来的位置飞过来
      [].slice.call(p.querySelectorAll('[data-fly]')).forEach(function (x) {
        var a = from[x.getAttribute('data-fly')]; if (!a || !x.animate) return;
        var b = rectOf(x), k = b.width / (x.offsetWidth || b.width) || 1; if (!b.width || !b.height) return;
        x.animate([{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) / k + 'px,' + (a.top - b.top) / k + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')' }, { transformOrigin: '0 0', transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.7,0,.2,1)' });
      });
    }
    setTimeout(function () { if (lastPage !== p) return; flyFrom = {}; [].slice.call(p.querySelectorAll('[data-fly]')).forEach(function (x) { flyFrom[x.getAttribute('data-fly')] = rectOf(x); }); }, 950);
  });

  function start() {
    var st = el(D, 'style', { 'data-oe-gen': '' });
    st.textContent =
      'tr[data-oe-hot]{background:color-mix(in srgb,var(--accent,#2563eb) 14%,transparent)}html.oe-present [data-detail]{cursor:pointer}' +
      '@keyframes oespin{to{transform:rotate(360deg)}}.oe-spin{animation:oespin 8s linear infinite}' +
      '@keyframes oeping{0%{transform:scale(.7);opacity:.8}100%{transform:scale(3);opacity:0}}.oe-ping{transform-box:fill-box;transform-origin:center;animation:oeping 1.8s ease-out infinite}' +
      '@keyframes oebreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}.oe-breathe{animation:oebreathe 4s ease-in-out infinite}' +
      '@media (prefers-reduced-motion:reduce){.oe-spin,.oe-ping,.oe-breathe{animation:none}}' +
      '[data-oe-off]{display:none!important}.oe-tick{animation:oetick .45s ease}@keyframes oetick{from{color:var(--accent,#2563eb);scale:1.08}}' +
      '.oe-crumb{display:flex;align-items:center;gap:6px;font-size:15px;margin-bottom:6px}.oe-crumb button{all:unset;cursor:pointer;color:var(--accent,#2563eb);padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--accent,#2563eb) 12%,transparent)}.oe-crumb i{font-style:normal;opacity:.5}' +
      'html.oe-present [data-tilt]{transform:perspective(900px) rotateX(calc(var(--ty,0)*-7deg)) rotateY(calc(var(--tx,0)*7deg));transition:transform .18s ease-out;will-change:transform}' +
      'html.oe-present [data-play~=adjust] [data-m]{cursor:ns-resize!important}' +
      '.oe-b3{position:relative;display:flex;align-items:flex-end;justify-content:space-around;height:var(--b3-h,300px);padding:40px 3% 38px;box-sizing:border-box}' +
      '.oe-b3 .g{position:relative;display:flex;gap:var(--b3-gap,14px);align-items:flex-end;height:100%}' +
      '.oe-b3 .bar{position:relative;width:var(--b3-w,44px);height:var(--h,0%);transition:height 1s cubic-bezier(.2,.9,.2,1)}' +
      '.oe-b3 .bar i{position:absolute;display:block}' +
      '.oe-b3 .bar .f{inset:0;background:linear-gradient(180deg,var(--c),color-mix(in srgb,var(--c) 45%,#000));box-shadow:0 0 30px color-mix(in srgb,var(--c) 55%,transparent)}' +
      '.oe-b3 .bar .t{left:0;right:0;top:calc(-1 * var(--b3-d,14px));height:var(--b3-d,14px);transform-origin:bottom left;transform:skewX(-45deg);background:color-mix(in srgb,var(--c) 70%,#fff)}' +
      '.oe-b3 .bar .s{top:0;bottom:0;right:calc(-1 * var(--b3-d,14px));width:var(--b3-d,14px);transform-origin:top left;transform:skewY(-45deg);background:color-mix(in srgb,var(--c) 60%,#000)}' +
      '.oe-b3 .bar b{position:absolute;left:50%;bottom:calc(100% + var(--b3-d,14px) + 6px);transform:translateX(-50%);font-size:var(--b3-fs,16px);white-space:nowrap}' +
      '.oe-b3 .g > span{position:absolute;left:50%;bottom:-30px;transform:translateX(-50%);white-space:nowrap;opacity:.75;font-size:var(--b3-fs,16px)}' +
      '.oe-b3 .lg{position:absolute;left:3%;top:0;display:flex;gap:18px;font-size:var(--b3-fs,16px)}' +
      '.oe-b3 .lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;background:var(--c)}' +
      '.oe-tip{position:fixed;left:0;top:0;min-width:150px;max-width:300px;padding:10px 12px;background:rgba(17,24,39,.94);color:#f3f4f6;border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.3);pointer-events:none;font-size:13px;line-height:1.5;z-index:8;backdrop-filter:blur(6px);animation:oetipin .16s ease}' +
      '@keyframes oetipin{from{opacity:0;scale:.94}}' +
      '.oe-tip.pin{outline:1.5px solid rgba(255,255,255,.5)}.oe-tip b{display:block;font-size:14px;margin-bottom:4px}.oe-tip .r{display:flex;align-items:center;gap:7px;opacity:.75}.oe-tip .r.on{opacity:1;font-weight:600}' +
      '.oe-tip .r i{width:9px;height:9px;border-radius:2px;flex:none}.oe-tip .r span{flex:1;white-space:nowrap}.oe-tip .r em{font-style:normal;font-variant-numeric:tabular-nums}.oe-tip .r u{text-decoration:none;color:#9ca3af;font-size:12px;min-width:52px;text-align:right}' +
      '.oe-tip p{margin:6px 0 0;padding-top:6px;border-top:1px solid rgba(255,255,255,.18);color:#d1d5db}.oe-tip p.big{margin:0;padding:0;border:0;font-size:15px;color:#fff}' +
      '.oe-tip{font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;z-index:2147483640}.oe-tip[hidden]{display:none}';
    D.head.appendChild(st);
    // 一张图有几种看法，这一页就要多按几下：告诉放映
    [].slice.call(D.querySelectorAll('[data-views]')).forEach(function (f) { var pg = f.closest('.slide,[data-page]'), n = viewsOf(f).length - 1; if (pg && (+pg.getAttribute('data-steps') || 0) < n) pg.setAttribute('data-steps', n); });
    calcAll();
    var charts = [].slice.call(D.querySelectorAll('[data-chart]'));
    charts.forEach(function (f) { if (f.hasAttribute('data-views')) return; var d = chartData(f); if (f.getAttribute('data-chart') === 'bar3d') return renderBars3D(f, zeroLike(d), true); var z = zeroLike(d); z.max = maxOf(d); drawChart(f, z, d); });
    if (W.IntersectionObserver) {
      charts.forEach(function (f) { f.__oeWait = true; });
      var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); en.target.__oeWait = false; en.target.__oeSeen = true; renderCharts(en.target, true); } }); }, { threshold: 0.3 });
      charts.forEach(function (f) { io.observe(f); });
    } else charts.forEach(function (f) { f.__oeSeen = true; renderCharts(f, true); });
    booted = true;
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
