// Gộp kho IPA của bot Emilia-chan vào chính thư viện web (window.IPA_APPS),
// để mỗi file trong bot thành một thẻ ứng dụng giống các IPA sẵn có trên web:
// cùng icon, tên, danh mục/phiên bản, tìm kiếm/lọc và trang chi tiết (?app=...#library).
// Không có mục đồng bộ riêng, không giveaway/rank, không nút mở bot/Mini App.
// Nút tải của thẻ IPA mới dẫn vào nhóm Telegram Share đồ chùa (vào nhóm gõ /ipa).
(function () {
  'use strict';
  var API = 'https://chatgpt-telegram-workers.tctc52241.workers.dev/api/public/bootstrap';
  // Link mời chính của nhóm Share đồ chùa, lấy từ bot Emilia-chan (James xác nhận đăng lên web).
  // Nút tải dẫn vào nhóm, vào nhóm gõ /ipa để lấy file.
  var GROUP_URL = 'https://t.me/+JD6p7CdyhT04Yzc1';
  window.ZZ_GROUP_URL = GROUP_URL;

  var MZ = 'https://is1-ssl.mzstatic.com/image/thumb/';
  var ICONS = {
    instagram: MZ + 'Purple211/v4/88/4d/2c/884d2cda-c761-329c-3e84-81f427095b14/Prod-0-0-1x_U007epad-0-0-0-1-0-0-sRGB-85-220.png/512x512bb.jpg',
    dazz: MZ + 'Purple221/v4/d1/ea/72/d1ea72aa-9237-5fbe-5e85-8e1de353004f/AppIcon-0-0-1x_U007epad-0-1-0-sRGB-85-220.png/512x512bb.jpg',
    spotify: MZ + 'Purple211/v4/83/10/7d/83107d9b-3ecb-2132-f8dd-eb762f30aeac/AppIcon-0-0-1x_U007epad-0-1-0-0-85-220.png/512x512bb.jpg',
    soundcloud: MZ + 'Purple211/v4/2b/5e/00/2b5e007f-3651-939c-6b10-19cb6a0f0a14/AppIcon-0-0-1x_U007epad-0-1-0-85-220.png/512x512bb.jpg',
    threads: MZ + 'Purple211/v4/42/39/5f/42395f1e-b9ea-7d8f-6795-35f45885f59c/Prod-0-0-1x_U007epad-0-0-0-1-0-0-sRGB-85-220.png/512x512bb.jpg',
    youtube: MZ + 'Purple221/v4/01/77/e7/0177e7c3-4911-c8e3-3a9f-c3b4c25ccad0/logo_youtube_2024_q4_color-0-0-1x_U007emarketing-0-0-0-7-0-0-0-85-220.png/512x512bb.jpg',
    ytmusic: MZ + 'Purple221/v4/ed/e3/6e/ede36e3e-05fb-5b93-c24e-245a6cf19736/logo_youtube_music_2024_q4_color-0-0-1x_U007emarketing-0-0-0-7-0-0-0-85-220.png/512x512bb.jpg',
    zalo: MZ + 'Purple221/v4/ce/1d/00/ce1d00b5-9fd4-06a6-bfb7-ac089d0bccac/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    facebook: MZ + 'Purple211/v4/83/d8/26/83d8260a-7349-bcca-6980-52a13154f51d/Icon-Production-0-0-1x_U007epad-0-1-0-sRGB-85-220.png/512x512bb.jpg',
    wink: MZ + 'Purple211/v4/87/a5/10/87a51081-5ae3-7636-ec79-c2a926476435/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    meitu: MZ + 'Purple221/v4/17/21/21/172121ba-7195-4e07-3e44-ee457cc0a61d/AppIcon-0-0-1x_U007emarketing-0-9-0-85-220.png/512x512bb.jpg',
    // Icon thật từ repo chính thức / nguồn AltStore của từng app (không dùng icon chung).
    filza: 'https://static.appdb.to/images/cydia-1900000088-icon.png',
    gestaltx: 'https://raw.githubusercontent.com/huami1314/GestaltX/main/GestaltX/Assets.xcassets/AppIcon.appiconset/AppIcon.png',
    ireloc: 'https://raw.githubusercontent.com/copymuse/iReloc/main/docs/icon.png',
    m7c10: 'https://raw.githubusercontent.com/iOSVNNews/M7C10/main/icons/AppIcon1024.png',
    wqfiles: 'https://raw.githubusercontent.com/kolbicz/WQFiles/main/icons/AppIcon1024.png',
    // DeChe = Đế Chế Rebuild 1, icon.png trong repo chính thức iOSVNNews/DeChe-iOS.
    deche: 'https://raw.githubusercontent.com/iOSVNNews/DeChe-iOS/main/icon.png',
    // Exploit (áp dụng patch 3105), ảnh icon thật từ trang IPA NSMOD (IPA EXPLOIT V2.1).
    exploit: 'https://nsmod.github.io/images/ipa/EXPLOIT.jpg',
    // TruyenMU: James chốt lấy logo Manchester United làm icon, logo thật từ Premier League CDN.
    manutd: 'https://resources.premierleague.com/premierleague/badges/t1.png'
  };

  // Nhận diện app theo tên file: tên gọn, icon thật, danh mục, họ phiên bản.
  var KNOWN = [
    [/^3012/i, { name: '3012', icon: 'icons/3012.webp', typeLabel: 'Ứng dụng lập trình', family: '3012' }],
    [/^3105/i, { name: '3105', icon: 'icons/3105-fox.png', typeLabel: 'Ứng dụng iOS', family: '3105' }],
    [/beegram/i, { name: 'Beegram', icon: ICONS.instagram, typeLabel: 'Mạng xã hội' }],
    [/dazz/i, { name: 'Dazz Cam', icon: ICONS.dazz, typeLabel: 'Ứng dụng ảnh' }],
    [/^deche/i, { name: 'Đế Chế Rebuild 1', icon: ICONS.deche, typeLabel: 'Trò chơi', category: 'Games' }],
    [/^ens/i, { name: 'Ens', icon: 'icons/ens.jpg', typeLabel: 'Hình nền động' }],
    [/eeveespotify|spotify/i, { name: 'Spotify', icon: 'icons/spotify.png', typeLabel: 'Âm nhạc', family: 'spotify' }],
    [/^exploit|^ex[-_]/i, { name: 'Exploit', icon: ICONS.exploit, typeLabel: 'Áp dụng patch 3105', category: 'Công cụ' }],
    [/facebook/i, { name: 'Facebook Plus', icon: 'icons/facebook-plus.webp', typeLabel: 'Mạng xã hội', family: 'facebook-plus' }],
    [/filza/i, { name: 'FilzaEscaped', icon: ICONS.filza, typeLabel: 'Quản lý tệp', category: 'Công cụ' }],
    [/gestalt/i, { name: 'GestaltX', icon: ICONS.gestaltx, typeLabel: 'Tùy chỉnh iOS' }],
    [/gta/i, { name: 'GTA V RP VN', icon: 'icons/gta-v.webp', typeLabel: 'Trò chơi', category: 'Games' }],
    [/gtok/i, { name: 'TikTok (gtok)', icon: 'icons/gtok.webp', typeLabel: 'Mạng xã hội', family: 'gtok' }],
    [/ireloc/i, { name: 'iReloc', icon: ICONS.ireloc, typeLabel: 'Fake vị trí' }],
    [/lcsign/i, { name: 'LCSign', icon: 'icons/lcsign.png', typeLabel: 'Công cụ ký IPA', family: 'lcsign' }],
    [/locket/i, { name: 'Locket', icon: 'icons/locket.webp', typeLabel: 'Mạng xã hội', family: 'locket' }],
    [/^m7c10/i, { name: 'M7C10', icon: ICONS.m7c10, typeLabel: 'Ứng dụng iOS' }],
    [/meitu/i, { name: 'Meitu', icon: ICONS.meitu, typeLabel: 'Ứng dụng ảnh' }],
    [/soundcloud/i, { name: 'SoundCloud', icon: ICONS.soundcloud, typeLabel: 'Âm nhạc' }],
    [/threads/i, { name: 'Threads', icon: ICONS.threads, typeLabel: 'Mạng xã hội', family: 'threads' }],
    [/truyenmu/i, { name: 'TruyenMU', icon: ICONS.manutd, typeLabel: 'Đọc truyện' }],
    [/wink/i, { name: 'Wink', icon: ICONS.wink, typeLabel: 'Chỉnh sửa video' }],
    [/wqfiles/i, { name: 'WQFiles', icon: ICONS.wqfiles, typeLabel: 'Quản lý tệp', category: 'Công cụ' }],
    [/xiaophim/i, { name: 'XiaoPhim', icon: 'icons/xiaophim.png', typeLabel: 'Xem phim', family: 'xiaophim' }],
    [/ytmusic/i, { name: 'YouTube Music', icon: 'icons/youtube-music.jpg', typeLabel: 'Âm nhạc', family: 'youtube-music' }],
    [/youtube/i, { name: 'YouTube', icon: 'icons/youtube.webp', typeLabel: 'Video', family: 'youtube' }],
    [/zalo/i, { name: 'Zalo Mod', icon: ICONS.zalo, typeLabel: 'Mạng xã hội' }]
  ];

  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
      .toLowerCase().replace(/\.ipa$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  }
  function versionOf(filename, note) {
    var m = filename.match(/(\d+(?:\.\d+){1,3}(?:[-_ ]?(?:beta|b|rc|pro|plus|vip)\d*)?)/i) ||
      filename.match(/[-_ ]v(\d+(?:\.\d+)*)/i) || filename.match(/[-_](\d+-\d+)\.ipa$/i);
    if (m) return m[1].replace(/_/g, ' ');
    var n = String(note || '').match(/\b(\d+\.\d+(?:\.\d+)?)\b/);
    return n ? n[1] : 'IPA';
  }
  function knownOf(filename) {
    for (var i = 0; i < KNOWN.length; i++) if (KNOWN[i][0].test(filename)) return KNOWN[i][1];
    return null;
  }
  function cleanName(filename) {
    var base = filename.replace(/\.ipa$/i, '').replace(/[-_]+/g, ' ')
      .replace(/\b(unsigned|patched|mod|vip|pro|plus|noads|no plugins)\b/gi, '')
      .replace(/\d+(?:\.\d+){1,3}/g, '').replace(/\s+/g, ' ').trim();
    return base || filename.replace(/\.ipa$/i, '');
  }
  function noteLinks(note) {
    return (String(note || '').match(/https?:\/\/[^\s<>"')\]]+/g) || [])
      .map(function (u) { return u.replace(/[.,;]+$/, ''); })
      .filter(function (u) { return !/địa_chỉ|example|localhost/i.test(u); });
  }
  function downloadLink(note) {
    var links = noteLinks(note);
    for (var i = 0; i < links.length; i++) {
      if (/mediafire|drive\.google|mega\.nz|dropbox|1fichier|anonfiles|gofile|pixeldrain|\.ipa(\?|$)/i.test(links[i])) return links[i];
    }
    return '';
  }

  function toApp(item) {
    var filename = String(item.name || '').trim();
    var note = String(item.note || '').trim();
    var known = knownOf(filename) || {};
    var version = versionOf(filename, note);
    var name = known.name || cleanName(filename);
    if (/threads/i.test(filename) && /no plugins/i.test(filename)) name = 'Threads (No Plugins)';
    if (/filzaescaped27/i.test(filename)) name = 'FilzaEscaped27';
    if (/^ex[-_]/i.test(filename)) name = 'Exploit App';
    if (/eevee/i.test(filename)) name = 'Spotify Eevee';
    if (/-d\.ipa$/i.test(filename)) name += ' (bản lớn)';
    if (/lcsign/i.test(filename)) version = (filename.match(/(\d+\.\d+-\d+)/) || [])[1] || version;
    if (/^ex[-_]/i.test(filename)) version = version.replace(/-b$/i, '');
    if (/vitrine/i.test(filename)) name = 'Spotify Vitrine';
    if (/spotify|eevee/i.test(filename)) { var sv = filename.match(/(\d+\.\d+\.\d+)/g); if (sv) version = sv[sv.length - 1]; }
    if (/facebook/i.test(filename)) { var fv = filename.match(/(\d+\.\d+\.\d+)/g); if (fv) version = fv[fv.length - 1]; }
    var desc = note ? '📝 ' + note : 'File IPA trong kho Share đồ chùa. Vào nhóm Telegram Share đồ chùa rồi gõ /ipa để lấy file.';
    return {
      id: 'bot-' + slug(filename),
      name: name,
      category: known.category || 'IPA Apps',
      version: version,
      description: desc,
      icon: known.icon || 'icons/tool-patch.webp',
      // Nút tải dẫn vào nhóm Share đồ chùa theo chốt của James; chưa có link nhóm
      // công khai được xác nhận thì để trống, trang chi tiết hướng dẫn gõ /ipa.
      url: GROUP_URL || '',
      filename: filename,
      typeLabel: known.typeLabel || 'Ứng dụng iOS',
      releaseFamily: known.family || slug(name),
      botFile: true,
      hasNote: Boolean(note),
      noteDownload: downloadLink(note),
      noDownloadText: 'Vào nhóm Telegram Share đồ chùa rồi gõ /ipa để lấy file này.'
    };
  }

  function merge(items) {
    var apps = Array.isArray(window.IPA_APPS) ? window.IPA_APPS : (window.IPA_APPS = []);
    var byFilename = {};
    apps.forEach(function (a) { if (a.filename) byFilename[a.filename.toLowerCase()] = a; });
    var stats = { total: items.length, added: 0, merged: 0, noDirectLink: 0 };
    var addedApps = [];
    items.forEach(function (item) {
      var filename = String(item.name || '').trim();
      if (!/\.ipa$/i.test(filename)) return;
      var existing = byFilename[filename.toLowerCase()];
      if (existing) {
        stats.merged++;
        var note = String(item.note || '').trim();
        if (note && String(existing.description || '').indexOf(note.slice(0, 40)) === -1) {
          existing.description = (existing.description ? existing.description + '\n' : '') + '📝 ' + note;
        }
        existing.hasNote = existing.hasNote || Boolean(note);
        return;
      }
      var app = toApp(item);
      if (!app.noteDownload) stats.noDirectLink++;
      apps.push(app);
      addedApps.push(app);
      byFilename[filename.toLowerCase()] = app;
      stats.added++;
    });
    window.ZZ_BOT_IPA_STATS = stats;
    return addedApps;
  }


  // Chỉ giữ bản mới nhất của mỗi app trên web (không xóa file trong kho bot).
  function familyOf(app) {
    var hay = [app.id, app.name, app.filename].join(' ').toLowerCase();
    if (/3012|3102/.test(hay)) return '3012';
    if (/^3105|3105 beta|3105-v|3105-2/.test(hay) || app.releaseFamily === '3105') return '3105';
    if (/filza/.test(hay)) return 'filza';
    if (/exploit|^bot-ex-|ex-v/.test(hay)) return 'exploit';
    if (/threads/.test(hay)) return 'threads';
    if (/youtube music|ytmusic/.test(hay)) return 'youtube-music';
    if (/youtube/.test(hay)) return 'youtube';
    if (/spotify|eevee|vitrine/.test(hay)) return 'spotify';
    if (/xiaophim/.test(hay)) return 'xiaophim';
    if (/lcsign/.test(hay)) return 'lcsign';
    if (/gtok|tiktok/.test(hay)) return 'gtok';
    if (/facebook/.test(hay)) return 'facebook-plus';
    if (/locket/.test(hay)) return 'locket';
    if (/gta/.test(hay)) return 'gta-v';
    if (/\bens\b|ens-/.test(hay)) return 'ens';
    return app.releaseFamily || slug(app.name);
  }
  function versionNums(app) {
    var src = String(app.version || '');
    var m = src.match(/\d+(?:\.\d+)*/g);
    if (!m || src === 'IPA') m = String(app.filename || '').match(/\d+(?:\.\d+)+/g) || String(app.filename || '').match(/v(\d+)/i) && [String(app.filename).match(/v(\d+)/i)[1]];
    if (!m) return [0];
    // Lấy cụm phiên bản lớn nhất (vd Spotify 9.2.6, Locket V21).
    var best = [0];
    m.forEach(function (x) { var n = x.split('.').map(Number); if (compareNums(n, best) > 0) best = n; });
    return best;
  }
  function compareNums(a, b) {
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var d = (a[i] || 0) - (b[i] || 0);
      if (d) return d;
    }
    return 0;
  }
  function variantBonus(app) {
    var hay = [app.name, app.filename].join(' ').toLowerCase();
    var bonus = 0;
    if (/no plugins/.test(hay)) bonus -= 2;       // Threads bản có plugin đầy đủ hơn
    if (/-d\.ipa|bản lớn/.test(hay)) bonus -= 1;  // Filza bản thường gọn hơn bản lớn cùng phiên bản
    if (/beta/.test(hay)) bonus -= 0.5;
    return bonus;
  }
  function keepLatestOnly(apps) {
    var groups = {};
    apps.forEach(function (a) { var f = familyOf(a); (groups[f] = groups[f] || []).push(a); });
    var hidden = [];
    Object.keys(groups).forEach(function (f) {
      var list = groups[f];
      if (list.length < 2) return;
      list.sort(function (a, b) {
        var d = compareNums(versionNums(b), versionNums(a));
        if (d) return d;
        d = variantBonus(b) - variantBonus(a);
        if (d) return d;
        d = String(b.date || '').localeCompare(String(a.date || ''));
        if (d) return d;
        return (b.botFile ? 1 : 0) - (a.botFile ? 1 : 0);
      });
      var winner = list[0];
      list.slice(1).forEach(function (old) {
        hidden.push(old);
        // Gộp ghi chú hữu ích của bản cũ vào bản mới nhất.
        var note = String(old.description || '').trim();
        if ((old.botFile || note.indexOf('📝') !== -1) && note && String(winner.description || '').indexOf(note.slice(0, 40)) === -1) {
          winner.description = (winner.description ? winner.description + '\n' : '') + note;
          winner.hasNote = winner.hasNote || old.hasNote;
        }
      });
    });
    var hiddenSet = {};
    hidden.forEach(function (a) { hiddenSet[a.id] = a; });
    for (var i = apps.length - 1; i >= 0; i--) if (hiddenSet[apps[i].id]) apps.splice(i, 1);
    window.ZZ_WEB_HIDDEN_OLD = hidden.map(function (a) { return { id: a.id, name: a.name, version: a.version, filename: a.filename || '' }; });
    return hidden;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  // Trang kho-ipa.html: thêm thẻ cùng kiểu public-catalog-card vào danh mục chính.
  function renderCatalogPage(addedApps, hiddenApps) {
    var list = document.querySelector('.public-catalog-list');
    if (!list || !addedApps.length) return;
    (hiddenApps || []).forEach(function (old) {
      list.querySelectorAll('a').forEach(function (a) {
        var href = a.getAttribute('href') || '';
        if (href.indexOf('app=' + old.id) !== -1 || href.indexOf('ung-dung/' + old.id + '.html') !== -1) {
          var li = a.closest('li'); if (li) li.remove();
        }
      });
    });
    var seen = {};
    list.querySelectorAll('a').forEach(function (a) { seen[a.getAttribute('href')] = true; });
    addedApps.forEach(function (app) {
      var href = './?app=' + encodeURIComponent(app.id) + '#library';
      if (seen[href]) return;
      var li = document.createElement('li');
      li.setAttribute('data-motion-reveal', '');
      li.innerHTML = '<a class="public-catalog-card" href="' + esc(href) + '">' +
        '<img src="' + esc(app.icon) + '" width="42" height="42" alt="" loading="lazy">' +
        '<span><strong>' + esc(app.name) + (app.hasNote ? ' 📝' : '') + '</strong>' +
        '<small>' + esc(app.typeLabel) + ' · ' + esc(app.version) + '</small></span>' +
        '<span aria-hidden="true">→</span></a>';
      list.appendChild(li);
    });
  }
  // Danh sách dự phòng trong trang chủ cũng có các file mới.
  function renderOffline(addedApps, hiddenApps) {
    var list = document.querySelector('.offline-library');
    if (!list) return;
    (hiddenApps || []).forEach(function (old) {
      list.querySelectorAll('li').forEach(function (li) {
        var h = li.querySelector('h3'), sm = li.querySelector('.small');
        if (h && sm && h.textContent.trim() === old.name && sm.textContent.trim() === String(old.version)) li.remove();
      });
    });
    addedApps.forEach(function (app) {
      var li = document.createElement('li');
      var link = GROUP_URL
        ? '<a href="' + esc(GROUP_URL) + '" target="_blank" rel="noopener noreferrer">Vào nhóm Share đồ chùa lấy file</a>'
        : '<a href="./?app=' + encodeURIComponent(app.id) + '#library">Xem chi tiết</a>';
      li.innerHTML = '<h3>' + esc(app.name) + '</h3><p class="small">' + esc(app.version) + '</p><p>' +
        esc(String(app.description).slice(0, 160)) + '</p>' + link;
      list.appendChild(li);
    });
  }

  window.ZZ_BOT_IPA_READY = fetch(API, { headers: { accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error('api ' + r.status); return r.json(); })
    .then(function (data) {
      var items = data && Array.isArray(data.ipa) ? data.ipa : [];
      var added = merge(items);
      var hidden = keepLatestOnly(window.IPA_APPS);
      var hiddenIds = {};
      hidden.forEach(function (a) { hiddenIds[a.id] = true; });
      added = added.filter(function (a) { return !hiddenIds[a.id]; });
      if (window.ZZ_BOT_IPA_STATS) window.ZZ_BOT_IPA_STATS.hiddenOld = hidden.length;
      renderCatalogPage(added, hidden);
      renderOffline(added, hidden);
      return window.ZZ_BOT_IPA_STATS;
    })
    .catch(function () { return null; });
})();
