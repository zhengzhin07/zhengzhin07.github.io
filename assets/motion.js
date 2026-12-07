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
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === hero) {
          skyVisible = entry.isIntersecting;
          sky.classList.toggle('is-sky-offscreen', !skyVisible);
        } else if (entry.isIntersecting) {
          if (animationAllowed() && !entry.target.matches(':focus-within')) entry.target.classList.add('is-revealing');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .06 });
    if (hero) observer.observe(hero);
    for (const section of document.querySelectorAll('[data-motion-reveal]')) observer.observe(section);

    const cardObserver = new IntersectionObserver(entries => {
      let order = 0;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        if (animationAllowed() && !target.matches(':focus-within')) {
          target.style.setProperty('--card-delay', `${Math.min(order, 5) * 45}ms`);
          target.classList.add('is-card-entering');
          order += 1;
        }
        cardObserver.unobserve(target);
      }
    }, { threshold: .08 });
    for (const card of document.querySelectorAll('.collection-card, .directory-item, .app-card')) {
      cardObserver.observe(card);
    }
    const appGrid = document.getElementById('app-grid');
    if (appGrid) {
      new MutationObserver(records => {
        for (const record of records) {
          for (const node of record.removedNodes) {
            if (node instanceof Element) cardObserver.unobserve(node);
          }
          for (const node of record.addedNodes) {
            if (node instanceof Element && node.matches('.app-card')) cardObserver.observe(node);
          }
        }
      }).observe(appGrid, { childList: true });
    }
  }

  if (!hero) return;
  let pointerOffset = 0;
  let lightX = 78;
  let lightY = 42;
  let pendingFrame = 0;

  function moveSky() {
    if (!animationAllowed() || !skyVisible || pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      sky.style.setProperty('--sky-x', `${pointerOffset}px`);
      sky.style.setProperty('--sky-y', `${-Math.min(Math.max(scrollY, 0) * .09, 42)}px`);
      hero.style.setProperty('--light-x', `${lightX}%`);
      hero.style.setProperty('--light-y', `${lightY}%`);
    });
  }

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !pointer.matches || !animationAllowed()) return;
    const bounds = hero.getBoundingClientRect();
    pointerOffset = (event.clientX / innerWidth - .5) * 30;
    lightX = (event.clientX - bounds.left) * 100 / bounds.width;
    lightY = (event.clientY - bounds.top) * 100 / bounds.height;
    moveSky();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    pointerOffset = 0;
    lightX = 78;
    lightY = 42;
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
  window.addEventListener('scroll', moveSky, { passive: true });
  moveSky();
})();
