/* Демо в карточках: чат SMM-агента по заготовленному сценарию и видео по кругу. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Чат в виде Telegram: правка становится правилом, следующий пост его учитывает ---------- */
  var chat = document.getElementById('chat');
  var log = chat.querySelector('.chat-log'), status = chat.querySelector('.chat-status');
  var SIGN = '<mark>Записаться можно в личных сообщениях центра</mark>';
  /* edit: правка человека, post: исправленный пост, rule: правило, next: следующий пост уже с ним,
     postMeta и nextMeta: подпись над постом, когда правку не показать выделением слов */
  var EDITS = [
    { edit: 'Не "пробное", а "бесплатное"',
      post: 'Новые группы стартуют 10 марта. В группе до восьми человек, так что каждому хватит внимания преподавателя. Первое занятие <mark>бесплатное</mark>: можно прийти и посмотреть, подходит ли формат',
      rule: 'первое занятие называть бесплатным, а не пробным',
      next: 'В субботу 14 марта лепим чашки на гончарном круге. Возьмите одежду, которую не жалко испачкать. Первое занятие <mark>бесплатное</mark>, оставаться на курс необязательно' },
    { edit: 'Короче',
      post: 'Новые группы стартуют 10 марта, до восьми человек в каждой. Первое занятие пробное',
      postMeta: 'было 3 предложения, стало 2',
      rule: 'в посте не больше двух предложений',
      next: 'В субботу 14 марта лепим чашки на гончарном круге. Одежду берите ту, которую не жалко испачкать',
      nextMeta: '2 предложения' },
    { edit: 'Добавь, как записаться',
      post: 'Новые группы стартуют 10 марта. В группе до восьми человек, так что каждому хватит внимания преподавателя. Первое занятие пробное: можно прийти и посмотреть, подходит ли формат. ' + SIGN,
      rule: 'в конце поста писать, как записаться',
      next: 'В субботу 14 марта лепим чашки на гончарном круге. Возьмите одежду, которую не жалко испачкать. ' + SIGN }
  ];

  /* Время настоящее, по часам посетителя: бот прислал пост пару минут назад, ответы приходят сейчас */
  var back = 0;
  function time() {
    var t = new Date(Date.now() - back * 60000);
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return '<span class="msg-time">' + two(t.getHours()) + ':' + two(t.getMinutes()) + '</span>';
  }
  /* Хвостик только у последнего сообщения подряд с одной стороны */
  var lastSide = null, lastMsg = null;
  function say(html, kind, keys) {
    var side = kind === 'mine' ? 'mine' : 'bot';
    var el = document.createElement('div');
    el.className = 'msg tail' + (kind ? ' ' + kind : '');
    el.innerHTML = html.replace(/<\/p>$/, time() + '</p>');
    if (lastMsg && lastSide === side) lastMsg.classList.remove('tail');
    var node = el;
    if (keys) {
      node = document.createElement('div');
      node.className = 'bubble-wrap';
      node.appendChild(el);
      var kb = document.createElement('div');
      kb.className = 'kb';
      keys.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = k[0];
        b.addEventListener('click', k[1]);
        kb.appendChild(b);
      });
      node.appendChild(kb);
    }
    if (lastSide && lastSide !== side) node.classList.add('gap');
    log.appendChild(node);
    lastSide = side; lastMsg = el;
    log.scrollTop = log.scrollHeight;
    return node;
  }
  var post = function (when, title, text) {
    return '<p class="msg-meta">' + when + '</p><p><b>' + title + '</b></p><p>' + text + '</p>';
  };
  function dropKeys() { [].forEach.call(log.querySelectorAll('.kb'), function (k) { k.remove(); }); }
  function start() {
    back = 3; lastSide = null; lastMsg = null;
    log.innerHTML = '';
    say(post('Пост на 6 марта, Telegram', 'Весенний набор в группы', 'Новые группы стартуют 10 марта. В группе до восьми человек, так что каждому хватит внимания преподавателя. Первое занятие пробное: можно прийти и посмотреть, подходит ли формат'));
    back = 2;
    say('<p>Что поправить в посте?</p>', '', EDITS.map(function (e) { return [e.edit, function () { run(e); }]; }));
    back = 0;
    log.scrollTop = 0;
  }
  function typing(on) {
    status.textContent = on ? 'печатает...' : 'бот';
    status.classList.toggle('on', on);
  }
  function run(e) {
    /* Кнопки исчезают, поэтому фокус клавиатуры переходит на переписку */
    dropKeys();
    log.focus({ preventScroll: true });
    say('<p>' + e.edit + '</p>', 'mine');
    var meta = function (base, extra) { return extra ? base + ': ' + extra : base; };
    var steps = [
      [900, post(meta('Пост на 6 марта, исправлен', e.postMeta), 'Весенний набор в группы', e.post)],
      [700, '<p><b>Запомнил правило</b></p><p>' + e.rule.charAt(0).toUpperCase() + e.rule.slice(1) + '</p>', 'rule'],
      [1300, post(meta('Следующий пост, 14 марта, Telegram', e.nextMeta), 'Чашка своими руками', e.next)]
    ];
    (function step(i) {
      if (i === steps.length) {
        typing(false);
        var end = say('<p>Правило сработало в новом посте, повторять правку не нужно</p>', '', [['Попробовать другую правку', function () {
          start(); log.querySelector('.kb button').focus({ preventScroll: true });
        }]]);
        return;
      }
      typing(true);
      setTimeout(function () { say(steps[i][1], steps[i][2]); step(i + 1); }, calm ? 0 : steps[i][0]);
    })(0);
  }
  start();

  /* ---------- Видео играет, пока видно на экране; остановленное посетителем само не включается ---------- */
  [].forEach.call(document.querySelectorAll('.demo-video'), function (box) {
    var video = box.querySelector('video'), toggle = box.querySelector('button'), stopped = calm;
    video.controls = false;
    toggle.hidden = false;
    var label = function () { toggle.textContent = video.paused ? 'Смотреть' : 'Пауза'; };
    var play = function () { var p = video.play(); if (p) p.catch(label); };
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    label();
    toggle.addEventListener('click', function () {
      stopped = !video.paused;
      if (stopped) video.pause(); else play();
      label();
    });
    new IntersectionObserver(function (list) {
      var seen = list[list.length - 1].isIntersecting;
      if (!seen) video.pause(); else if (!stopped) play();
    }, { threshold: 0.35 }).observe(box);
  });
})();
