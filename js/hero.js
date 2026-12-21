/* Сцена первого экрана: курсор "AI-агент" собирает экран по комментарию.
   Кадр считается функцией draw(t) от времени, поэтому сцену можно проверить в любой точке.
   После сцены рамку можно потянуть за любой угол, агент вернёт заголовку размер. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var part = function (n) { return $('[data-part="' + n + '"]'); };
  var title = part('title'), h1 = title.querySelector('h1'), lines = h1.querySelectorAll('.ln');
  var frame = $('.frame'), size = $('.size'), agent = $('.agent'), arrow = agent.querySelector('svg'), tag = agent.querySelector('span');
  var note = part('note'), noteText = $('.note-text'), role = part('role'), lead = part('lead');
  var btn1 = part('btn1'), btn2 = part('btn2');

  var START = 0.2;          /* с какого масштаба растёт заголовок */
  var END = 3800;           /* длина сцены, мс */
  var m = {};               /* размеры и точки в координатах заголовка */

  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var mix = function (a, b, k) { return a + (b - a) * k; };
  var inOut = function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  var out = function (k) { return 1 - Math.pow(1 - k, 3); };

  function measure() {
    var r = title.getBoundingClientRect();
    var at = function (el, fx, fy) {
      var b = el.getBoundingClientRect();
      return [b.left - r.left + b.width * fx, b.top - r.top + b.height * fy];
    };
    m.w = r.width; m.h = r.height;
    m.edge = root.clientWidth - 8 - r.left - tag.offsetLeft - tag.offsetWidth;  /* дальше подпись курсора вышла бы за экран */
    m.pad = -frame.offsetLeft;
    m.rest = [agent.offsetLeft, agent.offsetTop];
    m.note = at(note, 0.12, 0.8);
    m.lead0 = at(lead, 0, 0.1);
    m.lead1 = at(lead, 0.8, 1);
    m.btn1 = at(btn1, 0.5, 0.55);
    m.btn2 = at(btn2, 0.5, 0.55);
  }
  var corner = function (s) { return [m.w * s + m.pad, m.h * s + m.pad]; };

  function setTitle(s) {
    h1.style.transform = 'scale(' + s + ')';
    h1.style.fontWeight = Math.round(mix(350, 700, clamp((s - START) / (1 - START), 0, 1)));
    frame.style.width = m.w * s + 2 * m.pad + 'px';
    frame.style.height = m.h * s + 2 * m.pad + 'px';
    size.textContent = Math.round(m.w * s) + ' x ' + Math.round(m.h * s);
  }
  function setAgent(p, press) {
    agent.style.transform = 'translate(' + (p[0] - m.rest[0]) + 'px,' + (p[1] - m.rest[1]) + 'px)';
    arrow.style.transform = press ? 'scale(0.82)' : '';
    tag.style.transform = p[0] > m.edge ? 'translateX(' + (m.edge - p[0]) + 'px)' : '';
  }
  /* Движение от точки к точке с лёгкой дугой, как ведёт рука */
  function path(a, b, k, bend) {
    var e = inOut(k), arc = Math.sin(Math.PI * e) * (bend || 0);
    return [mix(a[0], b[0], e) + arc, mix(a[1], b[1], e) - arc];
  }
  var show = function (el, on) { el.classList.toggle('on', on); };
  var wipe = function (el, k) { el.style.clipPath = k < 1 ? 'inset(-2px ' + (1 - k) * 100 + '% -2px -2px)' : ''; };

  /* Запас ширины до правого края рамки фиксируется: вес шрифта меняет ширину строк */
  var lock = function () { title.style.width = m.w + 'px'; title.style.height = m.h + 'px'; };
  function clean() {
    [title, h1, frame, agent, arrow, tag, size, lead, btn1, btn2, role, note].concat([].slice.call(lines)).forEach(function (el) { el.removeAttribute('style'); });
  }

  /* ---------- Сцена ---------- */
  var text = noteText.textContent, words = [];
  function prepare() {
    noteText.innerHTML = '<span class="note-typed"></span><span class="note-rest"></span>';
    lead.innerHTML = lead.textContent.split(' ').map(function (w) { return '<span>' + w + '</span>'; }).join(' ');
    words = [].slice.call(lead.children);
  }
  function draw(t) {
    /* 1. Задача приходит комментарием */
    show(note, t >= 100);
    note.style.opacity = seg(t, 100, 260);
    var n = Math.round(text.length * seg(t, 220, 820));
    noteText.firstChild.textContent = text.slice(0, n);
    noteText.lastChild.textContent = text.slice(n);

    /* 2. Мелкий заголовок, затем рамку тянут за угол и он растёт */
    var grow = inOut(seg(t, 1560, 2320));
    var s = mix(START, 1, grow);
    show(title, t >= 840);
    var born = t >= 1200;
    frame.style.visibility = born ? '' : 'hidden';
    h1.style.visibility = born ? '' : 'hidden';
    setTitle(s);
    lines.forEach(function (l, i) { wipe(l, seg(t, 1200 + i * 150, 1350 + i * 150)); });
    size.style.opacity = Math.min(seg(t, 1520, 1600), 1 - seg(t, 2420, 2560));

    /* 3. Роль, текст, кнопки */
    show(role, t >= 2400);
    role.style.opacity = seg(t, 2400, 2560);
    show(lead, t >= 2620);
    var typed = seg(t, 2640, 3060) * words.length;
    words.forEach(function (w, i) { w.style.opacity = clamp(typed - i, 0, 1); });
    show(btn1, t >= 3220); wipe(btn1, out(seg(t, 3220, 3380)));
    show(btn2, t >= 3420); wipe(btn2, out(seg(t, 3420, 3560)));

    /* 4. Курсор */
    var a0 = [-m.pad, -m.pad], p, press = false;
    agent.style.opacity = seg(t, 840, 920);
    if (t < 1200) p = path(m.note, a0, seg(t, 880, 1180), -30);
    else if (t < 1540) { p = path(a0, corner(START), seg(t, 1220, 1500)); press = t < 1260; }
    else if (t < 2360) { p = corner(s); press = true; }
    else if (t < 2640) p = path(corner(1), m.lead0, seg(t, 2380, 2630), 20);
    else if (t < 3070) { p = path(m.lead0, m.lead1, seg(t, 2640, 3060)); press = true; }
    else if (t < 3270) { p = path(m.lead1, m.btn1, seg(t, 3080, 3220), 10); press = t > 3210; }
    else if (t < 3480) { p = path(m.btn1, m.btn2, seg(t, 3290, 3420), 12); press = t > 3410; }
    else p = path(m.btn2, m.rest, seg(t, 3490, END), 24);
    setAgent(p, press);
  }
  function finish() {
    root.classList.remove('scene');
    clean();
    noteText.textContent = text;
    lead.textContent = words.map(function (w) { return w.textContent; }).join(' ');
    playing = false;
  }

  var playing = false;
  function play() {
    window.sceneStarted = true;
    playing = true;
    measure(); lock(); prepare();
    var t0 = null;
    requestAnimationFrame(function tick(now) {
      if (!playing) return;
      if (t0 === null) t0 = now;
      var t = now - t0;
      if (t >= END) return finish();
      draw(t);
      requestAnimationFrame(tick);
    });
    /* Клавиатура и смена ширины окна не ждут конца сцены */
    addEventListener('keydown', function () { if (playing) finish(); }, { once: true });
    addEventListener('resize', function () { if (playing) finish(); }, { once: true });
  }

  /* ---------- Посетитель тянет любой угол, агент возвращает размер ---------- */
  var MAX = 1.6;            /* крупнее не растёт даже на широком экране */
  var EDGE = 8;             /* рамка не подходит к краю окна ближе */
  var now = { s: 1, x: 0, y: 0 };   /* масштаб и сдвиг заголовка от его места */
  var drag = null, back = 0, side = null;

  function grab() {
    measure();
    var left = title.getBoundingClientRect().left;
    m.minX = EDGE + m.pad - left;                              /* левый край текста не левее */
    m.maxX = root.clientWidth - EDGE - m.pad - left;           /* правый край текста не правее */
    m.minY = EDGE + m.pad - title.getBoundingClientRect().top - scrollY;
    m.max = clamp((m.maxX - m.minX) / m.w, 1, MAX);
    h1.style.fontWeight = 900;
    m.fit = Math.min(1, m.w / title.getBoundingClientRect().width);   /* жирный текст шире, ужимаем его до рамки */
    h1.style.fontWeight = '';
    lock();
    title.classList.add('grab');
    now = { s: 1, x: 0, y: 0 };
  }
  function place(s, x, y) {
    now = { s: s, x: x, y: y };
    setTitle(s);
    var big = m.max > 1 ? clamp((s - 1) / (m.max - 1), 0, 1) : 0, fit = mix(1, m.fit, big);
    if (big) h1.style.fontWeight = Math.round(mix(700, 900, big));
    h1.style.transform = 'translate(' + x + 'px,' + (y + m.h * s * (1 - fit) / 2) + 'px) scale(' + s * fit + ')';
    frame.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  var hold = function () {
    return [now.x + (side.right ? m.w * now.s + m.pad : -m.pad), now.y + (side.bottom ? m.h * now.s + m.pad : -m.pad)];
  };
  /* Растущая рамка отодвигает курсор агента, чтобы он не оказался на тексте */
  var aside = function () {
    return [Math.max(m.rest[0], Math.min(m.rest[0] + Math.max(0, now.x + m.w * (now.s - 1)), m.maxX + m.pad - 22)),
      m.rest[1] + Math.max(0, now.y + m.h * (now.s - 1))];
  };
  function release() {
    cancelAnimationFrame(back); back = 0; drag = null;
    title.classList.remove('grab');
    clean();
  }

  function take(e) {
    if (playing || drag || e.button > 0) return;
    e.preventDefault();
    if (!back) grab();
    cancelAnimationFrame(back); back = 0;
    var c = e.currentTarget.classList;
    side = { right: c.contains('tr') || c.contains('br'), bottom: c.contains('bl') || c.contains('br') };
    /* Неподвижным остаётся противоположный угол */
    drag = { id: e.pointerId, s: now.s, px: e.pageX, py: e.pageY,
      ax: now.x + (side.right ? 0 : m.w * now.s), ay: now.y + (side.bottom ? 0 : m.h * now.s) };
    e.currentTarget.setPointerCapture(e.pointerId);
    size.style.opacity = 1;
    move(e);
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = (e.pageX - drag.px) * (side.right ? 1 : -1), dy = (e.pageY - drag.py) * (side.bottom ? 1 : -1);
    var s = clamp(drag.s + (dx + dy) / (m.w + m.h), START, m.max);
    /* Упёрлись в край окна: рамка сдвигается и растёт в другую сторону */
    var x = clamp(side.right ? drag.ax : drag.ax - m.w * s, m.minX, m.maxX - m.w * s);
    var y = Math.max(side.bottom ? drag.ay : drag.ay - m.h * s, m.minY);
    place(s, x, y);
    setAgent(aside());
  }
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var from = now, a0 = aside(), t0 = null;
    drag = null;
    if (Math.abs(from.s - 1) < 0.005 && Math.abs(from.x) + Math.abs(from.y) < 4 || matchMedia('(prefers-reduced-motion: reduce)').matches) return release();
    back = requestAnimationFrame(function tick(time) {
      if (t0 === null) t0 = time;
      var t = time - t0, k = inOut(seg(t, 800, 1400));
      if (t >= 1900) return release();
      place(mix(from.s, 1, k), mix(from.x, 0, k), mix(from.y, 0, k));
      size.style.opacity = 1 - seg(t, 1450, 1550);
      if (t < 760) setAgent(path(a0, hold(), seg(t, 300, 740), 20));
      else if (t < 1440) setAgent(hold(), true);
      else setAgent(path(hold(), m.rest, seg(t, 1480, 1880)));
      back = requestAnimationFrame(tick);
    });
  }
  [].forEach.call(document.querySelectorAll('.knob'), function (k) {
    k.addEventListener('pointerdown', take);
    k.addEventListener('pointermove', move);
    k.addEventListener('pointerup', drop);
    k.addEventListener('pointercancel', drop);
  });
  /* Размеры сняты для прежней ширины окна; высота на телефоне меняется сама, её не считаем */
  var width = root.clientWidth;
  addEventListener('resize', function () {
    if (root.clientWidth === width) return;
    width = root.clientWidth;
    if (drag || back) release();
  });

  if (root.classList.contains('scene')) {
    /* Размеры зависят от шрифта, но дольше 800 мс его не ждём */
    Promise.race([document.fonts.load('700 88px Inter'), new Promise(function (r) { setTimeout(r, 800); })]).then(play, play);
  }
})();
