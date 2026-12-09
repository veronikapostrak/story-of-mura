import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  clamp,
  easeOutCubic,
  isMobile,
  lerp,
  prefersReducedMotion,
  qsa,
  qsRequired,
  viewport,
} from '../core/dom';
import { bindSectionTypewriter } from '../core/textEffects';

const PIECE_DELTAS: Record<string, [number, number]> = {
  pc_slovenia: [-200, -115],
  pc_croatia: [-80, 0],
  pc_yugoslavia: [130, 50],
  pc_macedonia: [250, 150],
};

const MARQUEE_MS = 8000;
const FALL_MS = 1800;

export interface Chapter10Controller {
  update(): void;
  checkTypewriter(): void;
}

export function initChapter10(): Chapter10Controller {
  const section = qsRequired<HTMLElement>('#c10');
  const mapImages = qsa<SVGImageElement>('.yi', section);
  const mapImgsGroup = qsRequired<SVGGElement>('#yuImgs');
  const mapPieces = qsa<SVGPathElement>('.pc', section);
  const headline = qsRequired<HTMLElement>('#fell10');
  const label = qsRequired<SVGTextElement>('#yuLab');
  const outline = qsRequired<SVGPathElement>('#yuOut');
  const textEl = qsRequired<HTMLElement>('#t10');

  let slideIdx = 0;
  let slideTimer = 0;
  let animStart = 0;
  let rafId = 0;
  let finished = false;
  let cachedHeadlineWidth = 0;

  function stepSlideshow(): void {
    mapImages.forEach((el, i) => el.classList.toggle('on', i === slideIdx));
    slideIdx = (slideIdx + 1) % mapImages.length;
  }

  function setSlideshowRunning(on: boolean): void {
    if (on && !slideTimer) {
      stepSlideshow();
      if (!prefersReducedMotion) {
        slideTimer = window.setInterval(stepSlideshow, 1600);
      }
    } else if (!on && slideTimer) {
      window.clearInterval(slideTimer);
      slideTimer = 0;
    }
  }

  function resetVisuals(): void {
    const x0 = (window.innerWidth - viewport.width) / 2;
    headline.style.transform = `translateX(${isMobile() ? viewport.width : viewport.width + x0 + 40}px)`;
    mapPieces.forEach((el) => {
      el.style.opacity = '0';
      el.style.transform = '';
    });
    mapImgsGroup.style.opacity = '1';
    outline.style.opacity = '1';
    label.style.opacity = '1';
  }

  function stopAndReset(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    animStart = 0;
    finished = false;
    cachedHeadlineWidth = 0;
    setSlideshowRunning(false);
  }

  function tick(now: number): void {
    const mobile = isMobile();
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      stopAndReset();
      return;
    }

    if (!animStart) animStart = now;
    const elapsed = prefersReducedMotion ? MARQUEE_MS + 4200 : now - animStart;
    if (!cachedHeadlineWidth) cachedHeadlineWidth = headline.offsetWidth;
    const fw = cachedHeadlineWidth;
    const x0 = (window.innerWidth - viewport.width) / 2;
    const xa = mobile ? viewport.width - 24 : viewport.width + x0;
    const xb = mobile ? -fw - 48 : -fw - x0;
    const xc = mobile ? (viewport.width - fw) / 2 - 24 : (viewport.width - fw) / 2;

    const headlineX =
      elapsed < MARQUEE_MS
        ? lerp(xa, xb, elapsed / MARQUEE_MS)
        : lerp(xa, xc, easeOutCubic(clamp((elapsed - MARQUEE_MS) / 4200)));
    headline.style.transform = `translateX(${headlineX}px)`;

    const fall = elapsed < MARQUEE_MS ? 0 : easeOutCubic(clamp((elapsed - MARQUEE_MS) / FALL_MS));
    const imgOpacity = 1 - clamp(fall * 1.6);
    mapImgsGroup.style.opacity = String(imgOpacity);
    outline.style.opacity = String(imgOpacity);
    label.style.opacity = String(imgOpacity);
    setSlideshowRunning(imgOpacity > 0);

    const pieceAlpha = elapsed < MARQUEE_MS ? 0 : clamp((elapsed - MARQUEE_MS) / 250);
    const fillRgb = `rgb(${Math.round(lerp(126, 47, fall))},${Math.round(lerp(125, 46, fall))},${Math.round(lerp(125, 48, fall))})`;
    mapPieces.forEach((el) => {
      const [dx, dy] = PIECE_DELTAS[el.id] ?? [0, 0];
      el.style.opacity = String(pieceAlpha);
      el.style.transform = `translate(${dx * fall}px, ${dy * fall}px)`;
      el.style.fill = fillRgb;
    });

    if (elapsed >= MARQUEE_MS + 4200) {
      finished = true;
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function update(): void {
    const rect = section.getBoundingClientRect();
    textEl.classList.add('on');
    if (!rafId && !finished) {
      resetVisuals();
    }
    if (rect.top <= 2 && rect.bottom > viewport.height * 0.3 && !rafId && !finished) {
      rafId = requestAnimationFrame(tick);
    }
  }

  const typewriter = bindSectionTypewriter({
    el: textEl,
    section,
    shouldStart: () => section.getBoundingClientRect().top < viewport.height * 0.5,
    delayMs: 1200,
  });

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
    onLeave: stopAndReset,
    onLeaveBack: stopAndReset,
  });

  return {
    update,
    checkTypewriter: typewriter.check,
  };
}
