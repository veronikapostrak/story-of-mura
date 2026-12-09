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
  hasDragged(): boolean;
  resetDragged(): void;
  checkTypewriter(): void;
}

export function initChapter09(deps: {
  onVisualChange: () => void;
  onDragPointerDown: (x: number, y: number) => void;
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
  let mobileEntryRaf = 0;
  let desktopTravelPx = 0;
  let draggedGallery = false;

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

  function advanceMobileEntry(progress: number): void {
    if (progress < 0.2) {
      if (mobileEntryRaf) {
        cancelAnimationFrame(mobileEntryRaf);
        mobileEntryRaf = 0;
      }
      mobileEntry = 0;
      return;
    }
    if (progress >= 0.31 && mobileEntry < 1 && !mobileEntryRaf) {
      const startTime = performance.now() - mobileEntry * 1900;
      const tick = (): void => {
        mobileEntry = clamp((performance.now() - startTime) / 1900);
        update(sectionProgress(section));
        mobileEntryRaf = mobileEntry < 1 ? requestAnimationFrame(tick) : 0;
      };
      mobileEntryRaf = requestAnimationFrame(tick);
    }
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
      (el, i) => el.offsetWidth || viewport.height * PEOPLE[i].heightVh * 0.6,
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
    dragState = { x: e.clientX, y0: window.scrollY };
    draggedGallery = true;
    section.classList.add('drag9');
    deps.onDragPointerDown(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const travel = desktopTravelPx || viewport.width * 3;
    const scale = ((section.offsetHeight - viewport.height) * 0.69) / travel;
    window.scrollTo(0, dragState.y0 - (e.clientX - dragState.x) * scale);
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
    hasDragged: () => draggedGallery,
    resetDragged: () => {
      draggedGallery = false;
    },
    checkTypewriter: typewriter.check,
  };
}
