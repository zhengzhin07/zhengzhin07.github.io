'use strict';

(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const animationAllowed = () => motion.matches && root.dataset.motion !== 'off';
  const sky = document.querySelector('.hero-sky');
  const hero = sky?.parentElement;
  const cover = hero?.querySelector('.hero-cover');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  let skyVisible = Boolean(sky);
  if ('IntersectionObserver' in window) {
    if (hero) {
      new IntersectionObserver(([entry]) => {
        skyVisible = entry.isIntersecting;
        sky.classList.toggle('is-sky-offscreen', !skyVisible);
        if (skyVisible) moveSky();
      }).observe(hero);
    }

    const targets = '[data-motion-reveal], .collection-card, .directory-item, .app-card, .detail-section';
    const pending = new Set();
    const revealed = new WeakSet();
    const observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !pending.has(target)) continue;
        const animate = animationAllowed() && !target.matches(':focus-within');
        reveal(target, animate, order);
        if (animate) order += 1;
      }
    }, { rootMargin: '0px 0px -52px' });

    function forget(target) {
      if (!pending.delete(target)) return;
      observer.unobserve(target);
      target.classList.remove('is-scroll-pending');
    }

    function reveal(target, animate = false, order = 0) {
      forget(target);
      revealed.add(target);
      if (!animate) return;
      target.style.setProperty('--scroll-reveal-delay', `${Math.min(order, 4) * 56}ms`);
      target.classList.add('is-scroll-revealing');
    }

    function watch(target) {
      if (revealed.has(target) || pending.has(target) || !animationAllowed()) return;
      if (target.matches(':focus-within')) {
        revealed.add(target);
        return;
      }
      pending.add(target);
      target.classList.add('is-scroll-pending');
      observer.observe(target);
    }

    function clearAnimation(target) {
      if (!target.classList.contains('is-scroll-revealing')) return;
      target.classList.remove('is-scroll-revealing');
      target.style.removeProperty('--scroll-reveal-delay');
    }

    for (const target of document.querySelectorAll(targets)) watch(target);
    if ('MutationObserver' in window) {
      function updateTargets(node, update) {
        if (!(node instanceof Element)) return;
        if (node.matches(targets)) update(node);
        else for (const target of node.querySelectorAll(targets)) update(target);
      }

      const updates = new MutationObserver(records => {
        for (const { removedNodes, addedNodes } of records) {
          for (const node of removedNodes) {
            if (node.isConnected) continue;
            updateTargets(node, target => {
              forget(target);
              clearAnimation(target);
            });
          }
          for (const node of addedNodes) {
            if (node.isConnected) updateTargets(node, watch);
          }
        }
      });
      for (const id of ['app-grid', 'collection-track', 'detail-view']) {
        const container = document.getElementById(id);
        if (container) updates.observe(container, { childList: true, subtree: id === 'app-grid' });
      }
    }

    const stopReveals = () => {
      if (animationAllowed()) return;
      for (const target of pending) reveal(target);
      document.querySelectorAll('.is-scroll-revealing').forEach(clearAnimation);
    };
    motion.addEventListener('change', stopReveals);
    document.addEventListener('zhengzhin-preferences', stopReveals);
    document.addEventListener('focusin', event => {
      const target = event.target.closest('.is-scroll-pending');
      if (target) reveal(target);
    });
    const onAnimationComplete = event => {
      if (event.animationName === 'scroll-reveal') clearAnimation(event.target);
    };
    document.addEventListener('animationend', onAnimationComplete);
    document.addEventListener('animationcancel', onAnimationComplete);
  }

  if (!hero) return;
  const nativeParallax = CSS.supports('animation-timeline', 'scroll(root block)') && CSS.supports('animation-range', '0px 467px');
  let pointerOffset = 0;
  let lightX = 78;
  let lightY = 42;
  let lightMoved = false;
  let skyY = 0;
  let pendingFrame = 0;

  function moveSky() {
    if (!animationAllowed() || !skyVisible || pendingFrame || (nativeParallax && !lightMoved)) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      if (!nativeParallax) {
        const nextY = -Math.min(Math.max(scrollY, 0) * .09, 42);
        if (nextY !== skyY) {
          skyY = nextY;
          sky.style.setProperty('--sky-y', `${skyY}px`);
        }
      }
      if (lightMoved) {
        lightMoved = false;
        sky.style.setProperty('--sky-x', `${pointerOffset}px`);
        hero.style.setProperty('--light-x', `${lightX}%`);
        hero.style.setProperty('--light-y', `${lightY}%`);
      }
    });
  }

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !pointer.matches || !animationAllowed()) return;
    const bounds = hero.getBoundingClientRect();
    pointerOffset = (event.clientX / innerWidth - .5) * 30;
    lightX = (event.clientX - bounds.left) * 100 / bounds.width;
    lightY = (event.clientY - bounds.top) * 100 / bounds.height;
    lightMoved = true;
    moveSky();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    pointerOffset = 0;
    lightX = 78;
    lightY = 42;
    lightMoved = true;
    moveSky();
  });
  if (cover) {
    let coverFrame = 0;
    let coverX = .5;
    let coverY = .5;
    cover.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !pointer.matches || !animationAllowed()) return;
      const bounds = cover.getBoundingClientRect();
      coverX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      coverY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      if (coverFrame) return;
      coverFrame = requestAnimationFrame(() => {
        coverFrame = 0;
        cover.style.setProperty('--cover-tilt-x', `${(.5 - coverY) * 7}deg`);
        cover.style.setProperty('--cover-tilt-y', `${(coverX - .5) * 9}deg`);
        cover.style.setProperty('--cover-light-x', `${coverX * 100}%`);
        cover.style.setProperty('--cover-light-y', `${coverY * 100}%`);
        cover.classList.add('is-pointed');
      });
    }, { passive: true });
    const resetCover = () => {
      cancelAnimationFrame(coverFrame);
      coverFrame = 0;
      cover.classList.remove('is-pointed');
    };
    cover.addEventListener('pointerleave', resetCover, { passive: true });
    pointer.addEventListener('change', resetCover);
    motion.addEventListener('change', resetCover);
    document.addEventListener('zhengzhin-preferences', () => { if (!animationAllowed()) resetCover(); });
  }
  if (!nativeParallax) window.addEventListener('scroll', moveSky, { passive: true });
  moveSky();
})();
