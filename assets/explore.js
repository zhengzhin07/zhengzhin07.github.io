'use strict';

(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const animated = () => motion.matches && document.documentElement.dataset.motion !== 'off';
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[Đđ]/g, 'd').toLowerCase().trim();

  function setUpFeatured(section) {
    const track = section.querySelector('.feature-track');
    const slides = [...track.querySelectorAll('.feature-slide')];
    const pagination = section.querySelector('.feature-pagination');
    const hover = matchMedia('(hover: hover)');
    let index = 0;
    let slideTarget = null;
    let visible = false;
    let rotationTimer;

    const dots = pagination && slides.length > 1 ? slides.map((slide, number) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-controls', track.id);
      dot.setAttribute('aria-label', `Trang ${number + 1}: ${slide.querySelector('h3').textContent}`);
      dot.addEventListener('click', () => {
        move(number);
        scheduleRotation();
      });
      return dot;
    }) : [];
    if (dots.length) {
      pagination.append(...dots);
      pagination.hidden = false;
      pagination.addEventListener('focusin', scheduleRotation);
      pagination.addEventListener('focusout', () => queueMicrotask(scheduleRotation));
    }

    function showPage(next) {
      index = next;
      slides.forEach((slide, number) => slide.classList.toggle('is-current', number === index));
      dots.forEach((dot, number) => dot.setAttribute('aria-current', String(number === index)));
    }

    function move(next) {
      const previous = index;
      showPage((next + slides.length) % slides.length);
      const target = index * track.clientWidth;
      const smooth = animated() && Math.abs(index - previous) === 1 && Math.abs(track.scrollLeft - target) > 1;
      slideTarget = smooth ? target : null;
      track.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'instant' });
    }

    function canRotate() {
      return visible && animated() && !document.hidden && !track.matches(':focus-within') &&
        !pagination?.querySelector(':focus-visible') && !(hover.matches && track.matches(':hover'));
    }

    function scheduleRotation() {
      window.clearTimeout(rotationTimer);
      if (!canRotate()) return;
      rotationTimer = window.setTimeout(() => {
        if (canRotate()) move(index + 1);
        scheduleRotation();
      }, 6400);
    }

    function syncSlide() {
      const width = track.clientWidth;
      if (!width) return;
      const current = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / width)));
      if (current !== index) showPage(current);
    }

    track.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(index + (event.key === 'ArrowRight' ? 1 : -1));
    });
    track.addEventListener('pointerdown', () => {
      slideTarget = null;
      window.clearTimeout(rotationTimer);
    }, { passive: true });
    track.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {
        slideTarget = null;
        scheduleRotation();
      }
    }, { passive: true });
    track.addEventListener('scroll', () => {
      scheduleRotation();
      if (slideTarget !== null && Math.abs(track.scrollLeft - slideTarget) > 1) return;
      slideTarget = null;
      syncSlide();
    }, { passive: true });
    track.addEventListener('scrollend', () => {
      slideTarget = null;
      syncSlide();
      scheduleRotation();
    });

    for (const event of ['pointerup', 'pointercancel', 'mouseenter', 'mouseleave', 'focusin', 'focusout']) {
      track.addEventListener(event, scheduleRotation);
    }
    document.addEventListener('visibilitychange', scheduleRotation);
    document.addEventListener('zhengzhin-preferences', scheduleRotation);
    motion.addEventListener('change', scheduleRotation);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= .25;
        scheduleRotation();
      }, { threshold: .25 }).observe(track);
    }
    showPage(0);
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
