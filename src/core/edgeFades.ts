import { isMobile, qsa, viewport } from './dom';

interface EdgeFadeEntry {
  section: HTMLElement;
  stage: HTMLElement;
  itemSelector: string;
  leftEl: HTMLDivElement;
  rightEl: HTMLDivElement;
  bgColor: string;
}

const EDGE_TARGETS: Array<[string, string]> = [
  ['c04', '.card'],
  ['c05', '.jk, #manq'],
  ['c09', '.pp'],
];

/**
 * Manages horizontal gradient edge fades for overflow stages (c04, c05, c09).
 * Updated on scroll, slider ticks, and resize instead of running an infinite 60fps loop.
 */
export function createEdgeFades(): { update: () => void } {
  const entries: EdgeFadeEntry[] = [];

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
    entries.push({ section, stage, itemSelector, leftEl, rightEl, bgColor: '' });
  }

  function update(): void {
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
        entry.leftEl.classList.add('on');
        entry.rightEl.classList.add('on');
        continue;
      }

      const fadeWidth = entry.leftEl.offsetWidth;
      let hasLeft = false;
      let hasRight = false;

      for (const el of qsa(entry.itemSelector, entry.section)) {
        if (Number(getComputedStyle(el).opacity) < 0.05) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.bottom < 0 || rect.top > viewport.height) continue;
        if (rect.left < stageRect.left + fadeWidth && rect.right > stageRect.left) hasLeft = true;
        if (rect.right > stageRect.right - fadeWidth && rect.left < stageRect.right)
          hasRight = true;
      }

      entry.leftEl.classList.toggle('on', hasLeft);
      entry.rightEl.classList.toggle('on', hasRight);
    }
  }

  return { update };
}
