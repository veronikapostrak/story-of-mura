import { trackForSection } from '../data/audio';
import type { AudioController } from './audio';
import {
  absoluteTop,
  forceReflow,
  isMobile,
  prefersReducedMotion,
  qs,
  qsa,
  qsRequired,
  viewport,
} from './dom';

const MOBILE_JUMP_OFFSETS: Record<string, number> = {
  c03: 0.06,
  c04: 0.1,
  c05: 0.12,
  c06: 0.05,
  c07: 0.45,
  c08: 0.35,
  c09: 0.14,
  c10: 0.08,
  c11: 0.06,
  c12: 0.1,
  c13: 0.18,
};

export interface NavigationController {
  sections: HTMLElement[];
  getCurrentSection(): HTMLElement;
  getCurrentSectionId(): string;
  setCurrent(): void;
  updateChrome(): void;
  updateOnScroll(): void;
  jump(id: string): void;
  setMobileMenuOpen(open: boolean): void;
}

export interface NavigationDeps {
  isIntroActive: () => boolean;
  onAfterJump: () => void;
  onLeaveChapter07: () => void;
  getAudio: () => AudioController;
  scrollToImmediate: (y: number) => void;
  setScrollLock: (reason: string, locked: boolean) => void;
}

export function createNavigation(deps: NavigationDeps): NavigationController {
  const html = document.documentElement;
  const body = document.body;
  const sections = qsa<HTMLElement>('section.ch[data-title]');
  const navList = qsRequired<HTMLUListElement>('#nav');
  const currentBtn = qsRequired<HTMLButtonElement>('#cur');
  const navWrap = qsRequired<HTMLElement>('#navwrap');
  const titleBox = qsRequired<HTMLElement>('#ctitle');
  const curtain = qsRequired<HTMLElement>('#curtain');
  const c01 = qsRequired<HTMLElement>('#c01');
  const c03 = qsRequired<HTMLElement>('#c03');
  const c15 = qsRequired<HTMLElement>('#c15');

  // Build desktop nav items
  const introItem = document.createElement('li');
  introItem.textContent = '00 Intro';
  introItem.dataset.id = 'intro';
  navList.appendChild(introItem);

  sections.forEach((sec) => {
    const li = document.createElement('li');
    li.textContent = sec.dataset.title ?? '';
    li.dataset.id = sec.id;
    navList.appendChild(li);
  });

  // Build mobile burger, drawer, and top fades
  const burgerBtn = document.createElement('button');
  burgerBtn.id = 'burg';
  burgerBtn.type = 'button';
  burgerBtn.setAttribute('aria-label', 'Open chapters');
  burgerBtn.setAttribute('aria-expanded', 'false');
  burgerBtn.innerHTML = '<i></i><i></i><i></i>';
  navWrap.appendChild(burgerBtn);

  const mobileNav = document.createElement('nav');
  mobileNav.id = 'mnav';
  mobileNav.setAttribute('aria-label', 'Chapters');
  mobileNav.innerHTML = '<ul></ul>';
  body.appendChild(mobileNav);

  const mobileNavFade = document.createElement('div');
  mobileNavFade.id = 'mnf';
  mobileNav.after(mobileNavFade);

  const mobileUl = qsRequired<HTMLUListElement>('ul', mobileNav);
  const navEntries: Array<[string, string]> = [
    ['intro', '00 Intro'],
    ...sections.map((s): [string, string] => [s.id, s.dataset.title ?? '']),
  ];

  navEntries.forEach(([id, label]) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.dataset.id = id;
    li.appendChild(btn);
    mobileUl.appendChild(li);
  });

  const mfade = document.createElement('div');
  mfade.id = 'mfade';
  mfade.setAttribute('aria-hidden', 'true');
  body.appendChild(mfade);

  let themeColorMeta = qs<HTMLMetaElement>('meta[name="theme-color"]');
  if (!themeColorMeta) {
    themeColorMeta = document.createElement('meta');
    themeColorMeta.name = 'theme-color';
    document.head.appendChild(themeColorMeta);
  }

  function isSectionDark(id: string): boolean {
    const el = document.getElementById(id);
    return Boolean(
      el && (el.classList.contains('dk') || (id === 'c03' && !el.classList.contains('inv'))),
    );
  }

  function getCurrentSection(): HTMLElement {
    let active = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= viewport.height * 0.5) {
        active = sec;
      }
    }
    return active;
  }

  function getCurrentSectionId(): string {
    const active = getCurrentSection();
    return active.id === 'c01' && deps.isIntroActive() ? 'intro' : active.id;
  }

  function setTitle(text: string): void {
    const current = titleBox.querySelector('.ct:not(.above)');
    if (current && current.textContent === text) return;
    const next = document.createElement('span');
    next.className = 'ct below';
    next.textContent = text;
    titleBox.appendChild(next);
    forceReflow(next);
    next.classList.remove('below');
    if (current) {
      current.classList.add('above');
      window.setTimeout(() => current.remove(), prefersReducedMotion ? 0 : 520);
    }
  }

  function setMobileMenuOpen(open: boolean): void {
    if (open) {
      const id = getCurrentSectionId();
      mobileNav.classList.toggle('dk', isSectionDark(id));
      qsa<HTMLButtonElement>('button', mobileUl).forEach((btn) => {
        btn.parentElement?.classList.toggle('now', btn.dataset.id === id);
      });
      mobileNav.scrollTop = 0;
    }
    mobileNav.classList.toggle('open', open);
    burgerBtn.classList.toggle('x', open);
    burgerBtn.setAttribute('aria-expanded', String(open));
    burgerBtn.setAttribute('aria-label', open ? 'Close chapters' : 'Open chapters');
    html.classList.toggle('navlock', open);
    body.classList.toggle('mnavOpen', open);
    deps.setScrollLock('mnav', open);
  }

  function jump(targetId: string): void {
    const isIntro = targetId === 'intro';
    const id = isIntro ? 'c01' : targetId;
    const el = document.getElementById(id);
    if (!el) return;

    curtain.classList.add('on');
    window.setTimeout(() => {
      let y = absoluteTop(el);
      const mobileOffset = MOBILE_JUMP_OFFSETS[id];
      if (isMobile() && mobileOffset != null) {
        y += mobileOffset * (el.offsetHeight - window.innerHeight);
      }
      if (id === 'c01') {
        y += isIntro
          ? viewport.height + 2
          : viewport.height + 0.6 * (el.offsetHeight - 2 * viewport.height);
      }
      deps.scrollToImmediate(y);
      deps.onAfterJump();
      window.setTimeout(() => curtain.classList.remove('on'), 60);
    }, 300);
  }

  // Desktop nav listeners
  currentBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navWrap.classList.toggle('open');
  });

  new MutationObserver(() => {
    currentBtn.setAttribute('aria-expanded', String(navWrap.classList.contains('open')));
  }).observe(navWrap, { attributes: true, attributeFilter: ['class'] });

  navWrap.addEventListener('mouseleave', () => navWrap.classList.remove('open'));
  document.addEventListener('click', (e) => {
    if (!navWrap.contains(e.target as Node)) navWrap.classList.remove('open');
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      navWrap.classList.remove('open');
      if (mobileNav.classList.contains('open')) setMobileMenuOpen(false);
    }
  });
  navList.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest('li');
    if (!li || !li.dataset.id) return;
    navWrap.classList.remove('open');
    jump(li.dataset.id);
  });

  // Mobile nav listeners
  burgerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileMenuOpen(!mobileNav.classList.contains('open'));
  });

  mobileUl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn || !btn.dataset.id || mobileUl.querySelector('.pick')) return;
    qsa('li', mobileUl).forEach((li) => li.classList.toggle('now', li === btn.parentElement));
    btn.parentElement?.classList.add('pick');
    window.setTimeout(
      () => {
        setMobileMenuOpen(false);
        jump(btn.dataset.id!);
        window.setTimeout(() => btn.parentElement?.classList.remove('pick'), 400);
      },
      prefersReducedMotion ? 0 : 450,
    );
  });

  // Fade band, theme-color, and iframe edge color sync
  let fadeHideTimer = 0;
  let mfadeSlowTimer = 0;
  let lastNavId = '';
  let lastEdgeBg = '';
  const isEmbeddedInner = /[?&]inner=1/.test(window.location.search) && window.parent !== window;

  function snapshotSectionRects(): DOMRect[] {
    return sections.map((sec) => sec.getBoundingClientRect());
  }

  function updateMfadeTone(rects?: DOMRect[]): void {
    const fadeHeight = 150;
    const rs = rects ?? snapshotSectionRects();
    let active = sections[0];
    for (let i = 0; i < sections.length; i++) {
      if (rs[i].top <= fadeHeight) {
        active = sections[i];
      }
    }
    mfade.classList.toggle('dk', isSectionDark(active.id));
  }

  let lastHtmlBg = '';
  function updateBarTone(rects?: DOMRect[]): void {
    const rs = rects ?? snapshotSectionRects();
    let active = sections[0];
    for (let i = 0; i < sections.length; i++) {
      if (rs[i].top <= 40) {
        active = sections[i];
      }
    }
    const color = isSectionDark(active.id) ? '#1f1e20' : '#f4f2ef';
    if (themeColorMeta && themeColorMeta.content !== color) {
      themeColorMeta.content = color;
    }
    const nextHtmlBg = isMobile() ? color : '';
    if (nextHtmlBg !== lastHtmlBg) {
      lastHtmlBg = nextHtmlBg;
      html.style.backgroundColor = nextHtmlBg;
    }
  }

  function updateFadeBand(rects?: DOMRect[]): void {
    const rs = rects ?? snapshotSectionRects();
    const vh = viewport.height;
    let need = false;
    let current: HTMLElement | undefined;
    let c15Top = Infinity;

    for (let i = 0; i < sections.length; i++) {
      const r = rs[i];
      if (!need && ((r.top > 1 && r.top < vh - 1) || (r.bottom > 1 && r.bottom < vh - 1))) {
        need = true;
      }
      if (!current && r.top <= vh * 0.5 && r.bottom > vh * 0.5) {
        current = sections[i];
      }
      if (sections[i] === c15) {
        c15Top = r.top;
      }
    }

    const noBand = Boolean(current && ['c10', 'c11', 'c13'].includes(current.id));
    const nearSources = c15Top < 160;

    if ((need || nearSources) && !noBand) {
      window.clearTimeout(fadeHideTimer);
      fadeHideTimer = 0;
      body.classList.remove('fadehide');
    } else if (!body.classList.contains('fadehide') && !fadeHideTimer) {
      fadeHideTimer = window.setTimeout(
        () => {
          fadeHideTimer = 0;
          body.classList.add('fadehide');
        },
        noBand ? 0 : 500,
      );
    }
  }

  function backgroundColorOf(el: Element | null): string | null {
    let cur = el;
    while (cur && cur.nodeType === Node.ELEMENT_NODE) {
      const bg = getComputedStyle(cur).backgroundColor;
      const nums = bg.match(/[\d.]+/g);
      if (nums && (nums.length < 4 || Number(nums[3]) > 0.5)) {
        return `rgb(${nums[0]},${nums[1]},${nums[2]})`;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function updateEdgeBg(): void {
    if (!isEmbeddedInner) return;
    const hit = document
      .elementsFromPoint(2, viewport.height / 2)
      .find((el) => !el.closest('#hd, #cursor, #clab, #hv, #snd, #navwrap'));
    const color = (hit && backgroundColorOf(hit)) || getComputedStyle(body).backgroundColor;
    if (color !== lastEdgeBg) {
      lastEdgeBg = color;
      window.parent.postMessage({ muraBg: color }, '*');
    }
  }

  let lastC03Inv = c03.classList.contains('inv');
  new MutationObserver(() => {
    const invNow = c03.classList.contains('inv');
    if (invNow !== lastC03Inv) {
      lastC03Inv = invNow;
      mfade.classList.add('slow');
      window.clearTimeout(mfadeSlowTimer);
      mfadeSlowTimer = window.setTimeout(() => mfade.classList.remove('slow'), 2400);
    }
    updateMfadeTone();
    updateBarTone();
  }).observe(c03, { attributes: true, attributeFilter: ['class'] });

  function setCurrent(rects?: DOMRect[]): void {
    const rs = rects ?? snapshotSectionRects();
    let active = sections[0];
    const halfVh = viewport.height * 0.5;
    for (let i = 0; i < sections.length; i++) {
      if (rs[i].top <= halfVh) {
        active = sections[i];
      }
    }
    const title =
      active.id === 'c01' && deps.isIntroActive() ? '00 Intro' : (active.dataset.title ?? '');
    setTitle(title);

    const track = trackForSection(active.id);
    const isSilent = !track;
    body.classList.toggle('wave', !isSilent);
    body.classList.toggle('nosnd', isSilent);

    const audio = deps.getAudio();
    if (track !== audio.getCurrentTrack()) {
      audio.updateForSection(active.id);
    }

    if (active.id !== 'c07') {
      deps.onLeaveChapter07();
    }

    body.classList.toggle('s13', active.id === 'c13');
    html.classList.toggle(
      'sbd',
      active.classList.contains('dk') || (active.id === 'c03' && !active.classList.contains('inv')),
    );

    const cid = active.id === 'c01' && deps.isIntroActive() ? 'intro' : active.id;
    if (cid !== lastNavId) {
      lastNavId = cid;
      qsa('li', navList).forEach((li) => li.classList.toggle('now', li.dataset.id === cid));
    }
  }

  function updateChrome(rects?: DOMRect[]): void {
    const rs = rects ?? snapshotSectionRects();
    const scrollY = window.scrollY;
    const c01Top = c01.offsetTop;
    const vh = viewport.height;

    updateFadeBand(rs);
    updateMfadeTone(rs);
    updateBarTone(rs);
    updateEdgeBg();

    body.classList.toggle('covered', scrollY >= c01Top + vh * 0.02);
    body.classList.toggle('fadeok', scrollY >= c01Top + vh * 0.98);

    // Apply .in class changes in a single write pass after all rect reads
    for (let i = 0; i < sections.length; i++) {
      const top = rs[i].top;
      if (top < vh * 0.55) {
        sections[i].classList.add('in');
      } else if (top > vh * 0.98) {
        sections[i].classList.remove('in');
      }
    }
  }

  /** Batched single-snapshot update for scroll frames (avoids ~60 redundant rect reads/frame). */
  function updateOnScroll(): void {
    const rects = snapshotSectionRects();
    updateChrome(rects);
    setCurrent(rects);
  }

  const initRects = snapshotSectionRects();
  updateMfadeTone(initRects);
  updateBarTone(initRects);

  return {
    sections,
    getCurrentSection,
    getCurrentSectionId,
    setCurrent,
    updateChrome,
    updateOnScroll,
    jump,
    setMobileMenuOpen,
  };
}
