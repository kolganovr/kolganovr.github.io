/* Страница SMM-агента: черновик с водой, сканер штампов, кнопка с повторами, правила по сетям.
   Без скрипта страница читается целиком: все состояния поста лежат в разметке. */
/* Список штампов ниже частично составлен по правилам сканера humanizer-ru
   (https://github.com/ilyautov/humanizer-ru, файл scan-rules.js), лицензия MIT:

MIT License

Copyright (c) 2026 Ilya Utov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var plural = function (n, one, few, many) {
    var a = n % 10, b = n % 100;
    return n + ' ' + (a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many);
  };

  /* Неразрывный пробел после коротких слов и чисел: предлоги не повисают в конце строки. Длина текста не меняется */
  var NB = String.fromCharCode(160), GLUE = /(^|[^а-яёa-z0-9:])((?!(?:же|бы|ли) )(?:[а-яё]{1,2}|для|без|над|под|при|про|или|что|как|чем|где)|[0-9]+) (?=\S|$)/gi;
  function nb(text) {
    var was;
    do { was = text; text = text.replace(GLUE, function (m, a, b) { return a + b + NB; }); } while (was !== text);
    return text.replace(/ (?=(?:же|бы|ли)(?![а-яё]))/gi, NB);
  }
  var flat = function (text) { return text.split(NB).join(' '); };

  /* ---------- Сканер штампов: словарь и регулярные выражения, без нейросети ---------- */
  var DASH = '[' + String.fromCharCode(8212, 8211) + ']';
  /* [что искать, что не так]. Перед словом не должно быть буквы: это проверяет scan */
  var RULES = [
    ['в (?:современном|нынешнем|стремительно меняющемся|быстро меняющемся) мире', 'пустой зачин, начните с дела'],
    ['не (?:просто|только) [^.!?\\n]{1,60}?,? (?:а|но и) ', 'ложное противопоставление, скажите прямо'],
    ['уникальн[а-яё]+ возможност[а-яё]+', 'чем уникальна? назовите пользу'],
    ['безграничн[а-яё]+ возможност[а-яё]+', 'обещание без содержания'],
    ['раскры[а-яё]+ (?:[а-яё]+ )?(?:потенциал|талант)[а-яё]*', 'что именно человек научится делать?'],
    ['погру[а-яё]+ в (?:мир|атмосферу|историю)', 'красиво, но ни о чём'],
    ['не упусти(?:те)?', 'давление вместо причины прийти'],
    ['игра[а-яё]+ (?:важную|ключевую|огромную) роль', 'какую именно? скажите, что меняется'],
    ['явля[а-яё]+ (?:неотъемлемой|важн[а-яё]+|одн[а-яё]+ из)', 'канцелярит, уберите "является"'],
    ['широк[а-яё]+ (?:спектр|ассортимент)[а-яё]*', 'перечислите, что есть'],
    ['в рамках', 'канцелярит, хватит "на" или "во время"'],
    ['осуществля[а-яё]+', 'канцелярит, назовите само действие'],
    ['данн(?:ый|ая|ое|ые|ого|ой|ом|ых|ым|ую)', 'канцелярит, лучше "этот" или ничего'],
    ['(?:инновационн|революционн|передов)[а-яё]+', 'реклама без доказательства'],
    ['команд[а-яё]+ профессионал[а-яё]+', 'так говорят все, расскажите, кто эти люди'],
    ['высококвалифицированн[а-яё]+', 'покажите опыт, а не слово'],
    ['индивидуальн[а-яё]+ подход[а-яё]*', 'так говорят все, опишите, как это выглядит'],
    ['(?:на сегодняшний день|в настоящее время)', 'хватит слова "сейчас"'],
    ['(?:нов[а-яё]+ уров[а-яё]+|нов[а-яё]+ горизонт[а-яё]*)', 'какой уровень был и какой стал?'],
    ['незабываем[а-яё]+', 'пусть это решит читатель'],
    ['важно (?:отметить|понимать|помнить)', 'вводная фраза, сразу говорите суть'],
    ['(?:таким образом|подводя итог|в заключение)', 'вывод сочинения, в посте не нужен'],
    ['кажд[а-яё]+ (?:найд[её]т|сможет)', 'обещание всем сразу, назовите, кому это подойдёт'],
    [DASH, 'тире выдаёт нейросеть, перестройте фразу']
  ].map(function (r) { return { re: new RegExp('(^|[^а-яё])(' + r[0] + ')', 'gi'), why: r[1] }; });

  function scan(source) {
    var found = [], text = flat(source);
    RULES.forEach(function (r) {
      r.re.lastIndex = 0;
      var m;
      while ((m = r.re.exec(text))) {
        var from = m.index + m[1].length, len = m[2].replace(/\s+$/, '').length;
        found.push({ from: from, to: from + len, why: r.why });
      }
    });
    found.sort(function (a, b) { return a.from - b.from || b.to - a.to; });
    var end = 0;
    return found.filter(function (f) { if (f.from < end) return false; end = f.to; return true; });
  }

  /* ---------- Первый экран: убираешь воду, текст растёт ---------- */
  (function () {
    var desk = $('desk'), draft = $('draft'), say = $('desk-say'), all = $('desk-all'), again = $('desk-again'), next = $('desk-next'), tap = $('tap');
    var cells = desk.querySelectorAll('[data-f]');
    var box = draft.parentNode, parts = [].slice.call(draft.querySelectorAll('.s')), size = 0, frame = 0;
    var water = function () { return parts.filter(function (p) { return p.classList.contains('water') && !p.hidden; }); };
    desk.classList.add('fit');
    desk.querySelector('.desk-act').hidden = false;

    function best() {
      var style = getComputedStyle(box), room = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      var lo = 16, hi = 96;
      while (hi - lo > .5) {
        var mid = (lo + hi) / 2;
        draft.style.fontSize = mid + 'px';
        if (draft.offsetHeight <= room && draft.scrollWidth <= draft.clientWidth) lo = mid; else hi = mid;
      }
      return lo;
    }
    function grow(jump) {
      cancelAnimationFrame(frame);
      var to = best(), from = size;
      if (jump || calm || !from || to < from) { size = to; draft.style.fontSize = to + 'px'; return; }
      draft.style.fontSize = from + 'px';
      var t0 = 0;
      frame = requestAnimationFrame(function tick(t) {
        t0 = t0 || t;
        var k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 3);
        size = from + (to - from) * e;
        draft.style.fontSize = size + 'px';
        if (k < 1) frame = requestAnimationFrame(tick);
      });
    }
    /* Кнопками становятся только те фразы, на которые сейчас есть смысл нажать */
    function arm(list) {
      parts.forEach(function (p) {
        var on = list.indexOf(p) > -1;
        if (on) { p.setAttribute('role', 'button'); p.tabIndex = 0; } else { p.removeAttribute('role'); p.removeAttribute('tabindex'); }
      });
    }
    /* Сначала что произошло, жирным что сделать */
    function tell(fact, action) {
      say.textContent = nb(fact);
      if (!action) return;
      var b = document.createElement('b');
      b.textContent = nb(action);
      say.append(' ', b);
    }
    function light(p) {
      var keys = p ? (p.dataset.facts || '').split(' ') : [];
      each(cells, function (c) { c.classList.toggle('on', keys.indexOf(c.dataset.f) > -1); });
    }
    /* Подсказка показывает, куда нажать, и уходит после первого действия */
    var hinted = false;
    function hint() {
      var first = water()[0];
      if (hinted || !first) { tap.hidden = true; return; }
      var r = first.getClientRects()[0], d = desk.getBoundingClientRect();
      tap.hidden = false;
      tap.style.left = Math.min(r.left - d.left + r.width * .6, d.width - 130) + 'px';
      tap.style.top = r.top - d.top + r.height * .6 + 'px';
    }
    function unhint() { hinted = true; tap.hidden = true; }
    tap.querySelector('span').textContent = matchMedia('(pointer: coarse)').matches ? 'Коснитесь' : 'Нажмите';
    desk.addEventListener('pointerdown', unhint);
    desk.addEventListener('click', unhint);
    desk.addEventListener('keydown', function (e) { if (e.key !== 'Tab' && e.key !== 'Shift') unhint(); });

    function step() {
      var n = water().length;
      light(); next.hidden = true;
      desk.classList.toggle('check', !n);
      if (n) {
        arm(water());
        if (n === 4) tell('По этой строке нейросеть написала черновик. Сканер нашёл в нём 4 штампа.', 'Нажмите на любую зачёркнутую фразу, и она исчезнет');
        else tell('Смысл на месте, а текст крупнее.', (n === 1 ? 'Остался ' : 'Осталось ') + plural(n, 'штамп', 'штампа', 'штампов') + ', нажмите и на ' + (n === 1 ? 'него' : 'них'));
        return;
      }
      all.hidden = true;
      again.hidden = false;
      arm(parts.filter(function (p) { return !p.hidden; }));
      tell('Штампов больше нет. Но одну фразу нейросеть выдумала.', 'Сверьте пост с заданием и нажмите на выдумку');
    }
    function focusNext(p) {
      var rest = parts.filter(function (x) { return !x.hidden && x.tabIndex === 0; });
      var after = rest.filter(function (x) { return parts.indexOf(x) > parts.indexOf(p); })[0] || rest[0] || again;
      after.focus({ preventScroll: true });
    }
    function hit(p) {
      if (p.getAttribute('role') !== 'button') return;
      var had = document.activeElement === p;
      if (p.classList.contains('water')) {
        p.hidden = true; step(); grow();
        if (had) focusNext(p);
      } else if (p.hasAttribute('data-lie')) {
        p.hidden = true; arm([]); grow();
        parts.forEach(function (x) { x.classList.remove('ok'); });
        light(); next.hidden = false; desk.classList.remove('check');
        tell('Верно, про места в задании ни слова. Сканер такое пропустит, это ловит контролёр.', 'Была сухая строка, стал живой пост');
        if (had) again.focus({ preventScroll: true });
      } else {
        p.classList.add('ok'); light(p);
        tell(p.dataset.ok || 'Это правда, в задании так и сказано: смотрите подсвеченное. Ищите дальше');
      }
    }
    parts.forEach(function (p) {
      p.classList.toggle('water', scan(p.textContent).length > 0);
      p.addEventListener('click', function () { hit(p); });
      p.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) hit(p); }
      });
    });
    all.addEventListener('click', function () {
      water().forEach(function (p) { p.hidden = true; });
      step(); grow();
      again.focus({ preventScroll: true });
    });
    again.addEventListener('click', function () {
      parts.forEach(function (p) { p.hidden = false; p.classList.remove('ok'); });
      all.hidden = false; again.hidden = true;
      step(); grow(true);
      all.focus({ preventScroll: true });
    });
    step(); grow(true); hint();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { grow(true); hint(); });
    var w = innerWidth, h = innerHeight;
    addEventListener('resize', function () {
      if (innerWidth === w && (innerHeight === h || innerWidth < 768)) return;
      w = innerWidth; h = innerHeight; grow(true); hint();
    });
    if (!calm) water().forEach(function (p, i) {
      p.classList.add('wait');
      setTimeout(function () { p.classList.remove('wait'); }, 500 + i * 380);
    });
  })();

  /* ---------- Лист справа: один и тот же пост меняется, пока читатель идёт по остановкам ---------- */
  var redraw = function () {};
  (function () {
    var stage = $('stage'), slot = stage.querySelector('.stage-in'), rail = stage.querySelectorAll('.rail a'), go = $('stage-go');
    var NEXT = ['сканер ищет штампы', 'контролёр ловит выдумку', 'человек правит пост', 'пост утверждают', 'пост получает обложку'];
    var stops = document.querySelectorAll('.stop'), now = -1;
    if (!('IntersectionObserver' in window)) return;
    document.body.classList.add('staged');
    stage.hidden = false;
    var MOVE = { duration: 420, easing: 'cubic-bezier(.3, 0, .1, 1)' }, moves = [];
    function hintText(i) { return nb(i < 5 ? 'Листайте вниз, дальше ' + NEXT[i] : 'Пост готов, это последняя остановка'); }
    function copy(i) { return stops[i].querySelector('.sheet').cloneNode(true); }
    function show(i, force) {
      if (i === now && !force) return;
      var old = slot.lastElementChild, sheet = copy(i), first = now < 0;
      /* Откуда едем: то, что на экране сейчас, даже если прошлая смена не доиграла */
      var h0 = old ? old.offsetHeight : 0, top0 = getComputedStyle(stage).top;
      /* У плана и обложки другая вёрстка: там сначала гаснет старое, потом появляется новое, без наложения */
      var apart = i !== now && (i === 0 || i === 5 || now === 0 || now === 5);
      now = i;
      moves.forEach(function (m) { m.cancel(); }); moves = [];
      slot.replaceChildren(sheet);
      each(rail, function (r, k) { if (k === i) r.setAttribute('aria-current', 'step'); else r.removeAttribute('aria-current'); });
      go.textContent = hintText(i);
      go.classList.toggle('end', i === 5);
      center();
      if (calm || first || !sheet.animate) return;
      /* Высота и отступ меняются с одной кривой, поэтому лист растёт из центра.
         Старый лист лежит поверх нового и растворяется: общий текст при этом не мигает */
      var size = [{ height: h0 + 'px' }, { height: sheet.offsetHeight + 'px' }];
      old.classList.add('leaving');
      slot.prepend(old);
      moves = [
        sheet.animate(size, MOVE), old.animate(size, MOVE),
        stage.animate([{ top: top0 }, { top: stage.style.top }], MOVE),
        old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: apart ? 130 : 260, easing: 'ease-out', fill: 'forwards' }),
        go.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 })
      ];
      if (apart) moves.push(sheet.querySelector('.sheet-body').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 110, easing: 'ease-out', fill: 'backwards' }));
      moves[0].onfinish = function () { old.remove(); };
    }
    /* Лист держится по центру экрана */
    function center() { stage.style.top = Math.max(12, (innerHeight - stage.offsetHeight) / 2) + 'px'; }
    /* Если хоть одно состояние выше окна, ужимаются все шесть: иначе шрифт прыгал бы между остановками.
       Подсказка под листом держит место под самую длинную строку */
    function fit() {
      var keep = [].slice.call(slot.childNodes), text = go.textContent, tall = 0, line = 0;
      stage.classList.remove('tight'); go.style.minHeight = '';
      each(stops, function (s, i) {
        slot.replaceChildren(copy(i)); go.textContent = hintText(i);
        tall = Math.max(tall, stage.offsetHeight);
      });
      stage.classList.toggle('tight', tall > innerHeight - 24);
      each(stops, function (s, i) { go.textContent = hintText(i); line = Math.max(line, go.offsetHeight); });
      go.style.minHeight = line + 'px';
      go.textContent = text; slot.replaceChildren.apply(slot, keep);
      center();
    }
    addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    each(rail, function (r, k) {
      r.addEventListener('click', function (e) {
        e.preventDefault();
        stops[k].scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      });
    });
    redraw = function () { if (now === 4) show(4, true); };
    show(0); fit();
    var io = new IntersectionObserver(function () {
      var line = innerHeight * .5, best = 0;
      each(stops, function (s, i) { if (s.getBoundingClientRect().top <= line) best = i; });
      show(best);
    }, { rootMargin: '0px 0px -50% 0px', threshold: 0 });
    each(stops, function (s) { io.observe(s); });
  })();

  /* ---------- Проверка своего текста ---------- */
  (function () {
    var SAMPLES = [
      'В рамках данного мероприятия команда профессионалов осуществляет индивидуальный подход. Это не просто мастер-класс, а новый уровень творчества. Каждый найдёт занятие по душе.',
      'В четверг печатаем открытки. Принесите рисунок, остальное дадим. Домой уйдёте с тремя оттисками и чёрными пальцами.',
      ''
    ];
    var input = $('lab-in'), out = $('lab-out'), sum = $('lab-sum'), list = $('lab-list');
    $('lab').hidden = false;
    $('lab-n').textContent = plural(RULES.length, 'правило', 'правила', 'правил');
    var clear = document.querySelector('.lab-clear');
    input.placeholder = nb(input.placeholder);
    function run() {
      var text = input.value, t0 = performance.now(), hits, i;
      for (i = 0; i < 50; i++) hits = scan(text);
      var ms = (performance.now() - t0) / 50;
      out.textContent = ''; list.textContent = '';
      out.hidden = true; clear.hidden = !text;
      if (!text.trim()) { sum.textContent = nb('Результат появится здесь, пока вы пишете'); return; }
      text = nb(text);
      var took = ms < .01 ? 'меньше 0,01 мс' : ms.toFixed(2).replace('.', ',') + ' мс';
      sum.textContent = nb((hits.length ? 'Найдено: ' + plural(hits.length, 'штамп', 'штампа', 'штампов') : 'Штампов не нашёл') + '. Проверка заняла ' + took);
      var at = 0;
      hits.forEach(function (h) {
        out.append(text.slice(at, h.from));
        var m = document.createElement('mark'); m.textContent = text.slice(h.from, h.to); out.append(m);
        at = h.to;
        var li = document.createElement('li'), a = document.createElement('b'), b = document.createElement('span');
        a.textContent = '"' + m.textContent + '"'; b.textContent = nb(h.why); li.append(a, b); list.append(li);
      });
      out.append(text.slice(at));
      out.hidden = !hits.length;
    }
    input.addEventListener('input', run);
    each(document.querySelectorAll('.lab-key'), function (b) {
      b.addEventListener('click', function () { input.value = SAMPLES[b.dataset.sample]; run(); if (b.dataset.sample === '2') input.focus(); });
    });
    run();
  })();

  /* ---------- Утверждение: очередь по одному, повторы, проверка статуса ---------- */
  (function () {
    var log = $('press-log'), cut = $('press-cut'), stop5 = document.querySelector('.sheet[data-step="5"]');
    var queue, busy = 0, press, got, done;
    $('press').hidden = false;
    function line(text, cls) {
      var li = document.createElement('li');
      li.textContent = nb(text); if (cls) li.className = cls;
      log.append(li);
      while (log.children.length > 80) log.firstChild.remove();
      log.scrollTop = log.scrollHeight;
    }
    function draw() {
      $('n-press').textContent = press; $('n-got').textContent = got; $('n-ok').textContent = done; $('n-bad').textContent = got;
      $('press-q').textContent = queue.length ? 'в очереди: ' + queue.length : '';
      $('press-call').textContent = nb(!press ? 'Нажмите на кнопку, лучше несколько раз подряд' : press < 3 ? 'Нажмите ещё: пост не утвердится второй раз' : 'Нажатий ' + press + ', утверждение одно');
    }
    function post() {
      stop5.querySelector('[data-status]').textContent = done ? 'текст утверждён' : 'текст готов';
      var s = stop5.querySelector('[data-stamp]');
      s.textContent = done ? nb('Утверждён, 1 раз') : 'Ждёт решения человека';
      s.classList.toggle('on', !!done);
      redraw();
    }
    function next() {
      var e = queue.shift();
      if (!e) { busy = 0; draw(); return; }
      got++;
      var name = 'нажатие ' + e.n + (e.again ? ', повтор' : '');
      if (!done) { done = 1; line(name + ': статус "текст готов", утверждаю', 'yes'); post(); }
      else line(name + ': уже утверждён, ничего не меняю', 'skip');
      if (e.cut && !e.again) { line('связь оборвалась, ответа нет. Мост отправит то же ещё раз'); queue.unshift({ n: e.n, again: true }); }
      draw();
      busy = setTimeout(next, 420);
    }
    function reset() {
      clearTimeout(busy); busy = 0; queue = []; press = got = done = 0;
      log.textContent = ''; line('пост ждёт решения'); draw(); post();
    }
    $('press-ok').addEventListener('click', function () {
      press++;
      queue.push({ n: press, cut: cut.checked });
      draw();
      if (!busy) busy = setTimeout(next, 120);
    });
    $('press-reset').addEventListener('click', reset);
    reset();
  })();

  /* ---------- Правила по сетям: каждая комбинация собирается из готовых фраз ---------- */
  (function () {
    /* main: всегда, more: убирает правило "короче", you и thou: обращение, dur: длительность */
    var NETS = {
      vk: { main: 'В четверг в 17:00 печатаем открытки с линогравюры.', more: 'Вырежем рисунок на линолеуме, нанесём краску валиком и снимем по три оттиска.',
        you: 'Рисунок можете принести свой.', thou: 'Рисунок можешь принести свой.', dur: 'Занятие идёт полтора часа.' },
      tg: { main: 'В четверг в 17:00 печатаем открытки, каждый унесёт три оттиска.', before: 'Линолеум, резец, валик с краской.',
        you: 'Приносите рисунок или выбирайте на месте.', thou: 'Приноси рисунок или выбирай на месте.', dur: 'Занятие идёт полтора часа.' },
      ig: { first: ['Открытка, которую напечатаете вы.', 'Открытка, которую напечатаешь ты.'], main: 'Четверг, 17:00.', more: 'Режем линолеум, катаем краску, снимаем лист.', dur: 'Полтора часа.' }
    };
    $('next-try').hidden = false;
    each(document.querySelectorAll('.net'), function (box) {
      var t = NETS[box.dataset.net], out = box.querySelector('.net-text'), len = box.querySelector('.net-len');
      box.querySelector('fieldset').hidden = false;
      function run() {
        var on = {}, bits = [];
        each(box.querySelectorAll('input'), function (c) { on[c.dataset.rule] = c.checked; });
        var add = function (s, hot) { if (s) bits.push([s, hot]); };
        if (t.first) add(t.first[on.ty ? 1 : 0], on.ty);
        if (!on.short) add(t.before);
        add(t.main);
        if (!on.short) add(t.more);
        if (t.you) add(on.ty ? t.thou : t.you, on.ty);
        if (on.dur) add(t.dur, true);
        out.textContent = '';
        bits.forEach(function (b, i) {
          if (i) out.append(' ');
          if (!b[1]) { out.append(nb(b[0])); return; }
          var m = document.createElement('mark'); m.textContent = nb(b[0]); out.append(m);
        });
        len.textContent = nb(plural(bits.length, 'предложение', 'предложения', 'предложений') + ', ' + plural(out.textContent.length, 'знак', 'знака', 'знаков'));
      }
      box.addEventListener('change', run);
      run();
    });
  })();
})();
