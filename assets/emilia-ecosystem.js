// Hệ sinh thái Emilia-chan trên web: đi đôi bot/Mini App (thống kê, yêu thích nhiều,
// sắp xếp chợ IPA). Dữ liệu thật từ
// API công khai qua window.ZZ_BOT_IPA_READY (cache 5 phút, tiết kiệm KV).
(function () {
  'use strict';
  var GROUP_URL = window.ZZ_BOT_URL || 'https://t.me/zhengzhin_bot';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function fmt(n) { try { return new Intl.NumberFormat('vi-VN').format(Math.round(num(n))); } catch (e) { return String(Math.round(num(n))); } }
  function apps() { return (Array.isArray(window.IPA_APPS) ? window.IPA_APPS : []).filter(function (a) { return a && a.market; }); }
  function detailHref(app) {
    var base = /kho-ipa\.html$/.test(location.pathname) ? './' : '';
    return base + '?app=' + encodeURIComponent(app.id) + '#library';
  }
  function statsText(app) {
    var m = app.market || {}, parts = [];
    parts.push(m.ratingCount > 0 && m.ratingAvg > 0 ? '⭐ ' + Number(m.ratingAvg).toFixed(1).replace('.', ',') + ' (' + fmt(m.ratingCount) + ')' : '⭐ — (0)');
    parts.push('⬇ ' + fmt(m.downloads)); parts.push('❤ ' + fmt(m.favorites));
    return parts.join('  ·  ');
  }
  function railCard(app) {
    return '<a class="zz-rail-card" href="' + esc(detailHref(app)) + '">' +
      '<img src="' + esc(app.icon) + '" width="46" height="46" alt="" loading="lazy" decoding="async" onerror="this.src=\'icons/tool-patch.webp\'">' +
      '<strong>' + esc(app.name) + (app.hasNote ? ' 📝' : '') + '</strong>' +
      '<small>' + esc(app.typeLabel || 'Ứng dụng iOS') + ' · ' + esc(app.version || 'IPA') + '</small>' +
      '<small class="zz-card-stats">' + esc(statsText(app)) + '</small></a>';
  }
  function buildSkeleton() {
    var market = document.getElementById('zz-market');
    if (!market || document.getElementById('zz-eco')) return null;
    var eco = document.createElement('section');
    eco.className = 'shell zz-eco'; eco.id = 'zz-eco';
    eco.setAttribute('aria-label', 'Hệ sinh thái Emilia-chan');
    eco.innerHTML =
      '<div class="zz-stats" data-zz-stats aria-label="Thống kê kho và cộng đồng">' +
      '<div class="zz-stat"><b data-zz-stat="ipa">…</b><span>File IPA trong kho</span></div>' +
      '<div class="zz-stat"><b data-zz-stat="downloads">…</b><span>Lượt tải qua bot</span></div>' +
      '<div class="zz-stat"><b data-zz-stat="ratings">…</b><span>Đánh giá từ thành viên</span></div></div>' +
      '<p class="zz-sub" style="margin:0">Mở Thư viện để xem toàn bộ app, đánh giá và lượt tải 🌸</p>';
    market.parentNode.insertBefore(eco, market.nextSibling);
    return eco;
  }
  function renderEco() {
    var eco = document.getElementById('zz-eco'); if (!eco) return;
    var list = apps();
    var downloads = 0, ratings = 0;
    list.forEach(function (a) { downloads += num(a.market.downloads); ratings += num(a.market.ratingCount); });
    var set = function (k, v) { var el = eco.querySelector('[data-zz-stat="' + k + '"]'); if (el) el.textContent = v; };
    set('ipa', fmt(list.length));
    set('downloads', fmt(downloads)); set('ratings', fmt(ratings));
    var fav = list.filter(function (a) { return num(a.market.favorites) > 0; })
      .sort(function (a, b) { return num(b.market.favorites) - num(a.market.favorites) || num(b.market.downloads) - num(a.market.downloads); })
      .slice(0, 8);
    var host = eco.querySelector('[data-zz-fav]');
    if (host) {
      host.className = fav.length ? 'zz-rail' : '';
      host.removeAttribute('aria-hidden');
      host.innerHTML = fav.length ? fav.map(railCard).join('')
        : '<div class="zz-empty">Chưa có app nào được thả tim. Vào Mini App trong nhóm, mở một app và bấm yêu thích để app hiện ở đây nhé 🌸</div>';
    }
  }
  // Sắp xếp chợ IPA: nổi bật / sao / lượt tải / yêu thích (thêm vào select sẵn có).
  function enhanceSort() {
    var sel = document.getElementById('sort-order'); if (!sel || sel.dataset.zzBound) return;
    sel.dataset.zzBound = '1';
    [['featured', 'Nổi bật'], ['rating', 'Đánh giá cao'], ['downloads', 'Lượt tải nhiều'], ['favorites', 'Yêu thích nhiều']]
      .forEach(function (o) {
        var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; sel.appendChild(opt);
      });
    sel.addEventListener('change', function (e) {
      var v = sel.value;
      if (['featured', 'rating', 'downloads', 'favorites'].indexOf(v) === -1) return;
      e.stopImmediatePropagation();
      var byId = {}; apps().forEach(function (a) { byId[a.id] = a; });
      var grid = document.querySelector('.app-grid, .library-grid, #app-grid');
      if (!grid) { grid = document.querySelector('.app-card') && document.querySelector('.app-card').parentNode; }
      if (!grid) return;
      var cards = Array.prototype.slice.call(grid.children).filter(function (c) { return c.querySelector && c.querySelector('[data-app-link]'); });
      var score = function (card) {
        var a = byId[card.querySelector('[data-app-link]').getAttribute('data-app-link')];
        var m = (a && a.market) || {};
        if (v === 'rating') return num(m.ratingAvg) * 1000 + num(m.ratingCount);
        if (v === 'downloads') return num(m.downloads);
        if (v === 'favorites') return num(m.favorites);
        return num(m.downloads) + num(m.favorites) * 3 + num(m.ratingAvg) * num(m.ratingCount) * 2;
      };
      cards.sort(function (a, b) { return score(b) - score(a); })
        .forEach(function (c) { grid.appendChild(c); });
    }, true);
  }
  var lite = matchMedia('(prefers-reduced-motion: reduce)').matches ||
    (navigator.connection && navigator.connection.saveData) ||
    (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;
  if (lite) document.documentElement.classList.add('zz-lite');
  function progress(){
    if (lite || document.getElementById('zz-progress')) return;
    var bar=document.createElement('div'); bar.id='zz-progress'; document.body.appendChild(bar);
    var tick=false;
    addEventListener('scroll',function(){
      if(tick) return; tick=true;
      requestAnimationFrame(function(){
        var h=document.documentElement, max=h.scrollHeight-innerHeight;
        bar.style.transform='scaleX('+(max>0?Math.min(1,scrollY/max):0)+')'; tick=false;
      });
    },{passive:true});
  }
  function animations(){
    var els=document.querySelectorAll('.zz-market-block,.zz-stat,.zz-rail-card,.app-card,.public-catalog-card,.surface-panel,.feature-slide,.section-heading,.community,.terms-card,.zz-feature,.footer-content');
    els.forEach(function(el,i){ if(!el.classList.contains('zz-reveal')){el.classList.add('zz-reveal'); el.style.setProperty('--zz-d', lite?'0ms':Math.min(i%8,7)*40+'ms');}});
    if(lite || !('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('zz-in')});return;}
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('zz-in');io.unobserve(e.target);}})},{threshold:.06,rootMargin:'0px 0px -4% 0px'});
    els.forEach(function(e){if(!e.classList.contains('zz-in'))io.observe(e)});
  }
  function init() { progress(); animations(); setTimeout(animations,900);
    buildSkeleton(); enhanceSort();
    var ready = window.ZZ_BOT_IPA_READY;
    var done = function () { renderEco(); enhanceSort(); animations(); };
    if (ready && ready.then) ready.then(done).catch(done); else done();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
