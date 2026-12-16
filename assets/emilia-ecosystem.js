// Hệ sinh thái Emilia-chan trên web: đi đôi bot/Mini App (thống kê, yêu thích nhiều,
// giới thiệu tính năng bot, hồ sơ thành viên, sắp xếp chợ IPA). Dữ liệu thật từ
// API công khai qua window.ZZ_BOT_IPA_READY (cache 5 phút, tiết kiệm KV).
(function () {
  'use strict';
  var GROUP_URL = window.ZZ_GROUP_URL || 'https://t.me/+JD6p7CdyhT04Yzc1';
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
    if (m.ratingCount > 0 && m.ratingAvg > 0) parts.push('⭐ ' + Number(m.ratingAvg).toFixed(1).replace('.', ',') + ' (' + fmt(m.ratingCount) + ')');
    parts.push('⬇ ' + fmt(m.downloads)); parts.push('❤ ' + fmt(m.favorites));
    return parts.join('  ·  ');
  }
  function railCard(app) {
    return '<a class="zz-rail-card" href="' + esc(detailHref(app)) + '">' +
      '<img src="' + esc(app.icon) + '" width="46" height="46" alt="" loading="lazy" onerror="this.src=\'icons/tool-patch.webp\'">' +
      '<strong>' + esc(app.name) + (app.hasNote ? ' 📝' : '') + '</strong>' +
      '<small>' + esc(app.typeLabel || 'Ứng dụng iOS') + ' · ' + esc(app.version || 'IPA') + '</small>' +
      '<small class="zz-card-stats">' + esc(statsText(app)) + '</small></a>';
  }
  var FEATURES = [
    ['📦', 'Kho IPA', 'Hàng chục file IPA kèm ghi chú, bản mới nhất luôn được cập nhật. Gõ <code>/ipa</code> trong nhóm để lấy file.'],
    ['🐉', 'Rank tu tiên', 'Tương tác trong nhóm để lên level, đột phá cảnh giới từ Luyện Khí tới Đại Thừa, thẻ rank avatar thật.'],
    ['🌸', 'Điểm danh', 'Điểm danh mỗi ngày nhận điểm, giữ chuỗi liên tục nhận thưởng mốc 7/14/30 ngày kèm thẻ ảnh.'],
    ['🎁', 'Giveaway', 'Tham gia quay tên trúng thưởng ngay trong nhóm và Mini App, admin quay thưởng công khai.'],
    ['🌙', 'AFK', 'Gõ <code>/afk</code> kèm lý do, ai reply hay mention thì Emilia-chan trả lời thay, về báo vắng bao lâu.'],
    ['🎬', 'Tải TikTok', 'Gửi link TikTok vào nhóm, bot tải video về cho mọi thành viên, nhiều nguồn dự phòng.'],
    ['🛡️', 'Quản trị nhóm', 'Từ cấm, từ khóa, lời chào, report, cảnh cáo, danh sách ban — admin tự thiết lập ngay trong bot.'],
    ['📱', 'Mini App', 'Kho IPA, chợ đánh giá, rank, điểm danh và giveaway ngay trong Telegram, nền Emilia tuyết.']
  ];
  function buildSkeleton() {
    var market = document.getElementById('zz-market');
    if (!market || document.getElementById('zz-eco')) return null;
    var eco = document.createElement('section');
    eco.className = 'shell zz-eco'; eco.id = 'zz-eco';
    eco.setAttribute('aria-label', 'Hệ sinh thái Emilia-chan');
    eco.innerHTML =
      '<div class="zz-stats" data-zz-stats aria-label="Thống kê kho và cộng đồng">' +
      '<div class="zz-stat"><b data-zz-stat="ipa">…</b><span>File IPA trong kho</span></div>' +
      '<div class="zz-stat"><b data-zz-stat="members">…</b><span>Thành viên tích cực</span></div>' +
      '<div class="zz-stat"><b data-zz-stat="downloads">…</b><span>Lượt tải qua bot</span></div>' +
      '<div class="zz-stat"><b data-zz-stat="ratings">…</b><span>Đánh giá từ thành viên</span></div></div>' +
      '<div><h2>❤ Yêu thích nhiều</h2><p class="zz-sub">App được thành viên thả tim nhiều nhất trong chợ IPA.</p>' +
      '<div class="zz-skeleton" data-zz-fav aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>' +
      '<div><h2>🌸 Emilia-chan làm được gì?</h2><p class="zz-sub">Bot, Mini App và web đi đôi nhau — dữ liệu đồng bộ thật từ nhóm Share đồ chùa.</p>' +
      '<div class="zz-features">' + FEATURES.map(function (f) {
        return '<article class="zz-feature"><div class="zz-ic" aria-hidden="true">' + f[0] + '</div><h3>' + esc(f[1]) + '</h3><p>' + f[2] + '</p></article>';
      }).join('') + '</div>' +
      '<p style="margin:14px 0 0"><a class="button button-primary" href="' + esc(GROUP_URL) + '" target="_blank" rel="noopener noreferrer">Vào nhóm Share đồ chùa lấy file</a></p></div>';
    market.parentNode.insertBefore(eco, market.nextSibling);
    return eco;
  }
  function renderEco() {
    var eco = document.getElementById('zz-eco'); if (!eco) return;
    var list = apps(), profiles = (window.ZZ_MARKET && window.ZZ_MARKET.profiles) || [];
    var downloads = 0, ratings = 0;
    list.forEach(function (a) { downloads += num(a.market.downloads); ratings += num(a.market.ratingCount); });
    var set = function (k, v) { var el = eco.querySelector('[data-zz-stat="' + k + '"]'); if (el) el.textContent = v; };
    set('ipa', fmt(list.length)); set('members', fmt(profiles.length));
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
  // Hồ sơ thành viên: bấm thẻ thành viên tích cực mở hồ sơ công khai.
  function profileModal() {
    var profiles = (window.ZZ_MARKET && window.ZZ_MARKET.profiles) || [];
    document.querySelectorAll('.zz-profile').forEach(function (el, i) {
      if (el.dataset.zzBound) return; el.dataset.zzBound = '1';
      el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', 'Xem hồ sơ ' + ((profiles[i] && profiles[i].name) || 'thành viên'));
      var open = function () { showProfile(profiles[i]); };
      el.addEventListener('click', open);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }
  function showProfile(p) {
    if (!p) return;
    var old = document.getElementById('zz-profile-modal'); if (old) old.remove();
    var reviews = [];
    apps().forEach(function (a) {
      (a.market.reviews || []).forEach(function (r) {
        if (String(r.name).trim().toLowerCase() === String(p.name).trim().toLowerCase())
          reviews.push({ app: a.name, stars: r.stars, text: r.text });
      });
    });
    var dlg = document.createElement('dialog');
    dlg.className = 'zz-modal'; dlg.id = 'zz-profile-modal';
    dlg.setAttribute('aria-label', 'Hồ sơ ' + p.name);
    var rows = [
      ['Cảnh giới', p.tier || '—'], ['Level', p.level ? 'Lv ' + Math.round(num(p.level)) : '—'],
      ['Điểm tương tác', fmt(p.total) + ' điểm']
    ];
    if (p.streak != null) rows.push(['Chuỗi điểm danh', fmt(p.streak) + ' ngày']);
    if (p.downloads != null) rows.push(['App đã tải', fmt(p.downloads)]);
    dlg.innerHTML =
      '<div class="zz-modal-head"><span class="zz-avatar" aria-hidden="true">' + esc(String(p.name).trim().charAt(0).toUpperCase() || '?') + '</span>' +
      '<h3>' + esc(p.name) + '</h3><div>Thành viên Share đồ chùa 🌸</div></div>' +
      '<div class="zz-modal-body">' + rows.map(function (r) {
        return '<div class="zz-row"><span>' + esc(r[0]) + '</span><strong>' + esc(r[1]) + '</strong></div>';
      }).join('') +
      (reviews.length ? '<h4 style="margin:6px 0 0">Đánh giá đã viết</h4>' + reviews.slice(0, 5).map(function (r) {
        return '<div class="zz-row"><span>' + esc(r.app) + '</span><strong>' + '★'.repeat(Math.max(0, Math.min(5, Math.round(num(r.stars))))) + '</strong></div>' +
          (r.text ? '<p style="margin:0;color:var(--muted,#4b5d76);overflow-wrap:anywhere">' + esc(r.text) + '</p>' : '');
      }).join('') : '<p style="margin:0;color:var(--muted,#4b5d76)">Chưa có đánh giá công khai.</p>') +
      '<button class="zz-modal-close" type="button">Đóng</button></div>';
    document.body.appendChild(dlg);
    dlg.querySelector('.zz-modal-close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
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
  function init() {
    buildSkeleton(); enhanceSort();
    var ready = window.ZZ_BOT_IPA_READY;
    var done = function () { renderEco(); profileModal(); enhanceSort(); };
    if (ready && ready.then) ready.then(done).catch(done); else done();
    // Thẻ thành viên render sau khi API về: gắn modal khi xuất hiện.
    var mo = new MutationObserver(function () { profileModal(); });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 30000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
