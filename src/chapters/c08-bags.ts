import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isMobile, lerp, qsa, qsRequired, sectionProgress, segment, viewport } from '../core/dom';
import { bindSectionTypewriter } from '../core/textEffects';

const BAG_X = [0.08, 0.62, 0.3, 0.78, 0.14, 0.86, 0.5, 0.22];
const BAG_ROTATION = [-5, 4, -2, 6, 3, 2, -4, -6];

export interface Chapter08Controller {
  update(): void;
  resize(): void;
  checkTypewriter(): void;
}

export function initChapter08(): Chapter08Controller {
  const section = qsRequired<HTMLElement>('#c08');
  const heading = qsRequired<HTMLElement>('#h08');
  const textEl = qsRequired<HTMLElement>('#t08');
  const bags = qsa<HTMLImageElement>('.bg8', section);
  let bagHeights: number[] = bags.map(() => 0);

  function measureBags(): void {
    bagHeights = bags.map((bag) => bag.offsetHeight || viewport.height * 0.4);
  }

  function update(): void {
    const p = sectionProgress(section);
    bags.forEach((bag, idx) => {
      const t = segment(p, 0.04 + idx * 0.095, 0.04 + idx * 0.095 + 0.36);
      const h = bagHeights[idx] || viewport.height * 0.4;
      const y = lerp(viewport.height * 1.05, -h * 1.1, t);
      bag.style.transform = `translate(${BAG_X[idx] * viewport.width - h * 0.27}px, ${y}px) rotate(${BAG_ROTATION[idx]}deg)`;
      bag.style.opacity = t > 0 && t < 1 ? '1' : '0';
    });
  }

  function resize(): void {
    if (!isMobile()) {
      textEl.style.top = `${heading.offsetTop + heading.offsetHeight + 28}px`;
    } else {
      textEl.style.top = '';
    }
    measureBags();
  }

  const typewriter = bindSectionTypewriter({
    el: textEl,
    section,
    shouldStart: () => section.classList.contains('in'),
    delayMs: 900,
  });

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
  });

  return {
    update,
    resize,
    checkTypewriter: typewriter.check,
  };
}
