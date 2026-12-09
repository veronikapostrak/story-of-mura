import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { COATS } from '../data/coats';
import {
  clamp,
  easeInOutQuad,
  easeOutCubic,
  forceReflow,
  isMobile,
  lerp,
  prefersReducedMotion,
  qsa,
  qsRequired,
  sectionProgress,
  viewport,
} from '../core/dom';
import {
  bindArrowButtons,
  bindHorizontalSlider,
  createSlider,
  type HorizontalSlider,
} from '../core/slider';
import { bindSectionTypewriter } from '../core/textEffects';

export interface Chapter05Controller {
  slider: HorizontalSlider;
  update(progress?: number): void;
  hasDragged(): boolean;
  resetDragged(): void;
  checkTypewriter(): void;
}

export function initChapter05(deps: {
  onSectionStateChange: () => void;
  onVisualChange: () => void;
  onDragPointerDown: (x: number, y: number) => void;
}): Chapter05Controller {
  const section = qsRequired<HTMLElement>('#c05');
  const stage = qsRequired<HTMLElement>('.stage', section);
  const introText = qsRequired<HTMLElement>('#t05');
  const wrapEl = qsRequired<HTMLElement>('#wr5');
  const mannequin = qsRequired<HTMLElement>('#manq');
  const coats = qsa<HTMLImageElement>('.jk', section);
  const tagEl = qsRequired<HTMLElement>('#tag5');
  const tagNameEl = qsRequired<HTMLElement>('.nm', tagEl);
  const tagPriceEl = qsRequired<HTMLElement>('.pr b', tagEl);
  const tagEqEl = qsRequired<HTMLElement>('.eq b', tagEl);
  const tagSwingEl = qsRequired<HTMLElement>('.sw', tagEl);
  const prevBtn = qsRequired<HTMLButtonElement>('#ar5l');
  const nextBtn = qsRequired<HTMLButtonElement>('#ar5r');

  let currentTagIdx = -1;
  let tagTimer = 0;
  let mobileBlend = 0;
  let mobileTarget = 0;
  let mobileRaf = 0;
  let draggedCoat = false;

  coats.forEach((img) => img.addEventListener('dragstart', (e) => e.preventDefault()));
  wrapEl.addEventListener('transitionend', () => deps.onVisualChange());

  window.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as HTMLElement | null)?.closest('#wr5')) {
        draggedCoat = true;
        deps.onDragPointerDown(e.clientX, e.clientY);
      }
    },
    true,
  );

  function placeTag(): void {
    const mh = mannequin.offsetHeight;
    const width = tagEl.offsetWidth;
    const height = (width * 1200) / 868;
    const nx = mannequin.offsetLeft;
    const ny = mannequin.offsetTop + mh * 0.058;
    tagEl.style.left = `${nx - width * 0.994 + 15}px`;
    tagEl.style.top = `${ny - height * 0.003}px`;
  }

  function setTag(index: number): void {
    if (index === currentTagIdx) return;
    currentTagIdx = index;
    tagEl.classList.remove('on');
    window.clearTimeout(tagTimer);
    if (index < 0 || !COATS[index]) return;

    tagTimer = window.setTimeout(
      () => {
        const coat = COATS[index];
        tagNameEl.textContent = coat.name;
        tagPriceEl.textContent = coat.originalPrice;
        tagEqEl.textContent = coat.equivalent2026;
        placeTag();
        tagEl.classList.add('on');
        tagSwingEl.classList.remove('go');
        forceReflow(tagSwingEl);
        if (!prefersReducedMotion) tagSwingEl.classList.add('go');
      },
      prefersReducedMotion ? 0 : 250,
    );
  }

  function coatSpacingMobile(): number {
    return viewport.width / 2 + (coats[0]?.offsetWidth || 200) * 0.12;
  }

  function animateMobileBlend(target: number): void {
    mobileTarget = target;
    if (mobileRaf) return;
    let last = performance.now();
    const step = (now: number): void => {
      const dt = now - last;
      last = now;
      const delta = prefersReducedMotion ? 1 : dt / 850;
      mobileBlend =
        mobileTarget > mobileBlend
          ? Math.min(mobileTarget, mobileBlend + delta)
          : Math.max(mobileTarget, mobileBlend - delta);
      update(sectionProgress(section));
      mobileRaf = mobileBlend !== mobileTarget ? requestAnimationFrame(step) : 0;
    };
    mobileRaf = requestAnimationFrame(step);
  }

  let lastDesktopRenderKey = '';

  function updateDesktop(progress: number): void {
    const showCoats = section.classList.contains('coats') ? progress >= 0.2 : progress >= 0.3;
    const stateChanged = showCoats !== section.classList.contains('coats');
    if (stateChanged) {
      window.setTimeout(() => deps.onSectionStateChange(), 0);
      section.classList.toggle('coats', showCoats);
      introText.style.cssText = '';
      mannequin.style.cssText = '';
      if (showCoats) {
        slider.set(0);
        currentTagIdx = -1;
        window.setTimeout(() => deps.onVisualChange(), 450);
      }
    }

    const k = slider.k;
    const renderKey = `${showCoats ? 1 : 0}|${k.toFixed(4)}|${viewport.width}|${viewport.height}`;
    if (!stateChanged && renderKey === lastDesktopRenderKey) return;
    lastDesktopRenderKey = renderKey;

    const spacing = viewport.width * 0.218;
    const heightScale = viewport.height / 982;
    coats.forEach((el, idx) => {
      const d = idx - k;
      const { dx, dy, scale } = COATS[idx]?.desktopOffset ?? { dx: 0, dy: 0, scale: 1 };
      el.style.opacity = '';
      el.style.transform = `translateX(calc(-50% + ${(d * spacing + dx * heightScale).toFixed(1)}px)) translateY(${(dy * heightScale).toFixed(1)}px) scale(${scale})`;
    });

    const targetIdx = Math.round(slider.target);
    prevBtn.disabled = targetIdx <= 0;
    nextBtn.disabled = targetIdx >= coats.length - 1;

    const settled = Math.abs(k - Math.round(k)) < 0.04;
    setTag(showCoats && settled ? Math.round(k) : showCoats ? -2 : -1);
    deps.onVisualChange();
  }

  function update(progress = sectionProgress(section)): void {
    if (!isMobile()) {
      updateDesktop(progress);
      return;
    }

    const showCoats = section.classList.contains('m2')
      ? progress >= 0.22 || slider.isDragging
      : progress >= 0.34;

    if (showCoats !== section.classList.contains('m2')) {
      section.classList.toggle('m2', showCoats);
      section.classList.toggle('coats', showCoats);
      if (showCoats) {
        slider.set(0);
        introText.classList.add('typed');
      }
      currentTagIdx = -9;
      animateMobileBlend(showCoats ? 1 : 0);
    }

    const fadeOut = clamp(mobileBlend * 2.2);
    introText.style.opacity = String(1 - fadeOut);
    introText.style.transform = `translate(-50%, calc(-50% - ${fadeOut * 24}px))`;
    introText.style.pointerEvents = fadeOut > 0.5 ? 'none' : 'auto';

    const m = easeOutCubic(clamp((mobileBlend - 0.25) / 0.75));
    mannequin.style.opacity = String(m);
    mannequin.style.transform = `translateX(-50%) translateY(${(1 - m) * 40}vh)`;

    const k = lerp(-1, slider.k, easeInOutQuad(clamp((mobileBlend - 0.3) / 0.7)));
    const spacing = coatSpacingMobile();
    coats.forEach((el, idx) => {
      const d = idx - k;
      const { dx, dy, scale } = COATS[idx]?.mobileOffset ?? { dx: 0, dy: 0, scale: 1 };
      el.style.opacity = String(m);
      el.style.transform = `translateX(calc(-50% + ${(d * spacing + dx).toFixed(1)}px)) translateY(${dy}px) rotate(${(clamp(d, 0, 1) * 1.33).toFixed(2)}deg) scale(${scale})`;
    });

    const settled = mobileBlend >= 1 && Math.abs(slider.k - Math.round(slider.k)) < 0.04;
    setTag(showCoats && settled ? Math.round(slider.k) : showCoats ? -2 : -1);
  }

  const slider = createSlider(coats.length, () => update(sectionProgress(section)), 0.1);

  bindHorizontalSlider({
    element: stage,
    slider,
    getUnitPx: () =>
      isMobile() ? coatSpacingMobile() : Math.max(viewport.width * 0.2, viewport.height * 0.3),
    isEnabled: () =>
      isMobile()
        ? section.classList.contains('m2') && mobileBlend > 0.8
        : section.classList.contains('coats'),
    allowDesktopDrag: true,
  });

  bindArrowButtons(slider, prevBtn, nextBtn);

  const typewriter = bindSectionTypewriter({
    el: introText,
    section,
    shouldStart: () => section.getBoundingClientRect().top < viewport.height * 0.5,
    delayMs: 300,
    markTyped: false,
    onTick: (frac) => {
      if (!isMobile()) introText.style.opacity = '';
      if (frac >= 1) introText.classList.add('typed');
    },
    onReset: () => {
      introText.classList.remove('typed');
      introText.style.opacity = '';
    },
  });
  introText.style.opacity = '';

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => update(self.progress),
  });

  return {
    slider,
    update,
    hasDragged: () => draggedCoat,
    resetDragged: () => {
      draggedCoat = false;
    },
    checkTypewriter: typewriter.check,
  };
}
