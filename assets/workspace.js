'use strict';

(() => {
  if (!globalThis.HTMLDialogElement?.prototype.showModal) return;
  const buttons = document.querySelectorAll('[data-site-actions]');
  if (!buttons.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'tool-dialog site-actions';
  dialog.id = 'site-actions';
  dialog.setAttribute('aria-labelledby', 'site-actions-title');
  dialog.innerHTML = `
    <div class="dialog-top"><h2 id="site-actions-title">Chia sẻ và cài web</h2><form method="dialog"><button type="submit" class="icon-button" aria-label="Đóng chia sẻ và cài web">×</button></form></div>
    <label class="tool-field" for="site-share-link">Liên kết trang đang mở</label>
    <input id="site-share-link" type="url" readonly spellcheck="false">
    <div class="button-row site-share-actions"><button type="button" class="button button-primary" id="site-share-copy">Sao chép</button><button type="button" class="button button-outline" id="site-share-native" hidden>Chia sẻ</button></div>
    <p class="small site-share-status" role="status"></p>
    <div class="site-install-card">
      <img src="icons/zhengzhin-192.png" width="52" height="52" alt="">
      <div><h3>Thêm ZhengzhinDev vào màn hình chính</h3><p class="small" id="site-install-status"></p></div>
      <button type="button" class="button button-outline" id="site-install" hidden>Cài web</button>
    </div>`;
  document.body.append(dialog);

  const field = dialog.querySelector('#site-share-link');
  const copy = dialog.querySelector('#site-share-copy');
  const nativeShare = dialog.querySelector('#site-share-native');
  const shareStatus = dialog.querySelector('.site-share-status');
  const install = dialog.querySelector('#site-install');
  const installStatus = dialog.querySelector('#site-install-status');
  const standalone = matchMedia('(display-mode: standalone)');
  const appleTouch = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));
  const allowedSections = new Set(['#home', '#library', '#open-library', '#tien-ich', '#hub', '#terms', '#profile']);
  const dismissKey = 'zhengzhin-install-dismissed';
  let dismissed = false;
  try { dismissed = localStorage.getItem(dismissKey) === 'true'; } catch { /* The offer still closes in this tab. */ }
  let installPrompt = null;
  let installed = false;
  let returnFocus;

  const offer = document.createElement('aside');
  offer.className = 'site-install-offer';
  offer.hidden = true;
  offer.setAttribute('aria-label', 'Thêm ZhengzhinDev vào màn hình chính');
  offer.innerHTML = `<div class="shell install-offer-inner"><img src="icons/zhengzhin-192.png" width="32" height="32" alt=""><p>Thêm ZhengzhinDev vào màn hình chính</p><button type="button" class="button button-outline" data-install-offer>Cài web</button><button type="button" class="icon-button" data-install-dismiss aria-label="Ẩn lời mời cài web">×</button></div>`;
  document.querySelector('.site-header').after(offer);

  function publicPageLink() {
    const link = new URL(document.querySelector('link[rel="canonical"]').href);
    if (allowedSections.has(location.hash)) link.hash = location.hash;
    const app = new URLSearchParams(location.search).get('app');
    if (app && /^[a-z0-9-]{1,100}$/i.test(app) && !link.pathname.endsWith('/about.html') && (!link.hash || link.hash === '#library')) {
      link.searchParams.set('app', app);
      link.hash = '#library';
    }
    return link.href;
  }

  function syncInstall() {
    const isInstalled = installed || standalone.matches || navigator.standalone === true;
    offer.hidden = dismissed || isInstalled || (!installPrompt && !appleTouch);
    install.hidden = isInstalled || !installPrompt;
    if (isInstalled) installStatus.textContent = 'ZhengzhinDev đã được thêm trên thiết bị này.';
    else if (installPrompt) installStatus.textContent = 'Mở ZhengzhinDev từ biểu tượng trên thiết bị.';
    else if (appleTouch) installStatus.textContent = 'Trong Safari, mở Chia sẻ rồi chọn Thêm vào màn hình chính.';
    else installStatus.textContent = 'Mở menu trình duyệt và chọn cài trang web nếu trình duyệt hỗ trợ.';
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    syncInstall();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
    syncInstall();
  });
  standalone.addEventListener('change', syncInstall);
  install.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    install.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      installed = choice.outcome === 'accepted';
    } catch { /* The browser can withdraw its installation prompt. */ }
    install.disabled = false;
    syncInstall();
  });

  nativeShare.hidden = typeof navigator.share !== 'function';
  nativeShare.addEventListener('click', async () => {
    try { await navigator.share({ title: 'ZhengzhinDev', url: field.value }); }
    catch (error) { if (error.name !== 'AbortError') shareStatus.textContent = 'Bạn có thể sao chép liên kết để chia sẻ.'; }
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      shareStatus.textContent = 'Đã sao chép liên kết.';
    } catch {
      field.focus();
      field.select();
      shareStatus.textContent = 'Liên kết đã được chọn để bạn sao chép.';
    }
  });

  for (const button of [...buttons, offer.querySelector('[data-install-offer]')]) {
    button.hidden = false;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', () => {
      const fromActivity = button.closest('#activity-panel');
      returnFocus = fromActivity ? document.querySelector('#activity-toggle') : button;
      fromActivity?.close();
      document.querySelector('#music-expanded[open]')?.close();
      field.value = publicPageLink();
      shareStatus.textContent = '';
      syncInstall();
      dialog.showModal();
    });
  }
  offer.querySelector('[data-install-dismiss]').addEventListener('click', () => {
    dismissed = true;
    try { localStorage.setItem(dismissKey, 'true'); } catch { /* The offer still closes in this tab. */ }
    syncInstall();
    document.querySelector('.site-header .brand').focus({ preventScroll: true });
  });
  syncInstall();
  dialog.addEventListener('close', () => {
    let trigger = returnFocus;
    if (returnFocus?.closest('#menu-panel[hidden]')) trigger = document.querySelector('#menu-toggle');
    else if (returnFocus?.closest('.site-install-offer[hidden]')) trigger = document.querySelector('.site-header .brand');
    trigger?.focus({ preventScroll: true });
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(() => { /* The website works without offline caching. */ });
  }
})();
