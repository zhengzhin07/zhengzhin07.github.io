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
    const search = normalize([app.name, app.version, app.filename, app.description, app.category, categoryLabels[group], app.typeLabel].join(' '));
    return {
      ...app, id: String(app.id || `${app.name}-${app.version || 'app'}`), group, search,
      words: search.split(/[^a-z0-9]+/).filter(Boolean), time: Date.parse(app.date) || 0
    };
  });

const knownApps = new Map(apps.map(app => [app.id, app]));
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
  return `href="${escapeText(href)}" data-download-app="${escapeText(app.id)}" ${isLocal ? `download="${escapeText(app.filename)}"` : 'target="_blank" rel="noopener noreferrer"'}`;
}

function renderRecent() {
  const recentList = $('#recent-list');
  for (const app of newestFirst.slice(0, 3)) {
    const link = document.createElement('a');
    link.href = appUrl(app).href;
    link.dataset.appLink = app.id;
    link.className = 'recent-item';
    link.innerHTML = `
      <span class="recent-heading">${appImage(app, 42)}<span><strong>${escapeText(app.name)}</strong><small>${escapeText(app.typeLabel || categoryLabels[app.group])}</small></span></span>
      ${app.time ? `<time class="recent-date" datetime="${escapeText(app.date)}">${dateFormat.format(app.time)}</time>` : ''}
      ${icon('arrow')}
    `;
    recentList.append(link);
  }
}

const library = $('#library');
const libraryRecent = $('.library-recent');
const libraryHash = '#library';
const detailPage = $('#app-detail');
const detailView = $('#detail-view');
const detailBack = $('#detail-back');
const mediaDialog = $('#media-dialog');
const initialTitle = document.title;
const interactiveLibrary = Array.isArray(window.IPA_APPS);
const appGrid = $('#app-grid');
const catalogLabels = $('#catalog-labels');
const catalogViews = $('#catalog-views');
const viewKey = 'zhengzhin-catalog-view';
const searchInput = $('#search-input');
const versionInput = $('#version-filter-input');
const versionPanel = versionInput.closest('details');
const sortOrder = $('#sort-order');
const favorites = $('#favorites-toggle');
const viewedButton = $('#viewed-toggle');
const viewedKey = 'zhengzhin-recently-viewed';
const storedViews = safeStorage.get(viewedKey, []);
let viewed = Array.isArray(storedViews) ? storedViews.filter(id => apps.some(app => app.id === id)).slice(0, 12) : [];
const mobileDock = $('.mobile-dock');
const dockLinks = [...mobileDock.querySelectorAll('[data-dock]')];
const categoryButtons = [...document.querySelectorAll('[data-category]')];
const collectionTrack = $('#collection-track');
const activeCollectionTag = $('#active-collection');
const collectionInfo = [
  { id: 'recent', name: 'Cập nhật gần đây', icon: 'clock', apps: newestFirst.slice(0, 6) },
  { id: 'social', name: 'Mạng xã hội', icon: 'app', apps: newestFirst.filter(app => app.typeLabel === 'Mạng xã hội') },
  { id: 'customize', name: 'Tùy chỉnh iOS', icon: 'settings', apps: newestFirst.filter(app => app.typeLabel === 'Tùy chỉnh iOS') },
  { id: 'wallpapers', name: 'Hình nền', icon: 'file', category: 'wallpaper', apps: newestFirst.filter(app => app.group === 'wallpaper') }
].filter(collection => collection.apps.length);
for (const button of categoryButtons) {
  const category = button.dataset.category;
  button.querySelector('.category-count').textContent = category === 'all' ? apps.length : groupCounts.get(category) || 0;
}
const cards = new Map();
let activeCategory = 'all';
let activeCollection = null;
let selectedApp = null;
let catalogView = safeStorage.get(viewKey, 'grid') === 'list' ? 'list' : 'grid';
let savedOnly = false;
let viewedOnly = false;
let rendered = [];
let libraryReady = false;

function updateDock() {
  let section = location.hash === '#tien-ich' ? 'tools' : 'home';
  if (selectedApp) section = 'library';
  else if (!library.hidden) section = savedOnly ? 'saved' : 'library';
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

function updateViewed() {
  $('#viewed-count').textContent = viewed.length;
  viewedButton.setAttribute('aria-pressed', String(viewedOnly));
}

function updateSaveButton(button, app) {
  const isSaved = saved.has(app.id);
  const label = `${isSaved ? 'Bỏ lưu' : 'Lưu'} ${app.name}`;
  button.setAttribute('aria-pressed', String(isSaved));
  button.setAttribute('aria-label', label);
  button.title = label;
}

function toggleSaved(app) {
  const wasSaved = saved.has(app.id);
  if (wasSaved) saved.delete(app.id);
  else saved.add(app.id);
  safeStorage.set(favoritesKey, [...saved]);
  const cardButton = cards.get(app.id)?.querySelector('.app-save');
  if (cardButton) updateSaveButton(cardButton, app);
  updateFavorites();
  if (savedOnly) render();
  return wasSaved ? 'Đã bỏ lưu.' : 'Đã thêm vào mục Đã lưu.';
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
      <a class="text-link app-open" ${appLink(app)} aria-label="Chi tiết ${escapeText(app.name)}">Chi tiết ${icon('arrow')}</a>
      <div class="card-action-buttons">
        ${download ? `<a class="download-button" ${download} aria-label="Tải ${escapeText(app.name)}">${icon('arrow-down')} <span>Tải</span></a>` : ''}
        <button class="icon-button app-save" type="button">${icon('heart')}</button>
      </div>
    </div>`;
  const saveButton = card.querySelector('.app-save');
  updateSaveButton(saveButton, app);
  saveButton.addEventListener('click', () => {
    toast(toggleSaved(app));
    if (savedOnly) favorites.focus({ preventScroll: true });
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
  const version = normalize(versionInput.value).trim();
  const tokens = query.split(/\s+/);
  const ordered = viewedOnly && sortOrder.value === 'new'
    ? viewed.map(id => apps.find(app => app.id === id)).filter(Boolean)
    : sorts[sortOrder.value] || newestFirst;
  const filtered = ordered.filter(app =>
    (activeCategory === 'all' || app.group === activeCategory) &&
    (!activeCollection || activeCollection.apps.includes(app)) &&
    (!savedOnly || saved.has(app.id)) && (!viewedOnly || viewed.includes(app.id)) &&
    (!version || normalize(app.version).includes(version)) && matches(app, query, tokens));

  if (filtered.length !== rendered.length || filtered.some((app, index) => app !== rendered[index])) {
    const next = document.createDocumentFragment();
    for (const app of filtered) next.append(appCard(app));
    appGrid.replaceChildren(next);
    rendered = filtered;
  }

  $('#clear-search').hidden = !searchInput.value;
  $('#result-count').textContent = `${filtered.length} mục`;
  $('#reset-filters').hidden = !query && !version && !savedOnly && !viewedOnly && !activeCollection && activeCategory === 'all' && sortOrder.value === 'new';
  activeCollectionTag.hidden = !activeCollection;
  $('#active-collection-name').textContent = activeCollection?.name || '';
  for (const button of collectionTrack.querySelectorAll('[data-collection]')) {
    button.setAttribute('aria-pressed', String(button.dataset.collection === activeCollection?.id));
  }
  versionPanel.classList.toggle('has-version-filter', Boolean(version));
  const showGallery = activeCategory === 'wallpaper';
  const showGrid = catalogView === 'grid';
  catalogViews.hidden = showGallery;
  appGrid.classList.toggle('is-gallery', showGallery);
  appGrid.classList.toggle('is-tiled', showGrid && !showGallery);
  appGrid.hidden = filtered.length === 0;
  catalogLabels.hidden = showGallery || showGrid || filtered.length === 0;
  $('#empty-state').hidden = filtered.length > 0;
  if (filtered.length) return;
  $('#empty-title').textContent = savedOnly && !query ? 'Chưa có mục đã lưu phù hợp' : viewedOnly && !viewed.length ? 'Chưa xem mục nào' : 'Không tìm thấy kết quả';
  $('#empty-copy').textContent = savedOnly && !query
    ? 'Nhấn biểu tượng trái tim để lưu một mục trong thư viện.'
    : viewedOnly && !viewed.length ? 'Các mục đã mở chi tiết sẽ xuất hiện ở đây.' : 'Thử tên khác hoặc xóa bộ lọc để xem toàn bộ thư viện.';
}

function setCategory(category, collection = null) {
  activeCategory = category;
  activeCollection = collection;
  categoryButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
}

collectionTrack.innerHTML = collectionInfo.map(collection => `
  <button class="collection-card" type="button" data-collection="${collection.id}" aria-pressed="false">
    <span class="collection-symbol">${icon(collection.icon)}</span>
    <span class="collection-label"><strong>${collection.name}</strong><small>${collection.apps.length} mục</small></span>
    <span class="collection-art" aria-hidden="true">${collection.apps.slice(0, 2).map(app => appImage(app, 40, 'app-icon')).join('')}</span>
  </button>`).join('');
$('#store-collections').hidden = !collectionInfo.length;
collectionTrack.addEventListener('click', event => {
  const button = event.target.closest('[data-collection]');
  if (!button) return;
  const collection = collectionInfo.find(item => item.id === button.dataset.collection);
  searchInput.value = '';
  versionInput.value = '';
  savedOnly = false;
  viewedOnly = false;
  sortOrder.value = 'new';
  if (activeCollection === collection) setCategory('all');
  else setCategory(collection.category || 'all', collection);
  updateViewed();
  updateFavorites();
  render();
});
$('#clear-collection').addEventListener('click', () => {
  const trigger = collectionTrack.querySelector('[aria-pressed="true"]');
  setCategory('all');
  render();
  trigger?.focus();
});

for (const button of catalogViews.querySelectorAll('[data-catalog-view]')) {
  button.setAttribute('aria-pressed', String(button.dataset.catalogView === catalogView));
}
catalogViews.addEventListener('click', event => {
  const button = event.target.closest('[data-catalog-view]');
  if (!button || button.dataset.catalogView === catalogView) return;
  catalogViews.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  catalogView = button.dataset.catalogView;
  safeStorage.set(viewKey, catalogView);
  render();
});

searchInput.addEventListener('input', event => { if (!event.isComposing) render(); });
searchInput.addEventListener('compositionend', render);
versionInput.addEventListener('input', render);
versionPanel.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !versionPanel.open) return;
  versionPanel.open = false;
  versionPanel.querySelector('summary').focus();
});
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
  viewedOnly = false;
  updateViewed();
  updateFavorites();
  render();
});
viewedButton.addEventListener('click', () => {
  viewedOnly = !viewedOnly;
  savedOnly = false;
  updateViewed();
  updateFavorites();
  render();
});
$('#reset-filters').addEventListener('click', () => {
  searchInput.value = '';
  versionInput.value = '';
  sortOrder.value = 'new';
  savedOnly = false;
  viewedOnly = false;
  setCategory('all');
  updateViewed();
  updateFavorites();
  render();
  searchInput.focus();
});

function setLibraryOpen(open) {
  library.hidden = !open;
  updateDock();
  if (!open || libraryReady) return;
  libraryReady = true;
  updateViewed();
  updateFavorites();
  render();
}

function openLibrary(focusTarget = library) {
  const url = new URL(location.href);
  url.searchParams.delete('app');
  url.hash = libraryHash;
  try {
    if (url.href !== location.href) history.pushState(null, '', url);
  } catch { /* Some local file viewers disallow changes to the browser history. */ }
  setDetailPage(null);
  setLibraryOpen(true);
  focusTarget.focus({ preventScroll: true });
  focusTarget.scrollIntoView({ block: focusTarget === library ? 'start' : 'center' });
}

function appUrl(app, base = location.href) {
  const url = new URL(base);
  url.search = '';
  url.searchParams.set('app', app.id);
  url.hash = libraryHash;
  return url;
}

function appLink(app) {
  return `href="${escapeText(appUrl(app).href)}" data-app-link="${escapeText(app.id)}"`;
}

function syncLibraryLocation(state) {
  const previous = selectedApp;
  const app = (!location.hash || location.hash === libraryHash) && knownApps.get(new URLSearchParams(location.search).get('app'));
  setDetailPage(app || null);
  setLibraryOpen(interactiveLibrary && !app && location.hash === libraryHash);
  if (Number.isFinite(state?.zzScroll)) {
    const route = location.href;
    requestAnimationFrame(() => {
      if (location.href !== route) return;
      window.scrollTo({ top: state.zzScroll, behavior: 'instant' });
      const links = app ? detailView : library.hidden ? $('.hero') : library;
      const trigger = [...links.querySelectorAll('[data-app-link]')].find(link => link.dataset.appLink === previous?.id && link.getClientRects().length);
      const fallback = app ? $('#detail-title') : library.hidden ? $('.site-header .brand') : library;
      (trigger || fallback).focus({ preventScroll: true });
    });
  } else if (app && previous !== app) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#detail-title').focus({ preventScroll: true });
  } else if (previous && location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }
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
  const app = knownApps.get(event.target.closest('[data-app-link]')?.dataset.appLink);
  if (app) {
    event.preventDefault();
    openApp(app);
    return;
  }
  if (event.target.closest('#detail-back') && history.state?.zzAppNavigation) {
    event.preventDefault();
    history.back();
    return;
  }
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
    versionInput.value = '';
    savedOnly = link.hasAttribute('data-library-saved');
    viewedOnly = false;
    setCategory(link.dataset.libraryCategory || 'all');
    updateViewed();
    updateFavorites();
    render();
  }
  openLibrary();
});
window.addEventListener('popstate', event => syncLibraryLocation(event.state));
window.addEventListener('hashchange', () => syncLibraryLocation());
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

function openApp(app) {
  if (!app || app === selectedApp) return;
  try {
    history.replaceState({ ...history.state, zzScroll: window.scrollY }, '');
    history.pushState({ zzAppNavigation: true }, '', appUrl(app));
  } catch { /* Keep the detail view usable in local file viewers. */ }
  setDetailPage(app);
  setLibraryOpen(false);
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('#detail-title').focus({ preventScroll: true });
}

function setDetailPage(app) {
  if (app === selectedApp) return;
  selectedApp = app;
  detailPage.hidden = !app;
  document.body.classList.toggle('is-app-detail', Boolean(app));
  document.title = app ? `${app.name} · ZhengzhinDev` : initialTitle;
  updateDock();
  if (!app) {
    if (mediaDialog.open) mediaDialog.close();
    detailView.replaceChildren();
    return;
  }

  viewed = [app.id, ...viewed.filter(id => id !== app.id)].slice(0, 12);
  safeStorage.set(viewedKey, viewed);
  updateViewed();
  detailBack.querySelector('span').textContent = history.state?.zzAppNavigation ? 'Quay lại' : 'Về thư viện';
  const preview = app.group === 'wallpaper' && safeUrl(app.preview || app.icon);
  const mediaAlt = `Xem trước bộ hình nền ${app.name}`;
  const mediaControl = preview && typeof mediaDialog.showModal === 'function';
  const releases = app.releaseFamily ? newestFirst.filter(item => item.releaseFamily === app.releaseFamily) : [app];
  const related = newestFirst.filter(item => item.group === app.group && !releases.includes(item));
  const suggestions = [...related.filter(item => item.typeLabel === app.typeLabel), ...related.filter(item => item.typeLabel !== app.typeLabel)].slice(0, 4);
  const fields = [
    ['Phiên bản', app.version], ['Cập nhật', app.time ? dateFormat.format(app.time) : ''],
    ['Loại tệp', app.typeLabel || categoryLabels[app.group]], ['Nguồn', app.credit]
  ].filter(([, value]) => value);
  const download = downloadAttributes(app);
  const languagePack = safeUrl(app.languagePackUrl);
  const gameData = safeUrl(app.gameDataUrl);
  const previewImage = preview ? `<img class="detail-preview" src="${escapeText(preview)}" alt="${escapeText(mediaControl ? '' : mediaAlt)}">` : '';
  detailView.innerHTML = `
    <header class="detail-hero surface-panel">
      <div class="detail-identity">${appImage(app, 88, 'detail-icon')}
        <div><p class="detail-category">${escapeText(categoryLabels[app.group])}</p><h1 id="detail-title" tabindex="-1">${escapeText(app.name)}</h1></div>
      </div>
      <div class="detail-actions">
        ${download ? `<a class="button button-primary" ${download}>${languagePack || gameData ? 'Tải IPA' : 'Tải xuống'} ${icon('arrow-down')}</a>` : '<p>Liên kết tải chưa được cập nhật.</p>'}
        <button id="detail-save" class="button button-outline" type="button">${icon('heart')} <span></span></button>
        <button id="detail-copy" class="button button-outline" type="button">${icon('link')} Sao chép liên kết</button>
        ${typeof navigator.share === 'function' ? `<button id="detail-share" class="button button-outline" type="button">${icon('up-right')} Chia sẻ</button>` : ''}
      </div>
      <p class="small" id="detail-status" role="status"></p>
      <input id="detail-link" aria-label="Liên kết ứng dụng" readonly hidden>
      <dl class="detail-facts">${fields.map(([name, value]) => `<div><dt>${name}</dt><dd>${escapeText(value)}</dd></div>`).join('')}</dl>
    </header>
    <div class="detail-columns">
      <div class="detail-stack detail-overview">
        ${preview ? `<section class="detail-section surface-panel"><h2>Ảnh xem trước</h2>${mediaControl ? `<button type="button" class="detail-media" id="preview-image" aria-label="${escapeText(mediaAlt)}">${previewImage}<span>${icon('expand')} Phóng to</span></button>` : previewImage}</section>` : ''}
        ${app.description ? `<section class="detail-section surface-panel"><h2>Giới thiệu</h2><p>${escapeText(app.description)}</p></section>` : ''}
      </div>
      <aside class="detail-stack detail-files" aria-label="Tệp và phiên bản">
        ${download || app.filename || languagePack || gameData ? `<section class="detail-section surface-panel"><h2>Tệp tải xuống</h2>
          ${app.filename ? `<p class="detail-filename">${escapeText(app.filename)}</p>` : ''}
          ${download ? `<p class="small">${escapeText(downloadSource(app.url))}</p>` : ''}
          ${languagePack || gameData ? `<div class="detail-attachments">
            ${languagePack ? `<a class="button button-outline" href="${escapeText(languagePack)}" target="_blank" rel="noopener noreferrer">Tải tiếng Việt ${icon('arrow-down')}</a>` : ''}
            ${gameData ? `<a class="button button-outline" href="${escapeText(gameData)}" target="_blank" rel="noopener noreferrer">Tải data game ${icon('arrow-down')}</a>` : ''}
          </div>` : ''}</section>` : ''}
        ${releases.some(release => release.version || release.time) ? `<section class="detail-section surface-panel"><h2>Phiên bản trong kho</h2><ul class="detail-releases">${releases.map(release => {
          const content = `<span><strong>${escapeText(release.version || release.name)}</strong>${release.time ? `<time datetime="${escapeText(release.date)}">${dateFormat.format(release.time)}</time>` : ''}</span>`;
          return release === app ? `<li aria-current="true">${content}<small>Đang xem</small></li>` : `<li><a ${appLink(release)} aria-label="Mở phiên bản ${escapeText(release.version || release.name)}">${content}${icon('arrow')}</a></li>`;
        }).join('')}</ul></section>` : ''}
      </aside>
      ${suggestions.length ? `<section class="detail-section detail-recommendations surface-panel"><h2>Cùng danh mục</h2><ul class="detail-related">${suggestions.map(item => `<li><a ${appLink(item)}>${appImage(item, 43, 'app-icon')}<span><strong>${escapeText(item.name)}</strong><small>${escapeText(item.typeLabel || categoryLabels[item.group])}</small></span>${icon('arrow')}</a></li>`).join('')}</ul></section>` : ''}
    </div>`;

  const save = $('#detail-save');
  const status = $('#detail-status');
  const updateDetailSave = () => {
    updateSaveButton(save, app);
    save.querySelector('span').textContent = saved.has(app.id) ? 'Bỏ lưu' : 'Lưu';
  };
  updateDetailSave();
  save.addEventListener('click', () => {
    status.textContent = toggleSaved(app);
    updateDetailSave();
  });
  const publicLink = appUrl(app, $('link[rel="canonical"]').href).href;
  $('#detail-share')?.addEventListener('click', async () => {
    try { await navigator.share({ title: app.name, url: publicLink }); }
    catch (error) { if (error.name !== 'AbortError') status.textContent = 'Bạn có thể sao chép liên kết để chia sẻ.'; }
  });
  $('#detail-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(publicLink);
      status.textContent = 'Đã sao chép liên kết ứng dụng.';
    } catch {
      if (selectedApp !== app) return;
      const field = $('#detail-link');
      field.hidden = false;
      field.value = publicLink;
      field.focus();
      field.select();
    }
  });
  if (mediaControl) $('#preview-image').addEventListener('click', () => {
    const image = $('#media-image');
    $('#media-title').textContent = app.name;
    image.src = preview;
    image.alt = mediaAlt;
    mediaDialog.showModal();
  });
}

function downloadSource(value) {
  const url = new URL(safeUrl(value));
  if (url.origin === location.origin) return 'ZhengzhinDev';
  if (url.hostname === 'mega.nz') return 'MEGA';
  if (url.hostname.replace(/^www\./, '') === 'mediafire.com') return 'MediaFire';
  return url.hostname.replace(/^www\./, '');
}

function closeAtBackdrop(event) {
  const target = event.currentTarget;
  if (event.target !== target) return;
  const { left, top, right, bottom } = target.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) target.close();
}

mediaDialog.addEventListener('click', closeAtBackdrop);

const quickSearch = $('#quick-search');
const quickInput = $('#quick-search-input');
const quickResults = $('#quick-search-results');
const quickStatus = $('#quick-search-status');
const quickScopes = $('#quick-scopes');
const quickHistory = $('#quick-history');
const quickHistoryKey = 'zhengzhin-quick-queries';
const quickPages = [
  { name: 'Thư viện tải xuống', href: '#open-library', icon: 'grid', library: true },
  { name: 'Tiện ích iOS', href: '#tien-ich', icon: 'tool' },
  { name: 'Lấy UDID', href: $('#lay-udid').href, icon: 'crosshair', external: true },
  { name: 'Ký IPA', href: $('#ki-ipa').href, icon: 'check', external: true },
  { name: 'Thông báo và cộng đồng', href: '#hub', icon: 'telegram' },
  { name: 'Giới thiệu Zhengzhin', href: 'about.html', icon: 'home' },
  { name: 'Điều khoản sử dụng', href: '#terms', icon: 'file' }
];
let quickApps = [];
let quickScope = 'all';
const savedQueries = safeStorage.get(quickHistoryKey, []);
let recentQueries = Array.isArray(savedQueries) ? savedQueries.filter(value => typeof value === 'string' && value.trim()).slice(0, 5) : [];

function setQuickScope(scope) {
  quickScope = scope;
  for (const button of quickScopes.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.searchScope === scope));
  }
}

function rememberQuery(value) {
  const label = value.trim().slice(0, 80);
  if (!label) return;
  recentQueries = [label, ...recentQueries.filter(item => normalize(item) !== normalize(label))].slice(0, 5);
  safeStorage.set(quickHistoryKey, recentQueries);
}

function searchRank(app, query) {
  const name = normalize(app.name);
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  return app.search.includes(query) ? 3 : 4;
}

function renderQuickSearch() {
  const query = normalize(quickInput.value).trim();
  const tokens = query.split(/\s+/);
  const pages = quickScope === 'apps' ? [] : quickPages.filter(page => tokens.every(token => normalize(page.name).includes(token)));
  const matchingApps = quickScope === 'pages' ? [] : query
    ? newestFirst.filter(app => matches(app, query, tokens)).sort((a, b) => searchRank(a, query) - searchRank(b, query))
    : newestFirst.slice(0, quickScope === 'apps' ? 7 : 3);
  quickApps = matchingApps.slice(0, 7);
  quickHistory.hidden = Boolean(query) || !recentQueries.length;
  quickHistory.innerHTML = quickHistory.hidden ? '' : `<div><strong>Tìm gần đây</strong><button class="text-link small" type="button" data-clear-queries>Xóa</button></div>
    <ul>${recentQueries.map((label, index) => `<li><button type="button" data-recent-query="${index}">${icon('clock')}${escapeText(label)}</button></li>`).join('')}</ul>`;
  const pageLinks = pages.map(page => {
    const label = `${icon(page.icon)}<span>${page.name}<small>${page.external ? 'Tiện ích' : 'Trang'}</small></span>${icon(page.external ? 'up-right' : 'arrow')}`;
    return `<li><a href="${escapeText(page.href)}"${page.library ? ' data-library-category="all"' : ''}${page.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a></li>`;
  }).join('');
  const appLinks = quickApps.map((app, index) => `
    <li><button type="button" data-quick-app="${index}">${appImage(app, 34, 'quick-app-icon')}
      <span>${escapeText(app.name)}<small>${escapeText(categoryLabels[app.group])}</small></span>${icon('arrow')}</button></li>
  `).join('');
  const pageSection = pageLinks ? `<li class="quick-group" role="presentation">Trang và tiện ích</li>${pageLinks}` : '';
  const appSection = appLinks ? `<li class="quick-group" role="presentation">${query ? 'Kết quả trong kho' : 'Mới trong kho'}</li>${appLinks}` : '';
  const prioritizeApps = query && quickApps.length && (!pages.length || searchRank(quickApps[0], query) === 0);
  quickResults.innerHTML = (prioritizeApps ? appSection + pageSection : pageSection + appSection) +
    ((query && matchingApps.length > quickApps.length) || (!query && quickScope === 'apps' && newestFirst.length > quickApps.length) ? `
      <li><button type="button" data-quick-library>${icon('grid')}<span>Xem trong thư viện</span>${icon('arrow')}</button></li>` : '');
  quickResults.scrollTop = 0;
  quickStatus.textContent = pages.length || matchingApps.length ? '' : 'Không tìm thấy kết quả.';
}

function openQuickSearch() {
  if (quickSearch.open || document.querySelector('dialog:modal:not(#music-expanded)')) return;
  if (musicSheet.open) musicSheet.close();
  setPopover(menuButton, menuPanel, false);
  setPopover(musicButton, musicMenu, false);
  quickInput.value = '';
  setQuickScope('all');
  renderQuickSearch();
  quickSearch.showModal();
}

if (interactiveLibrary && typeof quickSearch.showModal === 'function') {
  for (const button of document.querySelectorAll('[data-quick-search]')) {
    button.hidden = false;
    button.addEventListener('click', openQuickSearch);
  }
}
quickInput.addEventListener('input', event => { if (!event.isComposing) renderQuickSearch(); });
quickInput.addEventListener('compositionend', renderQuickSearch);
quickScopes.addEventListener('click', event => {
  const button = event.target.closest('[data-search-scope]');
  if (!button) return;
  setQuickScope(button.dataset.searchScope);
  renderQuickSearch();
});
quickHistory.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-clear-queries')) {
    recentQueries = [];
    safeStorage.set(quickHistoryKey, recentQueries);
  } else {
    quickInput.value = recentQueries[Number(button.dataset.recentQuery)] || '';
  }
  quickInput.focus();
  renderQuickSearch();
});
$('#quick-search-close').addEventListener('click', () => quickSearch.close());
quickSearch.addEventListener('click', closeAtBackdrop);
quickResults.addEventListener('click', event => {
  const target = event.target.closest('a, button');
  if (!target || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  rememberQuery(quickInput.value);
  quickSearch.close();
  if (target.hasAttribute('data-quick-app')) openApp(quickApps[Number(target.dataset.quickApp)]);
  if (target.hasAttribute('data-quick-library')) {
    savedOnly = false;
    viewedOnly = false;
    versionInput.value = '';
    setCategory('all');
    searchInput.value = quickInput.value.trim();
    updateViewed();
    updateFavorites();
    openLibrary(searchInput);
    render();
  }
});
quickSearch.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    quickSearch.close();
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
  const options = [...quickResults.querySelectorAll('a, button')];
  if (!options.length) return;
  const index = options.indexOf(document.activeElement);
  if (event.key === 'Enter') {
    if (document.activeElement !== quickInput) return;
    event.preventDefault();
    options[0].click();
    return;
  }
  if (document.activeElement !== quickInput && index === -1) return;
  event.preventDefault();
  const next = index === -1 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
    : index + (event.key === 'ArrowDown' ? 1 : -1);
  (options[next] || quickInput).focus();
});

const menuButton = $('#menu-toggle');
const menuPanel = $('#menu-panel');
const musicButton = $('#music-choose');
const musicMenuEntry = $('#music-menu-entry');
const musicMenu = $('#music-menu');
const musicWidget = musicButton.closest('.music-widget');

function setPopover(button, panel, open) {
  if (panel.hidden === !open) return;
  button.setAttribute('aria-expanded', String(open));
  if (button === musicButton) musicMenuEntry.setAttribute('aria-expanded', String(open));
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
musicMenuEntry.hidden = false;
musicMenuEntry.addEventListener('click', event => {
  event.stopPropagation();
  musicButton.click();
  if (!musicMenu.hidden) $('#music-track').focus({ preventScroll: true });
});
$('#music-close').addEventListener('click', () => {
  setPopover(musicButton, musicMenu, false);
  (musicButton.offsetWidth ? musicButton : menuButton).focus();
});
document.addEventListener('click', event => {
  if (!musicWidget.contains(event.target)) setPopover(musicButton, musicMenu, false);
  if (!menuButton.contains(event.target) && !menuPanel.contains(event.target)) setPopover(menuButton, menuPanel, false);
});
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog:modal')) return;
  if (event.key === 'Escape') {
    if (!musicMenu.hidden) {
      setPopover(musicButton, musicMenu, false);
      (musicButton.offsetWidth ? musicButton : menuButton).focus();
    } else if (!menuPanel.hidden) {
      setPopover(menuButton, menuPanel, false);
      menuButton.focus();
    }
  }
  if (event.defaultPrevented || event.isComposing) return;
  if (interactiveLibrary && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (typeof quickSearch.showModal === 'function') openQuickSearch();
    else openLibrary(searchInput);
  }
});

const audio = $('#background-music');
const musicTrack = $('#music-track');
const musicFile = $('#music-file');
const playButton = $('#music-toggle');
const volume = $('#music-volume');
const musicStatus = $('#music-status');
const miniPlayer = $('.mini-player');
const miniPlay = $('#mini-play');
const miniTrack = $('#mini-track');
const miniProgress = $('#mini-progress');
const musicSheet = $('#music-expanded');
const sheetTrack = $('#music-sheet-track');
const sheetPlay = $('#music-sheet-play');
const sheetQueue = $('#music-sheet-queue');
const expandMusic = $('#mini-expand');
const openSheetFromMenu = $('#music-open-sheet');
let musicReturnFocus = expandMusic;
const position = $('#music-position');
const elapsed = $('#music-elapsed');
const duration = $('#music-duration');
sheetQueue.replaceChildren(...[...musicTrack.options].map(option => option.cloneNode(true)));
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
  if (!event.isTrusted || musicMenu.contains(event.target) || miniPlayer.contains(event.target) || musicSheet.contains(event.target)) return;
  finishAutoplay();
  if (audio.paused) startMusic();
}

function syncMusic() {
  const playing = !audio.paused && !audio.ended;
  playButton.textContent = playing ? 'Tạm dừng' : 'Phát nhạc';
  playButton.setAttribute('aria-pressed', String(playing));
  musicButton.querySelector('.music-label').textContent = playing ? 'Đang phát' : 'Nhạc nền';
  musicButton.setAttribute('aria-label', playing ? 'Mở trình phát, nhạc đang phát' : 'Mở trình phát nhạc');
  miniPlayer.classList.toggle('is-playing', playing);
  miniPlay.setAttribute('aria-label', playing ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền');
  miniTrack.textContent = musicTrack.selectedOptions[0].textContent;
  $('#mini-expand').title = miniTrack.textContent;
  sheetTrack.textContent = miniTrack.textContent;
  sheetPlay.textContent = playButton.textContent;
  sheetPlay.setAttribute('aria-pressed', String(playing));
  sheetQueue.value = musicTrack.value;
  if (navigator.mediaSession && typeof MediaMetadata === 'function') {
    if (navigator.mediaSession.metadata?.title !== sheetTrack.textContent) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: sheetTrack.textContent, album: 'ZhengzhinDev' });
    }
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }
}

function musicTime(value) {
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function syncProgress() {
  const total = Number.isFinite(audio.duration) ? audio.duration : 0;
  miniProgress.value = total > 0 ? audio.currentTime / total : 0;
  position.disabled = total <= 0;
  position.max = String(total);
  position.value = String(audio.currentTime);
  elapsed.textContent = musicTime(audio.currentTime);
  duration.textContent = musicTime(total);
  position.setAttribute('aria-valuetext', `${elapsed.textContent} trên ${duration.textContent}`);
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
function toggleMusic() {
  finishAutoplay();
  if (audio.paused) startMusic();
  else {
    ++playRequest;
    audio.pause();
    musicStatus.textContent = 'Đã tạm dừng.';
  }
}
playButton.addEventListener('click', toggleMusic);
miniPlay.addEventListener('click', toggleMusic);
sheetPlay.addEventListener('click', toggleMusic);
function toggleMusicSheet(returnFocus) {
  if (musicSheet.open) musicSheet.close();
  else if (typeof musicSheet.show === 'function') {
    musicReturnFocus = returnFocus;
    setPopover(musicButton, musicMenu, false);
    musicSheet.show();
    expandMusic.setAttribute('aria-expanded', 'true');
  }
}
expandMusic.addEventListener('click', () => toggleMusicSheet(expandMusic));
openSheetFromMenu.addEventListener('click', () => toggleMusicSheet(musicButton.offsetWidth ? musicButton : menuButton));
musicSheet.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  musicSheet.close();
  musicReturnFocus.focus({ preventScroll: true });
});
musicSheet.addEventListener('close', () => expandMusic.setAttribute('aria-expanded', 'false'));
document.addEventListener('pointerdown', event => {
  if (musicSheet.open && !musicSheet.contains(event.target) && !miniPlayer.contains(event.target)) musicSheet.close();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !musicSheet.open || document.querySelector('dialog:modal')) return;
  event.preventDefault();
  musicSheet.close();
  musicReturnFocus.focus({ preventScroll: true });
});
position.addEventListener('input', () => { audio.currentTime = Number(position.value); });
function chooseTrack(key) {
  const shouldPlay = autoplayPending || (!audio.paused && !audio.ended);
  finishAutoplay();
  setTrack(key);
  if (shouldPlay) startMusic();
  else musicStatus.textContent = 'Đã chọn bài. Nhấn Phát nhạc để nghe.';
}
musicTrack.addEventListener('change', () => chooseTrack(musicTrack.value));
sheetQueue.addEventListener('change', () => chooseTrack(sheetQueue.value));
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
  sheetQueue.replaceChildren(...[...musicTrack.options].map(track => track.cloneNode(true)));
  setTrack('local');
  musicFile.value = '';
  musicStatus.textContent = 'Đã mở tệp. Nhấn Phát nhạc để nghe.';
});
volume.addEventListener('input', () => { audio.volume = Number(volume.value) / 100; });
audio.addEventListener('play', syncMusic);
audio.addEventListener('pause', syncMusic);
function stepTrack(step) {
  finishAutoplay();
  const current = playlist.indexOf(musicTrack.value);
  const nextIndex = current < 0 ? (step === 1 ? 0 : playlist.length - 1) : (current + step + playlist.length) % playlist.length;
  setTrack(playlist[nextIndex]);
  startMusic();
}
const nextTrack = () => stepTrack(1);
const previousTrack = () => stepTrack(-1);
audio.addEventListener('ended', nextTrack);
$('#mini-next').addEventListener('click', nextTrack);
$('#music-sheet-next').addEventListener('click', nextTrack);
$('#music-previous').addEventListener('click', previousTrack);
if (navigator.mediaSession) {
  const handlers = {
    play: () => { if (audio.paused) toggleMusic(); },
    pause: () => { if (!audio.paused) toggleMusic(); },
    previoustrack: previousTrack,
    nexttrack: nextTrack,
    seekto: ({ seekTime }) => { if (Number.isFinite(audio.duration)) audio.currentTime = seekTime; }
  };
  for (const [action, handler] of Object.entries(handlers)) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Transport actions vary by browser. */ }
  }
}
for (const event of ['loadedmetadata', 'timeupdate', 'emptied']) audio.addEventListener(event, syncProgress);
audio.addEventListener('error', () => {
  if (audio.error) musicStatus.textContent = 'Không tải được bài này. Bạn có thể chọn bài khác.';
  syncMusic();
});
document.addEventListener('click', startOnFirstClick);
window.addEventListener('load', () => {
  if (autoplayPending) startMusic();
}, { once: true });
syncMusic();
miniPlayer.parentElement.hidden = false;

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

syncLibraryLocation();
if (!selectedApp && !library.hidden) openLibrary();

const activityPanel = $('#activity-panel');
const activityToggle = $('#activity-toggle');
const activityContent = $('#activity-content');
const clearDownloads = $('#clear-downloads');
const downloadHistoryKey = 'zhengzhin-download-links';
const activityDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
let activityView = 'viewed';
let downloadHistory = [];

function readDownloadHistory() {
  const stored = safeStorage.get(downloadHistoryKey, downloadHistory);
  return Array.isArray(stored) ? stored.filter(row => row && knownApps.has(row.id) && Number.isFinite(row.time) && row.time > 0 && row.time <= Date.now() + 86400000).slice(0, 15) : [];
}

function renderActivity() {
  const showingDownloads = activityView === 'downloads';
  const rows = showingDownloads ? downloadHistory : viewed.map(id => ({ id }));
  $('#activity-view-count').textContent = viewed.length;
  $('#activity-download-count').textContent = downloadHistory.length;
  clearDownloads.hidden = !showingDownloads || !rows.length;
  activityContent.innerHTML = rows.length ? `<ul class="activity-list">${rows.map(row => {
    const app = knownApps.get(row.id);
    const download = showingDownloads ? downloadAttributes(app) : '';
    return `<li>
      <button type="button" class="activity-item" data-activity-app="${escapeText(app.id)}">${appImage(app, 36)}<span><strong>${escapeText(app.name)}</strong><small>${row.time ? activityDate.format(row.time) : categoryLabels[app.group]}</small></span>${icon('arrow')}</button>
      ${download ? `<a class="icon-button activity-download" ${download} aria-label="Mở lại liên kết tải ${escapeText(app.name)}">${icon('arrow-down')}</a>` : ''}
    </li>`;
  }).join('')}</ul>` : `<div class="activity-empty">${icon(showingDownloads ? 'arrow-down' : 'clock')}<strong>${showingDownloads ? 'Chưa mở liên kết tải' : 'Chưa xem mục nào'}</strong><p>${showingDownloads ? 'Các liên kết tải đã mở trong kho sẽ xuất hiện ở đây.' : 'Mở chi tiết một mục trong thư viện để xem lại tại đây.'}</p></div>`;
}

function recordDownload(event) {
  if (event.defaultPrevented || ![0, 1].includes(event.button)) return;
  const id = event.target.closest('[data-download-app]')?.dataset.downloadApp;
  if (!knownApps.has(id)) return;
  const current = readDownloadHistory();
  downloadHistory = [{ id, time: Date.now() }, ...current.filter(row => row.id !== id)].slice(0, 15);
  safeStorage.set(downloadHistoryKey, downloadHistory);
  // Keep the activated link mounted until its default navigation has run.
  if (activityPanel.open) setTimeout(renderActivity, 0);
}

if (typeof activityPanel.showModal === 'function') {
  activityToggle.hidden = false;
  activityToggle.addEventListener('click', () => {
    setPopover(menuButton, menuPanel, false);
    setPopover(musicButton, musicMenu, false);
    if (musicSheet.open) musicSheet.close();
    downloadHistory = readDownloadHistory();
    renderActivity();
    activityPanel.showModal();
  });
  activityPanel.addEventListener('click', closeAtBackdrop);
  activityPanel.addEventListener('click', event => {
    const tab = event.target.closest('[data-activity]');
    const item = event.target.closest('[data-activity-app]');
    if (tab) {
      activityPanel.querySelector('[data-activity][aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      tab.setAttribute('aria-pressed', 'true');
      activityView = tab.dataset.activity;
      renderActivity();
    } else if (item) {
      activityPanel.close();
      openApp(knownApps.get(item.dataset.activityApp));
    }
  });
  clearDownloads.addEventListener('click', () => {
    downloadHistory = [];
    safeStorage.set(downloadHistoryKey, downloadHistory);
    activityPanel.querySelector('[data-activity="downloads"]').focus();
    renderActivity();
  });
  document.addEventListener('click', recordDownload);
  document.addEventListener('auxclick', recordDownload);
}
