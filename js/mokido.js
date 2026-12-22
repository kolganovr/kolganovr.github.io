/* Страница Mokido. Три живые части: макет, который ломают; поиск испорченных копий; байты WebSocket.
   Нейросети нет: отличия считает код, эталонные координаты слоёв берутся из mokido.css. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Короткие слова не остаются в конце строки */
  var NB = String.fromCharCode(160);
  var nb = function (s) { return s.split(' ').reduce(function (a, w, i, all) { return i ? a + (/^[("]?(?:[а-яё]{1,2}|для|без|над|под|при|про|или|что|как|чем|где)$/i.test(all[i - 1]) ? NB : ' ') + w : w; }, ''); };
  var many = function (n, one, few, lot) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : lot); };

  /* ---------- Макет ---------- */
  var fix = $('fix'), canvas = $('canvas'), art = $('art'), sel = $('sel'), grip = $('grip'), sizeTag = $('sel-size'), hand = $('hand'), bot = $('bot');
  var say = $('say'), call = $('call'), wreck = $('wreck'), shots = $('shots'), diffBox = $('diff');
  var steps = { look: $('st-look'), check: $('st-check'), fix: $('st-fix') };
  var layers = [].slice.call(art.querySelectorAll('.ly')), W, H, busy = false, picked = null;
  var tell = function (s) { say.textContent = nb(s); };

  function readRef() {
    var a = getComputedStyle(art);
    W = +a.getPropertyValue('--W'); H = +a.getPropertyValue('--H');
    layers.forEach(function (el) {
      el.removeAttribute('style');
      var s = getComputedStyle(el), r = {};
      ['x', 'y', 'w', 'h'].forEach(function (k) { var v = s.getPropertyValue('--' + k).trim(); if (v) r[k] = +v; });
      el.ref = r; el.now = Object.assign({}, r);
    });
  }
  var unit = function () { return art.clientWidth / W; };
  var isText = function (el) { return el.ref.w === undefined; };
  var width = function (el) { return isText(el) ? el.offsetWidth / unit() : el.now.w; };
  function put(el, v) {
    Object.keys(v).forEach(function (k) { el.now[k] = v[k]; el.style.setProperty('--' + k, v[k]); });
  }
  /* Середина слоя не уходит за край макета, иначе его не достать */
  function move(el, x, y) {
    var w = width(el), c = function (v, a, b) { return Math.round(Math.min(b, Math.max(a, v))); };
    put(el, { x: c(x, -w / 2, W - w / 2), y: c(y, -el.now.h / 2, H - el.now.h / 2) });
  }
  function resize(el, dw, dh, from) {
    if (isText(el)) return put(el, { h: Math.round(Math.min(from.h * 2.2, H * .5, Math.max(14, from.h + (dw / (from.wide / from.h) + dh) / 2))) });
    put(el, { w: Math.round(Math.min(W, Math.max(30, from.w + dw))), h: Math.round(Math.min(H, Math.max(20, from.h + dh))) });
  }
  function outline() {
    if (!picked) { sel.hidden = true; return; }
    var a = canvas.getBoundingClientRect(), b = picked.getBoundingClientRect();
    sel.hidden = false;
    sel.style.cssText = 'left:' + (b.left - a.left - 4) + 'px;top:' + (b.top - a.top - 4) + 'px;width:' + (b.width + 8) + 'px;height:' + (b.height + 8) + 'px';
  }
  function pick(el) { picked = el; if (!el) sizeTag.textContent = ''; outline(); }
  function touched() {
    hand.hidden = true;
    var n = check().bad.length;
    tell(n ? 'Сдвинуто: ' + many(n, 'слой', 'слоя', 'слоёв') + '. Ломайте дальше или зовите агента' : 'Пока всё на месте. Потяните любой слой или его угол');
  }

  var drag = null;
  function start(e, el, mode) {
    if (busy || drag || e.button > 0) return;
    e.preventDefault();
    clearRun();
    el.focus({ preventScroll: true });
    pick(el);
    drag = { id: e.pointerId, el: el, mode: mode, px: e.clientX, py: e.clientY, from: { x: el.now.x, y: el.now.y, w: el.now.w, h: el.now.h, wide: width(el) } };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function moving(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var u = unit(), dx = (e.clientX - drag.px) / u, dy = (e.clientY - drag.py) / u, el = drag.el;
    if (drag.mode === 'move') move(el, drag.from.x + dx, drag.from.y + dy); else resize(el, dx, dy, drag.from);
    sizeTag.textContent = drag.mode === 'move' ? 'x ' + el.now.x + ', y ' + el.now.y : Math.round(width(el)) + ' x ' + el.now.h;
    outline();
  }
  function stop(e) { if (!drag || e.pointerId !== drag.id) return; drag = null; sizeTag.textContent = ''; touched(); }
  function hear(node, el, mode) {
    node.addEventListener('pointerdown', function (e) { var t = el || picked; if (t) start(e, t, mode); });
    node.addEventListener('pointermove', moving);
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', stop);
  }
  layers.forEach(function (el) {
    el.tabIndex = 0;
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Слой ' + el.dataset.n + '. Стрелки двигают, плюс и минус меняют размер');
    hear(el, el, 'move');
    el.addEventListener('focus', function () { if (!busy) pick(el); });
    el.addEventListener('keydown', function (e) {
      if (busy || e.ctrlKey || e.metaKey || e.altKey) return;
      var d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
      var z = e.key === '+' || e.key === '=' ? 10 : e.key === '-' ? -10 : 0;
      if (!d && !z) return;
      e.preventDefault(); clearRun();
      if (d) move(el, el.now.x + d[0], el.now.y + d[1]);
      else resize(el, z, z, { w: el.now.w, h: el.now.h, wide: width(el) });
      outline(); touched();
    });
  });
  hear(grip, null, 'size');
  canvas.addEventListener('pointerdown', function (e) { if (!busy && (e.target === canvas || e.target === art)) pick(null); });

  /* Сверка с эталоном: сколько свойств совпало и какие разошлись */
  var NAMES = { x: 'x', y: 'y', w: 'ширина', h: 'высота' };
  function check() {
    var pass = 0, bad = [];
    layers.forEach(function (el) {
      var f = Object.keys(el.ref).filter(function (k) { var same = Math.abs(el.ref[k] - el.now[k]) <= .5; if (same) pass++; return !same; });
      if (f.length) bad.push({ el: el, line: el.dataset.n + ': ' + f.map(function (k) { return (k === 'h' && isText(el) ? 'кегль' : NAMES[k]) + ' ' + Math.round(el.now[k]) + ', нужно ' + el.ref[k]; }).join('; ') });
    });
    return { pass: pass, bad: bad };
  }

  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, calm ? 0 : ms); }); };
  function tween(ms, step) {
    return new Promise(function (done) {
      if (calm) { step(1); return done(); }
      var t0 = null;
      requestAnimationFrame(function tick(t) {
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        step(e);
        if (k < 1) requestAnimationFrame(tick); else done();
      });
    });
  }
  function glide(el, to, ms, each) {
    var a = Object.assign({}, el.now), keys = Object.keys(to);
    return tween(ms, function (k) { var v = {}; keys.forEach(function (p) { v[p] = k === 1 ? to[p] : a[p] + (to[p] - a[p]) * k; }); put(el, v); if (each) each(); });
  }
  var at = { x: 0, y: 0 };
  function botTo(p, ms) { var a = { x: at.x, y: at.y }; return tween(ms, function (k) { botAt({ x: a.x + (p.x - a.x) * k, y: a.y + (p.y - a.y) * k }); }); }
  function botAt(p) { at = p; bot.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)'; }
  /* Подпись курсора справа, поэтому он держится не ближе 100 px к правому краю */
  function spot(el) { var a = canvas.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: Math.max(4, Math.min(a.width - 100, b.left - a.left + b.width * .55)), y: Math.max(4, Math.min(a.height - 50, b.top - a.top + b.height * .55)) }; }

  function mark(name) { Object.keys(steps).forEach(function (k) { if (steps[k].classList.contains('now')) { steps[k].classList.remove('now'); steps[k].classList.add('done'); } }); if (name) { steps[name].classList.remove('done'); steps[name].classList.add('now'); } }
  function clearRun() {
    if (busy) return;
    Object.keys(steps).forEach(function (k) { steps[k].className = ''; });
    shots.textContent = ''; diffBox.textContent = ''; bot.hidden = true;
  }
  async function shoot(caption) {
    var s = document.createElement('div'); s.className = 'shutter'; art.appendChild(s);
    await wait(480);
    var f = document.createElement('figure'), box = document.createElement('div'), copy = art.cloneNode(true), cap = document.createElement('figcaption');
    copy.removeAttribute('id'); copy.querySelector('.shutter').remove();
    copy.querySelectorAll('.ly').forEach(function (l) { l.removeAttribute('tabindex'); l.removeAttribute('role'); l.removeAttribute('aria-label'); l.classList.remove('bad'); });
    box.className = 'frame-in'; box.setAttribute('aria-hidden', 'true'); box.appendChild(copy);
    cap.textContent = caption; f.appendChild(box); f.appendChild(cap); shots.appendChild(f);
    /* Снимок это уменьшенная копия макета в настоящем размере, поэтому мелкий текст не разъезжается */
    var k = box.clientWidth / art.clientWidth;
    copy.style.width = art.clientWidth + 'px'; copy.style.transform = 'scale(' + k + ')'; box.style.height = art.clientHeight * k + 'px';
    s.remove();
  }
  async function run() {
    if (busy || drag) return;
    clearRun(); hand.hidden = true; pick(null);
    busy = true; fix.classList.add('run'); call.disabled = wreck.disabled = true;
    if (canvas.getBoundingClientRect().top < 0) canvas.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    var r = canvas.getBoundingClientRect();
    botAt({ x: r.width - 100, y: r.height - 40 }); bot.hidden = false;
    mark('look'); tell('Агент просит скриншот');
    botTo({ x: r.width * .5, y: r.height * .5 }, 420);
    await shoot('Первый снимок'); await wait(350);
    var c = check(), n = c.bad.length;
    mark('check');
    diffBox.textContent = 'совпало: ' + c.pass + ', разошлось: ' + many(n, 'слой', 'слоя', 'слоёв');
    if (!n) tell('Агент посмотрел: чинить нечего. Сначала сдвиньте что-нибудь');
    else {
      tell('Нашёл: ' + many(n, 'слой не на месте', 'слоя не на месте', 'слоёв не на месте'));
      for (var i = 0; i < n; i++) { c.bad[i].el.classList.add('bad'); diffBox.textContent += '\n' + c.bad[i].line; await wait(170); }
      await wait(650);
      mark('fix'); tell('Возвращает на место');
      var pace = n > 3 ? .65 : 1;
      for (var j = 0; j < n; j++) {
        var el = c.bad[j].el;
        await botTo(spot(el), 300 * pace);
        await glide(el, el.ref, 460 * pace, function () { botAt(spot(el)); });
        el.removeAttribute('style'); el.now = Object.assign({}, el.ref); el.classList.remove('bad');
      }
      await shoot('Второй снимок');
      tell('Готово за три вызова: посмотрел, исправил, посмотрел ещё раз');
      botTo({ x: canvas.clientWidth - 100, y: canvas.clientHeight - 46 }, 400);
    }
    mark(null);
    busy = false; fix.classList.remove('run'); call.disabled = wreck.disabled = false;
  }
  call.addEventListener('click', function () { var had = document.activeElement === call; run().then(function () { if (had) call.focus({ preventScroll: true }); }); });
  wreck.addEventListener('click', async function () {
    if (busy) return;
    clearRun(); hand.hidden = true; pick(null); busy = true;
    var mix = layers.slice().sort(function () { return Math.random() - .5; }).slice(0, 4);
    await Promise.all(mix.map(function (el, i) {
      var sx = Math.random() < .5 ? -1 : 1, w = width(el), big = i === 0 && !el.classList.contains('l-pic');
      var to = { x: Math.round(Math.min(W - w * .7, Math.max(-w * .2, el.ref.x + sx * W * (.09 + Math.random() * .16)))), y: Math.round(Math.min(H - el.ref.h * .7, Math.max(-el.ref.h * .2, el.ref.y + (Math.random() - .5) * H * .4))) };
      if (Math.abs(to.x - el.ref.x) < 12) to.x = el.ref.x + 40;
      if (big) to.h = Math.round(el.ref.h * 1.45);
      return glide(el, to, 380);
    }));
    busy = false; touched();
  });

  readRef();
  /* Первый слой уже выделен, чёрный курсор показывает, что его можно тянуть */
  function invite() {
    if (hand.dataset.off) return;
    picked = layers[1]; outline(); hand.hidden = false;
    var a = canvas.getBoundingClientRect(), b = picked.getBoundingClientRect();
    hand.style.transform = 'translate(' + (b.left - a.left + b.width * .62) + 'px,' + (b.top - a.top + b.height * .5) + 'px)';
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(invite);
  canvas.addEventListener('pointerdown', function () { hand.dataset.off = 1; hand.hidden = true; }, true);
  var lastW = W, seenW = canvas.clientWidth;
  addEventListener('resize', function () {
    if (canvas.clientWidth === seenW) return;
    seenW = canvas.clientWidth;
    var w = +getComputedStyle(art).getPropertyValue('--W');
    if (w !== lastW && !busy) { lastW = w; clearRun(); readRef(); }
    if (hand.hidden) outline(); else invite();
  });

  /* ---------- Побудьте агентом ---------- */
  var SPOIL = [
    { t: 'радиус 8, нужно 12', css: 'border-radius:8px' }, { t: 'высота 40, нужно 44', css: 'height:40px' },
    { t: 'цвет #0029A8, нужен #0038E0', css: 'background:#0029A8' }, { t: 'шрифт 500, нужен 600', css: 'font-weight:500' }
  ];
  var grid = $('hunt-grid'), side = document.querySelector('.hunt-side'), nBox = $('hunt-n'), nCap = $('hunt-cap'), hSay = $('hunt-say'), hOut = $('hunt-out'), like = $('hunt-like');
  var spent, found, items;
  var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  function count() { nBox.textContent = spent; nCap.textContent = many(spent, 'вызов потрачен', 'вызова потрачено', 'вызовов потрачено').replace(/^\d+ /, ''); }
  function deal() {
    spent = 0; found = 0; items = []; grid.textContent = ''; hOut.hidden = true; like.disabled = false; side.classList.remove('one');
    var spoil = shuffle(SPOIL.slice()).slice(0, 3), where = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).slice(0, 3);
    for (var i = 0; i < 12; i++) (function (i) {
      var k = where.indexOf(i), it = { n: i + 1, bad: k < 0 ? null : spoil[k] };
      var li = document.createElement('li'), b = document.createElement('button'), c = document.createElement('span'), t = document.createElement('span');
      b.type = 'button'; c.className = 'cp'; c.textContent = 'Купить'; if (it.bad) c.style.cssText = it.bad.css;
      t.textContent = 'копия ' + it.n; b.appendChild(c); b.appendChild(t); li.appendChild(b); grid.appendChild(li);
      it.btn = b; it.cap = t; items.push(it);
      b.addEventListener('click', function () { open(it); });
    })(i);
    count(); hSay.textContent = nb('Нажмите на любую копию, чтобы прочитать её свойства');
  }
  function show(it) { it.seen = true; it.btn.classList.add('seen'); it.btn.classList.toggle('off', !!it.bad); it.cap.textContent = it.bad ? it.bad.t.split(',')[0] : 'совпадает'; it.btn.setAttribute('aria-label', 'Копия ' + it.n + ': ' + (it.bad ? it.bad.t : 'совпадает')); }
  function open(it) {
    if (like.disabled || found === 3) return;
    spent++; count();
    if (it.seen) { hSay.textContent = nb('Копию ' + it.n + ' вы уже читали. Агент так тоже делает, и это снова вызов'); return; }
    show(it); if (it.bad) found++;
    hSay.textContent = nb(found === 3 ? 'Все три найдены. Ушло ' + many(spent, 'вызов', 'вызова', 'вызовов') + ', а через like хватило бы одного' : it.bad ? 'Копия ' + it.n + ': ' + it.bad.t + '. Осталось найти: ' + (3 - found) : 'Копия ' + it.n + ' совпадает с эталоном. Вызов потрачен');
  }
  like.addEventListener('click', function () {
    var before = spent;
    items.forEach(show); spent = 1; count(); side.classList.add('one'); like.disabled = true;
    var ok = items.filter(function (i) { return !i.bad; }).map(function (i) { return i.n; }).join(', ');
    hOut.textContent = 'figma_inspect  like: "Кнопка / эталон"\n' + items.filter(function (i) { return i.bad; }).map(function (i) { return 'копия ' + i.n + ': ' + i.bad.t; }).join('\n') + '\nкопии ' + ok + ': совпадают';
    hOut.hidden = false;
    hSay.textContent = nb('Один вызов, и видно все отличия сразу' + (before ? '. По одной копии вы потратили ' + before : ''));
    $('hunt-again').focus({ preventScroll: true });
  });
  $('hunt-again').addEventListener('click', deal);
  deal();

  /* ---------- Байты: текстовый кадр от сервера к плагину, без маски, как в RFC 6455 ---------- */
  var input = $('wire-in'), bytes = $('bytes'), wSay = $('wire-say'), enc = new TextEncoder();
  var hex = function (n) { return (n < 16 ? '0' : '') + n.toString(16).toUpperCase(); };
  function cell(v, note, cls) { var s = document.createElement('span'), b = document.createElement('b'), m = document.createElement('small'); if (cls) s.className = cls; b.textContent = hex(v); m.textContent = note; s.appendChild(b); s.appendChild(m); bytes.appendChild(s); }
  function wire() {
    var chars = Array.from(input.value), n = enc.encode(input.value).length, head = n < 126 ? [n] : [126, n >> 8, n & 255], left = 60;
    bytes.textContent = '';
    cell(0x81, 'текст', 'op');
    head.forEach(function (v, i) { cell(v, head.length === 1 ? String(n) : i ? '' : 'длина', 'len'); });
    chars.forEach(function (c) { enc.encode(c).forEach(function (v, i) { if (left-- > 0) cell(v, i ? '' : c === ' ' ? 'пробел' : c); }); });
    if (left < 0) { var m = document.createElement('span'); m.className = 'more-b'; m.textContent = 'и ещё ' + -left; bytes.appendChild(m); }
    wSay.textContent = nb(head.length === 1
      ? 'Чёрный байт: это целое текстовое сообщение. Синий: длина, ' + many(n, 'байт', 'байта', 'байт') + '. Дальше сам текст, русская буква занимает два байта'
      : 'Длиннее 125 байт, и один байт длины уже не вмещает число. Стоит метка 7E, а длина ' + n + ' записана в двух следующих');
  }
  input.addEventListener('input', wire);
  wire();
})();
