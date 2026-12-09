import { isMobile, qsa, viewport } from './dom';

interface EdgeFadeEntry {
  section: HTMLElement;
  stage: HTMLElement;
  itemSelector: string;
  items: HTMLElement[];
  leftEl: HTMLDivElement;
  rightEl: HTMLDivElement;
  bgColor: string;
  lastLeft: boolean;
  lastRight: boolean;
}

const EDGE_TARGETS: Array<[string, string]> = [
  ['c04', '.card'],
  ['c05', '.jk, #manq'],
  ['c09', '.pp'],
];

/**
 * Manages horizontal gradient edge fades for overflow stages (c04, c05, c09).
 * Coalesces calls within the same animation frame to avoid forced layouts mid-scroll.
 */
export function createEdgeFades(): { update: () => void } {
  const entries: EdgeFadeEntry[] = [];
  let queued = false;

  for (const [id, itemSelector] of EDGE_TARGETS) {
    const section = document.getElementById(id);
    if (!section) continue;
    const stage = section.querySelector<HTMLElement>('.stage') ?? section;
    const leftEl = document.createElement('div');
    const rightEl = document.createElement('div');
    leftEl.className = 'ef l';
    rightEl.className = 'ef r';
    stage.appendChild(leftEl);
    stage.appendChild(rightEl);
    entries.push({
      section,
      stage,
      itemSelector,
      items: [],
      leftEl,
      rightEl,
      bgColor: '',
      lastLeft: false,
      lastRight: false,
    });
  }

  function flush(): void {
    queued = false;
    if (isMobile()) return;
    for (const entry of entries) {
      const secRect = entry.section.getBoundingClientRect();
      if (secRect.bottom < 0 || secRect.top > viewport.height) continue;

      const stageRect = entry.stage.getBoundingClientRect();
      if (!entry.bgColor) {
        entry.bgColor = getComputedStyle(entry.section).backgroundColor;
        entry.stage.style.setProperty('--efc', entry.bgColor);
      }

      if (entry.section.id === 'c04') {
        if (!entry.lastLeft) {
          entry.lastLeft = true;
          entry.leftEl.classList.add('on');
        }
        if (!entry.lastRight) {
          entry.lastRight = true;
          entry.rightEl.classList.add('on');
        }
        continue;
      }

      if (entry.items.length === 0) {
        entry.items = qsa(entry.itemSelector, entry.section);
      }

      const fadeWidth = entry.leftEl.offsetWidth;
      let hasLeft = false;
      let hasRight = false;

      for (const el of entry.items) {
        if (Number(getComputedStyle(el).opacity) < 0.05) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.bottom < 0 || rect.top > viewport.height) continue;
        if (rect.left < stageRect.left + fadeWidth && rect.right > stageRect.left) hasLeft = true;
        if (rect.right > stageRect.right - fadeWidth && rect.left < stageRect.right)
          hasRight = true;
        if (hasLeft && hasRight) break;
      }

      if (hasLeft !== entry.lastLeft) {
        entry.lastLeft = hasLeft;
        entry.leftEl.classList.toggle('on', hasLeft);
      }
      if (hasRight !== entry.lastRight) {
        entry.lastRight = hasRight;
        entry.rightEl.classList.toggle('on', hasRight);
      }
    }
  }

  function update(): void {
    if (isMobile() || queued) return;
    queued = true;
    requestAnimationFrame(flush);
  }

  return { update };
}
