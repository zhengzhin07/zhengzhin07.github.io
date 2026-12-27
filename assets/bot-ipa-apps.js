// Gộp kho IPA của bot Alya vào chính thư viện web (window.IPA_APPS),
// để mỗi file trong bot thành một thẻ ứng dụng giống các IPA sẵn có trên web:
// cùng icon, tên, danh mục/phiên bản, tìm kiếm/lọc và trang chi tiết (?app=...#library).
// Gói 2 chợ IPA: sao/lượt tải/yêu thích/đánh giá + Nổi bật
// từ API công khai (field mới có thể chưa có: fallback 0, không hiện sao, tự hiện khi API có dữ liệu).
// Không giveaway, không nút mở bot/Mini App ngoài luồng tải vào nhóm.
// Nút tải của thẻ IPA mới dẫn vào nhóm Telegram Share đồ chùa (vào nhóm gõ /ipa).
(function () {
  'use strict';
  var API = 'https://chatgpt-telegram-workers.tctc52241.workers.dev/api/public/bootstrap';
  // Link mời chính của nhóm Share đồ chùa, lấy từ bot Alya (James xác nhận đăng lên web).
  // Nút tải dẫn vào nhóm, vào nhóm gõ /ipa để lấy file.
  var GROUP_URL = 'https://t.me/zhengzhin_bot'; // qua bot: start bot -> bot gửi link nhóm + kiểm tra tham gia
  window.ZZ_BOT_URL = GROUP_URL;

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
    manutd: 'https://resources.premierleague.com/premierleague/badges/t1.png',
    // Lara F2: icon thật lara.png trong repo chính thức Ping-2o/lara-f2 (bản lara-f2.ipa).
    laraf2: 'https://raw.githubusercontent.com/Ping-2o/lara-f2/main/lara.png',
    // KIPAS FC: bản FC Mobile, icon thật EA SPORTS FC Mobile trên App Store (ID 1094930513).
    kipasfc: MZ + 'Purple221/v4/bf/c1/ae/bfc1ae78-4a0e-13ff-de0e-a3d998e782c4/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg'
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
    [/kipas[-_ ]?fc/i, { name: 'KIPAS FC', icon: ICONS.kipasfc, typeLabel: 'Trò chơi bóng đá', family: 'kipas-fc' }],
    [/lara[-_ ]?f2/i, { name: 'Lara F2', icon: ICONS.laraf2, typeLabel: 'Tùy chỉnh iOS', family: 'lara-f2' }],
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


  /* notes-links-ratings-v1: xoa link khoi ghi chu hien thi */
  function cleanNote(t){return String(t||'')
    .replace(/https?:\/\/[^\s<>"')\]]+/gi,'')
    .replace(/\bwww\.[^\s<>"')\]]+/gi,'')
    .replace(/\bt\.me\/[^\s<>"')\]]+/gi,'')
    .replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.(?:com|vn|net|io|me|org|dev|online|site|xyz|app)(?:\/[^\s<>"')\]]*)?/gi,'')
    .replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').replace(/[ \t]{2,}/g,' ').trim();}
  function toApp(item) {
    var filename = String(item.name || '').trim();
    var note = String(item.note || '').trim();
    var known = knownOf(filename) || {};
    var version = versionOf(filename, note);
    var name = known.name || cleanName(filename);
    if (item.appName) name = (known.name && known.name.toLowerCase() === String(item.appName).toLowerCase()) ? known.name : item.appName;
    if (item.version && item.version !== 'IPA') version = item.version;
    if (!item.appName && /filzaescaped27/i.test(filename)) name = 'FilzaEscaped27';
    if (!item.appName && /^ex[-_]/i.test(filename)) name = 'Exploit App';
    if (!item.appName && /eevee/i.test(filename)) name = 'Spotify Eevee';
    if (!item.appName && /-d\.ipa$/i.test(filename)) name += ' (bản lớn)';
    if (/lcsign/i.test(filename)) version = (filename.match(/(\d+\.\d+-\d+)/) || [])[1] || version;
    if (/^ex[-_]/i.test(filename)) version = version.replace(/-b$/i, '');
    if (!item.appName && /vitrine/i.test(filename)) name = 'Spotify Vitrine';
    if (!item.version && /spotify|eevee/i.test(filename)) { var sv = filename.match(/(\d+\.\d+\.\d+)/g); if (sv) version = sv[sv.length - 1]; }
    if (!item.version && /facebook/i.test(filename)) { var fv = filename.match(/(\d+\.\d+\.\d+)/g); if (fv) version = fv[fv.length - 1]; }
    var desc = note ? '📝 ' + cleanNote(note) : 'File IPA trong kho Share đồ chùa. Start bot Alya, bot gửi link nhóm và kiểm tra tham gia; vào nhóm rồi gõ /ipa để lấy file.';
    return {
      id: 'bot-' + slug(filename),
      name: name,
      category: item.category === 'game' ? 'Games' : 'IPA Apps', // bot-miniapp-web-sync-v2: bot chỉ Game/App, typeLabel giữ chi tiết
      ipaCategory: item.category || (known.category === 'Games' ? 'game' : 'app'),
      groupKey: item.groupKey || item.appKey || '',
      versionCount: item.versionCount || 1,
      version: version,
      description: desc,
      icon: (item.icon && item.icon.indexOf('tool-patch') === -1) ? item.icon : (known.icon || item.icon || 'icons/tool-patch.webp'), // icon fallback không đè icon thật đã biết
      // Nút tải dẫn vào nhóm Share đồ chùa theo chốt của James; chưa có link nhóm
      // công khai được xác nhận thì để trống, trang chi tiết hướng dẫn gõ /ipa.
      url: GROUP_URL || '',
      filename: filename,
      typeLabel: known.typeLabel || 'Ứng dụng iOS',
      releaseFamily: known.family || slug(name),
      botFile: true,
      market: marketOf(item),
      hasNote: Boolean(note),
      noteDownload: downloadLink(note),
      noDownloadText: 'Start bot Alya để vào nhóm qua bot, rồi gõ /ipa để lấy file này.'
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
          existing.description = (existing.description ? existing.description + '\n' : '') + '📝 ' + cleanNote(note);
        }
        existing.hasNote = existing.hasNote || Boolean(note);
        var knownExisting = knownOf(filename) || {};
        if (item.icon && item.icon.indexOf('tool-patch') === -1) existing.icon = item.icon; // icon đồng bộ một nguồn với bot/Mini App
        else if (knownExisting.icon) existing.icon = knownExisting.icon; // bot còn fallback thì dùng icon thật đã biết
        existing.market = marketOf(item); // số liệu bot là nguồn chuẩn, không gộp số tĩnh
        existing.botFile = true; existing.isLatest = !!item.isLatest;
        existing.url = GROUP_URL; existing.filename = filename;
        if (item.version) existing.version = item.version;
        if (item.category) { existing.ipaCategory = item.category; existing.category = item.category === 'game' ? 'Games' : 'IPA Apps'; }
        existing.groupKey = item.groupKey || item.appKey || existing.groupKey;
        existing.versionCount = item.versionCount || existing.versionCount || 1;
        if (item.appName) existing.name = (knownExisting.name && knownExisting.name.toLowerCase() === String(item.appName).toLowerCase()) ? knownExisting.name : item.appName;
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
        var d = (b.botFile && b.isLatest ? 1 : 0) - (a.botFile && a.isLatest ? 1 : 0);
        if (d) return d;
        d = (b.botFile ? 1 : 0) - (a.botFile ? 1 : 0);
        if (d) return d;
        d = compareNums(versionNums(b), versionNums(a));
        if (d) return d;
        d = variantBonus(b) - variantBonus(a);
        if (d) return d;
        d = String(b.date || '').localeCompare(String(a.date || ''));
        if (d) return d;
        return (b.botFile ? 1 : 0) - (a.botFile ? 1 : 0);
      });
      var winner = list[0];
      if (!winner.versions || !winner.versions.length) winner.versions = list.map(function (a) { return { name: a.name, version: a.version, filename: a.filename || '', description: a.description || '', hasNote: !!a.hasNote }; });
      winner.versionCount = (winner.botFile && winner.versions && winner.versions.length) ? winner.versions.length : Math.max(winner.versionCount || 1, list.length);
      list.slice(1).forEach(function (old) {
        hidden.push(old);
        // Gộp ghi chú hữu ích của bản cũ vào bản mới nhất.
        var note = String(old.description || '').trim();
        if ((old.botFile || note.indexOf('📝') !== -1) && note && String(winner.description || '').indexOf(note.slice(0, 40)) === -1) {
          winner.description = (winner.description ? winner.description + '\n' : '') + note;
          winner.hasNote = winner.hasNote || old.hasNote;
        }
        if (old.market) winner.market = aggregateMarket(winner.market, old.market);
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
    // Một app một ô: gỡ thẻ tĩnh trùng họ app (bản cũ) còn sót trong kho-ipa.html.
    var seenFamily = {};
    list.querySelectorAll('a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      var m = href.match(/[?&]app=([^&#]+)/) || href.match(/ung-dung\/([^/.]+)\.html/);
      var app = m && appById(decodeURIComponent(m[1]));
      var fam = app ? familyOf(app) : '';
      if (fam && seenFamily[fam]) { var li = a.closest('li'); if (li) li.remove(); return; }
      if (fam) seenFamily[fam] = true;
      seen[href] = true;
    });
    addedApps.forEach(function (app) {
      var href = './?app=' + encodeURIComponent(app.id) + '#library';
      if (seen[href]) return;
      var li = document.createElement('li');
      li.setAttribute('data-motion-reveal', '');
      li.innerHTML = '<a class="public-catalog-card" href="' + esc(href) + '">' +
        '<img src="' + esc(app.icon) + '" width="42" height="42" alt="" loading="lazy" decoding="async">' +
        '<span><strong>' + esc(app.name) + (app.hasNote ? ' 📝' : '') + '</strong>' +
        '<small>' + esc(app.typeLabel) + ' · ' + esc(app.version) + '</small>' +
        (app.market ? '<small class="zz-card-stats">' + esc(statsText(app)) + '</small>' : '') + '</span>' +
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
    var seenName = {};
    list.querySelectorAll('li h3').forEach(function (h) { seenName[h.textContent.trim().toLowerCase()] = true; });
    addedApps.forEach(function (app) {
      if (seenName[String(app.name).toLowerCase()]) return;
      seenName[String(app.name).toLowerCase()] = true;
      var li = document.createElement('li');
      var link = GROUP_URL
        ? '<a href="' + esc(GROUP_URL) + '" target="_blank" rel="noopener noreferrer">Mở bot Alya lấy file</a>'
        : '<a href="./?app=' + encodeURIComponent(app.id) + '#library">Xem chi tiết</a>';
      li.innerHTML = '<h3>' + esc(app.name) + '</h3><p class="small">' + esc(app.version) + '</p><p>' +
        esc(String(app.description).slice(0, 160)) + '</p><p class="zz-card-stats">' + esc(statsText(app)) + '</p>' + link;
      list.appendChild(li);
    });
  }


  // ===== Gói 2: chợ IPA (sao / lượt tải / yêu thích / đánh giá) + hồ sơ thành viên =====
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function cleanReviews(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (r) { return r && (r.text || r.stars); }).slice(0, 10).map(function (r) {
      return {
        name: String(r.name || 'Thành viên').slice(0, 60),
        stars: Math.max(0, Math.min(5, Math.round(num(r.stars)))),
        text: String(r.text || '').slice(0, 600),
        at: r.at || r.createdAt || r.date || ''
      };
    });
  }
  // API cũ chưa có các field này -> 0/rỗng; API mới có thì tự hiện.
  function marketOf(item) {
    item = item || {};
    return {
      appKey: String(item.appKey || ''),
      downloads: Math.round(num(item.downloads)),
      favorites: Math.round(num(item.favorites)),
      ratingAvg: Math.min(5, num(item.ratingAvg)),
      ratingCount: Math.round(num(item.ratingCount)),
      reviews: cleanReviews(item.reviews),
      updatedAt: item.updatedAt || item.addedAt || item.createdAt || item.date || item.at || ''
    };
  }
  // Cùng một app (appKey) có thể xuất hiện ở nhiều file/phiên bản: lấy max thay vì cộng
  // để không nhân đôi số liệu đã gộp theo app; đánh giá gộp và khử trùng.
  function aggregateMarket(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    var seen = {}, reviews = [];
    (a.reviews || []).concat(b.reviews || []).forEach(function (r) {
      var k = [r.name, r.stars, r.text, r.at].join('|');
      if (!seen[k]) { seen[k] = true; reviews.push(r); }
    });
    reviews.sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
    var ratingFrom = b.ratingCount > a.ratingCount ? b : a;
    return {
      appKey: a.appKey || b.appKey,
      downloads: Math.max(a.downloads, b.downloads),
      favorites: Math.max(a.favorites, b.favorites),
      ratingAvg: ratingFrom.ratingAvg,
      ratingCount: Math.max(a.ratingCount, b.ratingCount),
      reviews: reviews.slice(0, 10),
      updatedAt: String(a.updatedAt || '') > String(b.updatedAt || '') ? a.updatedAt : b.updatedAt
    };
  }
  function fmtNum(n) {
    try { return new Intl.NumberFormat('vi-VN', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n); }
    catch (e) { return String(n); }
  }
  function fmtRating(v) { return Number(v || 0).toFixed(1).replace('.', ','); }
  function statsText(app) {
    var m = app.market || {};
    var parts = [];
    parts.push(m.ratingCount > 0 && m.ratingAvg > 0 ? '⭐ ' + fmtRating(m.ratingAvg) + ' (' + fmtNum(m.ratingCount) + ')' : '⭐ — (0)');
    parts.push('⬇ ' + fmtNum(m.downloads || 0));
    parts.push('❤ ' + fmtNum(m.favorites || 0));
    if ((app.versionCount || 1) > 1) parts.push('🗂 ' + app.versionCount + ' phiên bản');
    return parts.join('  ·  ');
  }
  function starsText(n) {
    n = Math.max(0, Math.min(5, Math.round(num(n))));
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }
  function timeText(at) {
    if (!at) return '';
    var t = Date.parse(at);
    if (!t) return String(at).slice(0, 30);
    try {
      return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(t);
    } catch (e) { return new Date(t).toLocaleString('vi-VN'); }
  }
  function marketApps() {
    return (Array.isArray(window.IPA_APPS) ? window.IPA_APPS : []).filter(function (a) { return a && a.market; });
  }
  function appById(id) {
    var apps = Array.isArray(window.IPA_APPS) ? window.IPA_APPS : [];
    for (var i = 0; i < apps.length; i++) if (apps[i].id === id) return apps[i];
    return null;
  }
  function detailHref(app) {
    var base = /kho-ipa\.html$/.test(location.pathname) ? './' : '';
    return base + '?app=' + encodeURIComponent(app.id) + '#library';
  }
  function injectMarketStyles() {
    if (document.getElementById('zz-market-style')) return;
    var st = document.createElement('style');
    st.id = 'zz-market-style';
    st.textContent = [
      '.zz-market{display:grid;gap:18px;margin-block:18px}',
      '.zz-market[hidden],.zz-market-block[hidden]{display:none}',
      '.zz-market-block h2{margin:0 0 10px;font-size:clamp(1.05rem,2.4vw,1.4rem);letter-spacing:-.03em}',
      '.zz-rail{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:9px}',
      '.zz-rail-card{display:flex;flex-direction:column;gap:5px;min-width:0;padding:11px;border:1px solid var(--line,#dce5f0);border-radius:14px;background:var(--lift,#f0f5ff);color:inherit;text-decoration:none}',
      '.zz-rail-card:hover{border-color:var(--accent-line,#bdcff1);background:var(--accent-light,#e9f1ff)}',
      '.zz-rail-card img{width:46px;height:46px;border-radius:11px;object-fit:cover}',
      '.zz-rail-card strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.25;overflow-wrap:anywhere}',
      '.zz-rail-card small{color:var(--muted,#4b5d76);font-size:.76rem;line-height:1.35;overflow-wrap:anywhere}',
      '.zz-card-stats{display:inline-block;padding:0;border-radius:0;background:none;border:0;color:#e8a100;font-size:.86rem;font-weight:800;line-height:1.4;overflow-wrap:anywhere}',
      '.app-card .zz-card-stats{margin-top:6px}',
      '.zz-detail-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:4px 0 10px}',
      '.zz-detail-stats>div{padding:11px 13px;border:1px solid rgba(245,197,66,.6);border-radius:13px;background:linear-gradient(135deg,rgba(245,197,66,.20),rgba(236,72,153,.14));min-width:0}',
      '.zz-detail-stats b{display:block;font-size:1.18rem;font-weight:900;overflow-wrap:anywhere}',
      '.zz-detail-stats span{color:var(--muted,#4b5d76);font-size:.74rem}',
      '.zz-reviews{margin:0;padding:0;list-style:none;display:grid;gap:0}',
      '.zz-reviews li{padding:10px 0;border-top:1px solid var(--line,#dce5f0)}',
      '.zz-reviews .zz-review-head{display:flex;flex-wrap:wrap;gap:4px 9px;align-items:baseline}',
      '.zz-reviews .zz-stars{color:#e8a100;letter-spacing:1px}',
      '.zz-reviews time{color:var(--muted,#4b5d76);font-size:.74rem}',
      '.zz-reviews p{margin:4px 0 0;overflow-wrap:anywhere;white-space:pre-line}',
      '@media(max-width:560px){.zz-rail{grid-template-columns:repeat(2,minmax(0,1fr))}.zz-detail-stats b{font-size:.92rem}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function railCard(app) {
    return '<a class="zz-rail-card" href="' + esc(detailHref(app)) + '">' +
      '<img src="' + esc(app.icon) + '" width="46" height="46" alt="" loading="lazy" decoding="async">' +
      '<strong>' + esc(app.name) + '</strong>' +
      '<small>' + esc(app.typeLabel || 'Ứng dụng iOS') + ' · ' + esc(app.version || 'IPA') + '</small>' +
      '<small class="zz-card-stats">' + esc(statsText(app)) + '</small></a>';
  }
  function recentTime(app) {
    var t = Date.parse(app.market && app.market.updatedAt) || 0;
    (app.market && app.market.reviews || []).forEach(function (r) { t = Math.max(t, Date.parse(r.at) || 0); });
    return t || Date.parse(app.date) || 0;
  }
  function renderMarketSections() {
    var root = document.getElementById('zz-market');
    if (!root) return;
    injectMarketStyles();
    var apps = marketApps();
    var featured = apps.filter(function (a) {
      var m = a.market; return m.downloads > 0 || m.favorites > 0 || m.ratingCount > 0;
    }).sort(function (a, b) {
      var score = function (x) { var m = x.market; return m.downloads + m.favorites * 3 + m.ratingAvg * m.ratingCount * 2; };
      return score(b) - score(a) || b.market.downloads - a.market.downloads;
    }).slice(0, 4);
    var recent = []; if (false) apps.slice().sort(function (a, b) {
      return recentTime(b) - recentTime(a) || b.market.downloads - a.market.downloads || String(a.name).localeCompare(String(b.name), 'vi');
    }).slice(0, 8);
    function fill(key, html, show) {
      var block = root.querySelector('[data-zz-block="' + key + '"]');
      if (!block) return false;
      block.hidden = !show;
      if (show) block.querySelector('[data-zz-list]').innerHTML = html;
      return show;
    }
    var any = false;
    any = fill('featured', featured.map(railCard).join(''), featured.length > 0) || any;
    any = fill('recent', recent.map(railCard).join(''), recent.length > 0) || any;
    root.hidden = !any;
  }
  function enhanceCards() {
    document.querySelectorAll('.app-card').forEach(function (card) {
      if (card.querySelector('.zz-card-stats')) return;
      var link = card.querySelector('[data-app-link]');
      var app = link && appById(link.getAttribute('data-app-link'));
      if (!app) return; if (!app.market) app.market = marketOf({});
      var div = document.createElement('div');
      div.className = 'zz-card-stats';
      div.textContent = statsText(app);
      var actions = card.querySelector('.card-actions');
      if (actions) card.insertBefore(div, actions); else card.appendChild(div);
    });
    document.querySelectorAll('.public-catalog-card').forEach(function (card) {
      if (card.querySelector('.zz-card-stats')) return;
      var href = card.getAttribute('href') || '';
      var m = href.match(/[?&]app=([^&#]+)/) || href.match(/ung-dung\/([^/.]+)\.html/);
      var app = m && appById(decodeURIComponent(m[1]));
      if (!app) { var nm = (card.querySelector('strong')||{}).textContent; app = (window.IPA_APPS||[]).find(function(a){return a.name===String(nm||'').replace(' 📝','').trim();}); }
      if (!app) return; if (!app.market) app.market = marketOf({});
      var host = card.querySelector('span');
      if (!host) return;
      var small = document.createElement('small');
      small.className = 'zz-card-stats';
      small.textContent = statsText(app);
      host.appendChild(small);
    });
  }
  function enhanceDetail() {
    var view = document.getElementById('detail-view');
    if (!view || !view.querySelector('.detail-hero')) return;
    var id = new URLSearchParams(location.search).get('app');
    var app = id && appById(id);
    if (!app) return; if (!app.market) app.market = marketOf({});
    if (view.querySelector('[data-zz-detail="' + CSS.escape(app.id) + '"]')) return;
    var old = view.querySelector('.zz-detail-market');
    if (old) old.remove();
    var m = app.market;
    var ratingHtml = m.ratingCount > 0 && m.ratingAvg > 0
      ? '<b>⭐ ' + fmtRating(m.ratingAvg) + ' (' + fmtNum(m.ratingCount) + ')</b><span>Đánh giá trung bình</span>'
      : '<b>⭐ —</b><span>Chưa có đánh giá</span>';
    var reviewsHtml = m.reviews.length
      ? '<ul class="zz-reviews">' + m.reviews.map(function (r) {
          return '<li><div class="zz-review-head"><strong>' + esc(r.name) + '</strong>' +
            (r.stars ? '<span class="zz-stars" aria-label="' + r.stars + ' sao">' + starsText(r.stars) + '</span>' : '') +
            (r.at ? '<time>' + esc(timeText(r.at)) + '</time>' : '') + '</div>' +
            (r.text ? '<p>' + esc(r.text) + '</p>' : '') + '</li>';
        }).join('') + '</ul>'
      : '<p class="small">' + (m.ratingCount > 0 ? 'Chưa có bình luận công khai.' : 'Chưa có đánh giá công khai. Start bot Alya để vào nhóm qua bot, gõ /ipa rồi đánh giá app trong bot nhé.') + '</p>';
    var hasGroupLink = Array.prototype.some.call(view.querySelectorAll('a[href]'), function (a) {
      return (a.getAttribute('href') || '').indexOf('t.me/zhengzhin_bot') !== -1;
    });
    var section = document.createElement('section');
    section.className = 'detail-section surface-panel zz-detail-market';
    section.setAttribute('data-zz-detail', app.id);
    section.innerHTML = '<h2>Đánh giá &amp; lượt tải</h2>' +
      '<div class="zz-detail-stats"><div>' + ratingHtml + '</div>' +
      '<div><b>⬇ ' + fmtNum(m.downloads) + '</b><span>Lượt tải</span></div>' +
      '<div><b>❤ ' + fmtNum(m.favorites) + '</b><span>Yêu thích</span></div></div>' +
      (hasGroupLink ? '' : '<p><a class="button button-primary" href="' + esc(GROUP_URL) + '" target="_blank" rel="noopener noreferrer">Mở bot Alya lấy file</a></p><p class="small">Start bot, bot gửi link nhóm và kiểm tra tham gia; vào nhóm rồi gõ /ipa để lấy file này.</p>') +
      ((app.versions && app.versions.length > 1) ? '<h3>Các phiên bản (' + app.versions.length + ')</h3><ul class="zz-reviews">' + app.versions.map(function (v, i) { return '<li><div class="zz-review-head"><strong>' + (i === 0 ? '⭐ Mới nhất · ' : '') + esc(v.name) + ' ' + esc(v.version) + '</strong></div>' + (v.filename ? '<p class="small">' + esc(v.filename) + '</p>' : '') + '<p><a class="button" href="' + esc(GROUP_URL) + '" target="_blank" rel="noopener noreferrer">Mở bot lấy bản này</a></p></li>'; }).join('') + '</ul><p class="small">Start bot để vào nhóm qua bot, rồi gõ /ipa, chạm tên app để chọn đúng phiên bản.</p>' : '') +
      '<h3>Đánh giá từ thành viên</h3>' + reviewsHtml;
    var overview = view.querySelector('.detail-overview');
    if (overview) overview.appendChild(section);
    else view.appendChild(section);
  }
  var marketObserver = null, marketTimer = null;
  function observeMarket() {
    injectMarketStyles();
    enhanceCards();
    enhanceDetail();
    if (marketObserver || !document.body) return;
    marketObserver = new MutationObserver(function () {
      clearTimeout(marketTimer);
      marketTimer = setTimeout(function () { enhanceCards(); enhanceDetail(); }, 60);
    });
    marketObserver.observe(document.body, { childList: true, subtree: true });
  }

  // KV bot gần hết quota ngày: chỉ fetch bootstrap 1 lần, cache sessionStorage 5 phút
  // (không gọi API lặp cho từng thẻ/chi tiết; lỗi mạng thì dùng bản cache cũ nếu có).
  function loadBootstrap() {
    var KEY = "zz-public-bootstrap-v5-sync", TTL = 5 * 60 * 1000, cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (cached && cached.data && Date.now() - cached.at < TTL) return Promise.resolve(cached.data);
    return fetch(API, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('api ' + r.status); return r.json(); })
      .then(function (data) {
        try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) {}
        return data;
      })
      .catch(function (err) { if (cached && cached.data) return cached.data; throw err; });
  }
  window.ZZ_BOT_IPA_READY = loadBootstrap()
    .then(function (data) {
      var items = data && Array.isArray(data.ipa) ? data.ipa : [];
      window.ZZ_SYNC = (data && data.sync) || null;
      var added = merge(items);
      // Phiên bản chi tiết lấy đúng nhóm bot (không lẫn bản tĩnh cũ trên web).
      var botVersions = {};
      items.forEach(function (it) { var k = it.groupKey || it.appKey; (botVersions[k] = botVersions[k] || []).push(it); });
      Object.keys(botVersions).forEach(function (k) {
        botVersions[k].sort(function (a, b) { return (b.isLatest ? 1 : 0) - (a.isLatest ? 1 : 0); });
      });
      window.IPA_APPS.forEach(function (a) {
        if (a.groupKey && botVersions[a.groupKey]) {
          a.versions = botVersions[a.groupKey].map(function (v) {
            return { name: v.appName || a.name, version: v.version, filename: v.name, description: v.note ? '📝 ' + cleanNote(v.note) : '', hasNote: !!v.hasNote };
          });
          a.versionCount = botVersions[a.groupKey].length;
        }
      });
      var hidden = keepLatestOnly(window.IPA_APPS);
      var hiddenIds = {};
      hidden.forEach(function (a) { hiddenIds[a.id] = true; });
      added = added.filter(function (a) { return !hiddenIds[a.id]; });
      if (window.ZZ_BOT_IPA_STATS) window.ZZ_BOT_IPA_STATS.hiddenOld = hidden.length;
      window.IPA_APPS.forEach(function(a){ if(!a.market) a.market = marketOf({}); });
      window.ZZ_API_STATS = (data && data.stats) || null;
      (function(){ var apps=window.IPA_APPS; function grp(a){var c=String(a.category||'').toLowerCase(); if(/game|trò chơi/.test(c))return'game'; if(/hình nền|tendies|wallpaper/.test(c))return'wallpaper'; if(/công cụ|tool/.test(c))return'tool'; return'ipa';}
        var counts={},cats={}; apps.forEach(function(a){var g=grp(a);counts[g]=(counts[g]||0)+1;cats[g]=1;});
        var set=function(id,v){var e=document.getElementById(id);if(e)e.textContent=v;};
        set('catalog-total', apps.length); set('catalog-ipa-total', counts.ipa||0); set('catalog-category-total', Object.keys(cats).length);
        var st=document.querySelector('.library-stats'); if(st) st.hidden=false;
        document.querySelectorAll('.category-count').forEach(function(el){var b=el.closest('[data-category]');var k=b&&b.getAttribute('data-category');el.textContent=k==='all'?apps.length:(counts[k]||0);});
      })();
      renderCatalogPage(added, hidden);
      renderOffline(added, hidden);
      window.ZZ_MARKET = { stats: (data && data.stats) || null };
      renderMarketSections();
      observeMarket();
      return window.ZZ_BOT_IPA_STATS;
    })
    .catch(function () { return null; });
})();
