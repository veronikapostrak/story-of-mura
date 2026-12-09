import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isMobile, prefersReducedMotion, qsa, qsRequired, viewport } from '../core/dom';

export interface Chapter13Controller {
  update(): void;
}

export function initChapter13(): Chapter13Controller {
  const section = qsRequired<HTMLElement>('#c13');
  const video = qsRequired<HTMLVideoElement>('#v13');
  const lines = qsa<HTMLElement>('.t13', section);

  let videoOn = false;
  let activeLine = -1;
  let cycleTimer = 0;

  // Mobile scroll-snap anchor points sized to #c13's real scrollable height (never overflowing into #c14)
  if (isMobile()) {
    document.documentElement.classList.add('snap13');
    [0.18, 0.5, 0.82].forEach((fraction) => {
      const anchor = document.createElement('div');
      anchor.className = 'snap13a';
      anchor.style.top = `calc((100% - 100svh) * ${fraction})`;
      section.appendChild(anchor);
    });
  }

  function renderLines(): void {
    lines.forEach((line, idx) => {
      line.classList.toggle('on', idx === activeLine);
      line.style.opacity = '';
      line.style.transform = 'translate(-50%, -50%)';
    });
  }

  function update(): void {
    const rect = section.getBoundingClientRect();
    const shouldPlay = rect.top < viewport.height * 0.5 && rect.bottom > viewport.height * 0.5;
    if (shouldPlay !== videoOn) {
      videoOn = shouldPlay;
      video.classList.toggle('on', shouldPlay);
      if (shouldPlay && !prefersReducedMotion) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    }

    const enterCycle = rect.top < viewport.height * 0.4 && rect.bottom > viewport.height * 0.3;
    const leaveCycle = rect.bottom <= 0 || rect.top >= viewport.height;
    if (enterCycle && !cycleTimer) {
      activeLine = 0;
      renderLines();
      cycleTimer = window.setInterval(() => {
        activeLine = (activeLine + 1) % lines.length;
        renderLines();
      }, 6000);
    } else if (leaveCycle && cycleTimer) {
      window.clearInterval(cycleTimer);
      cycleTimer = 0;
      activeLine = -1;
      renderLines();
    }
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
    onLeave: update,
    onLeaveBack: update,
  });

  return { update };
}
