'use strict';

(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const animationAllowed = () => motion.matches && root.dataset.motion !== 'off';
  const sky = document.querySelector('.hero-sky');
  const hero = sky?.parentElement;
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
  }

  if (!hero) return;
  let pointerOffset = 0;
  let pendingFrame = 0;

  function moveSky() {
    if (!animationAllowed() || !skyVisible || pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      sky.style.setProperty('--sky-x', `${pointerOffset}px`);
      sky.style.setProperty('--sky-y', `${-Math.min(Math.max(scrollY, 0) * .09, 42)}px`);
    });
  }

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    pointerOffset = (event.clientX / innerWidth - .5) * 30;
    moveSky();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    pointerOffset = 0;
    moveSky();
  });
  window.addEventListener('scroll', moveSky, { passive: true });
  moveSky();
})();
