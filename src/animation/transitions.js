import { animate } from 'framer-motion/dom/mini';

const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const enabled = () => motion.matches && document.documentElement.dataset.motion !== 'off';
const running = new Set();
const easing = [.22, .74, .23, 1];

function reveal(elements, { distance = 13, duration = .4, stagger = .04 } = {}) {
  if (!enabled() || document.hidden) return;
  const targets = Array.from(elements).filter(element => element?.animate && !element.closest('[hidden]'));
  if (!targets.length) return;

  const playback = animate(targets, {
    opacity: [.28, 1],
    translate: [`0px ${distance}px`, '0px 0px']
  }, {
    duration,
    ease: easing,
    delay: index => index * stagger
  });
  running.add(playback);
  playback.then(() => running.delete(playback));
}

function finishTransitions() {
  for (const playback of running) playback.complete();
  running.clear();
}

document.addEventListener('zhengzhin-arrival-handoff', () => {
  reveal(document.querySelectorAll('.hero :is(h1, .hero-description, #library-actions, .hero-cover)'), {
    distance: 16,
    duration: .51,
    stagger: .042
  });
});
motion.addEventListener('change', () => { if (!enabled()) finishTransitions(); });
document.addEventListener('zhengzhin-preferences', () => { if (!enabled()) finishTransitions(); });
window.addEventListener('pagehide', finishTransitions);

const library = document.getElementById('library');
const detail = document.getElementById('detail-view');
if (library && detail && 'MutationObserver' in window) {
  function revealView() {
    const detailPage = detail.closest('.app-detail-page');
    if (!detailPage.hidden) {
      reveal(detail.querySelectorAll('.detail-hero, .detail-columns'));
    } else if (!library.hidden) {
      reveal(library.querySelectorAll('.catalog-heading'));
    }
  }

  const observer = new MutationObserver(revealView);
  observer.observe(library, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(detail, { childList: true });
  revealView();
}
