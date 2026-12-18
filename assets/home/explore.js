'use strict';

(() => {
  const section = document.querySelector('.explore');
  const track = document.getElementById('exploreTrack');
  const slides = [...track.children];
  const dots = [...document.querySelectorAll('#exploreDots button')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let introFinished = !document.getElementById('intro');

  function loadArtwork(container) {
    container.querySelectorAll('img[data-src]').forEach(image => {
      image.src = image.dataset.src;
      delete image.dataset.src;
    });
  }

  const ads = document.getElementById('quang-cao');
  let adsLoaded = false;
  function showAds() {
    if (!introFinished || adsLoaded || !ads.classList.contains('in-view')) return;
    adsLoaded = true;
    ads.querySelectorAll('[data-marquee]').forEach(row => {
      row.append(...[...row.children].map(item => item.cloneNode(true)));
      row.classList.add('is-looping');
    });
    loadArtwork(ads);
  }
  const adsViewport = new IntersectionObserver(([entry]) => {
    ads.classList.toggle('in-view', entry.isIntersecting);
    showAds();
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
  let artworkNear = false;

  function activate(index) {
    current = index;
    slides.forEach((slide, position) => slide.classList.toggle('is-current', position === index));
    loopStart.classList.toggle('is-current', index === 0);
    dots.forEach((dot, position) => dot.setAttribute('aria-pressed', String(position === index)));
    showExploreArtwork();
  }

  function schedule() {
    clearTimeout(timer);
    const active = document.activeElement;
    const keyboardFocus = section.contains(active) && active.matches(':focus-visible');
    if (!introFinished || !visible || document.hidden || reducedMotion.matches || keyboardFocus) return;
    timer = setTimeout(() => goTo(current + 1), 5200);
  }

  function goTo(index) {
    if (introFinished && artworkNear) loadArtwork(trackSlides[index]);
    track.scrollTo({
      left: trackSlides[index].offsetLeft - slides[0].offsetLeft,
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
    schedule();
  }

  activate(0);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .15;
    showExploreArtwork();
    schedule();
  }, { threshold: .15 });
  viewport.observe(track);
  const artworkViewport = new IntersectionObserver(([entry]) => {
    artworkNear = entry.isIntersecting;
    showExploreArtwork();
  }, { rootMargin: '230px 0px' });
  artworkViewport.observe(section);

  function showExploreArtwork() {
    if (!introFinished || !artworkNear) return;
    loadArtwork(slides[current]);
    if (visible && !connection?.saveData) loadArtwork(trackSlides[current + 1]);
  }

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
  const video = document.getElementById('characterVideo');
  const portraitMotion = document.getElementById('characterMotion');
  let portraitVisible = false;
  let manualMotion = false;
  let autoplayBlocked = false;
  let videoFailed = false;

  function updatePortrait() {
    if (videoFailed) return;
    const requiresTap = reducedMotion.matches || connection?.saveData || autoplayBlocked;
    const wantsMotion = !requiresTap || manualMotion;
    portraitMotion.hidden = !requiresTap;
    portraitMotion.textContent = manualMotion ? 'Dừng chuyển động' : 'Phát chuyển động';
    if (!introFinished || !portraitVisible || document.hidden || !wantsMotion) {
      if (!video.paused) video.pause();
      if (!wantsMotion) portrait.classList.remove('motion-visible');
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    if (video.paused) {
      video.play()?.catch(error => {
        if (error.name !== 'NotAllowedError') return;
        autoplayBlocked = true;
        manualMotion = false;
        portraitMotion.hidden = false;
        portraitMotion.textContent = 'Phát chuyển động';
      });
    }
  }

  video.addEventListener('playing', () => portrait.classList.add('motion-visible'));
  video.addEventListener('error', () => {
    videoFailed = true;
    portrait.classList.remove('motion-visible');
    portraitMotion.hidden = true;
  });
  const portraitViewport = new IntersectionObserver(([entry]) => {
    portraitVisible = entry.intersectionRatio >= .22;
    updatePortrait();
  }, { threshold: .22 });
  portraitViewport.observe(portrait);
  portraitMotion.addEventListener('click', () => {
    manualMotion = !manualMotion;
    updatePortrait();
  });
  document.addEventListener('visibilitychange', updatePortrait);
  reducedMotion.addEventListener('change', updatePortrait);
  connection?.addEventListener?.('change', updatePortrait);
  document.addEventListener('zz:intro-finished', () => {
    introFinished = true;
    showAds();
    showExploreArtwork();
    updatePortrait();
    schedule();
  }, { once: true });
})();
