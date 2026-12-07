'use strict';

(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const animated = () => motion.matches && document.documentElement.dataset.motion !== 'off';
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[Đđ]/g, 'd').toLowerCase().trim();

  function setUpFeatured(section) {
    const track = section.querySelector('.feature-track');
    const controls = section.querySelector('.feature-controls');
    const pages = [...section.querySelectorAll('[data-feature-page]')];
    const pageNumber = section.querySelector('.feature-position');
    const play = section.querySelector('.feature-play');
    let index = 0;
    let paused = false;
    let visible = false;

    function showPage(next) {
      index = (next + pages.length) % pages.length;
      pages.forEach((button, number) => button.setAttribute('aria-current', number === index ? 'true' : 'false'));
      pageNumber.textContent = `${index + 1} / ${pages.length}`;
    }

    function move(next) {
      showPage(next);
      track.scrollTo({ left: index * track.clientWidth, behavior: animated() ? 'smooth' : 'instant' });
    }

    function setPaused(value) {
      paused = value;
      play.setAttribute('aria-label', value ? 'Bật chuyển tự động' : 'Tạm dừng chuyển tự động');
      play.setAttribute('aria-pressed', String(value));
      play.textContent = value ? '▶' : 'Ⅱ';
    }

    controls.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button === play) { setPaused(!paused); return; }
      setPaused(true);
      move(button.dataset.featurePage !== undefined ? Number(button.dataset.featurePage) : index + Number(button.dataset.featureStep));
    });
    track.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      setPaused(true);
      move(index + (event.key === 'ArrowRight' ? 1 : -1));
    });
    track.addEventListener('pointerdown', () => setPaused(true), { passive: true });
    track.addEventListener('scroll', () => {
      const current = Math.round(track.scrollLeft / track.clientWidth);
      if (current !== index) showPage(current);
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: .2 });
      view.observe(track);
      setInterval(() => {
        if (animated() && visible && !paused && !document.hidden && !section.matches(':hover, :focus-within')) move(index + 1);
      }, 6400);
    } else {
      play.hidden = true;
    }
    showPage(0);
    controls.hidden = false;
  }

  const directory = document.querySelector('[data-filter-group]');
  if (directory) {
    const search = directory.querySelector('[data-filter-search]');
    const count = directory.querySelector('[data-filter-count]');
    const empty = directory.querySelector('[data-filter-empty]');
    const items = [...directory.querySelectorAll('[data-filter-item]')].map(node => ({ node, text: normalize(node.textContent) }));
    function filterTools() {
      const tokens = normalize(search.value).split(/\s+/);
      let total = 0;
      for (const { node, text } of items) {
        node.hidden = !tokens.every(token => text.includes(token));
        if (!node.hidden) total++;
      }
      count.textContent = `${total} tiện ích`;
      empty.hidden = total !== 0;
    }
    search.addEventListener('input', event => { if (!event.isComposing) filterTools(); });
    search.addEventListener('compositionend', filterTools);
    directory.querySelector('.directory-top').hidden = false;
    count.hidden = false;
    filterTools();
  }

  const featured = document.querySelector('[data-featured]');
  if (featured) setUpFeatured(featured);

  const navigation = document.querySelector('.mobile-dock');
  if (navigation && 'PointerEvent' in window) {
    const root = document.documentElement;
    let touch;
    let ignoreClickUntil = 0;

    function placeIndicator() {
      const target = navigation.querySelector('[data-gesture-target]') || navigation.querySelector('[aria-current="location"], [aria-current="page"]');
      if (!target?.offsetWidth) return;
      navigation.style.setProperty('--dock-offset', `${target.offsetLeft}px`);
      navigation.style.setProperty('--dock-pill-width', `${target.offsetWidth}px`);
      navigation.classList.add('has-indicator');
    }

    placeIndicator();
    if ('ResizeObserver' in window) new ResizeObserver(placeIndicator).observe(navigation);
    new MutationObserver(placeIndicator).observe(navigation, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'data-gesture-target', 'hidden'] });

    function highlight(item) {
      if (touch.item === item) return;
      touch.item?.removeAttribute('data-gesture-target');
      touch.item = item;
      item?.setAttribute('data-gesture-target', '');
      if (item && root.dataset.dockHaptics === 'on') navigator.vibrate?.(10);
    }

    function reset() {
      if (!touch) return;
      clearTimeout(touch.timer);
      highlight(null);
      navigation.classList.remove('is-scrubbing');
      touch = null;
    }

    navigation.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.isPrimary || root.dataset.dockGesture !== 'on') return;
      const item = event.target.closest('a, button');
      if (!item) return;
      reset();
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY, item: null, active: false };
      touch.timer = setTimeout(() => {
        touch.active = true;
        navigation.setPointerCapture?.(touch.id);
        navigation.classList.add('is-scrubbing');
        highlight(item);
      }, Number(root.dataset.dockHold || 290));
    });
    navigation.addEventListener('pointermove', event => {
      if (touch?.id !== event.pointerId) return;
      if (!touch.active) {
        if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 11) reset();
        return;
      }
      const navRect = navigation.getBoundingClientRect();
      const item = event.clientY > navRect.top - 42 && event.clientY < navRect.bottom + 42
        ? [...navigation.children].find(button => {
          const rect = button.getBoundingClientRect();
          return rect.width > 0 && event.clientX >= rect.left && event.clientX <= rect.right;
        }) : null;
      highlight(item || null);
    });
    navigation.addEventListener('pointerup', event => {
      if (touch?.id !== event.pointerId) return;
      const item = touch.active ? touch.item : null;
      if (touch.active) ignoreClickUntil = performance.now() + 420;
      reset();
      item?.click();
    });
    navigation.addEventListener('pointercancel', reset);
    navigation.addEventListener('lostpointercapture', reset);
    navigation.addEventListener('contextmenu', event => {
      if (touch || (root.dataset.dockGesture === 'on' && event.pointerType === 'touch')) event.preventDefault();
    });
    navigation.addEventListener('click', event => {
      if (event.isTrusted && performance.now() < ignoreClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
        ignoreClickUntil = 0;
      }
    }, true);
  }
})();
