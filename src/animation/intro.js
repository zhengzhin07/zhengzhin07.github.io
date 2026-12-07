import { gsap } from 'gsap';

export function playOpening(arrival, finish) {
  const root = document.documentElement;
  const stageLayers = arrival.querySelectorAll('.arrival-backdrop, .arrival-picture');
  const emblem = arrival.querySelector('.arrival-emblem');
  const orbit = arrival.querySelector('.arrival-orbit');
  const trace = arrival.querySelector('.arrival-trace');
  const solid = arrival.querySelector('.arrival-solid');
  const highlight = arrival.querySelector('.arrival-highlight');
  const wordmark = arrival.querySelector('.arrival-wordmark');
  const headerWordmark = document.querySelector('.masthead .brand > span');

  // Capture the two wordmarks once so the handoff has no layout reads per frame.
  let destination = { x: 0, y: -24, scale: .82 };
  const context = gsap.context(() => {
    const timeline = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish });

    timeline
      .fromTo(emblem, { scale: .78, opacity: .35 }, { scale: 1, opacity: 1, duration: .92 }, 0)
      .fromTo(orbit, { rotate: -38, scale: .91, opacity: 0 }, { rotate: 0, scale: 1, opacity: 1, duration: 1.34 }, .08)
      .fromTo(trace, { scale: .91, opacity: 0 }, { scale: 1, opacity: 1, duration: .69 }, .12)
      .to(solid, { opacity: 1, duration: .54 }, .68)
      .to(trace, { opacity: 0, duration: .42 }, .93)
      .fromTo(wordmark, { y: 13, opacity: 0 }, { y: 0, opacity: 1, duration: .72 }, 1.08)
      .fromTo(highlight, { xPercent: -115, opacity: 0 }, { xPercent: 115, opacity: .7, duration: 1.06, ease: 'sine.inOut' }, 1.92)
      .to(highlight, { opacity: 0, duration: .24 }, 2.86)
      .to(orbit, { rotate: 14, scale: 1.07, opacity: .65, duration: 1.31, ease: 'sine.inOut' }, 2.04)
      .add(() => root.classList.add('is-arrival-preparing'), 2.52)
      .add(() => {
        if (!headerWordmark) return;
        const from = wordmark.getBoundingClientRect();
        const to = headerWordmark.getBoundingClientRect();
        if (!from.width || !to.width) return;
        destination = {
          x: to.x + to.width / 2 - from.x - from.width / 2,
          y: to.y + to.height / 2 - from.y - from.height / 2,
          scale: to.width / from.width
        };
      }, 3.39)
      .set(stageLayers, { willChange: 'opacity' }, 3.42)
      .to(emblem, { scale: .86, opacity: 0, duration: .68, ease: 'power2.inOut' }, 3.44)
      .add(() => root.classList.add('is-arrival-fading'), 3.53)
      .to(wordmark, {
        x: () => destination.x,
        y: () => destination.y,
        scale: () => destination.scale,
        duration: 1.07,
        ease: 'power3.inOut'
      }, 3.57)
      .add(() => document.dispatchEvent(new Event('zhengzhin-arrival-handoff')), 3.86)
      .add(() => root.classList.add('is-arrival-landed'), 4.63)
      .to(wordmark, { opacity: 0, duration: .24, ease: 'sine.inOut' }, 4.63);
  }, arrival);

  return () => {
    context.revert();
    gsap.ticker.sleep();
  };
}
