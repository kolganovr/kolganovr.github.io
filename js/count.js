/* Счётчик посещений GoatCounter: без cookie. Работает только на опубликованном сайте.
   Считаются открытые страницы и клики по ссылкам, введённый текст не читается. */
(function () {
  if (location.hostname !== 'kolganovr.github.io') return;
  var notFound = document.currentScript.hasAttribute('data-404');
  if (notFound) window.goatcounter = { path: function (p) { return '404' + p; } };

  var tag = document.createElement('script');
  tag.async = true;
  tag.dataset.goatcounter = 'https://kolganovr.goatcounter.com/count';
  tag.src = 'https://gc.zgo.at/count.js';
  document.head.appendChild(tag);

  function goal(a) {
    if (a.protocol === 'mailto:') return ['click-email', 'Почта'];
    if (a.hostname === 't.me') return ['click-telegram', 'Telegram'];
    if (/\.pdf$/.test(a.pathname)) return ['click-resume', 'Резюме'];
    if (a.hostname === location.hostname && a.pathname.indexOf('/halfword/') === 0) return ['click-demo', 'Демо Halfword'];
    if (a.hostname === 'github.com' && a.pathname.indexOf('/kolganovr') === 0) return ['click-github', 'GitHub'];
    if (a.hostname === 'www.npmjs.com') return ['click-npm', 'npm'];
    return null;
  }
  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    var a = e.target.closest && e.target.closest('a[href]');
    var g = a && goal(a);
    if (!g || !window.goatcounter || !window.goatcounter.count) return;
    /* В поле источника пишем страницу, с которой нажали */
    window.goatcounter.count({ event: true, path: g[0], title: g[1], referrer: location.pathname });
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
