import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  clamp,
  easeInOutQuad,
  easeOutCubic,
  isMobile,
  lerp,
  prefersReducedMotion,
  qsa,
  qsRequired,
  sectionProgress,
  segment,
  viewport,
} from '../core/dom';
import {
  bindArrowButtons,
  bindHorizontalSlider,
  createSlider,
  type HorizontalSlider,
} from '../core/slider';
import { bindSectionTypewriter } from '../core/textEffects';

export interface Chapter06Controller {
  slider: HorizontalSlider;
  resize(): void;
  update(progress?: number): void;
  checkTypewriter(): void;
}

function pageFaceStyle(img: string, side: 'full' | 'L' | 'R'): string {
  if (side === 'full') {
    return `background-image:url(assets/kat/${img}.webp);background-size:cover;background-position:center`;
  }
  return `background-image:url(assets/kat/${img}.webp);background-size:200% 100%;background-position:${side === 'L' ? '0' : '100%'} 0`;
}

export function initChapter06(): Chapter06Controller {
  const section = qsRequired<HTMLElement>('#c06');
  const stage = qsRequired<HTMLElement>('.stage', section);
  const cat = qsRequired<HTMLElement>('#cat');
  const book = qsRequired<HTMLElement>('#bk3');
  const catTxt = qsRequired<HTMLElement>('#catTxt');
  const heading = qsRequired<HTMLElement>('#h06');
  const leafHint = qsRequired<HTMLElement>('#lt6');
  const prevBtn = qsRequired<HTMLButtonElement>('#ar6l');
  const nextBtn = qsRequired<HTMLButtonElement>('#ar6r');

  const leaves: HTMLDivElement[] = [];
  for (let j = 0; j < 7; j++) {
    const frontStyle = j === 0 ? pageFaceStyle('k1', 'full') : pageFaceStyle(`k${j + 1}`, 'R');
    const backStyle = j === 6 ? pageFaceStyle('k8', 'full') : pageFaceStyle(`k${j + 2}`, 'L');
    const leaf = document.createElement('div');
    leaf.className = 'lf';
    leaf.innerHTML = `<div class="fc f" style="${frontStyle}"><i></i>${j === 0 ? '<b id="dim6"></b>' : ''}</div><div class="fc b" style="${backStyle}"><i></i></div>`;
    book.appendChild(leaf);
    leaves.push(leaf);
  }
  const dimOverlay = qsRequired<HTMLElement>('#dim6');

  let coverScaleMobile = 1;
  let peekTimer = 0;

  function triggerPeek(delayMs: number): void {
    window.clearTimeout(peekTimer);
    if (prefersReducedMotion) return;
    peekTimer = window.setTimeout(() => {
      if (slider.target === 0 && !slider.isDragging) {
        slider.go(0.16);
        peekTimer = window.setTimeout(() => {
          if (Math.abs(slider.target - 0.16) < 0.001 && !slider.isDragging) {
            slider.go(0);
          }
        }, 900);
      }
    }, delayMs);
  }

  const leafShades = leaves.map((leaf) => qsa<HTMLElement>('i', leaf));
  let lastBookKey = '';

  function renderLeaves(flips: number[]): void {
    leaves.forEach((leaf, j) => {
      const angle = flips[j] * -180;
      leaf.style.transform = `rotateY(${angle}deg)`;
      leaf.style.zIndex = String(flips[j] > 0.5 ? 100 + j : 100 - j);
      const shade = (Math.sin(flips[j] * Math.PI) * 0.9).toFixed(3);
      leafShades[j].forEach((el) => {
        el.style.opacity = shade;
      });
    });
  }

  function updateDesktop(progress: number): void {
    const isOpen = section.classList.contains('open6') ? progress >= 0.2 : progress >= 0.3;
    const stateChanged = isOpen !== section.classList.contains('open6');
    if (stateChanged) {
      section.classList.toggle('open6', isOpen);
      window.clearTimeout(peekTimer);
      slider.set(0);
      if (isOpen) triggerPeek(700);
    }

    const bookKey = `d|${slider.k.toFixed(4)}|${Math.round(slider.target)}`;
    if (!stateChanged && bookKey === lastBookKey) return;
    lastBookKey = bookKey;

    catTxt.style.opacity = '';
    catTxt.style.pointerEvents = '';
    dimOverlay.style.opacity = '0';

    const flips = leaves.map((_, j) => easeInOutQuad(clamp(slider.k - j)));
    const shiftX = lerp(-25, 0, flips[0]) + lerp(0, 25, flips[6]);
    book.style.transform = `translateX(${shiftX}%)`;
    book.style.opacity = '1';
    renderLeaves(flips);

    const active = Math.round(slider.target);
    prevBtn.disabled = active <= 0;
    nextBtn.disabled = active >= leaves.length;
  }

  function update(progress = sectionProgress(section)): void {
    if (!isMobile()) {
      updateDesktop(progress);
      return;
    }

    const isOpenMobile = section.classList.contains('m2') ? progress >= 0.26 : progress >= 0.4;
    const stateChanged = isOpenMobile !== section.classList.contains('m2');
    if (stateChanged) {
      section.classList.toggle('m2', isOpenMobile);
      slider.set(0);
      window.clearTimeout(peekTimer);
      if (isOpenMobile) triggerPeek(900);
    }

    const dim = segment(progress, 0.15, 0.21);
    catTxt.style.opacity = '';
    catTxt.style.pointerEvents = '';
    dimOverlay.style.opacity = String(dim * (1 - segment(progress, 0.29, 0.33)) * 0.67);

    const bookKey = `m|${slider.k.toFixed(4)}|${coverScaleMobile.toFixed(3)}`;
    if (!stateChanged && bookKey === lastBookKey) return;
    lastBookKey = bookKey;

    const flips = leaves.map((_, j) => easeInOutQuad(clamp(slider.k - j)));
    const shiftX = lerp(-25, 0, flips[0]) + lerp(0, 25, flips[6]);
    const scale = lerp(lerp(coverScaleMobile, 1, flips[0]), coverScaleMobile, flips[6]);
    book.style.transform = `scale(${scale.toFixed(4)}) translateX(${shiftX}%)`;
    book.style.opacity = String(easeOutCubic(1));
    renderLeaves(flips);
  }

  const slider = createSlider(leaves.length + 1, () => update(sectionProgress(section)), 0.07);

  bindHorizontalSlider({
    element: stage,
    slider,
    getUnitPx: () => (isMobile() ? viewport.width * 0.6 : viewport.width * 0.35),
    isEnabled: () =>
      isMobile() ? section.classList.contains('m2') : section.classList.contains('open6'),
    allowDesktopDrag: true,
  });

  bindArrowButtons(slider, prevBtn, nextBtn, () => window.clearTimeout(peekTimer));

  const typewriter = bindSectionTypewriter({
    el: catTxt.querySelector<HTMLElement>('p'),
    section,
    shouldStart: () => section.classList.contains('in'),
    delayMs: 900,
  });

  function resize(): void {
    leafHint.style.top = '';
    if (isMobile()) {
      const hH = heading.offsetHeight;
      const tH = catTxt.offsetHeight;
      const ch = (viewport.width - 48) / 1.297;
      coverScaleMobile = Math.max(1, Math.min(2, (viewport.height - 230) / ch));
      const groupHeight = hH + 14 + tH;
      const t0 = Math.max(80, (viewport.height - groupHeight) / 2 - 10);
      heading.style.top = `${t0}px`;
      catTxt.style.top = `${t0 + hH + 14}px`;
      const cy = viewport.height / 2 + 12;
      cat.style.top = `${cy - ch / 2}px`;
      leafHint.style.top = `${cy - (ch * coverScaleMobile) / 2 - 44}px`;
      cat.style.height = `${ch}px`;
      cat.style.width = `${ch * 1.297}px`;
      return;
    }

    heading.style.top = '';
    catTxt.style.top = '';
    const hH = heading.offsetHeight;
    const tH = catTxt.offsetHeight;
    const groupHeight = hH + 32 + tH;
    const t0 = Math.max(120, (viewport.height - groupHeight) / 2 - 20);
    section.style.setProperty('--ht', `${t0}px`);
    section.style.setProperty('--tt', `${t0 + hH + 32}px`);
    const ch = Math.max(240, Math.min(viewport.height * 0.7, (viewport.width * 0.62) / 1.297));
    cat.style.top = `${(viewport.height - ch) / 2}px`;
    cat.style.height = `${ch}px`;
    cat.style.width = `${ch * 1.297}px`;
    section.style.setProperty('--cw', `${ch * 1.297}px`);
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => update(self.progress),
  });

  return {
    slider,
    resize,
    update,
    checkTypewriter: typewriter.check,
  };
}
