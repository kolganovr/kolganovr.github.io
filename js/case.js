/* Страница проекта: гонка вызовов, полосы замеров, видео. Без анимации сразу финальный кадр. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seenOnce = function (el, fn, thr) {
    var io = new IntersectionObserver(function (list) {
      if (list[list.length - 1].isIntersecting) { io.disconnect(); fn(); }
    }, { threshold: thr || 0.4 });
    io.observe(el);
  };

  /* ---------- Гонка: около 34 вызовов без like против одного с like ---------- */
  var race = document.getElementById('race');
  if (race) {
    var OLD = 34, STEP = 85;
    var calls = race.querySelector('.calls'), old = race.querySelector('.lane-old'), nOld = old.querySelector('[data-n]');
    var nNew = race.querySelector('.lane-new [data-n]'), lines = race.querySelectorAll('.answer span');
    var costs = race.querySelectorAll('.lane-cost');
    var note = race.querySelector('.lane-note'), again = race.querySelector('.race-run');
    for (var i = 1; i <= OLD; i++) { var li = document.createElement('li'); li.textContent = i; calls.appendChild(li); }
    var cells = calls.children, timers = [];
    var at = function (ms, fn) { timers.push(setTimeout(fn, ms)); };
    var reset = function () {
      timers.forEach(clearTimeout); timers = [];
      [].forEach.call(cells, function (c) { c.classList.remove('on'); });
      [].forEach.call(lines, function (l) { l.classList.remove('on'); });
      note.classList.remove('on'); old.classList.remove('done'); costs[0].classList.remove('on'); costs[1].classList.remove('on');
      nOld.textContent = '0'; nNew.textContent = '0';
    };
    var final = function () {
      reset();
      [].forEach.call(cells, function (c) { c.classList.add('on'); });
      [].forEach.call(lines, function (l) { l.classList.add('on'); });
      note.classList.add('on'); old.classList.add('done'); costs[0].classList.add('on'); costs[1].classList.add('on');
      nOld.textContent = OLD; nNew.textContent = '1';
    };
    var run = function () {
      reset(); again.hidden = true;
      [].forEach.call(cells, function (c, k) {
        at(200 + k * STEP, function () { c.classList.add('on'); nOld.textContent = k + 1; });
      });
      at(200, function () { lines[0].classList.add('on'); nNew.textContent = '1'; });
      for (var j = 1; j < lines.length; j++) (function (l, j) { at(500 + j * 160, function () { l.classList.add('on'); }); })(lines[j], j);
      at(500 + lines.length * 160, function () { note.classList.add('on'); costs[1].classList.add('on'); });
      at(200 + OLD * STEP, function () { old.classList.add('done'); costs[0].classList.add('on'); again.hidden = false; });
    };
    if (calm) final(); else { reset(); again.hidden = true; seenOnce(race, run, 0.5); }
    again.addEventListener('click', run);
  }

  /* ---------- Полосы замеров растут, когда их видно ---------- */
  var bars = document.getElementById('bars');
  if (bars && !calm) { bars.classList.add('wait'); seenOnce(bars, function () { bars.classList.remove('wait'); }, 0.3); }

  /* ---------- Видео играет, пока видно; остановленное посетителем само не включается ---------- */
  [].forEach.call(document.querySelectorAll('.demo-video'), function (box) {
    var video = box.querySelector('video'), toggle = box.querySelector('button'), stopped = calm;
    video.controls = false; toggle.hidden = false;
    var label = function () { toggle.textContent = video.paused ? 'Смотреть' : 'Пауза'; };
    var play = function () { var p = video.play(); if (p) p.catch(label); };
    video.addEventListener('play', label); video.addEventListener('pause', label); label();
    toggle.addEventListener('click', function () { stopped = !video.paused; if (stopped) video.pause(); else play(); label(); });
    new IntersectionObserver(function (list) {
      if (!list[list.length - 1].isIntersecting) video.pause(); else if (!stopped) play();
    }, { threshold: 0.35 }).observe(box);
  });
})();
