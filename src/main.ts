import './styles/index.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { createAudioController } from './core/audio';
import { createCursorController } from './core/cursor';
import {
  formatCaptionNoBreak,
  isMobile,
  isTouchDevice,
  qsa,
  qsRequired,
  sectionProgress,
  viewport,
} from './core/dom';
import { createEdgeFades } from './core/edgeFades';
import { createNavigation } from './core/navigation';
import { initOrientationGuard } from './core/orientation';
import { createSmoothScroll } from './core/smoothScroll';
import {
  createUnderlineDrawer,
  glueUnderlinePunctuation,
  initWordWave,
  prepareUnderlineWordDelays,
  wrapWaveWords,
} from './core/textEffects';

import { initChapter01 } from './chapters/c01-river';
import { initChapter02 } from './chapters/c02-workshops';
import { initChapter03 } from './chapters/c03-workers';
import { initChapter04 } from './chapters/c04-work';
import { initChapter05 } from './chapters/c05-wardrobe';
import { initChapter06 } from './chapters/c06-catalogue';
import { initChapter07 } from './chapters/c07-advertisements';
import { initChapter08 } from './chapters/c08-bags';
import { initChapter09 } from './chapters/c09-country';
import { initChapter10 } from './chapters/c10-market-lost';
import { initChapter11 } from './chapters/c11-bankruptcy';
import { initChapter12 } from './chapters/c12-voices';
import { initChapter13 } from './chapters/c13-remains';
import { initChapter14 } from './chapters/c14-archive';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// Reset scroll position on entry & back/forward cache restore
// (Do not use beforeunload: desktop browsers fire it on mailto: links and would jump back to top)
try {
  history.scrollRestoration = 'manual';
} catch {
  // Ignore
}
window.scrollTo(0, 0);
window.addEventListener('load', () => {
  window.scrollTo(0, 0);
  requestAnimationFrame(() => window.scrollTo(0, 0));
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) window.location.reload();
});

document.body.classList.add('wave');

// 1. Text preparation (must run before chapter typewriters wrap characters)
glueUnderlinePunctuation();
wrapWaveWords();
prepareUnderlineWordDelays();

qsa<HTMLElement>('.capb').forEach((el) => {
  if (el.textContent?.trim()) {
    el.textContent = formatCaptionNoBreak(el.textContent);
  }
});

const waveState = initWordWave();
const underlineDrawer = createUnderlineDrawer();
const edgeFades = createEdgeFades();

// 2. Chapters & core controllers
const c01 = initChapter01();

// Navigation, audio, cursor, and smoothScroll reference each other cleanly
let audio!: ReturnType<typeof createAudioController>;
let c07!: ReturnType<typeof initChapter07>;
let cursor!: ReturnType<typeof createCursorController>;
let scrollFrameHandler: () => void = () => {};

const smoothScroll = createSmoothScroll(() => scrollFrameHandler());
smoothScroll.setLock('loader', true);

const navigation = createNavigation({
  isIntroActive: () => c01.isIntroActive(),
  onAfterJump: () => updateAll(),
  onLeaveChapter07: () => c07?.leaveSection(),
  getAudio: () => audio,
  scrollToImmediate: (y) => smoothScroll.scrollToImmediate(y),
  setScrollLock: (reason, locked) => smoothScroll.setLock(reason, locked),
});

audio = createAudioController(
  () => navigation.getCurrentSection().id,
  () => c07?.isUserPaused() ?? false,
);
initOrientationGuard(audio, (locked) => smoothScroll.setLock('orientation', locked));

const c02 = initChapter02();
const c03 = initChapter03();
const c04 = initChapter04(() => edgeFades.update());
const c05 = initChapter05({
  onSectionStateChange: () => navigation.setCurrent(),
  onVisualChange: () => edgeFades.update(),
  onDragPointerDown: (x, y) => cursor.updateLabel(x, y),
});
const c06 = initChapter06();
c07 = initChapter07(audio);
const c08 = initChapter08();
const c09 = initChapter09({
  onVisualChange: () => edgeFades.update(),
  onDragPointerDown: (x, y) => cursor.updateLabel(x, y),
  getScrollY: () => smoothScroll.getScrollY(),
  scrollToImmediate: (y) => smoothScroll.scrollToImmediate(y),
});
const c10 = initChapter10();
const c11 = initChapter11();
const c12 = initChapter12();
const c13 = initChapter13();
initChapter14((locked) => smoothScroll.setLock('lightbox', locked));

// 3. Contextual cursor prompts & hover image preview
const sec03 = qsRequired<HTMLElement>('#c03');
const sec04 = qsRequired<HTMLElement>('#c04');
const sec05 = qsRequired<HTMLElement>('#c05');
const sec06 = qsRequired<HTMLElement>('#c06');
const sec08 = qsRequired<HTMLElement>('#c08');
const sec09 = qsRequired<HTMLElement>('#c09');
const sec10 = qsRequired<HTMLElement>('#c10');
const t05El = qsRequired<HTMLElement>('#t05');
const t08El = qsRequired<HTMLElement>('#t08');
const t09El = qsRequired<HTMLElement>('#t09');
const t10El = qsRequired<HTMLElement>('#t10');

function getCursorLabel(target: Element | null, y: number): string {
  if (!target) return '';
  const mobile = isMobile();
  const onCard = Boolean(target.closest('.card.c'));
  const onHv = Boolean(target.closest('.hv'));

  const r4 = sec04.getBoundingClientRect();
  if (y >= r4.top && y <= r4.bottom) {
    return onCard || target.closest('.ar') ? '' : 'Hover the images';
  }

  const r5 = sec05.getBoundingClientRect();
  if (
    !onHv &&
    y >= r5.top &&
    y <= r5.bottom &&
    Number(getComputedStyle(t05El).opacity) > 0.5 &&
    !sec05.classList.contains('coats')
  ) {
    return 'Hover the underline';
  }

  const r3 = sec03.getBoundingClientRect();
  if (c03.getStage() === 2 && !onHv && y >= r3.top && y <= r3.bottom) {
    return 'Hover the underline';
  }

  const r6 = sec06.getBoundingClientRect();
  if (
    !mobile &&
    y >= r6.top &&
    y <= r6.bottom &&
    sec06.classList.contains('open6') &&
    !target.closest('.ar')
  ) {
    return 'Flip through the pages';
  }
  if (
    !mobile &&
    !onHv &&
    y >= r6.top &&
    y <= r6.bottom &&
    sec06.classList.contains('in') &&
    !sec06.classList.contains('open6')
  ) {
    return 'Hover the underline';
  }

  const r8 = sec08.getBoundingClientRect();
  if (!mobile && !onHv && y >= r8.top && y <= r8.bottom && t08El.classList.contains('typed')) {
    return 'Hover the underline';
  }

  if (!mobile && y >= r5.top && y <= r5.bottom && sec05.classList.contains('coats')) {
    if (!target.closest('.jk, #manq, #arr5, #tag5')) c05.resetDragged();
    return c05.hasDragged() ? '' : 'Drag the coats';
  }

  const r9 = sec09.getBoundingClientRect();
  if (!mobile && y >= r9.top && y <= r9.bottom && Number(getComputedStyle(t09El).opacity) < 0.2) {
    if (!target.closest('.pp')) c09.resetDragged();
    return c09.hasDragged() ? '' : 'Drag or scroll';
  }

  const r10 = sec10.getBoundingClientRect();
  if (!mobile && !onHv && y >= r10.top && y <= r10.bottom && t10El.classList.contains('typed')) {
    return 'Hover the underline';
  }

  if (!onHv && y >= r9.top && y <= r9.bottom && Number(getComputedStyle(t09El).opacity) > 0.5) {
    return 'Hover the underline';
  }

  return '';
}

cursor = createCursorController({
  waveState,
  getLabelFor: getCursorLabel,
  onPointerMove: (x, y) => c04.updateHover(x, y),
});

// 4. Unified scroll, resize, and startup orchestration
function updateAll(): void {
  navigation.updateChrome();
  c01.update();
  c03.update(sectionProgress(sec03));
  c04.render();
  c05.update(sectionProgress(sec05));
  c06.update(sectionProgress(sec06));
  c07.update();
  c08.update();
  c09.update(sectionProgress(sec09));
  c10.update();
  c11.update();
  c12.update();
  c13.update();

  c02.checkTypewriter();
  c04.checkTypewriter();
  c05.checkTypewriter();
  c06.checkTypewriter();
  c08.checkTypewriter();
  c09.checkTypewriter();
  c10.checkTypewriter();

  underlineDrawer.check();
  navigation.setCurrent();
  edgeFades.update();

  const ptr = cursor.getPointer();
  if (ptr.x >= 0) {
    cursor.updateLabel(ptr.x, ptr.y);
    c04.updateHover(ptr.x, ptr.y);
  }
}

function onScrollFrame(): void {
  navigation.updateOnScroll();
  c03.update(sectionProgress(sec03));
  underlineDrawer.check();
  edgeFades.update();

  c02.checkTypewriter();
  c04.checkTypewriter();
  c05.checkTypewriter();
  c06.checkTypewriter();
  c08.checkTypewriter();
  c09.checkTypewriter();
  c10.checkTypewriter();

  const ptr = cursor.getPointer();
  if (ptr.x >= 0) {
    cursor.updateLabel(ptr.x, ptr.y);
    const r4 = sec04.getBoundingClientRect();
    if (r4.bottom > 0 && r4.top < viewport.height) {
      c04.updateHover(ptr.x, ptr.y);
    }
  }
}

scrollFrameHandler = onScrollFrame;

let scrollQueued = false;
window.addEventListener(
  'scroll',
  () => {
    if (smoothScroll.isActive()) return;
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(() => {
        scrollQueued = false;
        onScrollFrame();
      });
    }
  },
  { passive: true },
);

let lastResizeWidth = -1;
let resizeTimer = 0;

function handleResize(): void {
  if (
    isTouchDevice &&
    window.innerWidth === lastResizeWidth &&
    Math.abs(window.innerHeight - viewport.height) < viewport.height * 0.25
  ) {
    return;
  }
  lastResizeWidth = window.innerWidth;
  viewport.refresh();

  c02.resize();
  c03.resize();
  c04.resize();
  c06.resize();
  c07.resize();
  c08.resize();
  c09.resize();
  c11.resize();
  c12.resize();

  smoothScroll.resize();
  ScrollTrigger.refresh();
  updateAll();
}

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(handleResize, 150);
});

// Keep ScrollTrigger coordinates in sync when full page or chapter 02 images finish loading
window.addEventListener('load', () => {
  if (document.documentElement.classList.contains('lock')) {
    smoothScroll.scrollToImmediate(0);
  }
  smoothScroll.resize();
  ScrollTrigger.refresh();
  window.setTimeout(() => {
    const lazyImgs = qsa<HTMLImageElement>('img[loading="lazy"]');
    lazyImgs.forEach((img, idx) => {
      window.setTimeout(() => {
        img.loading = 'eager';
      }, idx * 60);
    });
    const hoverSrcs = Array.from(
      new Set(
        qsa<HTMLElement>('.hv')
          .map((el) => el.dataset.img)
          .filter((src): src is string => Boolean(src)),
      ),
    );
    const hoverOffset = lazyImgs.length * 60;
    hoverSrcs.forEach((src, idx) => {
      window.setTimeout(
        () => {
          const img = new Image();
          img.src = src;
        },
        hoverOffset + idx * 60,
      );
    });
  }, 1500);
});

const c02El = qsRequired<HTMLElement>('#c02');
if (typeof ResizeObserver !== 'undefined') {
  let lastC02Height = c02El.offsetHeight;
  new ResizeObserver(() => {
    const h = c02El.offsetHeight;
    if (Math.abs(h - lastC02Height) > 2) {
      lastC02Height = h;
      smoothScroll.resize();
      ScrollTrigger.refresh();
    }
  }).observe(c02El);
}

// Start once fonts are ready
void document.fonts.ready.then(() => {
  window.setTimeout(() => {
    handleResize();
    c01.startLoader(() => {
      smoothScroll.setLock('loader', false);
      smoothScroll.resize();
      updateAll();
      window.setTimeout(() => {
        c08.resize();
        c11.resize();
        c12.resize();
      }, 650);
    });
  }, 150);
});

// Debug/inspection handle matching original API surface
declare global {
  interface Window {
    __mura?: {
      update: () => void;
      jump: (id: string) => void;
      resize: () => void;
      mOpen: (open: boolean) => void;
      S04: typeof c04.slider;
      S05: typeof c05.slider;
      S06: typeof c06.slider;
      S09: typeof c09.slider;
    };
  }
}

window.__mura = {
  update: updateAll,
  jump: (id) => navigation.jump(id),
  resize: handleResize,
  mOpen: (open) => navigation.setMobileMenuOpen(open),
  S04: c04.slider,
  S05: c05.slider,
  S06: c06.slider,
  S09: c09.slider,
};
