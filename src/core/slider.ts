import { clamp, isMobile, markDragEnd, prefersReducedMotion, viewport } from './dom';

export interface HorizontalSlider {
  k: number;
  target: number;
  count: number;
  isDragging: boolean;
  settledAt: number;
  arrows?: [HTMLButtonElement, HTMLButtonElement];
  go(target: number): void;
  set(value: number): void;
  apply(): void;
}

interface RegisteredSlider {
  el: HTMLElement;
  slider: HorizontalSlider;
  isEnabled: () => boolean;
}

const registeredSliders: RegisteredSlider[] = [];
let keyboardBound = false;

export function flashArrow(btn: HTMLButtonElement | null | undefined): void {
  if (!btn) return;
  btn.classList.add('clk');
  const prev = Number(btn.dataset.clkTimer || 0);
  if (prev) window.clearTimeout(prev);
  const timer = window.setTimeout(() => btn.classList.remove('clk'), 350);
  btn.dataset.clkTimer = String(timer);
}

function ensureKeyboardNav(): void {
  if (keyboardBound) return;
  keyboardBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const lightbox = document.getElementById('lbx');
    if (lightbox?.classList.contains('on')) return;

    for (const entry of registeredSliders) {
      const rect = entry.el.getBoundingClientRect();
      if (
        rect.top < viewport.height * 0.5 &&
        rect.bottom > viewport.height * 0.5 &&
        entry.isEnabled()
      ) {
        e.preventDefault();
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        entry.slider.go(Math.round(entry.slider.target) + delta);
        if (entry.slider.arrows) {
          flashArrow(entry.slider.arrows[delta > 0 ? 1 : 0]);
        }
        return;
      }
    }
  });
}

export function createSlider(count: number, onApply: () => void, rate: number): HorizontalSlider {
  const effectiveRate = prefersReducedMotion ? Math.max(rate, 0.55) : rate;
  let running = false;

  const slider: HorizontalSlider = {
    k: 0,
    target: 0,
    count,
    isDragging: false,
    settledAt: 0,
    apply: onApply,
    go(nextTarget: number): void {
      slider.target = clamp(nextTarget, 0, count - 1);
      if (!running) {
        running = true;
        requestAnimationFrame(tick);
      }
    },
    set(value: number): void {
      slider.k = slider.target = value;
      running = false;
      onApply();
    },
  };

  function tick(): void {
    if (slider.isDragging || !running) {
      running = false;
      return;
    }
    slider.k += (slider.target - slider.k) * effectiveRate;
    if (Math.abs(slider.target - slider.k) < 0.003) {
      slider.k = slider.target;
      running = false;
      slider.settledAt = performance.now();
      onApply();
      return;
    }
    onApply();
    requestAnimationFrame(tick);
  }

  return slider;
}

export interface BindSliderOptions {
  element: HTMLElement;
  slider: HorizontalSlider;
  getUnitPx: () => number;
  isEnabled: () => boolean;
  allowDesktopDrag?: boolean;
  onDragStart?: () => void;
}

export function bindHorizontalSlider(options: BindSliderOptions): void {
  const { element, slider, getUnitPx, isEnabled, allowDesktopDrag = false, onDragStart } = options;
  ensureKeyboardNav();
  registeredSliders.push({ el: element, slider, isEnabled });

  // Horizontal trackpad wheel navigation on desktop
  let wheelAcc = 0;
  let lastWheelTime = 0;
  element.addEventListener(
    'wheel',
    (e) => {
      if (isMobile() || !isEnabled()) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 2) return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastWheelTime < 420) return;
      wheelAcc += e.deltaX;
      if (Math.abs(wheelAcc) > 40) {
        const delta = wheelAcc > 0 ? 1 : -1;
        wheelAcc = 0;
        lastWheelTime = now;
        slider.go(Math.round(slider.target) + delta);
        if (slider.arrows) {
          flashArrow(slider.arrows[delta > 0 ? 1 : 0]);
        }
      }
    },
    { passive: false },
  );

  // Pointer drag (touch & optional desktop mouse)
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let axis: 0 | 1 | 2 = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocityX = 0;
  let startK = 0;

  element.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    if (e.pointerType === 'mouse' && !target?.closest('a, button, .hv')) {
      e.preventDefault();
      try {
        window.getSelection()?.removeAllRanges();
      } catch {
        // Ignore
      }
    }
    if (!(isMobile() || allowDesktopDrag) || !isEnabled() || target?.closest('.ar')) return;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = e.clientY;
    axis = 0;
    lastTime = performance.now();
    velocityX = 0;
  });

  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (axis === 0) {
      if (Math.hypot(dx, dy) < 8) return;
      axis = Math.abs(dx) > Math.abs(dy) ? 1 : 2;
      if (axis === 1) {
        slider.isDragging = true;
        startK = slider.k;
        onDragStart?.();
        try {
          element.setPointerCapture(pointerId);
        } catch {
          // Ignore
        }
      }
    }
    if (axis !== 1) return;
    const now = performance.now();
    velocityX = (e.clientX - lastX) / Math.max(1, now - lastTime);
    lastX = e.clientX;
    lastTime = now;

    const unit = getUnitPx();
    let v = startK - dx / unit;
    if (v < 0) {
      v *= 0.3;
    } else if (v > slider.count - 1) {
      v = slider.count - 1 + (v - slider.count + 1) * 0.3;
    }
    slider.k = v;
    slider.apply();
  });

  const handleEnd = (e: PointerEvent): void => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (axis === 1) {
      markDragEnd();
      slider.isDragging = false;
      const unit = getUnitPx();
      const projected = slider.k - clamp((velocityX * 160) / unit, -0.7, 0.7);
      const nextTarget = Math.round(
        clamp(projected, Math.floor(startK) - 1, Math.ceil(startK) + 1),
      );
      if (slider.arrows && nextTarget !== Math.round(startK)) {
        flashArrow(slider.arrows[nextTarget > startK ? 1 : 0]);
      }
      slider.go(nextTarget);
    }
    axis = 0;
  };

  element.addEventListener('pointerup', handleEnd);
  element.addEventListener('pointercancel', handleEnd);
}

export function bindArrowButtons(
  slider: HorizontalSlider,
  prevBtn: HTMLButtonElement,
  nextBtn: HTMLButtonElement,
  onClick?: () => void,
): void {
  slider.arrows = [prevBtn, nextBtn];
  prevBtn.addEventListener('click', () => {
    onClick?.();
    slider.go(Math.round(slider.target) - 1);
    flashArrow(prevBtn);
  });
  nextBtn.addEventListener('click', () => {
    onClick?.();
    slider.go(Math.round(slider.target) + 1);
    flashArrow(nextBtn);
  });
}
