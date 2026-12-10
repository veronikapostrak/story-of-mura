import { ARCHIVE_LABELS, type LabelOrientation, type LabelSpec } from '../data/labels';
import { clamp, isMobile, qs, qsRequired } from '../core/dom';
import { flashArrow } from '../core/slider';

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Arranges portrait and landscape labels in a visually balanced shuffled grid. */
function buildBalancedLabelOrder(): string[] {
  const portraits = shuffle(ARCHIVE_LABELS.filter((l) => l.orientation === 'P'));
  const landscapes = shuffle(ARCHIVE_LABELS.filter((l) => l.orientation === 'L'));
  const ordered: LabelSpec[] = [];
  const columns = 12;

  while (portraits.length || landscapes.length) {
    const n = ordered.length;
    const prev1 = ordered[n - 1];
    const prev2 = ordered[n - 2];
    const above = ordered[n - columns];

    const avoidSame = (o: LabelOrientation): boolean =>
      Boolean(
        (prev1?.orientation === o && prev2?.orientation === o) ||
        (above?.orientation === o && Math.random() < 0.6),
      );

    const pProb = portraits.length / (portraits.length + landscapes.length);
    let pick: LabelOrientation = Math.random() < pProb ? 'P' : 'L';
    if (avoidSame(pick)) pick = pick === 'P' ? 'L' : 'P';
    if (pick === 'P' && !portraits.length) pick = 'L';
    if (pick === 'L' && !landscapes.length) pick = 'P';

    const next = (pick === 'P' ? portraits : landscapes).pop();
    if (next) ordered.push(next);
  }

  return ordered.map((item) => item.id);
}

export function initChapter14(onScrollLock?: (locked: boolean) => void): void {
  const grid = qsRequired<HTMLElement>('#lg14');
  const lightbox = qsRequired<HTMLElement>('#lbx');
  const lightboxImg = qsRequired<HTMLImageElement>('img', lightbox);
  const prevBtn = qsRequired<HTMLButtonElement>('#lbL');
  const nextBtn = qsRequired<HTMLButtonElement>('#lbR');
  const closeBtn = qsRequired<HTMLButtonElement>('#lbX');
  const backdrop = qsRequired<HTMLElement>('.bd', lightbox);

  const labelIds = buildBalancedLabelOrder();
  const total = labelIds.length;
  let currentIndex = -1;

  function positionCloseButton(): void {
    const w = lightboxImg.clientWidth;
    const h = lightboxImg.clientHeight;
    if (!w || !h) return;
    const offset = Math.round(Math.min(w, h) * 0.053 + (isMobile() ? 8 : 14));
    lightbox.style.setProperty('--xo', `${offset}px`);
  }

  function setLightboxIndex(index: number): void {
    currentIndex = clamp(index, 0, total - 1);
    const active = currentIndex;
    const id = labelIds[active];

    lightboxImg.src = `assets/labels/${id}_t.webp`;
    const full = new Image();
    full.src = `assets/labels/${id}.webp`;
    const decodePromise = full.decode ? full.decode() : Promise.resolve();
    void decodePromise
      .catch(() => {})
      .then(() => {
        if (currentIndex === active) {
          lightboxImg.src = full.src;
        }
      });

    prevBtn.disabled = currentIndex <= 0;
    nextBtn.disabled = currentIndex >= total - 1;
  }

  function openLightbox(index: number): void {
    setLightboxIndex(index);
    requestAnimationFrame(positionCloseButton);
    lightbox.classList.add('on');
    document.documentElement.classList.add('navlock');
    onScrollLock?.(true);
  }

  function closeLightbox(): void {
    lightbox.classList.remove('on');
    document.documentElement.classList.remove('navlock');
    onScrollLock?.(false);
  }

  function stepLightbox(delta: number): void {
    const next = clamp(currentIndex + delta, 0, total - 1);
    if (next === currentIndex) return;
    lightboxImg.animate(
      [
        { opacity: 0.25, transform: `translateX(${delta * 24}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 320, easing: 'cubic-bezier(.2,.75,.25,1)' },
    );
    setLightboxIndex(next);
  }

  labelIds.forEach((id, idx) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lb';
    button.setAttribute('aria-label', 'Enlarge Mura label');
    button.style.setProperty('--r', `${(((idx * 37) % 7) - 3 || 2) * 0.9}deg`);
    button.style.setProperty('--d', `${((idx * 7) % 11) * 55}ms`);
    button.innerHTML = `<img src="assets/labels/${id}_t.webp" alt="Mura clothing label" loading="lazy" draggable="false">`;
    button.addEventListener('click', () => openLightbox(idx));
    grid.appendChild(button);
  });

  lightboxImg.addEventListener('load', positionCloseButton);
  window.addEventListener('resize', positionCloseButton);

  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    stepLightbox(-1);
    flashArrow(prevBtn);
  });

  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    stepLightbox(1);
    flashArrow(nextBtn);
  });

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeLightbox();
  });

  backdrop.addEventListener('click', closeLightbox);

  window.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('on')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') stepLightbox(-1);
    else if (e.key === 'ArrowRight') stepLightbox(1);
  });

  // Swipe inside lightbox
  let swipeStartX: number | null = null;
  let swipeStartY = 0;

  lightbox.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
  });

  lightbox.addEventListener('pointerup', (e) => {
    if (swipeStartX === null) return;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    swipeStartX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      stepLightbox(dx < 0 ? 1 : -1);
    }
  });

  lightbox.addEventListener('dragstart', (e) => e.preventDefault());

  // Click-to-copy email address below "Send a photo" CTA
  const copyBtn = qs<HTMLButtonElement>('#copyEmail');
  const copyStatus = qs<HTMLElement>('#copyEmailStatus');
  let copyTimer = 0;

  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const email = copyBtn.dataset.email ?? copyBtn.textContent?.trim() ?? '';
      if (!email) return;

      const showCopied = (): void => {
        if (!copyStatus) return;
        copyStatus.textContent = 'Copied';
        copyStatus.classList.add('on');
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          copyStatus.classList.remove('on');
        }, 2000);
      };

      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(email)
          .then(showCopied)
          .catch(() => {
            fallbackCopy(email);
            showCopied();
          });
      } else {
        fallbackCopy(email);
        showCopied();
      }
    });
  }
}

function fallbackCopy(text: string): void {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch {
    // Ignore
  }
  ta.remove();
}
