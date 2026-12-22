/* Страница Halfword. Один файл работает и как страница, и как фоновый поток с моделью. */
(function () {
  'use strict';

  /* ================= Фоновый поток: модель и словари проекта ================= */
  if (typeof document === 'undefined') {
    var EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,./", RU = 'ёйцукенгшщзхъфывапролджэячсмитьбю.';
    var hw, pred, lex;
    var conv = function (s, ru) {
      return s.replace(/./g, function (c) {
        var low = c.toLowerCase(), i = (ru ? EN : RU).indexOf(low), r = i < 0 ? c : (ru ? RU : EN)[i];
        return c !== low ? r.toUpperCase() : r;
      });
    };
    var zipf = function (l, w) {
      w = w.toLowerCase().replace(/ё/g, 'е');
      var a = l.sorted, lo = 0, hi = a.length;
      while (lo < hi) { var m = (lo + hi) >>> 1; if (a[m] < w) lo = m + 1; else hi = m; }
      return a[lo] === w ? l.z[lo] / 100 : 0;
    };
    /* Упрощённая проверка раскладки: слово есть в одном словаре и его нет (или оно редкое) в другом */
    var look = function (tok) {
      if (/^[a-z`\[\];',.]*[a-z][a-z`\[\];',.]*$/i.test(tok)) {
        var ru = conv(tok, true), tail = '';
        if (/[,.]$/.test(tok) && !zipf(lex[0], ru)) { tail = tok.slice(-1); ru = conv(tok.slice(0, -1), true); }
        var own = zipf(lex[1], tok.replace(/[^a-z']/gi, '')), z = zipf(lex[0], ru);
        return { ru: true, to: ru + tail, sure: ru.length > 2 && z >= 2.5 && own < 3 && z > own + 1, may: ru.length < 3 && z >= 5 };
      }
      if (/^[а-яё]{3,}$/i.test(tok)) {
        var en = conv(tok, false);
        return { ru: false, to: en, sure: !zipf(lex[0], tok) && /^[a-z]+$/i.test(en) && zipf(lex[1], en) >= 4 };
      }
      return null;
    };
    var layout = function (text) {
      var m = /(\S+)\s$/.exec(text); if (!m) return null;
      var t = look(m[1]); if (!t || !t.sure) return null;
      var start = m.index, to = t.to;
      while (t.ru) {   // короткие слова слева чинятся вместе с уверенным соседом
        var p = /(\S+) $/.exec(text.slice(0, start)); if (!p) break;
        var q = look(p[1]); if (!q || !q.ru || !(q.sure || q.may)) break;
        start = p.index; to = q.to + ' ' + to;
      }
      return { start: start, end: m.index + m[1].length, to: to, ru: t.ru };
    };
    var top3 = function (list) { return list.filter(function (x) { return x[0][0] !== '<' && x[1] >= .005; }).slice(0, 3); };
    var ask = function (text) {
      var c = hw.parseContext(text), pre = c[2].toLowerCase(), out = { s: pred.suggest(text), fix: layout(text), voices: null };
      if (!text.trim() || (!pre && !c[4])) return out;
      var lvl = function (o, k) {
        var g = pred.level(o, k, pre), got = g[0], m = g[1];
        return top3(Array.from(got).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return [x[0], x[1] / m]; }));
      };
      var r = pred.m.prefixRange(pre), mass = pred.m.cum[r[1]] - pred.m.cum[r[0]];
      out.voices = [
        c[0][0] === '<' ? [] : lvl(2, c[0] + ' ' + c[1]), c[1][0] === '<' ? [] : lvl(1, c[1]),
        pre && mass ? top3(pred.uniTop(pre).map(function (w) { return [w, pred.m.uni(w) / mass]; })) : [],
        pre.length > 1 && /^[a-zа-яё]+$/.test(pre) ? top3(pred.lexGot(pre.replace(/ё/g, 'е'))) : []];
      var best = pred.dist(c[0], c[1], pre, 1)[0][0];
      out.need = pre ? pred.minConfWord + Math.max(0, 4 - pre.length) * pred.shortPenalty : pred.minConfNext;
      out.best = best && !/[-'’]$|^\d+$/.test(pre) && best[0][0] !== '<' ? best : null; out.pre = pre;
      return out;
    };
    onmessage = function (e) {
      var d = e.data;
      if (d.load) {
        import(d.load + 'hw.js').then(function (mod) {
          hw = mod;
          return hw.loadLexicons(d.load + 'model/');
        }).then(function (l) {
          lex = l;
          return hw.loadModel(d.load + 'model/pub.hwm.gz', function (a, b) { postMessage({ seen: a, total: b }); }, 11261573);
        }).then(function (m) {
          pred = new hw.Predictor(m, lex); pred.suggest(''); postMessage({ ready: true });
        }).catch(function (err) { postMessage({ fail: String(err && err.message || err) }); });
      } else {
        try { var a = ask(d.text); a.id = d.id; a.text = d.text; postMessage(a); } catch (err) { postMessage({ id: d.id, text: d.text, s: null, voices: null }); }
      }
    };
    return;
  }

  /* ================= Страница ================= */
  var $ = function (id) { return document.getElementById(id); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = matchMedia('(pointer: coarse)').matches;
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var plural = function (n, a, b, c) { var d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c); };

  /* Короткое слово не остаётся в конце строки: пробел после него неразрывный. Длина текста не меняется */
  var NBSP = String.fromCharCode(160);
  var SHORT = /(^|[^а-яёa-z0-9-])([а-яё]{1,2}|без|для|над|под|при|про|или|как|что|чем|где|мой|вас|вам|\d+(?:,\d+)?) (?=\S|$)/gi;
  var glue = function (m) { return m.slice(0, -1) + NBSP; };
  var nb = function (s) { return s.replace(SHORT, glue).replace(SHORT, glue); };   // второй проход для соседних коротких слов

  /* ---------- Клавиатура: координаты в ширинах клавиши, сдвиг рядов как в стенде проекта ---------- */
  var ROWS = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'], LAT = ["qwertyuiop[]", "asdfghjkl;'", 'zxcvbnm,.'], SHIFT = [0, .25, .75];
  var POS = {}, LAT2RU = {}, CODE = {};
  var CODES = ['KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight', 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote', 'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period'];
  ROWS.forEach(function (row, r) {
    var codes = CODES[r].split(' ');
    row.split('').forEach(function (ch, c) { POS[ch] = [c + SHIFT[r] + .5, r + .5]; LAT2RU[LAT[r][c]] = ch; CODE[codes[c]] = ch; });
  });
  var nearest = function (x, y) {
    var best = null, bd = 9;
    for (var ch in POS) { var d = Math.pow(POS[ch][0] - x, 2) + Math.pow(POS[ch][1] - y, 2); if (d < bd) { bd = d; best = ch; } }
    return best;
  };
  var gap = function (a, b) { var p = POS[a], q = POS[b]; return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 9; };

  var kbd = $('kbd'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), keyEl = {};
  var pc = function (x) { return 'calc(' + x / 12 * 100 + '% - 4px)'; };
  var place = function (id, label, x, y, w, cls) {
    var s = el('span', cls, label); s.style.left = x / 12 * 100 + '%'; s.style.width = pc(w); s.style.top = 'calc(' + y + ' * var(--kh))';
    kbd.appendChild(s); keyEl[id] = s;
  };
  ROWS.forEach(function (row, r) { row.split('').forEach(function (ch, c) { place(ch, ch, c + SHIFT[r], r, 1); }); });
  place(' ', 'пробел', 1.75, 3, 6, 'wide'); place('back', 'стереть', 7.75, 3, 3, 'wide');
  kbd.appendChild(svg);
  var flash = function (id) {
    var k = keyEl[id]; if (!k) return;
    k.classList.add('on'); clearTimeout(k.t); k.t = setTimeout(function () { k.classList.remove('on'); }, 90);
  };
  var marks = [];   // промахи: [куда попал, куда целился]
  var drawMarks = function () {
    var W = kbd.clientWidth / 12, H = kbd.clientHeight / 4, h = '';
    marks.forEach(function (m) {
      var a = m[0], b = m[1], x1 = a[0] * W - 2, y1 = a[1] * H - 2, x2 = b[0] * W - 2, y2 = b[1] * H - 2;
      /* Кольцо вокруг нужной буквы, точка рядом с нажатой: подписи клавиш остаются видны */
      var len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len, ring = Math.min(13, W * .4);
      if (a[2] && len > 34) { x1 += ux * 14; y1 += uy * 14; }
      h += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + (x2 - ux * ring) + '" y2="' + (y2 - uy * ring) + '"/><circle class="aim" cx="' + x2 + '" cy="' + y2 + '" r="' + ring + '"/><circle cx="' + x1 + '" cy="' + y1 + '" r="5"/>';
    });
    svg.innerHTML = h;
  };
  addEventListener('resize', drawMarks);

  /* ---------- Сопоставление нажатий с фразой ----------
     Обычное расстояние правок, но цена промаха зависит от того, рядом ли клавиша. Раз фраза известна,
     задача только в том, чтобы понять, где кончается одно слово и начинается другое. */
  var norm = function (c) { return c === 'ё' ? 'е' : c; };
  var SUB = function (r, t) {
    if (norm(r.ch) === norm(t)) return 0;
    if (t === ' ') return 1.3;
    if (r.ch === ' ') return ROWS[2].indexOf(t) >= 0 ? .6 : 1.2;
    var d = gap(r.ch, norm(t)); return d < 1.35 ? .45 : d < 2.3 ? .8 : 1.2;
  };
  var align = function (R, T) {
    var n = R.length, m = T.length, D = [], B = [], i, j;
    for (i = 0; i <= n; i++) {
      D.push([]); B.push([]);
      for (j = 0; j <= m; j++) {
        var best = i || j ? 1e9 : 0, op = '', v;
        if (i && j) { v = D[i - 1][j - 1] + SUB(R[i - 1], T[j - 1]); if (v < best) { best = v; op = 's'; } }
        if (j) { v = D[i][j - 1] + (T[j - 1] === ' ' ? .35 : .75); if (v < best) { best = v; op = 'd'; } }
        if (i) { v = D[i - 1][j] + (i > 1 && R[i - 1].ch === R[i - 2].ch ? .35 : R[i - 1].ch === ' ' ? .8 : .75); if (v < best) { best = v; op = 'i'; } }
        if (i > 1 && j > 1 && norm(R[i - 1].ch) === norm(T[j - 2]) && norm(R[i - 2].ch) === norm(T[j - 1]) && R[i - 1].ch !== R[i - 2].ch) {
          v = D[i - 2][j - 2] + .5; if (v < best) { best = v; op = 'x'; }
        }
        D[i].push(best); B[i].push(op);
      }
    }
    return { D: D, B: B };
  };
  /* Путь от конца к началу: какие буквы на что пришлись */
  var trace = function (A, i, j) {
    var ops = [];
    while (i || j) {
      var op = A.B[i][j]; ops.push([op, i, j]);
      if (op === 's') { i--; j--; } else if (op === 'd') j--; else if (op === 'i') i--; else { i -= 2; j -= 2; }
    }
    return ops.reverse();
  };

  var PHRASES = ['увидимся завтра у входа в шесть', 'купи по дороге хлеб и молоко', 'поезд опаздывает на двадцать минут', 'пришли мне новую версию отчёта', 'кажется я забыл дома зарядку'];
  var stage = $('stage'), out = $('out'), live = out.querySelector('.out-live'), size = out.querySelector('.out-size'), rawEl = $('raw'), say = $('say'), sink = $('sink'), autoBtn = $('auto'), tip = $('tip'), tipBtns = $('tip-btns'), ownGo = $('own-go'), wipe = $('wipe'), tryBtn = $('try');
  var byAuto = false, own = false, idle = null;
  var phrase = 0, T, pend, segs, tPos, virt, wasLat, total, doneAt, touched = false, timer = null;

  var reset = function (keepSay) {
    T = PHRASES[phrase]; pend = []; segs = []; tPos = 0; virt = false; wasLat = false; total = 0; doneAt = 0; marks = [];
    byAuto = false; clearTimeout(idle);
    $('target').textContent = T; size.textContent = nb(T);
    if (!keepSay) tipSay(START);
    drawMarks(); render();
  };
  var START = coarse ? 'Нажимайте клавиши ниже. Попадать точно не нужно' : 'Просто начните печатать, кликать не нужно. Раскладку можно не переключать';
  /* Единственное место, где меняется строка под полем. mode: own (набран не образец), try (фразу набрало демо) */
  var tipSay = function (text, mode) {
    own = mode === 'own'; tip.classList.toggle('own', own);
    text = nb(text); if (say.textContent !== text) say.textContent = text;
    tipBtns.hidden = !mode; ownGo.hidden = wipe.hidden = !own; tryBtn.hidden = mode !== 'try';
  };
  var tellOwn = function () {
    tipSay(tPos >= T.length ? 'Фраза закончилась, дальше демо ничего не исправляет. Ваш текст остался как есть. Для него ниже есть настоящая модель'
      : 'Демо чинит только фразу "' + T + '". Ваш текст другой, поэтому остался как есть', 'own');
  };
  var show = function (r) { return r.lat || r.key || (r.up ? r.ch.toUpperCase() : r.ch); };
  var render = function (fresh) {
    live.textContent = ''; rawEl.textContent = '';
    segs.forEach(function (s, k) {
      var w = el('span', 'w' + (fresh && !s.undone && k >= segs.length - fresh ? ' fresh' : ''), nb(s.undone ? s.raw.map(show).join('') : s.text));
      live.appendChild(w);
      s.raw.forEach(function (r, i) { rawEl.appendChild(s.bad[i] ? el('i', '', show(r) === ' ' ? '_' : show(r)) : document.createTextNode(show(r))); });
    });
    var p = pend.map(show).join(''), rest = T.slice(tPos);
    if (p) live.appendChild(el('span', 'w', nb(p)));
    live.appendChild(el('span', 'caret'));
    /* Остаток фразы серым: сколько букв уже набрано, решает то же сопоставление */
    if (rest && !own) live.appendChild(el('span', 'w ghost', nb(T).slice(tPos + (pend.length ? nearestEnd(align(pend, rest).D[pend.length], pend.length) : 0))));
    rawEl.appendChild(document.createTextNode(p));
  };
  var nearestEnd = function (row, n) {
    var best = 0; row.forEach(function (v, k) { if (v < row[best] - 1e-9 || v < row[best] + 1e-9 && Math.abs(k - n) < Math.abs(best - n)) best = k; }); return best;
  };
  /* Зафиксировать слова фразы до позиции to, которым соответствуют первые upto нажатий */
  var commit = function (A, upto, to) {
    var ops = trace(A, upto, to), base = tPos, cuts = [], k, j, i0 = 0, j0 = 0, added = 0;
    for (k = 0; k < to; k++) if (T[base + k] === ' ' || k === to - 1) cuts.push(k + 1);
    var seg = null, open = function () { seg = { raw: [], bad: [], text: '', fixes: 0, near: 0, space: 0 }; };
    open(); var c = 0, moved = [];
    ops.forEach(function (o) {
      var op = o[0], i = o[1], jj = o[2];
      var put = function (idx, bad) { seg.raw.push(pend[idx]); seg.bad.push(bad); };
      if (op === 's') {
        var t = T[base + jj - 1], r = pend[i - 1], bad = norm(r.ch) !== norm(t);
        put(i - 1, bad);
        if (bad) { seg.fixes++; seg.near++; if (POS[norm(t)]) { seg.marks = (seg.marks || 0) + 1; moved.push([r.at || (POS[r.ch] || [4.75, 3.5]).concat(1), POS[norm(t)]]); } }
      } else if (op === 'd') { seg.fixes++; if (T[base + jj - 1] === ' ') seg.space++; }
      else if (op === 'i') { put(i - 1, true); seg.fixes++; }
      else { put(i - 2, true); put(i - 1, true); seg.fixes++; }
      if (op !== 'i' && jj >= cuts[c]) { seg.text = T.slice(base + (c ? cuts[c - 1] : 0), base + cuts[c]); if (seg.raw[0] && seg.raw[0].up) seg.text = seg.text[0].toUpperCase() + seg.text.slice(1); segs.push(seg); added++; c++; open(); }
    });
    if (seg.raw.length && added) { var last = segs[segs.length - 1]; last.raw = last.raw.concat(seg.raw); last.bad = last.bad.concat(seg.bad); last.fixes++; }
    moved.forEach(function (m) { marks.push(m); });
    tPos += to; var used = pend.slice(0, upto); pend = pend.slice(upto);
    if (!virt && used.some(function (r) { return r.lat; })) { virt = true; wasLat = true; pend.forEach(function (r) { r.lat = ''; }); }
    drawMarks();
    return added;
  };
  var summary = function () {
    var near = 0, sp = 0, fix = 0, un = 0;
    segs.forEach(function (s) { if (s.undone) un++; else { near += s.near; sp += s.space; fix += s.fixes; } });
    var parts = [];
    if (near) parts.push(plural(near, 'промах', 'промаха', 'промахов'));
    if (sp) parts.push(plural(sp, 'пропущенный пробел', 'пропущенных пробела', 'пропущенных пробелов'));
    if (fix - near - sp > 0) parts.push(plural(fix - near - sp, 'лишняя или потерянная буква', 'лишние или потерянные буквы', 'лишних или потерянных букв'));
    if (wasLat) parts.push('чужая раскладка');
    if (un) return 'Готово. ' + plural(un, 'слово', 'слова', 'слов') + ' вы вернули как было';
    return parts.length ? 'Исправлено: ' + parts.join(', ') + (near ? '. Синие линии на клавиатуре: куда вы целились' : '') : 'Ни одной ошибки. Попробуйте быстрее и не глядя на клавиши';
  };
  /* Сколько ошибок на букву ещё считается промахом. Выше этого набран другой текст, его не трогаем.
     Когда печатает само демо, фраза известна наверняка, и предел мягче */
  var step = function (force) {
    var rest = T.slice(tPos), n = pend.length;
    if (!n || !rest) return 0;
    var A = align(pend, rest), row = A.D[n], j, best = 0;
    for (j = 1; j <= rest.length; j++) if (row[j] < row[best] - 1e-9) best = j;
    var ok = function (cost, len) { return cost <= .1 + (byAuto ? .5 : .38) * len; };
    if (best === rest.length && ok(row[best], best)) return commit(A, n, best);
    var spaceEnd = pend[n - 1].ch === ' ', i;
    if (force) { for (j = 1; j <= rest.length; j++) if ((j === rest.length || rest[j - 1] === ' ') && ok(row[j], j) && Math.abs(j - n) < 4) { return commit(A, n, j); } return 0; }
    if (spaceEnd && rest[best - 1] === ' ' && ok(row[best], best)) return commit(A, n, best);
    /* Пробела не было: ждём две буквы следующего слова, чтобы не спешить */
    var cut = rest.lastIndexOf(' ', best - 3); if (cut < 0) return 0;
    var ops = trace(A, n, best);
    for (i = 0; i < ops.length; i++) if (ops[i][2] === cut + 1 && ops[i][0] !== 'i') {
      var upto = ops[i][1];
      if (upto && ok(A.D[upto][cut + 1], cut + 1) && row[best] - A.D[upto][cut + 1] < .5 * (best - cut)) return commit(A, upto, cut + 1);
      return 0;
    }
    return 0;
  };
  var hit = function (r) {
    var last = segs[segs.length - 1], over = tPos >= T.length;
    /* Последнее слово узнано до того, как его дописали: хвост относится к нему */
    if (over && !pend.length && r.ch !== ' ' && last && last.fixes && !last.undone && (last.tail || 0) < 2 && Date.now() - doneAt < 900) { last.tail = (last.tail || 0) + 1; last.raw.push(r); last.bad.push(true); render(); return; }
    if (r.ch === ' ' && !pend.length && !over) return;
    if (pend.length >= 300) { tipSay('Здесь больше не помещается. Набранное осталось на месте', 'own'); return; }
    if (r.lat && virt) r.lat = '';
    if (!r.lat && !r.auto && virt && r.native) virt = false;
    pend.push(r); total++;
    var got = step(false);
    after(got);
  };
  /* Похоже ли недописанное на образец. Чем больше букв, тем строже; пробел значит, что слово закончено */
  var strange = function (paused) {
    var n = pend.length; if (!pend.some(function (r) { return r.ch !== ' '; })) return false;
    if (tPos >= T.length) return true;
    var share = Math.min.apply(null, align(pend, T.slice(tPos)).D[n]) / n;
    var lim = n < 3 ? 9 : paused || pend[n - 1].ch === ' ' ? .33 : n < 4 ? 9 : n < 6 ? .52 : n < 8 ? .45 : .38;
    return share > (own ? lim * .85 : lim);
  };
  var after = function (got) {
    clearTimeout(idle);
    if (got) {
      if (tPos >= T.length) { doneAt = Date.now(); if (byAuto) { stopAuto(); tipSay(summary().replace('вы целились', 'целились пальцы'), 'try'); } else tipSay(summary()); }
      else if (wasLat && segs.length === got) tipSay('Раскладка была чужая. Дальше можно не думать о ней');
      else if (segs[segs.length - 1].fixes) tipSay('Исправил на ходу. Не согласны: Backspace вернёт набранное');
      else if (own) tipSay(START);
    } else if (!byAuto) {
      if (strange(false)) tellOwn();
      else {
        if (own) tipSay(START);
        if (pend.length > 2) idle = setTimeout(function () { if (strange(true)) { tellOwn(); render(); } }, 1500);
      }
    }
    render(got);
  };
  var back = function () {
    var s = segs[segs.length - 1];
    if (pend.length) pend.pop();
    else if (!s) return;
    else if (!s.undone && s.fixes + (s.raw.some(function (r) { return r.lat; }) ? 1 : 0)) {
      s.undone = true; if (s.marks) { marks.splice(-s.marks); drawMarks(); }
      s.bad = s.bad.map(function () { return false; });
      tipSay('Вернул как было. Ещё раз Backspace, и можно стирать дальше');
      render(); return;
    } else { segs.pop(); tPos -= s.text.length; pend = s.raw.slice(0, -1); }
    if (!segs.length && !pend.length) reset(); else after(0);
  };

  /* Ввод: настоящая клавиатура */
  var onKey = function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
    if (e.key === 'Backspace') { back(); flash('back'); return true; }
    if (e.key === 'Enter') { if (pend.length) { var got = step(true); after(got); if (!got) { tellOwn(); render(); } } else if (tPos >= T.length) tipSay('Фраза набрана. Следующая по кнопке "Другая фраза"'); return true; }
    if (e.key.length !== 1) return false;
    var r = read(e.key, e.code);
    flash(r.ch); hit(r); return true;
  };
  var read = function (key, code) {
    var k = key.toLowerCase(), up = k !== key;
    if (/\s/.test(k)) return { ch: ' ' };
    if (k === 'ё') return { ch: 'е', key: key, up: up, native: true };
    if (POS[k]) return { ch: k, key: key, up: up, native: true };
    var ru = code ? CODE[code] : LAT2RU[k];
    /* Цифры и знаки в фразе лишние, но набранное показываем всё */
    return ru && !/[0-9]/.test(k) ? { ch: ru, lat: key, up: up } : { ch: k, key: key, other: true };
  };
  /* Человек начал печатать: то, что набрало демо, уступает место. Backspace после него отменяет правку, как обычно */
  var takeOver = function (undo) { touched = true; if (byAuto && (timer || !undo)) { stopAuto(); reset(); } byAuto = false; if (intro) intro(); };
  sink.addEventListener('keydown', function (e) { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key.length === 1 || e.key === 'Backspace') takeOver(e.key === 'Backspace'); if (onKey(e)) e.preventDefault(); });
  sink.addEventListener('input', function () { takeOver(); Array.from(sink.value).forEach(function (c) { var r = read(c, ''); flash(r.ch); hit(r); }); sink.value = ''; });
  /* Печатать можно сразу, без клика: первая же буква попадает сюда, если первый экран на виду */
  document.addEventListener('keydown', function (e) {
    var a = document.activeElement;
    if (e.defaultPrevented || a && a !== document.body && (a === sink || !stage.contains(a)) || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ' || read(e.key, e.code).other) return;
    var b = kbd.getBoundingClientRect(); if (b.top > innerHeight - 40 || b.bottom < 40) return;
    sink.focus({ preventScroll: true }); takeOver(); if (onKey(e)) e.preventDefault();
  });
  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, a') || e.target.closest('.kbd')) return;
    if (!coarse && !String(getSelection())) setTimeout(function () { sink.focus({ preventScroll: true }); });
  });
  /* Ввод: касание нарисованной клавиатуры. Важна точка, а не подпись клавиши */
  kbd.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') sink.focus({ preventScroll: true });
    var b = kbd.getBoundingClientRect(), x = (e.clientX - b.left + 2) / b.width * 12, y = (e.clientY - b.top + 2) / b.height * 4;
    takeOver(y >= 3 && x >= 7.75);
    if (y >= 3) { if (x >= 7.75) { flash('back'); back(); } else { flash(' '); hit({ ch: ' ' }); } return; }
    var ch = nearest(x, y); flash(ch); hit({ ch: ch, at: [x, y] });
  });

  /* ---------- Порча текста: та же модель, что в стенде проекта (разброс касания, пропуски, пробелы) ---------- */
  var rnd = function (seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  var gauss = function (r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); };
  var AT = [0, .2, .24, .28, .34], LOSS = { omit: [0, .02, .03, .05, .08], swap: [0, .01, .015, .02, .025], dbl: [0, .005, .005, .005, .005], gone: [0, .01, .02, .03, .05] };
  var lerp = function (row, s) { for (var i = 1; i < AT.length; i++) if (s <= AT[i]) return row[i - 1] + (row[i] - row[i - 1]) * (s - AT[i - 1]) / (AT[i] - AT[i - 1]); return row[4]; };
  /* Возвращает нажатия: {ch, at, want}. Случайные числа не зависят от силы, поэтому ползунок меняет текст плавно */
  var vibe = function (text, s, seed) {
    var r = rnd(seed), res = [], P = {}, k; for (k in LOSS) P[k] = lerp(LOSS[k], s);
    for (var i = 0; i < text.length; i++) {
      var c = text[i], low = norm(c.toLowerCase()), gx = gauss(r), gy = gauss(r), u = r(), v = r();
      if (c === ' ') { if (/[,.]/.test(text[i - 1]) || u >= P.gone) res.push({ ch: ' ', i: i }); continue; }
      if (!POS[low]) { res.push({ ch: c, i: i }); continue; }
      if (u < P.omit) continue;
      var at = [POS[low][0] + gx * s, POS[low][1] + gy * s], ch = nearest(at[0], at[1]);
      var one = { ch: ch, at: at, i: i, up: c !== c.toLowerCase() };
      if (v < P.swap && res.length && POS[res[res.length - 1].ch]) res.splice(res.length - 1, 0, one); else res.push(one);
      if (v > 1 - P.dbl) res.push({ ch: ch, at: at, i: i });
    }
    return res;
  };

  /* ---------- "Набрать за меня" ---------- */
  var stopAuto = function () { clearTimeout(timer); timer = null; autoBtn.textContent = 'Набрать за меня'; };
  var SEEDS = [7, 3, 12, 5, 9], turn = 0;
  var play = function () {
    reset(true); byAuto = true; tipSay('Печатаю за вас: с промахами и не переключив раскладку');
    var keys = vibe(T, .31, SEEDS[(phrase + turn++) % SEEDS.length] + turn * 31), i = 0;
    /* Забытую раскладку показываем тоже: до первого исправления идут латинские буквы */
    var one = function () {
      var k = keys[i++], r = { ch: k.ch, at: k.at, auto: true }, p = POS[k.ch];
      if (p && !virt) { var row = Math.floor(p[1]); r.lat = LAT[row][ROWS[row].indexOf(k.ch)]; }
      flash(r.ch); hit(r);
    };
    var rest = function () { after(commit(align(pend, T.slice(tPos)), pend.length, T.length - tPos)); };
    if (calm) { while (i < keys.length && tPos < T.length) one(); if (tPos < T.length) rest(); return; }
    autoBtn.textContent = 'Остановить';
    var tick = function () {
      if (i >= keys.length || tPos >= T.length) { if (tPos < T.length) rest(); stopAuto(); return; }
      timer = 1; one(); if (timer) timer = setTimeout(tick, 60 + (i * 37 % 50));
    };
    timer = setTimeout(tick, 250);
  };
  autoBtn.addEventListener('click', function () { touched = true; if (intro) intro(); if (timer) { stopAuto(); byAuto = false; tipSay('Остановил. Продолжайте сами'); } else play(); });
  var focusStage = function () { if (!coarse) sink.focus({ preventScroll: true }); };
  tryBtn.addEventListener('click', function () { reset(); focusStage(); });
  wipe.addEventListener('click', function () { reset(); focusStage(); });
  /* Свой текст переезжает в поле с настоящей моделью. Здесь он тоже остаётся */
  ownGo.addEventListener('click', function () {
    var t = segs.map(function (s) { return s.undone ? s.raw.map(show).join('') : s.text; }).join('') + (tPos >= T.length && segs.length && pend.length && pend[0].ch !== ' ' ? ' ' : '') + pend.map(show).join('');
    if (pend.some(function (r) { return r.lat; }) && !/\s$/.test(t)) t += ' ';   // пробел запускает проверку раскладки
    start(t.slice(0, 300)); $('lab').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  });
  $('next').addEventListener('click', function () { touched = true; if (intro) intro(); stopAuto(); phrase = (phrase + 1) % PHRASES.length; reset(); if (!coarse) sink.focus({ preventScroll: true }); });

  /* ---------- Заголовок печатает сам себя, вслепую ---------- */
  var title = $('title'), full = title.textContent, intro = null;
  if (!calm) {
    var MESS = [['Печвтйате', 'Печатайте'], ['нп', 'не'], ['шлядч', 'глядя']], done = '', q = [], t0 = null;
    title.setAttribute('aria-label', full);
    MESS.forEach(function (w, k) {
      for (var c = 1; c <= w[0].length; c++) q.push([k, w[0].slice(0, c), w[0][c - 1]]);
      q.push([k, w[1] + ' ', ' ']);
    });
    var finish = function () { clearTimeout(t0); title.textContent = full; title.removeAttribute('aria-label'); intro = null; };
    intro = finish;
    var qi = 0, tickT = function () {
      if (qi >= q.length) { finish(); return; }
      var s = q[qi++]; flash(s[2].toLowerCase()); title.textContent = '';
      var raw = s[2] !== ' ';
      if (raw) title.append(done, el('span', 'bad', s[1])); else { done += s[1]; title.append(done); }
      t0 = setTimeout(tickT, raw ? 75 : 260);
    };
    title.textContent = ' '; t0 = setTimeout(tickT, 350);
  }
  reset();
  /* Кто просто смотрит, увидит суть без единого нажатия. Один раз, остановить можно кнопкой */
  if (!calm) setTimeout(function () {
    var b = stage.getBoundingClientRect();
    if (!touched && !document.hidden && b.top < innerHeight * .8 && b.bottom > 200) play();
  }, 7000);

  /* ---------- Стенд печатает мимо ---------- */
  var range = $('sigma'), nText = $('noise-text'), nSay = $('noise-say'), cloud = $('cloud'), SAMPLE = nText.textContent.split(NBSP).join(' ');
  var DOTS = []; (function () { var r = rnd(41); for (var i = 0; i < 90; i++) DOTS.push([gauss(r), gauss(r)]); })();
  var rowsT = [].slice.call(document.querySelectorAll('.noise-table tbody tr')), marksB = [].slice.call(document.querySelectorAll('.noise-marks button'));
  var drawNoise = function () {
    var s = range.value / 100, keys = vibe(SAMPLE, s, 20), text = '', h = '', names = '';
    keys.forEach(function (k) { var c0 = SAMPLE[k.i]; text += norm(c0.toLowerCase()) === k.ch ? c0 : k.up ? k.ch.toUpperCase() : k.ch; });
    var want = SAMPLE.split(' '), got = text.split(' '), good = 0;
    /* Выравнивание по словам: слово верно, если нашлось на своём месте среди верных */
    var L = want.map(function () { return []; }), a, b;
    var same = function (x, y) { return norm2(x) === norm2(y); };
    for (a = want.length - 1; a >= 0; a--) for (b = got.length - 1; b >= 0; b--) L[a][b] = same(want[a], got[b]) ? 1 + ((L[a + 1] || [])[b + 1] || 0) : Math.max((L[a + 1] || [])[b] || 0, L[a][b + 1] || 0);
    a = b = 0; nText.textContent = '';
    while (b < got.length) {
      if (a < want.length && same(want[a], got[b])) { nText.append(nb(got[b] + ' ')); good++; a++; b++; }
      else if (a < want.length && ((L[a + 1] || [])[b] || 0) >= (L[a][b + 1] || 0)) a++;
      else { nText.append(el('i', '', got[b]), nb(got[b] + ' ').slice(-1)); b++; }
    }
    /* Одна клавиша крупно */
    ['к', 'е', 'н', 'а', 'п', 'р', 'м', 'и', 'т'].forEach(function (c) {
      var x = (POS[c][0] - POS['п'][0]) * 62 + 150, y = (POS[c][1] - POS['п'][1]) * 62 + 100;
      h += '<rect' + (c === 'п' ? ' class="aim"' : '') + ' x="' + (x - 29) + '" y="' + (y - 29) + '" width="58" height="58"/>'; names += '<text x="' + (x - 22) + '" y="' + (y - 12) + '">' + c + '</text>';
    });
    DOTS.forEach(function (d) { var m = nearest(POS['п'][0] + d[0] * s, POS['п'][1] + d[1] * s) !== 'п'; h += '<circle' + (m ? ' class="miss"' : '') + ' cx="' + (150 + d[0] * s * 62) + '" cy="' + (100 + d[1] * s * 62) + '" r="2.4"/>'; });
    cloud.innerHTML = h + names;
    var near = rowsT.filter(function (r) { return r.dataset.s === range.value; })[0];
    rowsT.forEach(function (r) { r.classList.toggle('on', r === near); });
    marksB.forEach(function (m) { m.classList.toggle('on', m.dataset.s === range.value); });
    nSay.textContent = nb('Здесь верных слов ' + good + ' из ' + want.length + '. ' + (near ? 'После Halfword на стенде при таком разбросе верных ' + near.lastElementChild.textContent : range.value === '0' ? 'Пальцы попадают точно' : 'Замеры есть для трёх отметок'));
    range.setAttribute('aria-valuetext', 'верных слов ' + good + ' из ' + want.length);
  };
  var norm2 = function (w) { return w.toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, ''); };
  $('noise-ctl').hidden = false;
  range.addEventListener('input', drawNoise);
  marksB.forEach(function (b) { b.addEventListener('click', function () { range.value = b.dataset.s; drawNoise(); }); });
  drawNoise();

  /* ---------- Спор источников: настоящая модель в фоновом потоке ---------- */
  var text = $('text'), mirror = $('mirror'), tab = $('tab'), tabWord = $('tab-word'), labSay = $('lab-say'), count = $('count'), voices = $('voices'), verdict = $('verdict'), lab = $('lab'), why = $('lab-why'), said = null;
  var asked = null, worker = null, state = 'idle', cur = null, askId = 0, hidden = null, keys = 0, saved = 0, latin = false, note = false;
  var READY = coarse ? 'Модель готова. Большая кнопка вставляет подсказку. Текст остаётся в браузере' : 'Модель готова. Пока видна подсказка, Tab её вставляет, а Esc убирает. Текст остаётся в браузере';
  var labTell = function (s) { labSay.textContent = nb(s); };
  var paint = function () {
    mirror.textContent = text.value;
    if (cur) mirror.append(el('span', 'ghost', cur.insert), el('kbd', 'ghost-key', 'Tab'));
    mirror.append(String.fromCharCode(8203));
    tab.disabled = !cur; tabWord.textContent = cur ? (coarse ? 'Вставить "' : 'вставить "') + cur.word + '"' : 'подсказки нет';
    explain();
    count.hidden = !keys;
    count.textContent = 'Нажатий ' + keys + (saved ? ', без подсказок было бы ' + (keys + saved) : '');
  };
  /* Подпись под спором всегда про то, что сейчас на экране */
  var explain = function () {
    var d = said;
    if (!d) { why.textContent = nb((state === 'fail' ? 'Модель не загрузилась, поэтому для своего текста ответа нет. ' : 'Модель ещё загружается. ') + 'Пока здесь разобран пример "на следующей не"'); return; }
    if (d.text !== text.value) return;
    var s = d.s, t = '', top = d.voices && d.voices[2][0], w = d.best && d.best[0];
    if (!d.voices) t = d.text.trim() ? 'Поставьте пробел или начните слово, и источники заговорят' : 'Начните писать, и источники заговорят';
    else if (s && !cur) {
      verdict.className = 'verdict no'; verdict.textContent = '';
      verdict.append(el('span', '', hidden === d.text ? 'Подсказка убрана, был вариант' : 'Подсказка спрятана, есть вариант'), ' ', el('b', '', s.word));
      t = hidden === d.text ? 'Вы убрали её клавишей Esc. Напечатайте ещё букву, и модель ответит снова' : 'Она видна, только когда курсор стоит в конце строки';
    } else if (s) {
      if (!s.wholeWord) t = 'Какое слово целиком, пока неясно. Но у вероятных вариантов общее начало, его и видно в подсказке';
      else if (s.level === 'lex') t = 'Соседние слова уверенного ответа не дали, подсказал словарь языка';
      else if (!d.pre) t = 'Ни одной буквы следующего слова ещё нет, хватило слов слева. Победитель явный, поэтому подсказка "' + s.word + '" видна';
      else if (top && w && top[0] !== w) t = 'Сами по себе буквы "' + d.pre + '" чаще всего значат слово "' + top[0] + '", но слова слева перевесили. Победитель явный, поэтому подсказка "' + s.word + '" видна';
      else t = 'Победитель явный, поэтому подсказка "' + s.word + '" видна';
    } else if (w && w === d.pre) t = 'Дописывать нечего, поэтому программа молчит';
    else if (w && d.best[1] < d.need) t = 'Явного победителя нет, поэтому подсказки нет. Программа молчит, чтобы не мешать, это тоже решение';
    else if (w && w.length - d.pre.length < 2) t = 'До конца слова осталось совсем немного, подсказка уже не поможет. Поэтому программа молчит';
    else t = 'Программа молчит: лучше ничего не показать, чем показать лишнее';
    why.textContent = nb(t);
  };
  var NAMES = [].map.call(voices.querySelectorAll('h3'), function (h) { return h.textContent; });
  var speak = function (d) {
    said = d;
    if (!d.voices) { voices.querySelectorAll('p').forEach(function (p) { p.textContent = ''; p.appendChild(el('span', 'quiet', 'ждёт буквы')); }); verdict.className = 'verdict no'; verdict.textContent = ''; verdict.append(el('span', '', 'Пока спорить не о чем')); return; }
    voices.textContent = '';
    d.voices.forEach(function (list, k) {
      var v = el('div', 'voice'), p = el('p'); v.append(el('h3', '', NAMES[k]), p);
      if (!list.length) p.appendChild(el('span', 'quiet', 'молчит'));
      list.forEach(function (x) { var s = el('span', '', x[0]); s.style.setProperty('--p', x[1].toFixed(3)); s.style.setProperty('--n', Math.max(2, x[0].length)); s.title = Math.round(x[1] * 100) + '%'; p.appendChild(s); });
      voices.appendChild(v);
    });
    verdict.textContent = ''; verdict.className = 'verdict' + (d.s ? '' : ' no');
    if (d.s) verdict.append(el('span', '', d.s.wholeWord ? 'Показать' : 'Показать общее начало'), ' ', el('b', '', d.s.word), ' ', el('i', '', Math.round(d.s.confidence * 100) + '%'));
    else if (d.best && d.best[0] === d.pre) verdict.append(el('span', '', 'Промолчать'), ' ', el('b', '', d.pre), ' ', el('span', '', 'уже целое слово'));
    else if (d.best) verdict.append(el('span', '', 'Промолчать. Лучший вариант'), ' ', el('b', '', d.best[0]), ' ', el('i', '', Math.round(d.best[1] * 100) + '%'), ' ', el('span', '', d.best[1] < d.need ? 'этого мало' : d.best[0].length - d.pre.length < 2 ? 'но вставлять почти нечего' : 'но примеров слишком мало'));
    else verdict.append(el('span', '', nb(/[-'’]$|^\d+$/.test(d.pre) ? 'Промолчать: числа и слова с дефисом модель не дописывает' : 'Промолчать: подходящего слова нет')));
  };
  var atEnd = function () { return document.activeElement !== text || text.selectionStart === text.value.length; };
  var ask = function () { cur = null; asked = text.value; if (state === 'ready') worker.postMessage({ id: ++askId, text: text.value }); paint(); };
  var load = function () {
    if (state !== 'idle') return; state = 'load'; labTell('Загружаю модель, около 12 МБ. Печатать уже можно');
    var fail = function () { state = 'fail'; labTell('Модель не загрузилась. Пример ниже посчитан ей заранее, остальная страница работает'); paint(); };
    try { worker = new Worker(document.querySelector('script[src*="halfword.js"]').src); } catch (e) { fail(); return; }
    worker.onerror = fail;
    worker.onmessage = function (e) {
      var d = e.data;
      if (d.id === askId && !d.fix && note) { labTell(READY); note = false; }
      if (d.fail) { fail(); return; }
      if (d.seen) { if (state === 'load') labTell('Загружаю модель: ' + (d.seen / 1e6).toFixed(0) + ' из ' + (d.total / 1e6).toFixed(0) + ' МБ. Печатать уже можно'); return; }
      if (d.ready) { state = 'ready'; labTell(READY); ask(); return; }
      if (d.id !== askId || d.text !== text.value) return;
      if (d.fix) {
        latin = d.fix.ru; put(d.fix.start, d.fix.end, d.fix.to);
        labTell('Раскладка была чужая, исправил: ' + d.fix.to); ask(); return;
      }
      cur = d.s && atEnd() && hidden !== d.text ? d.s : null; speak(d); paint();
    };
    worker.postMessage({ load: new URL('halfword/', location.href).href });
  };
  var put = function (a, b, s) { var tail = text.value.length - text.selectionEnd; text.setRangeText(s, a, b, 'preserve'); var c = text.value.length - tail; text.setSelectionRange(c, c); };
  var take = function () {
    if (!cur) return false;
    var add = cur.insert + (cur.wholeWord ? ' ' : ''), n = text.value.length;
    if (n + add.length > 300) return false;
    text.setRangeText(add, n, n, 'end'); keys++; saved += add.length - 1; hidden = null;
    tab.classList.add('hit'); setTimeout(function () { tab.classList.remove('hit'); }, 110);
    ask(); return true;
  };
  /* Tab и Esc относятся к подсказке, если фокус внутри блока, а также если поле на виду, а фокуса нигде нет
     или он остался на том, что уже уехало с экрана. После Esc, без подсказки и с Shift клавиша Tab обычная */
  var tabMine = function () {
    var a = document.activeElement, r = $('ed').getBoundingClientRect(), b;
    if (lab.contains(a)) return true;
    if (r.top < 0 || r.bottom > innerHeight) return false;
    if (!a || a === document.body) return true;
    b = a.getBoundingClientRect(); return b.bottom <= 0 || b.top >= innerHeight;
  };
  document.addEventListener('keydown', function (e) {
    if (!cur || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.key !== 'Tab' && e.key !== 'Escape' || !tabMine()) return;
    if (e.key === 'Escape') { hidden = text.value; cur = null; paint(); }
    else if (take()) { e.preventDefault(); text.focus({ preventScroll: true }); }
  });
  /* Щелчок по пустому месту блока возвращает курсор в поле */
  lab.addEventListener('click', function (e) { if (!coarse && !e.target.closest('button, textarea') && !String(getSelection())) text.focus({ preventScroll: true }); });
  text.addEventListener('focus', load);
  text.addEventListener('beforeinput', function (e) {
    if (e.inputType === 'insertText' && e.data && e.data.length === 1) {
      keys++;
      if (/[а-яё]/i.test(e.data)) latin = false;
      var low = e.data.toLowerCase(), ru = low === '/' ? '.' : low === '`' ? 'ё' : LAT2RU[low];
      if (latin && ru && !e.isComposing) {
        e.preventDefault(); if (low !== e.data) ru = ru.toUpperCase();
        text.setRangeText(ru, text.selectionStart, text.selectionEnd, 'end'); hidden = null; ask();
      }
    } else if (/^delete/.test(e.inputType)) keys++;
  });
  text.addEventListener('input', function () { if (/\n/.test(text.value)) text.value = text.value.replace(/\n/g, ' '); hidden = null; if (!text.value) { keys = saved = 0; latin = false; note = true; } ask(); });
  text.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') e.preventDefault();
  });
  tab.addEventListener('click', function () { take(); text.focus({ preventScroll: true }); });
  document.addEventListener('selectionchange', function () {
    if (document.activeElement !== text || state !== 'ready') return;
    if (cur && !atEnd()) { cur = null; paint(); } else if (!cur && atEnd() && asked !== text.value) ask();
    if (!atEnd()) asked = null;
  });
  var start = function (t) { text.value = t; keys = saved = 0; hidden = null; latin = false; note = state === 'ready'; text.focus({ preventScroll: true }); text.setSelectionRange(t.length, t.length); ask(); };
  [].forEach.call(document.querySelectorAll('#starts button'), function (b) {
    b.addEventListener('click', function () { start(b.dataset.t); });
  });
  tabWord.textContent = (coarse ? 'Вставить' : 'вставить') + ' "неделе"';
  /* На компьютере модель едет заранее, когда раздел уже близко. На телефоне и при экономии трафика только по касанию */
  if (!coarse && !(navigator.connection && navigator.connection.saveData)) {
    var io = new IntersectionObserver(function (l) { if (l[l.length - 1].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '500px' }); io.observe($('lab'));
  } else labTell('Коснитесь строки, и загрузится модель, около 12 МБ. Пример ниже посчитан ей заранее');

  /* ---------- Кладбище идей ---------- */
  var items = [].slice.call(document.querySelectorAll('#ideas li')), right = 0, voted = 0, score = $('score'), openAll = $('open-all'), again = $('again');
  var tell = function () {
    var left = items.filter(function (li) { return !li.classList.contains('open'); }).length;
    score.textContent = !voted ? (left ? 'Выберите "Взять" или "Выбросить"' : nb('Пережили замер 4 идеи из 10')) : nb('Угадано ' + right + ' из ' + voted) + (left ? '' : voted === 10 && right < 8 ? nb('. Поэтому я и верю стенду, а не чутью') : nb('. Пережили замер 4 идеи из 10'));
    openAll.hidden = !left; again.hidden = left === items.length;
  };
  var reveal = function (li, guess) {
    var box = li.querySelector('.votes'), good = guess === li.dataset.v;
    li.classList.add('open'); li.querySelector('.why').hidden = false; box.textContent = '';
    if (guess != null) { voted++; if (good) right++; var p = el('p', good ? 'ok' : '', good ? 'угадали' : 'мимо'); p.tabIndex = -1; box.appendChild(p); }
    else box.remove();
  };
  var deal = function () {
    right = voted = 0;
    items.forEach(function (li, k) {
      li.classList.remove('open'); li.querySelector('.why').hidden = true;
      var old = li.querySelector('.votes'), box = el('div', 'votes'), idea = li.querySelector('.idea'); if (old) old.remove();
      if (!idea.firstElementChild) { var t = idea.textContent; idea.textContent = ''; idea.appendChild(el('span', '', t)); }
      idea.id = 'idea' + k;
      [['Взять', '1'], ['Выбросить', '0']].forEach(function (x) {
        var b = el('button', '', x[0]); b.type = 'button'; b.setAttribute('aria-describedby', idea.id);
        b.addEventListener('click', function () { reveal(li, x[1]); tell(); li.querySelector('.votes p').focus({ preventScroll: true }); }); box.appendChild(b);
      });
      li.appendChild(box);
    });
    tell();
  };
  $('game-bar').hidden = false; deal();
  openAll.addEventListener('click', function () { items.forEach(function (li) { if (!li.classList.contains('open')) reveal(li); }); tell(); again.focus({ preventScroll: true }); });
  again.addEventListener('click', function () { deal(); items[0].querySelector('button').focus(); });

  /* ---------- Видео играет, пока видно; остановленное посетителем само не включается ---------- */
  [].forEach.call(document.querySelectorAll('.demo-video'), function (box) {
    var video = box.querySelector('video'), toggle = box.querySelector('button'), stopped = calm;
    video.controls = false; toggle.hidden = false;
    var label = function () { toggle.textContent = video.paused ? 'Смотреть' : 'Пауза'; };
    var start = function () { var p = video.play(); if (p) p.catch(label); };
    video.addEventListener('play', label); video.addEventListener('pause', label); label();
    toggle.addEventListener('click', function () { stopped = !video.paused; if (stopped) video.pause(); else start(); label(); });
    new IntersectionObserver(function (l) { if (!l[l.length - 1].isIntersecting) video.pause(); else if (!stopped) start(); }, { threshold: .35 }).observe(box);
  });

  window.__hw = { hit: hit, state: function () { return { T: T, tPos: tPos, segs: segs.map(function (s) { return [s.raw.map(show).join(''), s.text, !!s.undone]; }), pend: pend.map(show).join('') }; } };
})();
