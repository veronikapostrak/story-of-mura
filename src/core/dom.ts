export const MOBILE_BREAKPOINT = 760;
export const MAX_STAGE_WIDTH = 1920;

export function qs<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T | null {
  return root.querySelector<T>(selector);
}

export function qsRequired<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T {
  const el = root.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Required DOM element not found: ${selector}`);
  }
  return el;
}

export function qsa<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function segment(progress: number, start: number, end: number): number {
  return clamp((progress - start) / (end - start));
}

export function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const hasMatchMedia = typeof window !== 'undefined' && typeof window.matchMedia === 'function';

export const isTouchDevice = hasMatchMedia ? window.matchMedia('(hover: none)').matches : false;
export const prefersReducedMotion = hasMatchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

export function isMobile(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT;
}

export const viewport = {
  width: typeof window !== 'undefined' ? Math.min(window.innerWidth, MAX_STAGE_WIDTH) : 1280,
  height: typeof window !== 'undefined' ? window.innerHeight : 800,
  refresh(): void {
    this.width = Math.min(window.innerWidth, MAX_STAGE_WIDTH);
    this.height = window.innerHeight;
  },
};

export function sectionProgress(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  const distance = rect.height - viewport.height;
  return distance > 0 ? clamp(-rect.top / distance) : rect.top < 0 ? 1 : 0;
}

export function absoluteTop(el: HTMLElement): number {
  return el.getBoundingClientRect().top + window.scrollY;
}

/** Keeps the final word and "• YEAR" together on the same line. */
export function formatCaptionNoBreak(text: string): string {
  return text.replace(/\s+(\S+)\s+•\s+(\S+)\s*$/, '\u00a0$1\u00a0•\u00a0$2');
}

let lastDragEndTime = 0;

export function markDragEnd(): void {
  lastDragEndTime = performance.now();
}

export function isMobileTapAllowed(): boolean {
  return isMobile() && performance.now() - lastDragEndTime > 350;
}

/** Forces a synchronous layout reflow (needed to restart CSS transitions/animations). */
export function forceReflow(el: HTMLElement): number {
  return el.offsetWidth;
}

export function effectiveOpacity(el: Element | null): number {
  let opacity = 1;
  let cur: Element | null = el;
  while (cur && cur !== document.body) {
    const style = getComputedStyle(cur);
    opacity *= Number(style.opacity);
    if (style.visibility === 'hidden' || style.display === 'none') return 0;
    cur = cur.parentElement;
  }
  return opacity;
}
