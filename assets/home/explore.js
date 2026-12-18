'use strict';

(() => {
  const section = document.querySelector('.explore');
  const track = document.getElementById('exploreTrack');
  const slides = [...track.children];
  const dots = [...document.querySelectorAll('#exploreDots button')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ads = document.getElementById('quang-cao');
  ads.querySelectorAll('[data-marquee]').forEach(row => {
    row.append(...[...row.children].map(item => item.cloneNode(true)));
    row.classList.add('is-looping');
  });
  const adsViewport = new IntersectionObserver(([entry]) => {
    ads.classList.toggle('in-view', entry.isIntersecting);
  });
  adsViewport.observe(ads);

  const loopStart = slides[0].cloneNode(true);
  loopStart.removeAttribute('id');
  loopStart.setAttribute('aria-hidden', 'true');
  loopStart.inert = true;
  track.append(loopStart);
  const trackSlides = [...slides, loopStart];
  let current = 0;
  let timer;
  let scrollFrame = 0;
  let visible = false;

  function activate(index) {
    current = index;
    slides.forEach((slide, position) => slide.classList.toggle('is-current', position === index));
    loopStart.classList.toggle('is-current', index === 0);
    dots.forEach((dot, position) => dot.setAttribute('aria-pressed', String(position === index)));
  }

  function schedule() {
    clearTimeout(timer);
    const active = document.activeElement;
    const keyboardFocus = section.contains(active) && active.matches(':focus-visible');
    if (!visible || document.hidden || reducedMotion.matches || keyboardFocus) return;
    timer = setTimeout(() => goTo(current + 1), 5200);
  }

  function goTo(index) {
    track.scrollTo({
      left: trackSlides[index].offsetLeft - slides[0].offsetLeft,
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
    schedule();
  }

  activate(0);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .15;
    schedule();
  }, { threshold: .15 });
  viewport.observe(track);

  track.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const origin = slides[0].offsetLeft;
      let nearest = current;
      let distance = Infinity;
      trackSlides.forEach((slide, index) => {
        const offset = Math.abs(slide.offsetLeft - origin - track.scrollLeft);
        if (offset < distance) {
          nearest = index;
          distance = offset;
        }
      });
      const logicalIndex = nearest % slides.length;
      if (logicalIndex !== current) activate(logicalIndex);
      if (nearest === slides.length && distance < 2) track.scrollTo({ left: 0, behavior: 'instant' });
      schedule();
    });
  }, { passive: true });

  dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index)));
  track.addEventListener('keydown', event => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    goTo(current === 0 && direction < 0 ? slides.length - 1 : current + direction);
  });
  section.addEventListener('focusin', schedule);
  section.addEventListener('focusout', () => requestAnimationFrame(schedule));
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', schedule);

  const portrait = document.querySelector('.character');
  const portraitViewport = new IntersectionObserver(([entry]) => {
    portrait.classList.toggle('in-view', entry.intersectionRatio >= .22);
  }, { threshold: .22 });
  portraitViewport.observe(portrait);

  const portraitMotion = document.getElementById('characterMotion');
  portraitMotion.hidden = false;
  portraitMotion.addEventListener('click', () => {
    const playing = portrait.classList.toggle('motion-enabled');
    portraitMotion.textContent = playing ? 'Dừng chuyển động' : 'Phát chuyển động';
  });
})();
