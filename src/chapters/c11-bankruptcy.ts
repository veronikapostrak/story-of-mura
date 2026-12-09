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
  resize(): void;
}

export function initChapter11(): Chapter11Controller {
  const section = qsRequired<HTMLElement>('#c11');
  const protestBox = qsRequired<HTMLElement>('#pr11');
  const darkOverlay = qsRequired<HTMLElement>('#dk11');
  const heading = qsRequired<HTMLElement>('#t11');

  let baseW = 0;
  let baseH = 0;
  let isFull = false;

  darkOverlay.style.transition = 'opacity 1.1s ease';
  heading.style.transform = 'translate(-50%, -50%)';

  function measureBox(): void {
    baseW = protestBox.offsetWidth || 0;
    baseH = protestBox.offsetHeight || 0;
  }

  function update(progress = sectionProgress(section)): void {
    const mobile = isMobile();
    const rect = section.getBoundingClientRect();
    const enterAlpha = easeOutCubic(clamp(1.15 - rect.top / viewport.height));
    const grow = easeInOutQuad(
      mobile ? segment(progress, 0.02, 0.42) : segment(progress, 0.04, 0.55),
    );
    if (!baseW || !baseH) measureBox();
    const w0 = baseW || 1;
    const h0 = baseH || 1;
    const targetScale = Math.max(viewport.width / w0, viewport.height / h0) * (mobile ? 1.4 : 1.24);

    protestBox.style.opacity = String(enterAlpha);
    protestBox.style.transform = `translate(-50%, calc(-50% + ${(1 - enterAlpha) * 30}px)) scale(${lerp(1, targetScale, grow)})`;
    protestBox.classList.toggle('sm', grow < 0.02);

    const nextFull = isFull ? grow >= 0.88 : grow >= 0.98;
    if (nextFull !== isFull) {
      isFull = nextFull;
      darkOverlay.style.opacity = isFull ? '1' : '0';
      heading.classList.toggle('on', isFull);
      heading.style.opacity = isFull ? '1' : '0';
    }
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: () => update(sectionProgress(section)),
  });

  return { update, resize: measureBox };
}
