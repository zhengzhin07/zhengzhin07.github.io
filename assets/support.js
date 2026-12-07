'use strict';

(() => {
  const copy = document.getElementById('copy-support-account');
  const account = document.getElementById('support-account');
  const status = document.getElementById('support-status');
  const qrLink = document.getElementById('open-support-qr');
  const dialog = document.getElementById('support-qr-dialog');

  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(account.textContent.trim());
      status.textContent = 'Đã sao chép số tài khoản.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(account);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = 'Số tài khoản đã được chọn để bạn sao chép.';
    }
  });

  if (typeof dialog.showModal !== 'function') return;
  qrLink.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!dialog.querySelector('img')) dialog.append(qrLink.querySelector('img').cloneNode());
    dialog.showModal();
  });
})();
