import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  clamp,
  easeInOutQuad,
  easeOutCubic,
  isMobile,
  lerp,
  qsRequired,
  sectionProgress,
  segment,
  viewport,
} from '../core/dom';

export interface Chapter11Controller {
  update(progress?: number): void;
}

export function initChapter11(): Chapter11Controller {
  const section = qsRequired<HTMLElement>('#c11');
  const protestBox = qsRequired<HTMLElement>('#pr11');
  const darkOverlay = qsRequired<HTMLElement>('#dk11');
  const heading = qsRequired<HTMLElement>('#t11');

  function update(progress = sectionProgress(section)): void {
    const mobile = isMobile();
    const enterAlpha = easeOutCubic(
      clamp(1.15 - section.getBoundingClientRect().top / viewport.height),
    );
    const grow = easeInOutQuad(
      mobile ? segment(progress, 0.02, 0.42) : segment(progress, 0.04, 0.55),
    );
    const w0 = protestBox.offsetWidth || 1;
    const h0 = protestBox.offsetHeight || 1;
    const targetScale = Math.max(viewport.width / w0, viewport.height / h0) * (mobile ? 1.4 : 1.24);

    protestBox.style.opacity = String(enterAlpha);
    protestBox.style.transform = `translate(-50%, calc(-50% + ${(1 - enterAlpha) * 30}px)) scale(${lerp(1, targetScale, grow)})`;
    protestBox.classList.toggle('sm', grow < 0.02);

    const isFull = grow >= 0.99;
    darkOverlay.style.transition = 'opacity 1.1s ease';
    darkOverlay.style.opacity = isFull ? '1' : '0';
    heading.classList.toggle('on', isFull);
    heading.style.opacity = isFull ? '1' : '0';
    heading.style.transform = 'translate(-50%, -50%)';
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: () => update(sectionProgress(section)),
  });

  return { update };
}
