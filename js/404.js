/* Страница 404: ноль лежит не на месте, агент его возвращает. Потом цифры можно тянуть самому. */
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var box = document.getElementById('digits'), agent = document.getElementById('agent'), say = document.getElementById('say');
  var NB = String.fromCharCode(160);
  var digits = [].map.call(box.querySelectorAll('.dg'), function (el) { return { el: el, x: 0, y: 0, r: 0 }; });
  var zero = digits[1], cur = { x: 0, y: 0 }, turn = 0, held = null, timer = null, count = 0;
  var LINES = [
    'Вернул на' + NB + 'место. Страница от' + NB + 'этого не' + NB + 'появилась',
    'Снова на' + NB + 'месте. Так можно долго, но' + NB + 'на' + NB + 'главной интереснее',
    'Поставил обратно. В' + NB + 'проекте Mokido агент так' + NB + 'же чинит макеты, загляните'
  ];

  /* Адрес приходит от посетителя, поэтому вставляем только как текст */
  var path = location.pathname;
  try { path = decodeURIComponent(path); } catch (e) { /* битая кодировка: показываем как есть */ }
  if (path !== '/404.html') document.getElementById('path').textContent = path.length > 40 ? path.slice(0, 39) + '...' : path;

  function place(d) { d.el.style.transform = d.x || d.y || d.r ? 'translate(' + d.x + 'px,' + d.y + 'px) rotate(' + d.r + 'deg)' : ''; }
  function point(x, y) { cur.x = x; cur.y = y; agent.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  function pick(d) { digits.forEach(function (o) { o.el.classList.toggle('on', o === d); }); }
  function moved(d) { return d.x || d.y || d.r; }
  /* Где стоит курсор, когда держит цифру: сдвиг от его места в разметке */
  function grip(d) { return { x: d.el.offsetLeft + d.el.offsetWidth * .62 + d.x - agent.offsetLeft, y: d.el.offsetHeight * .72 + d.y - agent.offsetTop }; }
  function rest(d) { return { x: d.el.offsetLeft + d.el.offsetWidth - 14 - agent.offsetLeft, y: 0 }; }

  function tween(ms, my, step, done) {
    var t0 = null;
    if (calm) { step(1); done(); return; }
    requestAnimationFrame(function f(t) {
      if (my !== turn) return;
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
      step(e);
      if (k < 1) requestAnimationFrame(f); else done();
    });
  }
  function fly(to, ms, my, done) {
    var a = { x: cur.x, y: cur.y };
    tween(ms, my, function (e) { point(a.x + (to.x - a.x) * e, a.y + (to.y - a.y) * e); }, done);
  }
  function repair(line) {
    var my = ++turn, last = null;
    (function next() {
      var d = digits.filter(moved)[0];
      if (!d) {
        if (last) fly(rest(last), 300, my, function () { say.textContent = line; });
        return;
      }
      last = d;
      fly(grip(d), 450, my, function () {
        pick(d);
        var a = { x: d.x, y: d.y, r: d.r };
        tween(550, my, function (e) {
          d.x = a.x * (1 - e); d.y = a.y * (1 - e); d.r = a.r * (1 - e); place(d);
          var g = grip(d); point(g.x, g.y);
        }, function () { d.x = d.y = d.r = 0; place(d); next(); });
      });
    })();
  }
  function later() {
    clearTimeout(timer);
    timer = setTimeout(function () { repair(LINES[count++ % LINES.length]); }, calm ? 600 : 500);
  }
  function stop() { turn++; clearTimeout(timer); }

  digits.forEach(function (d) {
    var el = d.el, from = null;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', el.dataset.n + '. Стрелки двигают, агент вернёт на место');
    el.addEventListener('pointerdown', function (e) {
      if (e.button || held) return;
      stop(); held = d; pick(d); d.r = 0; place(d);
      from = { x: e.clientX - d.x, y: e.clientY - d.y };
      el.setPointerCapture(e.pointerId); el.classList.add('drag');
    });
    el.addEventListener('pointermove', function (e) {
      if (held !== d) return;
      /* Цифра не уходит за край окна, иначе её не достать */
      var r = el.getBoundingClientRect(), left = r.left - d.x, top = r.top - d.y;
      d.x = Math.max(8 - left, Math.min(document.documentElement.clientWidth - 8 - r.width - left, e.clientX - from.x));
      d.y = Math.max(8 - top, Math.min(innerHeight - 8 - r.height - top, e.clientY - from.y));
      place(d);
    });
    var drop = function () { if (held !== d) return; held = null; el.classList.remove('drag'); if (digits.some(moved)) later(); };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('keydown', function (e) {
      var s = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!s) return;
      e.preventDefault(); stop(); pick(d);
      d.x = Math.max(-240, Math.min(240, d.x + s[0])); d.y = Math.max(-96, Math.min(96, d.y + s[1])); place(d); later();
    });
  });

  var HINT = say.textContent + '. Цифры можно потянуть';
  if (calm) { say.textContent = HINT; return; }
  /* Начало сцены: ноль съехал вниз и наклонился */
  zero.y = zero.el.offsetHeight * .2; zero.x = zero.el.offsetWidth * .1; zero.r = 14; place(zero);
  digits.forEach(function (o) { o.el.classList.remove('on'); });
  point(box.offsetWidth * .3, -box.offsetHeight * .1);
  document.fonts.ready.then(function () { timer = setTimeout(function () { repair(HINT); }, 700); });
})();
