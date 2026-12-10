import { WORK_SLIDES } from '../data/work';
import { isMobile, isMobileTapAllowed, lerp, qsRequired, viewport } from '../core/dom';
import {
  bindArrowButtons,
  bindHorizontalSlider,
  createSlider,
  type HorizontalSlider,
} from '../core/slider';
import { bindSectionTypewriter } from '../core/textEffects';

const DESKTOP_X = [0, 0.286, 0.483, 0.66, 0.84];
const DESKTOP_SCALE = [1, 0.566, 0.43, 0.36, 0.3];
const MOBILE_X = [0, 0.6, 0.95, 1.25, 1.55];
const MOBILE_SCALE = [1, 0.62, 0.48, 0.38, 0.3];

function samplePiecewise(table: readonly number[], dist: number): number {
  const clamped = Math.min(dist, table.length - 1.001);
  const idx = Math.floor(clamped);
  return lerp(table[idx], table[idx + 1], clamped - idx);
}

export interface Chapter04Controller {
  slider: HorizontalSlider;
  resize(): void;
  render(): void;
  updateHover(pointerX: number, pointerY: number): void;
  checkTypewriter(): void;
}

export function initChapter04(onVisualChange: () => void): Chapter04Controller {
  const section = qsRequired<HTMLElement>('#c04');
  const stage = qsRequired<HTMLElement>('.stage', section);
  const headingBox = qsRequired<HTMLElement>('#h04');
  const strip = qsRequired<HTMLElement>('#strip');
  const prevBtn = qsRequired<HTMLButtonElement>('#ar4l');
  const nextBtn = qsRequired<HTMLButtonElement>('#ar4r');

  let cardHeight = 0;
  let lastPointerX = -1;
  let lastPointerY = -1;

  const cards = WORK_SLIDES.map((slide) => {
    const figure = document.createElement('figure');
    figure.className = 'card';
    figure.innerHTML = `<img src="assets/work/w${slide.id}.webp" alt="${slide.title}: ${slide.description}" loading="lazy"><div class="ov"></div><figcaption class="cap"><h3>${slide.title}</h3><p>${slide.description}</p></figcaption>`;
    const img = figure.querySelector('img');
    img?.addEventListener('dragstart', (e) => e.preventDefault());
    strip.appendChild(figure);
    return figure;
  });

  function updateHover(pointerX = lastPointerX, pointerY = lastPointerY): void {
    lastPointerX = pointerX;
    lastPointerY = pointerY;
    cards.forEach((card) => {
      let hovered = false;
      if (card.classList.contains('c') && lastPointerX >= 0) {
        const rect = card.getBoundingClientRect();
        hovered =
          lastPointerX >= rect.left &&
          lastPointerX <= rect.right &&
          lastPointerY >= rect.top &&
          lastPointerY <= rect.bottom;
      }
      card.classList.toggle('hov', hovered);
    });
  }

  function render(): void {
    const mobile = isMobile();
    const xs = mobile ? MOBILE_X : DESKTOP_X;
    const ss = mobile ? MOBILE_SCALE : DESKTOP_SCALE;
    const maxIdx = cards.length - 1;
    const k = slider.k;

    cards.forEach((card, idx) => {
      const delta = idx - k;
      const absDelta = Math.abs(delta);
      if (absDelta > 4) {
        card.style.visibility = 'hidden';
        return;
      }
      card.style.visibility = 'visible';
      const x = mobile
        ? delta * (cardHeight * 0.922 + 16)
        : Math.sign(delta) * samplePiecewise(xs, absDelta) * viewport.width;
      const scale = mobile ? 1 : samplePiecewise(ss, absDelta);
      card.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), -50%) scale(${scale.toFixed(4)})`;
      card.style.zIndex = String(10 - Math.round(absDelta));
      card.classList.toggle('c', idx === Math.round(k));
    });

    const activeIdx = Math.round(slider.target);
    prevBtn.disabled = activeIdx <= 0;
    nextBtn.disabled = activeIdx >= maxIdx;
    updateHover();
    onVisualChange();
  }

  const slider = createSlider(
    cards.length,
    () => {
      render();
      cards.forEach((card) => {
        if (!card.classList.contains('c')) card.classList.remove('tap');
      });
    },
    0.16,
  );

  bindHorizontalSlider({
    element: stage,
    slider,
    getUnitPx: () => (isMobile() ? cardHeight * 0.922 + 16 : viewport.width * 0.286),
    isEnabled: () => true,
    allowDesktopDrag: true,
    onDragStart: () => cards.forEach((card) => card.classList.remove('tap')),
  });

  bindArrowButtons(slider, prevBtn, nextBtn);

  strip.addEventListener('click', (e) => {
    if (!isMobileTapAllowed()) return;
    const card = (e.target as HTMLElement).closest('.card.c');
    if (card) card.classList.toggle('tap');
  });

  const typewriter = bindSectionTypewriter({
    el: headingBox.querySelector<HTMLElement>('p'),
    section,
    shouldStart: () => section.classList.contains('in'),
    delayMs: 900,
  });

  function resize(): void {
    const mobile = isMobile();
    cardHeight = Math.min(viewport.height * 0.46, viewport.width * 0.33);
    if (mobile) {
      const hh = headingBox.offsetHeight;
      const available = viewport.height - 159;
      cardHeight = Math.max(120, Math.min((viewport.width - 128) / 0.922, available - hh - 28));
      const top = 80 + Math.max(0, (available - hh - 28 - cardHeight) / 2);
      headingBox.style.top = `${top}px`;
      strip.style.setProperty('--cy', `${top + hh + 28 + cardHeight / 2}px`);
    } else {
      headingBox.style.top = '';
      const textBottom = headingBox.offsetTop + headingBox.offsetHeight;
      cardHeight = Math.max(
        180,
        Math.min(viewport.width * 0.37, viewport.height - textBottom - 161),
      );
      strip.style.setProperty('--cy', `${textBottom + 50 + cardHeight / 2}px`);
      section.style.setProperty('--ay', `${textBottom + 50 + cardHeight + 33}px`);
    }
    strip.style.setProperty('--H', `${cardHeight}px`);
    section.style.height = `${mobile ? viewport.height * 1.8 : viewport.height * 1.7}px`;
  }

  return {
    slider,
    resize,
    render,
    updateHover,
    checkTypewriter: typewriter.check,
  };
}
