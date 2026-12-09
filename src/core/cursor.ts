import { clamp, forceReflow, isMobile, isTouchDevice, qsa, qsRequired, viewport } from './dom';
import type { WordWaveState } from './textEffects';

export interface CursorDeps {
  waveState: WordWaveState;
  getLabelFor: (target: Element | null, y: number) => string;
  onPointerMove: (x: number, y: number) => void;
}

export interface CursorController {
  getPointer(): { x: number; y: number };
  updateLabel(x?: number, y?: number, target?: Element | null): void;
}

const BIG_CURSOR_SELECTOR =
  'img, video, canvas, .hv, .wvOn .wv, #mapBox, #book, #cat, #vbox, .fig, .bag, #pr3, #wk3, #manq, .card, .pp, .jk';

export function createCursorController(deps: CursorDeps): CursorController {
  const body = document.body;
  const cursorEl = qsRequired<HTMLElement>('#cursor');
  const labelEl = qsRequired<HTMLElement>('#clab');
  const hoverBox = qsRequired<HTMLElement>('#hv');
  const hoverImg = qsRequired<HTMLImageElement>('img', hoverBox);
  const patternSections = qsa<HTMLElement>('.pat').map((sec) => ({
    sec,
    glow: sec.querySelector<HTMLElement>('.patH'),
    hovered: false,
  }));

  let pointerX = -1;
  let pointerY = -1;
  let cursorQueued = false;
  let mouseDown = false;
  let currentHoverEl: HTMLElement | null = null;
  let hoverToken = 0;

  function hoverX(x: number): number {
    const w = hoverImg.offsetWidth || 260;
    return x + 35 + w > window.innerWidth - 12 ? x - 35 - w : x + 35;
  }

  function hoverY(y: number): number {
    const h = hoverImg.offsetHeight || 300;
    return Math.max(12, Math.min(y - 24, viewport.height - 12 - h));
  }

  function updateLabel(x = pointerX, y = pointerY, target?: Element | null): void {
    if (x < 0 || y < 0) return;
    const hit = target ?? document.elementFromPoint(x, y);
    const text = deps.getLabelFor(hit, y);
    if (text) {
      labelEl.textContent = text;
      labelEl.style.transform = `translate(${x + 26}px, ${y - 8}px)`;
    }
    labelEl.classList.toggle('on', Boolean(text));
    cursorEl.classList.toggle('lab', Boolean(text));
    cursorEl.classList.toggle('lab4', text === 'Hover the images');
  }

  function updatePatternGlow(x: number, y: number): void {
    for (const item of patternSections) {
      const rect = item.sec.getBoundingClientRect();
      const inside = y >= rect.top && y <= rect.bottom;
      if (inside !== item.hovered) {
        item.hovered = inside;
        item.sec.classList.toggle('hov', inside);
      }
      if (inside && item.glow) {
        item.glow.style.setProperty('--mx', `${x - rect.left}px`);
        item.glow.style.setProperty('--my', `${y - rect.top}px`);
      }
    }
  }

  function updateHoverScale(): void {
    document.documentElement.style.setProperty(
      '--hvs',
      Math.max(1, window.innerWidth / 1920).toFixed(4),
    );
  }
  updateHoverScale();
  window.addEventListener('resize', updateHoverScale);

  // Desktop custom cursor + hover image preview + pattern spotlight
  window.addEventListener(
    'mousemove',
    (e) => {
      const x = e.clientX;
      const y = e.clientY;
      pointerX = x;
      pointerY = y;

      if (!cursorQueued) {
        cursorQueued = true;
        requestAnimationFrame(() => {
          cursorQueued = false;
          cursorEl.style.transform = `translate(${pointerX}px, ${pointerY}px)`;
          cursorEl.classList.add('on');
          const hit = document.elementFromPoint(pointerX, pointerY);
          cursorEl.classList.toggle(
            'big',
            Boolean(
              mouseDown ||
              deps.waveState.isPointerOverWave() ||
              hit?.closest?.(BIG_CURSOR_SELECTOR),
            ),
          );
        });
      }

      if (isTouchDevice) return;
      deps.onPointerMove(x, y);

      const hit = document.elementFromPoint(x, y);
      let hvTarget = hit?.closest<HTMLElement>('.hv') ?? null;
      if (
        hvTarget &&
        (hvTarget.querySelector('.tc:not(.on)') ||
          hvTarget.closest('.twg:not(.typed)') ||
          (hvTarget.classList.contains('u') && !hvTarget.classList.contains('drawn')))
      ) {
        hvTarget = null;
      }

      if (hvTarget) {
        if (currentHoverEl !== hvTarget) {
          currentHoverEl = hvTarget;
          hoverBox.classList.remove('on');
          hoverBox.style.transition = 'none';
          hoverImg.src = hvTarget.dataset.img ?? '';
          const token = ++hoverToken;
          const x0 = x;
          const y0 = y;
          const reveal = (): void => {
            if (token !== hoverToken || currentHoverEl !== hvTarget) return;
            const tx = Number(hoverBox.dataset.tx) || x0;
            const ty = Number(hoverBox.dataset.ty) || y0;
            hoverBox.style.transform = `translate(${hoverX(tx)}px, ${hoverY(ty)}px) scale(.96)`;
            forceReflow(hoverBox);
            hoverBox.style.transition = '';
            requestAnimationFrame(() => {
              hoverBox.classList.add('on');
              hoverBox.style.transform = `translate(${hoverX(tx)}px, ${hoverY(ty)}px) scale(1)`;
            });
          };
          const decodePromise = hoverImg.decode ? hoverImg.decode() : Promise.resolve();
          void decodePromise.catch(() => {}).then(reveal);
        }
      } else if (currentHoverEl) {
        currentHoverEl = null;
        hoverBox.classList.remove('on');
      }

      hoverBox.dataset.tx = String(x);
      hoverBox.dataset.ty = String(y);
      updateLabel(x, y, hit);
      updatePatternGlow(x, y);
    },
    { passive: true },
  );

  document.addEventListener('mouseleave', () => cursorEl.classList.remove('on'));
  window.addEventListener('mousedown', () => {
    mouseDown = true;
    cursorEl.classList.add('big');
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
    const hit = document.elementFromPoint(pointerX, pointerY);
    cursorEl.classList.toggle('big', Boolean(hit?.closest?.(BIG_CURSOR_SELECTOR)));
  });

  // Preload lightweight hover underline images
  qsa<HTMLElement>('.hv').forEach((el) => {
    const src = el.dataset.img;
    if (src) {
      const img = new Image();
      img.src = src;
    }
  });

  // Touch tablet: tap underlined word to show photo; pattern glow under finger
  if (isTouchDevice) {
    const hideHover = (): void => {
      if (currentHoverEl) {
        currentHoverEl = null;
        hoverBox.classList.remove('on');
      }
    };

    document.addEventListener('click', (e) => {
      if (isMobile()) return;
      const hvTarget = (e.target as HTMLElement | null)?.closest<HTMLElement>('.hv');
      if (!hvTarget) {
        hideHover();
        return;
      }
      body.classList.add(hvTarget.closest('#t09') ? 'tap09' : 'tap05');
      if (currentHoverEl === hvTarget) {
        hideHover();
        return;
      }
      currentHoverEl = hvTarget;
      hoverBox.classList.remove('on');
      hoverBox.style.transition = 'none';

      const place = (): void => {
        hoverImg.onload = null;
        const rect = hvTarget.getBoundingClientRect();
        const iw = hoverImg.offsetWidth || 180;
        const ih = hoverImg.offsetHeight || 200;
        const x = clamp(rect.left + rect.width / 2 - iw / 2, 12, viewport.width - iw - 12);
        let y = rect.top - ih - 14;
        if (y < 64) y = rect.bottom + 14;
        hoverBox.style.transform = `translate(${x}px, ${y + 10}px)`;
        forceReflow(hoverBox);
        hoverBox.style.transition = '';
        requestAnimationFrame(() => {
          hoverBox.classList.add('on');
          hoverBox.style.transform = `translate(${x}px, ${y}px)`;
        });
      };

      hoverImg.src = hvTarget.dataset.img ?? '';
      if (hoverImg.complete && hoverImg.naturalWidth) {
        place();
      } else {
        hoverImg.onload = place;
      }
    });

    window.addEventListener('scroll', hideHover, { passive: true });

    let glowClearTimer = 0;
    let touchGlowQueued = false;
    let touchGlowX = 0;
    let touchGlowY = 0;
    const handleTouchGlow = (e: TouchEvent): void => {
      const touch = e.touches[0];
      if (!touch) return;
      window.clearTimeout(glowClearTimer);
      touchGlowX = touch.clientX;
      touchGlowY = touch.clientY;
      if (!touchGlowQueued) {
        touchGlowQueued = true;
        requestAnimationFrame(() => {
          touchGlowQueued = false;
          updatePatternGlow(touchGlowX, touchGlowY);
        });
      }
    };
    window.addEventListener('touchstart', handleTouchGlow, { passive: true });
    window.addEventListener('touchmove', handleTouchGlow, { passive: true });
    window.addEventListener(
      'touchend',
      () => {
        window.clearTimeout(glowClearTimer);
        glowClearTimer = window.setTimeout(() => {
          patternSections.forEach((item) => {
            if (item.hovered) {
              item.hovered = false;
              item.sec.classList.remove('hov');
            }
          });
        }, 700);
      },
      { passive: true },
    );
  }

  // Mobile press-and-hold on underlined words
  let holdTimer = 0;
  let holdHideTimer = 0;
  const endHold = (): void => {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    if (!body.classList.contains('hold')) return;
    hoverBox.classList.remove('on');
    window.clearTimeout(holdHideTimer);
    holdHideTimer = window.setTimeout(() => {
      if (!hoverBox.classList.contains('on')) body.classList.remove('hold');
    }, 380);
  };

  qsa<HTMLElement>('.hv').forEach((el) => {
    el.addEventListener('pointerdown', () => {
      if (!isMobile()) return;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        window.clearTimeout(holdHideTimer);
        hoverImg.src = el.dataset.img ?? '';
        const decodePromise = hoverImg.decode ? hoverImg.decode() : Promise.resolve();
        void decodePromise
          .catch(() => {})
          .then(() => {
            body.classList.add('hold', el.closest('#t09') ? 'tap09' : 'tap05');
            requestAnimationFrame(() => hoverBox.classList.add('on'));
          });
      }, 50);
    });
    el.addEventListener('contextmenu', (e) => {
      if (isMobile()) e.preventDefault();
    });
  });

  window.addEventListener('pointerup', endHold);
  window.addEventListener('pointercancel', endHold);
  window.addEventListener(
    'scroll',
    () => {
      if (holdTimer && !body.classList.contains('hold')) {
        window.clearTimeout(holdTimer);
        holdTimer = 0;
      }
    },
    { passive: true },
  );

  return {
    getPointer: () => ({ x: pointerX, y: pointerY }),
    updateLabel,
  };
}
