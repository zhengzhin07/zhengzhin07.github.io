'use strict';

(() => {
  const root = document.documentElement;
  const storageKey = 'zhengzhin-preferences';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let preferences = {};
  try { preferences = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { /* Use defaults if storage is unavailable. */ }

  let theme = ['light', 'dark', 'system'].includes(preferences.theme) ? preferences.theme : 'light';
  let motionOff = preferences.motionOff === true;
  let dockGesture = preferences.dockGesture !== false;
  let dockHaptics = preferences.dockHaptics === true;
  let floatingPlayer = preferences.floatingPlayer !== false;
  let dockGlass = ['clear', 'balanced', 'solid'].includes(preferences.dockGlass) ? preferences.dockGlass : 'balanced';
  let dockHold = [220, 290, 460].includes(preferences.dockHold) ? preferences.dockHold : 290;

  function applyPreferences() {
    root.dataset.theme = theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme;
    root.dataset.motion = motionOff ? 'off' : 'system';
    root.dataset.dockGesture = dockGesture ? 'on' : 'off';
    root.dataset.dockHaptics = dockHaptics ? 'on' : 'off';
    root.dataset.floatingPlayer = floatingPlayer ? 'on' : 'off';
    root.dataset.dockGlass = dockGlass;
    root.dataset.dockHold = String(dockHold);
    if (motionOff) root.classList.remove('has-arrival');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', root.dataset.theme === 'dark' ? '#0b1527' : '#f6f9ff');
    document.dispatchEvent(new Event('zhengzhin-preferences'));
  }

  applyPreferences();
  systemTheme.addEventListener('change', applyPreferences);
  document.addEventListener('DOMContentLoaded', () => {
    applyPreferences();
    if (!globalThis.HTMLDialogElement?.prototype.showModal) return;
    const buttons = document.querySelectorAll('[data-preferences]');
    if (!buttons.length) return;

    const dialog = document.createElement('dialog');
    dialog.id = 'display-preferences';
    dialog.className = 'tool-dialog preferences-dialog';
    dialog.setAttribute('aria-labelledby', 'preferences-title');
    dialog.innerHTML = `
      <div class="dialog-top"><h2 id="preferences-title">Tùy chọn giao diện</h2><form method="dialog"><button class="icon-button" aria-label="Đóng tùy chọn">×</button></form></div>
      <label class="tool-field" for="theme-setting">Giao diện</label>
      <select id="theme-setting"><option value="light">Sáng</option><option value="dark">Tối</option><option value="system">Theo thiết bị</option></select>
      <label class="motion-setting"><input type="checkbox" id="motion-setting"> Giảm chuyển động trên website</label>
      <label class="motion-setting"><input type="checkbox" id="dock-gesture-setting"> Giữ và vuốt trên thanh điều hướng</label>
      <label class="motion-setting"><input type="checkbox" id="dock-haptics-setting"> Phản hồi rung trên thiết bị hỗ trợ</label>
      <label class="motion-setting"><input type="checkbox" id="floating-player-setting"> Hiện thanh nhạc nổi</label>
      <div class="dock-settings">
        <label class="tool-field" for="dock-glass-setting">Độ trong thanh nổi</label>
        <select id="dock-glass-setting"><option value="clear">Trong hơn</option><option value="balanced">Cân bằng</option><option value="solid">Đậm hơn</option></select>
        <label class="tool-field" for="dock-hold-setting">Thời gian giữ để chọn mục</label>
        <select id="dock-hold-setting"><option value="220">220 ms</option><option value="290">290 ms</option><option value="460">460 ms</option></select>
      </div>
    `;
    document.body.append(dialog);
    const themeSetting = dialog.querySelector('#theme-setting');
    const motionSetting = dialog.querySelector('#motion-setting');
    const gestureSetting = dialog.querySelector('#dock-gesture-setting');
    const hapticsSetting = dialog.querySelector('#dock-haptics-setting');
    const playerSetting = dialog.querySelector('#floating-player-setting');
    const glassSetting = dialog.querySelector('#dock-glass-setting');
    const holdSetting = dialog.querySelector('#dock-hold-setting');
    let opener;

    for (const button of buttons) {
      button.hidden = false;
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', dialog.id);
      button.addEventListener('click', () => {
        opener = button;
        themeSetting.value = theme;
        motionSetting.checked = motionOff;
        gestureSetting.checked = dockGesture;
        hapticsSetting.checked = dockHaptics;
        playerSetting.checked = floatingPlayer;
        glassSetting.value = dockGlass;
        holdSetting.value = String(dockHold);
        dialog.showModal();
      });
    }

    dialog.addEventListener('change', () => {
      theme = themeSetting.value;
      motionOff = motionSetting.checked;
      dockGesture = gestureSetting.checked;
      dockHaptics = hapticsSetting.checked;
      floatingPlayer = playerSetting.checked;
      dockGlass = glassSetting.value;
      dockHold = Number(holdSetting.value);
      try { localStorage.setItem(storageKey, JSON.stringify({ theme, motionOff, dockGesture, dockHaptics, floatingPlayer, dockGlass, dockHold })); } catch { /* Settings still work on this page. */ }
      applyPreferences();
    });
    dialog.addEventListener('close', () => {
      const target = opener?.closest('#menu-panel[hidden]') ? document.querySelector('#menu-toggle') : opener;
      target?.focus({ preventScroll: true });
    });
  });
})();
