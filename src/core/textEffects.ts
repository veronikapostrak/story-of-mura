import { clamp, effectiveOpacity, prefersReducedMotion, qs, qsa, viewport } from './dom';

/** Milliseconds per typed (visible) character. */
export const CHAR_MS = 10;

/** Whitespace that CSS `white-space: normal` collapses (NBSP / thin spaces are preserved). */
const COLLAPSIBLE_WS = /^[ \t\n\r\f]$/;
const COLLAPSIBLE_WS_RUN = /[ \t\n\r\f]+/g;

export interface Typewriter {
  el: HTMLElement;
  chars: HTMLSpanElement[];
  durationMs: number;
  count: number;
  caret: HTMLSpanElement | null;
  setProgress(fraction: number, opacity?: number): void;
}

/** Keeps underlined words glued to immediately following punctuation so lines don't break before commas/periods. */
export function glueUnderlinePunctuation(): void {
  qsa('.u, .ua').forEach((underline) => {
    const next = underline.nextSibling;
    if (next && next.nodeType === Node.TEXT_NODE && /^[.,;:!?]/.test(next.textContent ?? '')) {
      const match = (next.textContent ?? '').match(/^[.,;:!?]+/)?.[0];
      if (!match) return;
      const glue = document.createElement('span');
      glue.className = 'glue';
      underline.replaceWith(glue);
      glue.appendChild(underline);
      glue.appendChild(document.createTextNode(match));
      next.textContent = (next.textContent ?? '').slice(match.length);
    }
  });
}

/** Wraps text words in .wv spans so pointer proximity can apply the smooth editorial wave effect. */
export function wrapWaveWords(): void {
  const selector = 'p, #intro h1, figcaption, #tx02 h2, #h04 h2, #h06, #h07, #lab14 h2';
  qsa(selector).forEach((el) => {
    if (el.closest('#hd, #foot, #cta14')) return;
    const walk = (node: Node): void => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.textContent ?? '';
          if (!text.trim()) return;
          const frag = document.createDocumentFragment();
          text.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              // Formatter newlines/indentation render as one space; keep the DOM equally compact.
              frag.appendChild(document.createTextNode(part.replace(COLLAPSIBLE_WS_RUN, ' ')));
              return;
            }
            const span = document.createElement('span');
            span.className = 'wv';
            span.textContent = part;
            frag.appendChild(span);
          });
          (child as ChildNode).replaceWith(frag);
        } else if (
          child.nodeType === Node.ELEMENT_NODE &&
          !/^(BR|svg|SVG|IMG)$/.test((child as Element).tagName) &&
          !(child as Element).classList.contains('wv')
        ) {
          walk(child);
        }
      });
    };
    walk(el);
  });
}

/** Assigns sequential transition delays across words inside multi-word underlined phrases. */
export function prepareUnderlineWordDelays(): void {
  qsa('.u').forEach((u) => {
    const words = qsa<HTMLSpanElement>('.wv', u);
    if (words.length <= 1) return;

    words.forEach((word, idx) => {
      const next = word.nextSibling;
      if (
        idx < words.length - 1 &&
        next &&
        next.nodeType === Node.TEXT_NODE &&
        /^\s+$/.test(next.textContent ?? '')
      ) {
        word.textContent += next.textContent ?? '';
        next.remove();
      }
    });

    const totalLen = (u.textContent ?? '').length || 1;
    let offset = 0;
    words.forEach((word) => {
      const len = (word.textContent ?? '').length;
      word.style.transitionDelay = `${((offset / totalLen) * 0.9).toFixed(2)}s`;
      word.style.transitionDuration = `${((len / totalLen) * 0.9).toFixed(2)}s`;
      offset += len;
    });
  });
}

/**
 * Collapses whitespace across the ordered text-node contents of a typewritten element exactly as
 * CSS `white-space: normal` renders it: runs collapse to a single space (also across inline element
 * boundaries), and leading/trailing whitespace of the block — or around a `<br>` (`null`) — is
 * dropped. Without this, pretty-printed HTML (newline + indentation) would be "typed" one invisible
 * character at a time, producing visible pauses mid-sentence.
 */
export function collapseTypewriterSegments(segments: readonly (string | null)[]): string[] {
  const out: string[] = segments.map(() => '');
  let prevSpace = true; // start of block: leading whitespace is never rendered
  let lastSpaceAt = -1; // segment index holding a pending (possibly trailing) space

  const dropPendingSpace = (): void => {
    if (lastSpaceAt >= 0) out[lastSpaceAt] = out[lastSpaceAt].slice(0, -1);
    lastSpaceAt = -1;
  };

  segments.forEach((segment, i) => {
    if (segment === null) {
      dropPendingSpace();
      prevSpace = true;
      return;
    }
    let text = '';
    for (const ch of segment) {
      if (COLLAPSIBLE_WS.test(ch)) {
        if (prevSpace) continue;
        text += ' ';
        prevSpace = true;
        lastSpaceAt = i;
      } else {
        text += ch;
        prevSpace = false;
        lastSpaceAt = -1;
      }
    }
    out[i] = text;
  });
  dropPendingSpace();
  return out;
}

export function createTypewriter(el: HTMLElement): Typewriter {
  const chars: HTMLSpanElement[] = [];
  const nodes: (Text | null)[] = [];
  const collect = (node: Node): void => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        nodes.push(child as Text);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if ((child as Element).tagName === 'BR') nodes.push(null);
        else collect(child);
      }
    });
  };
  collect(el);

  const collapsed = collapseTypewriterSegments(
    nodes.map((n) => (n ? (n.textContent ?? '') : null)),
  );
  nodes.forEach((node, i) => {
    if (!node) return;
    const frag = document.createDocumentFragment();
    for (const ch of collapsed[i]) {
      const span = document.createElement('span');
      span.className = 'tc';
      span.textContent = ch;
      frag.appendChild(span);
      chars.push(span);
    }
    node.replaceWith(frag);
  });

  const tw: Typewriter = {
    el,
    chars,
    durationMs: chars.length * CHAR_MS,
    count: 0,
    caret: null,
    setProgress(fraction: number, opacity?: number): void {
      const nextCount = Math.round(clamp(fraction) * chars.length);
      if (nextCount !== this.count) {
        const start = Math.min(nextCount, this.count);
        const end = Math.max(nextCount, this.count);
        for (let i = start; i < end; i++) {
          chars[i].classList.toggle('on', i < nextCount);
        }
        if (this.caret) {
          this.caret.classList.remove('caret');
          this.caret = null;
        }
        if (nextCount > 0 && nextCount < chars.length && !prefersReducedMotion) {
          this.caret = chars[nextCount - 1];
          this.caret.classList.add('caret');
        }
        this.count = nextCount;
      }
      if (opacity !== undefined) {
        el.style.opacity = String(opacity);
      }
    },
  };
  return tw;
}

export interface WordWaveState {
  isPointerOverWave(): boolean;
}

export function initWordWave(): WordWaveState {
  const waveSelectors = [
    '#intro h1',
    '#t05',
    '#t09',
    '#rTxt1',
    '#rTxt2',
    '#tx02 h2',
    '#p02',
    '#t3b',
    '#h04 h2',
    '#h04 p',
    '#h06',
    '#catTxt p',
    '#h07',
    '#t07',
    '#t08',
    '#t3a',
    '#t10',
    '#t11',
    '#lab14 h2',
    '#lab14 p',
  ];

  const entries = [...waveSelectors.map((sel) => qs(sel)), ...qsa('.t13')]
    .filter((el): el is HTMLElement => Boolean(el))
    .map((el) => {
      el.classList.add('wvOn');
      return {
        el,
        words: qsa<HTMLSpanElement>('.wv', el),
        yMap: new Map<HTMLSpanElement, number>(),
        rMap: new Map<HTMLSpanElement, number>(),
        active: false,
      };
    });

  let pointerX = -1e4;
  let pointerY = -1e4;
  let running = false;
  let anyActive = false;

  const waveFn = (dx: number, radius: number): number => {
    const gaussian = Math.exp(-((dx / radius) ** 2));
    return -gaussian * Math.cos((dx / radius) * 1.15);
  };

  function tick(): void {
    let busy = false;
    for (const entry of entries) {
      if (!entry.active && entry.yMap.size === 0) continue;
      const fs = parseFloat(getComputedStyle(entry.el).fontSize) || 20;
      const amp = fs * 0.13;
      const radius = fs * 4.2;
      const lineHeight = fs * 1.35;

      for (const word of entry.words) {
        const y0 = entry.yMap.get(word) ?? 0;
        const r0 = entry.rMap.get(word) ?? 0;
        let ty = 0;
        let tr = 0;
        if (entry.active) {
          const rect = word.getBoundingClientRect();
          const cx = (rect.left + rect.right) / 2;
          const cy = (rect.top + rect.bottom) / 2 - y0;
          const dx = cx - pointerX;
          const dy = Math.abs(cy - pointerY);
          const att =
            dy < lineHeight * 0.6
              ? 1
              : Math.max(0, 1 - (dy - lineHeight * 0.6) / lineHeight) * 0.45;
          ty = amp * att * waveFn(dx, radius);
          tr =
            Math.atan((amp * att * (waveFn(dx + 4, radius) - waveFn(dx - 4, radius))) / 8) * 57.3;
        }
        const y = y0 + (ty - y0) * 0.09;
        const r = r0 + (tr - r0) * 0.09;
        if (Math.abs(y) < 0.02 && Math.abs(r) < 0.01 && !entry.active) {
          entry.yMap.delete(word);
          entry.rMap.delete(word);
          word.style.transform = '';
        } else {
          entry.yMap.set(word, y);
          entry.rMap.set(word, r);
          if (Math.abs(y) > 0.05 || Math.abs(ty) > 0.05) busy = true;
          word.style.transform = `translateY(${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg)`;
        }
      }
    }

    if (busy) {
      requestAnimationFrame(tick);
    } else {
      running = false;
    }
  }

  window.addEventListener(
    'mousemove',
    (e) => {
      if (prefersReducedMotion) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      let hit = false;
      for (const entry of entries) {
        const b = entry.el.getBoundingClientRect();
        const inside =
          pointerX > b.left - 20 &&
          pointerX < b.right + 20 &&
          pointerY > b.top - 20 &&
          pointerY < b.bottom + 20 &&
          Number(getComputedStyle(entry.el).opacity) > 0.3 &&
          !entry.el.closest('.gone') &&
          !entry.el.querySelector('.tc:not(.on)');
        entry.active = inside;
        if (inside) hit = true;
      }
      anyActive = hit;
      if (!running && (hit || entries.some((entry) => entry.yMap.size > 0))) {
        running = true;
        requestAnimationFrame(tick);
      }
    },
    { passive: true },
  );

  return {
    isPointerOverWave: () => anyActive,
  };
}

/**
 * Triggers the left-to-right underline draw animation when `.u` spans become visible.
 * Replaces the legacy permanent 350ms setInterval with an on-demand check + observer.
 */
export function createUnderlineDrawer(): { check: () => void } {
  let undrawn = qsa('.u');

  function check(): void {
    if (undrawn.length === 0) return;
    undrawn = undrawn.filter((u) => {
      const r = u.getBoundingClientRect();
      if (
        r.width &&
        r.top < viewport.height * 0.9 &&
        r.bottom > viewport.height * 0.05 &&
        effectiveOpacity(u) > 0.6
      ) {
        window.setTimeout(() => u.classList.add('drawn'), 250);
        return false;
      }
      return true;
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        check();
      }
    },
    { rootMargin: '-5% 0px -10% 0px' },
  );
  undrawn.forEach((u) => observer.observe(u));

  return { check };
}

/** Runs a typewriter smoothly only while its parent section is intersecting the viewport (zero idle RAF). */
export function bindSectionTypewriter(options: {
  el: HTMLElement | null;
  section: HTMLElement;
  shouldStart: () => boolean;
  delayMs?: number;
  markTyped?: boolean;
  onTick?: (fraction: number) => void;
  onReset?: () => void;
}): { check: () => void } {
  const { el, section, shouldStart, delayMs = 400, markTyped = true, onTick, onReset } = options;
  if (!el) return { check: () => {} };

  if (markTyped) el.classList.add('twg');
  const tw = createTypewriter(el);
  tw.setProgress(0);

  let startTime = 0;
  let rafId = 0;

  function reset(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (startTime !== 0) {
      startTime = 0;
      tw.setProgress(0);
      if (markTyped) el?.classList.remove('typed');
      onReset?.();
    }
  }

  function step(): void {
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      reset();
      return;
    }
    const now = performance.now();
    if (!startTime && shouldStart()) {
      startTime = now + delayMs;
    }
    if (startTime) {
      const frac = prefersReducedMotion ? 1 : (now - startTime) / Math.max(1, tw.durationMs);
      tw.setProgress(frac);
      onTick?.(frac);
      if (frac >= 1) {
        if (markTyped && el && !el.classList.contains('typed')) {
          el.classList.add('typed');
          qsa('.u', el).forEach((u) => u.classList.add('drawn'));
        }
        rafId = 0;
        return;
      }
    }
    rafId = requestAnimationFrame(step);
  }

  function check(): void {
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      reset();
      return;
    }
    if (!rafId && (startTime === 0 || tw.count < tw.chars.length)) {
      rafId = requestAnimationFrame(step);
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          check();
        } else {
          reset();
        }
      }
    },
    { threshold: 0 },
  );
  io.observe(section);

  return { check };
}
