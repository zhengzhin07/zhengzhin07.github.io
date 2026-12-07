'use strict';

const $ = selector => document.querySelector(selector);
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const normalize = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

const safeStorage = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* Keep the in-memory state if storage is unavailable. */ }
  }
};

function safeUrl(value) {
  const source = String(value ?? '').trim();
  if (!source) return '';
  try {
    const url = new URL(source, document.baseURI);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    const directory = new URL('.', document.baseURI);
    if (directory.protocol === 'file:' && url.href.startsWith(directory.href) && !/^[\w+.-]+:|^\/\//.test(source)) {
      return url.href;
    }
  } catch { /* Ignore malformed links in the catalog. */ }
  return '';
}

function categoryOf(value) {
  const name = normalize(value);
  if (/game|tro choi/.test(name)) return 'game';
  if (/hinh nen|tendies|wallpaper/.test(name)) return 'wallpaper';
  if (/tool|cong cu/.test(name)) return 'tool';
  return 'ipa';
}

const categoryLabels = { ipa: 'Ứng dụng IPA', game: 'Trò chơi', tool: 'Công cụ', wallpaper: 'Hình nền' };
const site = window.ZZ_SITE || {};
const favoritesKey = 'zhengzhin-v31-favorites';
const savedItems = safeStorage.get(favoritesKey, []);
const saved = new Set(Array.isArray(savedItems) ? savedItems : []);
const apps = (Array.isArray(window.IPA_APPS) ? window.IPA_APPS : [])
  .filter(app => app && typeof app.name === 'string')
  .map(app => {
    const group = categoryOf(app.category);
    const search = normalize([app.name, app.description, app.category, categoryLabels[group]].join(' '));
    return {
      ...app, id: String(app.id || `${app.name}-${app.version || 'app'}`), group, search,
      words: search.split(/[^a-z0-9]+/).filter(Boolean), time: Date.parse(app.date) || 0
    };
  });

const newestFirst = [...apps].sort((a, b) => b.time - a.time);
const sorts = {
  new: newestFirst,
  old: [...apps].sort((a, b) => a.time - b.time),
  name: [...apps].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
};
const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fallbackIcon = 'assets/favicon.svg';
const groupCounts = new Map();
for (const app of apps) groupCounts.set(app.group, (groupCounts.get(app.group) || 0) + 1);

$('#catalog-total').textContent = apps.length;
$('#catalog-ipa-total').textContent = groupCounts.get('ipa') || 0;
$('#catalog-category-total').textContent = groupCounts.size;
$('.library-stats').hidden = false;

let toastTimer;
function toast(message) {
  const target = $('#toast');
  target.textContent = message;
  target.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    target.classList.remove('visible');
    target.textContent = '';
  }, 2400);
}

function appImage(app, size, className = '') {
  return `<img class="${className}" src="${escapeText(safeUrl(app.icon) || fallbackIcon)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`;
}

document.addEventListener('error', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.matches('.app-icon, .recent-item img, .detail-icon') && !image.dataset.fallback) {
    image.dataset.fallback = 'true';
    image.src = fallbackIcon;
  }
}, true);

function downloadAttributes(app) {
  const href = safeUrl(app.url);
  if (!href) return '';
  const isLocal = href.startsWith(new URL('.', document.baseURI).href);
  return `href="${escapeText(href)}" ${isLocal ? `download="${escapeText(app.filename)}"` : 'target="_blank" rel="noopener noreferrer"'}`;
}

function renderRecent() {
  const recentList = $('#recent-list');
  for (const app of newestFirst.slice(0, 3)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recent-item';
    button.innerHTML = `
      <span class="recent-heading">${appImage(app, 42)}<span><strong>${escapeText(app.name)}</strong><small>${escapeText(app.typeLabel || categoryLabels[app.group])}</small></span></span>
      ${app.description ? `<span class="recent-description">${escapeText(app.description)}</span>` : ''}
      ${app.time ? `<time class="recent-date" datetime="${escapeText(app.date)}">${dateFormat.format(app.time)}</time>` : ''}
    `;
    button.addEventListener('click', () => openApp(app));
    recentList.append(button);
  }
}

const library = $('#library');
const libraryRecent = $('.library-recent');
const libraryHash = '#library';
const libraryDocument = performance.timeOrigin;
const interactiveLibrary = Array.isArray(window.IPA_APPS);
const appGrid = $('#app-grid');
const catalogLabels = $('#catalog-labels');
const searchInput = $('#search-input');
const sortOrder = $('#sort-order');
const favorites = $('#favorites-toggle');
const mobileDock = $('.mobile-dock');
const dockLinks = [...mobileDock.querySelectorAll('[data-dock]')];
const categoryButtons = [...document.querySelectorAll('[data-category]')];
for (const button of categoryButtons) {
  const category = button.dataset.category;
  button.querySelector('.category-count').textContent = category === 'all' ? apps.length : groupCounts.get(category) || 0;
}
const cards = new Map();
let activeCategory = 'all';
let savedOnly = false;
let rendered = [];
let libraryReady = false;

function updateDock() {
  let section = location.hash === '#tien-ich' ? 'tools' : 'home';
  if (!library.hidden) section = savedOnly ? 'saved' : 'library';
  for (const link of dockLinks) {
    if (link.dataset.dock === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function updateFavorites() {
  $('#saved-count').textContent = apps.filter(app => saved.has(app.id)).length;
  favorites.setAttribute('aria-pressed', String(savedOnly));
  updateDock();
}

function updateSaveButton(button, app) {
  const isSaved = saved.has(app.id);
  const label = `${isSaved ? 'Bỏ lưu' : 'Lưu'} ${app.name}`;
  button.setAttribute('aria-pressed', String(isSaved));
  button.setAttribute('aria-label', label);
  button.title = label;
}

function appCard(app) {
  const existing = cards.get(app.id);
  if (existing) return existing;

  const card = document.createElement('article');
  const isWallpaper = app.group === 'wallpaper';
  card.className = isWallpaper ? 'app-card wallpaper-card' : 'app-card';
  const days = Number(site.newDays ?? 7);
  const isNew = app.time && days > 0 && Math.abs(Date.now() - app.time) <= days * 864e5;
  const preview = isWallpaper && safeUrl(app.preview || app.icon);
  const download = downloadAttributes(app);
  card.innerHTML = `
    ${preview ? `<img class="wallpaper-preview" src="${escapeText(preview)}" alt="Xem trước bộ hình nền ${escapeText(app.name)}" loading="lazy" decoding="async" width="400" height="200">` : ''}
    <div class="app-card-header">
      ${appImage(app, 47, 'app-icon')}
      <div><h3>${escapeText(app.name)}${isNew ? '<span class="new-label">MỚI</span>' : ''}</h3><span class="app-meta">${escapeText([categoryLabels[app.group], app.version].filter(Boolean).join(' · '))}</span></div>
    </div>
    ${app.description ? `<p>${escapeText(app.description)}</p>` : ''}
    ${app.time ? `<time class="app-updated" datetime="${escapeText(app.date)}">${dateFormat.format(app.time)}</time>` : ''}
    <div class="card-actions">
      <button class="text-link app-open" type="button" aria-label="Chi tiết ${escapeText(app.name)}">Chi tiết ${icon('arrow')}</button>
      <div class="card-action-buttons">
        ${download ? `<a class="download-button" ${download} aria-label="Tải ${escapeText(app.name)}">${icon('arrow-down')} <span>Tải</span></a>` : ''}
        <button class="icon-button app-save" type="button">${icon('heart')}</button>
      </div>
    </div>`;
  card.querySelector('.app-open').addEventListener('click', () => openApp(app));
  const saveButton = card.querySelector('.app-save');
  updateSaveButton(saveButton, app);
  saveButton.addEventListener('click', () => {
    const wasSaved = saved.has(app.id);
    if (wasSaved) saved.delete(app.id);
    else saved.add(app.id);
    safeStorage.set(favoritesKey, [...saved]);
    updateSaveButton(saveButton, app);
    updateFavorites();
    if (savedOnly) {
      render();
      favorites.focus({ preventScroll: true });
    }
    toast(wasSaved ? 'Đã bỏ lưu.' : 'Đã thêm vào mục Đã lưu.');
  });
  cards.set(app.id, card);
  return card;
}

function near(a, b) {
  const limit = b.length >= 7 ? 2 : b.length >= 4 ? 1 : 0;
  if (!limit) return a === b;
  if (Math.abs(a.length - b.length) > limit) return false;

  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
    }
    previous = current;
  }
  return previous[b.length] <= limit;
}

function matches(app, query, tokens) {
  if (!query || app.search.includes(query)) return true;
  return tokens.every(token => app.search.includes(token) ||
    app.words.some(word => near(word, token) || near(word.slice(0, token.length), token)));
}

function render() {
  if (!libraryReady) return;
  const query = normalize(searchInput.value).trim();
  const tokens = query.split(/\s+/);
  const ordered = sorts[sortOrder.value] || newestFirst;
  const filtered = ordered.filter(app =>
    (activeCategory === 'all' || app.group === activeCategory) &&
    (!savedOnly || saved.has(app.id)) && matches(app, query, tokens));

  if (filtered.length !== rendered.length || filtered.some((app, index) => app !== rendered[index])) {
    const next = document.createDocumentFragment();
    for (const app of filtered) next.append(appCard(app));
    appGrid.replaceChildren(next);
    rendered = filtered;
  }

  $('#clear-search').hidden = !searchInput.value;
  $('#result-count').textContent = `${filtered.length} mục`;
  $('#reset-filters').hidden = !query && !savedOnly && activeCategory === 'all';
  const showGallery = activeCategory === 'wallpaper';
  appGrid.classList.toggle('is-gallery', showGallery);
  appGrid.hidden = filtered.length === 0;
  catalogLabels.hidden = showGallery || filtered.length === 0;
  $('#empty-state').hidden = filtered.length > 0;
  if (filtered.length) return;
  $('#empty-title').textContent = savedOnly && !query ? 'Chưa có mục đã lưu phù hợp' : 'Không tìm thấy kết quả';
  $('#empty-copy').textContent = savedOnly && !query
    ? 'Nhấn biểu tượng trái tim để lưu một mục trong thư viện.'
    : 'Thử tên khác hoặc xóa bộ lọc để xem toàn bộ thư viện.';
}

function setCategory(category) {
  activeCategory = category;
  categoryButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
}

searchInput.addEventListener('input', event => { if (!event.isComposing) render(); });
searchInput.addEventListener('compositionend', render);
$('#clear-search').addEventListener('click', () => {
  searchInput.value = '';
  render();
  searchInput.focus();
});
sortOrder.addEventListener('change', render);
categoryButtons.forEach(button => button.addEventListener('click', () => {
  setCategory(button.dataset.category);
  render();
}));
favorites.addEventListener('click', () => {
  savedOnly = !savedOnly;
  updateFavorites();
  render();
});
$('#reset-filters').addEventListener('click', () => {
  searchInput.value = '';
  savedOnly = false;
  setCategory('all');
  updateFavorites();
  render();
  searchInput.focus();
});

function setLibraryOpen(open) {
  library.hidden = !open;
  updateDock();
  if (!open || libraryReady) return;
  libraryReady = true;
  updateFavorites();
  render();
}

function openLibrary(focusTarget = library) {
  setLibraryOpen(true);
  // Only entries created by this page can reopen the library when going forward.
  try {
    const state = { ...history.state, libraryDocument };
    if (location.hash === libraryHash) history.replaceState(state, '', libraryHash);
    else history.pushState(state, '', libraryHash);
  } catch { /* Some local file viewers disallow changes to the browser history. */ }
  focusTarget.focus({ preventScroll: true });
  focusTarget.scrollIntoView({ block: focusTarget === library ? 'start' : 'center' });
}

function syncLibraryLocation() {
  setLibraryOpen(location.hash === libraryHash && history.state?.libraryDocument === libraryDocument);
}

function consumeSectionRequest() {
  try {
    const destination = sessionStorage.getItem('zhengzhin-section-request');
    sessionStorage.removeItem('zhengzhin-section-request');
    return destination === location.href ? location.hash : '';
  } catch { return ''; }
}

const terms = $('.terms-card');
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href="#library"], a[href="#open-library"], a[href="#terms"]');
  if (!link) return;
  if (link.hash === '#terms') {
    terms.open = true;
    return;
  }
  if (!interactiveLibrary) return;
  event.preventDefault();
  if (link.dataset.libraryCategory || link.hasAttribute('data-library-saved')) {
    searchInput.value = '';
    savedOnly = link.hasAttribute('data-library-saved');
    setCategory(link.dataset.libraryCategory || 'all');
    updateFavorites();
    render();
  }
  openLibrary();
});
window.addEventListener('popstate', syncLibraryLocation);
window.addEventListener('hashchange', syncLibraryLocation);
const requestedSection = consumeSectionRequest();
if (interactiveLibrary) {
  $('#library-actions').hidden = false;
  $('.library-fallback').hidden = true;
  $('.quick-link-wallpapers').hidden = false;
  mobileDock.hidden = false;
  document.body.classList.add('has-mobile-dock');
  if (apps.length) {
    renderRecent();
    libraryRecent.hidden = false;
  }
  updateDock();
  if (requestedSection === '#open-library') openLibrary();
}
if (requestedSection === '#terms') terms.open = true;

const dialog = $('#detail-dialog');
function showDialog(label, content) {
  $('#dialog-label').textContent = label;
  $('#dialog-content').innerHTML = content;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('#close-dialog').focus({ preventScroll: true });
}
function openApp(app) {
  const wallpaper = app.group === 'wallpaper';
  const preview = wallpaper && safeUrl(app.preview || app.icon);
  const fields = [
    ['Phiên bản', app.version], ['Loại', app.typeLabel], ['Tên tệp', app.filename],
    ['Cập nhật', app.time ? dateFormat.format(app.time) : ''], ['Nguồn', app.credit]
  ].filter(([, value]) => value);
  const download = downloadAttributes(app);
  const languagePack = safeUrl(app.languagePackUrl);
  const gameData = safeUrl(app.gameDataUrl);
  showDialog(categoryLabels[app.group], `
    ${preview ? `<img class="detail-preview" src="${escapeText(preview)}" alt="Xem trước bộ hình nền ${escapeText(app.name)}">` : ''}
    <div class="detail-heading">${wallpaper ? '' : appImage(app, 58, 'detail-icon')}<h2 id="detail-title">${escapeText(app.name)}</h2></div>
    ${app.description ? `<p>${escapeText(app.description)}</p>` : ''}
    <dl class="detail-meta">${fields.map(([name, value]) => `<dt>${name}</dt><dd>${escapeText(value)}</dd>`).join('')}</dl>
    <div class="button-row">
      ${download ? `<a class="button button-primary" ${download}>${languagePack || gameData ? 'Tải IPA' : 'Tải xuống'} ${icon('arrow-down')}</a>` : '<p>Liên kết tải chưa được cập nhật.</p>'}
      ${languagePack ? `<a class="button button-outline" href="${escapeText(languagePack)}" target="_blank" rel="noopener noreferrer">Tải tiếng Việt ${icon('arrow-down')}</a>` : ''}
      ${gameData ? `<a class="button button-outline" href="${escapeText(gameData)}" target="_blank" rel="noopener noreferrer">Tải data game ${icon('arrow-down')}</a>` : ''}
    </div>
  `);
}
$('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const { left, top, right, bottom } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});

const menuButton = $('#menu-toggle');
const menuPanel = $('#menu-panel');
const musicButton = $('#music-choose');
const musicMenu = $('#music-menu');
const musicWidget = musicButton.closest('.music-widget');

function setPopover(button, panel, open) {
  if (panel.hidden === !open) return;
  button.setAttribute('aria-expanded', String(open));
  panel.hidden = !open;
}

menuButton.addEventListener('click', () => {
  setPopover(musicButton, musicMenu, false);
  setPopover(menuButton, menuPanel, menuPanel.hidden);
});
menuPanel.addEventListener('click', event => {
  if (event.target.closest('a')) {
    setPopover(menuButton, menuPanel, false);
    menuButton.focus({ preventScroll: true });
  }
});
musicButton.addEventListener('click', () => {
  setPopover(menuButton, menuPanel, false);
  setPopover(musicButton, musicMenu, musicMenu.hidden);
});
$('#music-close').addEventListener('click', () => {
  setPopover(musicButton, musicMenu, false);
  musicButton.focus();
});
document.addEventListener('click', event => {
  if (!musicWidget.contains(event.target)) setPopover(musicButton, musicMenu, false);
  if (!menuButton.contains(event.target) && !menuPanel.contains(event.target)) setPopover(menuButton, menuPanel, false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!musicMenu.hidden) {
      setPopover(musicButton, musicMenu, false);
      musicButton.focus();
    } else if (!menuPanel.hidden) {
      setPopover(menuButton, menuPanel, false);
      menuButton.focus();
    }
  }
  if (interactiveLibrary && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !dialog.open) {
    event.preventDefault();
    openLibrary(searchInput);
  }
});

const audio = $('#background-music');
const musicTrack = $('#music-track');
const musicFile = $('#music-file');
const playButton = $('#music-toggle');
const volume = $('#music-volume');
const musicStatus = $('#music-status');
const tracks = {
  laviem: 'music/laviem-jerk-drill-remix.mp3',
  drill: 'music/sao-minh-chua-nam-tay-drill.mp3',
  second: 'music/nhu-mot-nguoi-dung-jerk-drill.mp3'
};
const playlist = Object.keys(tracks);
let localUrl = '';
let playRequest = 0;
let autoplayPending = true;
audio.volume = Number(volume.value) / 100;

function finishAutoplay() {
  autoplayPending = false;
  document.removeEventListener('click', startOnFirstClick);
}

function startOnFirstClick(event) {
  if (!event.isTrusted || musicMenu.contains(event.target)) return;
  finishAutoplay();
  if (audio.paused) startMusic();
}

function syncMusic() {
  const playing = !audio.paused && !audio.ended;
  playButton.textContent = playing ? 'Tạm dừng' : 'Phát nhạc';
  playButton.setAttribute('aria-pressed', String(playing));
  musicButton.querySelector('.music-label').textContent = playing ? 'Đang phát' : 'Nhạc nền';
  musicButton.setAttribute('aria-label', playing ? 'Mở trình phát, nhạc đang phát' : 'Mở trình phát nhạc');
}

async function startMusic() {
  const request = ++playRequest;
  if (!audio.getAttribute('src')) audio.src = tracks[musicTrack.value];
  musicStatus.textContent = 'Đang mở nhạc…';
  try {
    await audio.play();
    if (request === playRequest) {
      finishAutoplay();
      musicStatus.textContent = 'Đang phát nhạc.';
    }
  } catch (error) {
    if (request === playRequest) {
      if (error.name === 'NotAllowedError') {
        musicStatus.textContent = autoplayPending ? 'Chạm hoặc bấm vào trang để bật nhạc.' : 'Nhấn Phát nhạc để nghe.';
      } else {
        musicStatus.textContent = 'Không phát được bài này. Bạn có thể chọn bài khác.';
      }
    }
  }
  syncMusic();
}

function setTrack(key) {
  ++playRequest;
  musicTrack.value = key;
  audio.src = key === 'local' ? localUrl : tracks[key];
  syncMusic();
}
playButton.addEventListener('click', () => {
  finishAutoplay();
  if (audio.paused) startMusic();
  else {
    ++playRequest;
    audio.pause();
    musicStatus.textContent = 'Đã tạm dừng.';
  }
});
musicTrack.addEventListener('change', () => {
  const shouldPlay = autoplayPending || (!audio.paused && !audio.ended);
  finishAutoplay();
  setTrack(musicTrack.value);
  if (shouldPlay) startMusic();
  else musicStatus.textContent = 'Đã chọn bài. Nhấn Phát nhạc để nghe.';
});
$('#music-local').addEventListener('click', () => musicFile.click());
musicFile.addEventListener('change', () => {
  const file = musicFile.files[0];
  if (!file) return;
  finishAutoplay();
  if (localUrl) URL.revokeObjectURL(localUrl);
  localUrl = URL.createObjectURL(file);
  const option = musicTrack.querySelector('[value="local"]');
  option.textContent = file.name;
  option.hidden = false;
  setTrack('local');
  musicFile.value = '';
  musicStatus.textContent = 'Đã mở tệp. Nhấn Phát nhạc để nghe.';
});
volume.addEventListener('input', () => { audio.volume = Number(volume.value) / 100; });
audio.addEventListener('play', syncMusic);
audio.addEventListener('pause', syncMusic);
audio.addEventListener('ended', () => {
  const nextIndex = (playlist.indexOf(musicTrack.value) + 1) % playlist.length;
  setTrack(playlist[nextIndex]);
  startMusic();
});
audio.addEventListener('error', () => {
  if (audio.error) musicStatus.textContent = 'Không tải được bài này. Bạn có thể chọn bài khác.';
  syncMusic();
});
document.addEventListener('click', startOnFirstClick);
window.addEventListener('load', () => {
  if (autoplayPending) startMusic();
}, { once: true });

if (String(site.urgent || '').trim()) {
  $('#urgent-text').textContent = site.urgent;
  $('#urgent').hidden = false;
}
const announcements = Array.isArray(site.announcements) ? site.announcements : [];
$('#announcement-list').innerHTML = announcements.length ? announcements.map(item => `
  <article class="announcement">
    <h3>${escapeText(item.title || 'Cập nhật')}</h3>
    ${item.date ? `<time>${escapeText(item.date)}</time>` : ''}
    ${item.text ? `<p>${escapeText(item.text)}</p>` : ''}
    ${item.copy ? `<button type="button" class="button button-outline" data-copy="${escapeText(item.copy)}">Sao chép mã</button>` : ''}
  </article>`).join('') : '<p>Chưa có thông báo mới.</p>';

$('#announcement-list').addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    toast('Đã sao chép.');
  } catch {
    toast(button.dataset.copy);
  }
});
const socials = Array.isArray(site.socials) ? site.socials : [];
$('#social-list').innerHTML = socials.filter(item => safeUrl(item.url)).map(item => `
  <a class="text-link" href="${escapeText(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${escapeText(item.label || 'Cộng đồng')} <span>${icon('up-right')}</span></a>
`).join('');

const videos = Array.isArray(site.videos) ? site.videos.filter(video => safeUrl(video.url)) : [];
if (videos.length) {
  $('#video-list').innerHTML = videos.map(video => `
    <a class="guide-card" href="${escapeText(safeUrl(video.url))}" target="_blank" rel="noopener noreferrer">
      ${icon('play')}<span><strong>${escapeText(video.title || 'Video')}</strong>${video.desc ? `<small>${escapeText(video.desc)}</small>` : ''}</span><span>${icon('up-right')}</span>
    </a>`).join('');
  $('#videos').hidden = false;
}
