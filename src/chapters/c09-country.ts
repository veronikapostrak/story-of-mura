import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PEOPLE } from '../data/people';
import {
  clamp,
  easeInOutQuad,
  formatCaptionNoBreak,
  isMobile,
  isMobileTapAllowed,
  isTouchDevice,
  lerp,
  qsRequired,
  sectionProgress,
  segment,
  viewport,
} from '../core/dom';
import { bindHorizontalSlider, createSlider, type HorizontalSlider } from '../core/slider';
import { bindSectionTypewriter } from '../core/textEffects';

export interface Chapter09Controller {
  slider: HorizontalSlider;
  update(progress?: number): void;
  resize(): void;
  hasDragged(): boolean;
  resetDragged(): void;
  checkTypewriter(): void;
}

export function initChapter09(deps: {
  onVisualChange: () => void;
  onDragPointerDown: (x: number, y: number) => void;
  getScrollY: () => number;
  scrollToImmediate: (y: number) => void;
}): Chapter09Controller {
  const section = qsRequired<HTMLElement>('#c09');
  const stage = qsRequired<HTMLElement>('.stage', section);
  const introText = qsRequired<HTMLElement>('#t09');
  const gallery = qsRequired<HTMLElement>('#ppl');
  const captionEl = qsRequired<HTMLElement>('#cap09');

  let hoveredIndex = -1;
  let captionIndex = -2;
  let captionTimer = 0;
  let mobileEntry = 0;
  let mobileEntryTarget = 0;
  let mobileEntryRaf = 0;
  let desktopTravelPx = 0;
  let draggedGallery = false;
  const cachedWidths: number[] = PEOPLE.map(() => 0);

  const images = PEOPLE.map((person, idx) => {
    const img = document.createElement('img');
    img.className = 'pp';
    img.src = `assets/ppl/${person.slug}.webp`;
    img.alt = person.caption;
    img.loading = 'lazy';
    img.style.setProperty('--tl', `${((idx * 37) % 7) - 3 || 2}deg`);
    img.style.height = `${person.heightVh * 100}vh`;
    img.style.setProperty('--ph', `${person.heightVh * 100}vh`);
    img.style.bottom = `${person.bottomVh * 100}vh`;

    img.addEventListener('load', () => {
      cachedWidths[idx] = img.offsetWidth;
      update(sectionProgress(section));
    });
    img.addEventListener('mouseenter', () => {
      if (isTouchDevice || isMobile()) return;
      hoveredIndex = idx;
      update(sectionProgress(section));
    });
    img.addEventListener('mouseleave', () => {
      if (hoveredIndex === idx) {
        hoveredIndex = -1;
        update(sectionProgress(section));
      }
    });
    img.addEventListener('click', () => {
      if (!isMobileTapAllowed()) return;
      images.forEach((other) => {
        if (other !== img) other.classList.remove('tap');
      });
      img.classList.toggle('tap');
    });

    gallery.appendChild(img);
    return img;
  });

  function setCaption(index: number): void {
    if (index === captionIndex) return;
    captionIndex = index;
    captionEl.style.opacity = '0';
    window.clearTimeout(captionTimer);
    if (index >= 0 && PEOPLE[index]) {
      captionTimer = window.setTimeout(() => {
        captionEl.textContent = formatCaptionNoBreak(PEOPLE[index].caption);
        captionEl.style.opacity = '1';
      }, 220);
    }
  }

  function animateMobileEntryTo(target: number): void {
    if (mobileEntryTarget === target && (mobileEntryRaf || mobileEntry === target)) return;
    mobileEntryTarget = target;
    if (mobileEntryRaf) return;
    let last = performance.now();
    const duration = target > mobileEntry ? 1900 : 750;
    const tick = (now: number): void => {
      const dt = Math.min(50, now - last);
      last = now;
      const step = dt / duration;
      mobileEntry =
        mobileEntryTarget > mobileEntry
          ? Math.min(mobileEntryTarget, mobileEntry + step)
          : Math.max(mobileEntryTarget, mobileEntry - step);
      update(sectionProgress(section));
      mobileEntryRaf = mobileEntry !== mobileEntryTarget ? requestAnimationFrame(tick) : 0;
    };
    mobileEntryRaf = requestAnimationFrame(tick);
  }

  function advanceMobileEntry(progress: number): void {
    if (progress < 0.2) {
      animateMobileEntryTo(0);
    } else if (progress >= 0.31) {
      animateMobileEntryTo(1);
    }
  }

  function measureWidths(): void {
    images.forEach((el, i) => {
      const w = el.offsetWidth;
      if (w > 0) cachedWidths[i] = w;
    });
  }

  function update(progress = sectionProgress(section)): void {
    const mobile = isMobile();
    if (
      mobile &&
      section.getBoundingClientRect().top > viewport.height &&
      (slider.k || slider.target) &&
      !slider.isDragging
    ) {
      slider.set(0);
      slider.settledAt = 0;
    }

    const count = images.length;
    const widths = images.map(
      (el, i) => cachedWidths[i] || el.offsetWidth || viewport.height * PEOPLE[i].heightVh * 0.6,
    );
    const centers: number[] = [];
    let accX = 0;
    for (let i = 0; i < count; i++) {
      if (i > 0) {
        accX +=
          widths[i - 1] / 2 +
          widths[i] / 2 -
          Math.min(widths[i - 1], widths[i]) * PEOPLE[i].overlap;
      }
      centers.push(accX);
    }

    const totalSpan = centers[count - 1];
    const t = segment(progress, mobile ? 0.28 : 0.08, 0.97);
    const startOffset = viewport.width + widths[0] / 2;
    const endOffset = viewport.width / 2 - totalSpan - viewport.width * 0.05;
    desktopTravelPx = startOffset - endOffset;

    let offsetX = lerp(startOffset, endOffset, t);

    if (mobile) {
      advanceMobileEntry(progress);
      const s = clamp(slider.k, 0, count - 1);
      const i0 = Math.min(count - 2, Math.floor(s));
      const focusCenter = lerp(centers[i0], centers[i0 + 1], s - i0);
      offsetX = lerp(startOffset, viewport.width / 2 - focusCenter, easeInOutQuad(mobileEntry));

      const q = segment(progress, 0.18, 0.34);
      introText.style.opacity = String(1 - q);
      introText.style.translate = `0 ${(-q * 36).toFixed(1)}px`;
      introText.style.pointerEvents = progress > 0.3 ? 'none' : 'auto';
    } else {
      introText.style.opacity = String(1 - segment(progress, 0.035, 0.075));
      introText.style.translate = '';
      introText.style.pointerEvents = progress > 0.07 ? 'none' : 'auto';
    }

    let closestIdx = -1;
    let minDist = 1e9;
    images.forEach((img, idx) => {
      const center = offsetX + centers[idx];
      img.style.transform = `translateX(${center - widths[idx] / 2}px)`;
      img.style.zIndex = String(!mobile && hoveredIndex === idx ? 200 : 10 + idx);
      const dist = Math.abs(center - viewport.width / 2);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });

    const wanted = mobile
      ? mobileEntry > 0.7
        ? Math.round(clamp(slider.k, 0, count - 1))
        : -1
      : minDist < viewport.width * 0.2
        ? closestIdx
        : -1;

    setCaption(!mobile && hoveredIndex >= 0 && wanted >= 0 ? hoveredIndex : wanted);
    deps.onVisualChange();
  }

  // Desktop horizontal pointer drag mapped to vertical scroll progress
  let dragState: { x: number; y0: number } | null = null;
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  stage.addEventListener('pointerdown', (e) => {
    if (isMobile() || isTouchDevice || e.button !== 0) return;
    const p = sectionProgress(section);
    if (p < 0.07 || p > 0.98) return;
    dragState = { x: e.clientX, y0: deps.getScrollY() };
    draggedGallery = true;
    section.classList.add('drag9');
    deps.onDragPointerDown(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const travel = desktopTravelPx || viewport.width * 3;
    const scale = ((section.offsetHeight - viewport.height) * 0.69) / travel;
    deps.scrollToImmediate(dragState.y0 - (e.clientX - dragState.x) * scale);
  });

  window.addEventListener('pointerup', () => {
    if (dragState) {
      dragState = null;
      section.classList.remove('drag9');
    }
  });

  const slider = createSlider(images.length, () => update(sectionProgress(section)), 0.08);
  bindHorizontalSlider({
    element: stage,
    slider,
    getUnitPx: () => viewport.width * 0.6,
    isEnabled: () => mobileEntry >= 1,
    allowDesktopDrag: false,
  });

  const typewriter = bindSectionTypewriter({
    el: introText,
    section,
    shouldStart: () => section.getBoundingClientRect().top < viewport.height * 0.4,
    delayMs: 300,
  });

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: () => update(sectionProgress(section)),
  });

  return {
    slider,
    update,
    resize: measureWidths,
    hasDragged: () => draggedGallery,
    resetDragged: () => {
      draggedGallery = false;
    },
    checkTypewriter: typewriter.check,
  };
}
