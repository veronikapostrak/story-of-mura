import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  isMobile,
  isMobileTapAllowed,
  prefersReducedMotion,
  qsa,
  qsRequired,
  viewport,
} from '../core/dom';

export interface Chapter12Controller {
  update(): void;
  resize(): void;
}

export function initChapter12(): Chapter12Controller {
  const section = qsRequired<HTMLElement>('#c12');
  const heading = qsRequired<HTMLElement>('#h12');
  const notes = qsa<HTMLElement>('.note', section);
  const initialY = notes.map((note) => note.style.getPropertyValue('--y'));

  let shownCount = 0;
  let revealTimer = 0;

  notes.forEach((note) => {
    note.addEventListener('click', () => {
      if (isMobileTapAllowed() && note.classList.contains('on')) {
        note.classList.toggle('tap');
      }
    });
  });

  function update(): void {
    const rect = section.getBoundingClientRect();
    const inView = rect.top < viewport.height * 0.35 && rect.bottom > viewport.height * 0.5;
    const outOfView = rect.bottom < 0 || rect.top > viewport.height;

    if (inView && !revealTimer && shownCount < notes.length) {
      const step = (): void => {
        notes[shownCount].classList.add('on');
        shownCount++;
        revealTimer = shownCount < notes.length ? window.setTimeout(step, 1200) : 0;
      };
      revealTimer = window.setTimeout(step, prefersReducedMotion ? 0 : 400);
    }

    if (outOfView) {
      window.clearTimeout(revealTimer);
      revealTimer = 0;
      shownCount = 0;
      notes.forEach((note) => note.classList.remove('on', 'tap'));
    }
  }

  function resize(): void {
    if (!isMobile()) {
      const headTop = heading.offsetTop - heading.offsetHeight / 2;
      const headBottom = headTop + heading.offsetHeight;
      const noteHeight = notes[0]?.offsetHeight || 0;
      if (notes[0]) notes[0].style.setProperty('--y', `${headTop - noteHeight * 0.6}px`);
      if (notes[1]) notes[1].style.setProperty('--y', `${headBottom - noteHeight * 0.4}px`);
    } else {
      notes.forEach((note, i) => note.style.setProperty('--y', initialY[i]));
    }
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
  });

  return { update, resize };
}
