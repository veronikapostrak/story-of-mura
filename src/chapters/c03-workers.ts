import {
  clamp,
  easeInOutQuad,
  isMobile,
  prefersReducedMotion,
  qsRequired,
  viewport,
} from '../core/dom';
import { CHAR_MS, createTypewriter } from '../core/textEffects';

export interface Chapter03Controller {
  getStage(): number;
  resize(): void;
  update(progress: number): void;
}

export function initChapter03(): Chapter03Controller {
  const section = qsRequired<HTMLElement>('#c03');
  const yearEl = qsRequired<HTMLElement>('#yr3');
  const textBox = qsRequired<HTMLElement>('#t3');
  const textA = qsRequired<HTMLElement>('#t3a');
  const textB = qsRequired<HTMLElement>('#t3b');
  const workerPhoto = qsRequired<HTMLElement>('#wk3');
  const protestPhoto = qsRequired<HTMLElement>('#pr3');
  const factoryOpenSpan = qsRequired<HTMLElement>('#fso');

  const twA = createTypewriter(textA);
  const twB = createTypewriter(textB);
  const fsoChars = factoryOpenSpan.querySelectorAll<HTMLSpanElement>('.tc');
  const fsoEndIndex = fsoChars.length ? twB.chars.indexOf(fsoChars[fsoChars.length - 1]) + 1 : 0;

  let stage = 0; // 0 = idle, 1 = 1947, 2 = 1948
  let t1Start = 0;
  let t2Start = 0;
  let rafId = 0;
  let armed = false;
  let pendingStage2 = false;
  let yearShown = '';
  let yearSwapTimer = 0;
  let lastUlStr = '0';

  workerPhoto.addEventListener('mouseenter', () => {
    workerPhoto.style.setProperty('--tilt', `${(Math.random() * 6 - 3).toFixed(2)}deg`);
  });
  protestPhoto.addEventListener('mouseenter', () => {
    protestPhoto.style.setProperty('--tilt', `${(Math.random() * 6 - 3).toFixed(2)}deg`);
  });

  function setYear(nextYear: string): void {
    if (nextYear === yearShown) return;
    const isFirst = !yearShown;
    yearShown = nextYear;
    window.clearTimeout(yearSwapTimer);
    if (isFirst || prefersReducedMotion) {
      yearEl.textContent = nextYear;
      return;
    }
    yearEl.style.transition = 'opacity .2s ease';
    yearEl.style.opacity = '0';
    yearSwapTimer = window.setTimeout(() => {
      yearEl.textContent = yearShown;
      yearEl.style.opacity = '1';
    }, 200);
  }

  function reset(): void {
    stage = 0;
    armed = false;
    pendingStage2 = false;
    yearEl.style.transform = '';
    textBox.style.transform = '';
    yearShown = '';
    setYear('1947');
    yearEl.style.transition = 'none';
    yearEl.style.opacity = '0';
    workerPhoto.classList.remove('on');
    protestPhoto.classList.remove('on');
    section.classList.remove('s1', 's2', 'inv');
    twA.setProgress(0, 1);
    twB.setProgress(0, 0);
    textB.style.pointerEvents = 'none';
    lastUlStr = '0';
    factoryOpenSpan.style.setProperty('--ul', '0');
  }

  function tick(): void {
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      reset();
      rafId = 0;
      return;
    }

    const now = performance.now();
    if (stage === 0) {
      const mobile = isMobile();
      const triggerTop = mobile ? viewport.height * 0.25 : viewport.height * 0.12;
      if (armed && rect.top <= triggerTop) {
        stage = 1;
        t1Start = now;
        armed = false;
      } else if (rect.top > triggerTop) {
        rafId = 0;
        return;
      }
    }

    if (pendingStage2 && stage === 1 && now - t1Start > 1200) {
      stage = 2;
      t2Start = now;
      pendingStage2 = false;
    }

    if (stage === 1) {
      setYear('1947');
      if (yearEl.style.opacity === '0' && yearShown === '1947') {
        yearEl.style.transition = 'opacity 1.1s ease';
        yearEl.style.opacity = '1';
      }
    } else if (stage === 2) {
      setYear(String(prefersReducedMotion || now - t2Start > 350 ? 1948 : 1947));
    }

    workerPhoto.classList.toggle('on', stage === 1);
    protestPhoto.classList.toggle('on', stage === 2);
    section.classList.toggle('s1', stage === 1);
    section.classList.toggle('s2', stage === 2);

    if (stage === 1) {
      twA.setProgress(
        prefersReducedMotion ? 1 : (now - t1Start - 700) / Math.max(1, twA.durationMs),
        1,
      );
    } else if (textA.style.opacity !== '0') {
      textA.style.opacity = '0';
    }

    let stageDone = false;
    if (stage === 1) {
      stageDone = !pendingStage2 && twA.count >= twA.chars.length;
    }

    if (stage === 2) {
      twB.setProgress(
        prefersReducedMotion ? 1 : (now - t2Start - 500) / Math.max(1, twB.durationMs),
        1,
      );
      if (textB.style.pointerEvents !== 'auto') textB.style.pointerEvents = 'auto';
      const ul = prefersReducedMotion
        ? 1
        : easeInOutQuad(clamp((now - (t2Start + 500 + fsoEndIndex * CHAR_MS)) / 900));
      const ulStr = ul.toFixed(3);
      if (ulStr !== lastUlStr) {
        lastUlStr = ulStr;
        factoryOpenSpan.style.setProperty('--ul', ulStr);
      }
      section.classList.toggle('inv', ul >= 1);
      stageDone =
        twB.count >= twB.chars.length && ul >= 1 && (prefersReducedMotion || now - t2Start > 350);
    } else {
      twB.setProgress(0, 0);
      if (textB.style.pointerEvents !== 'none') textB.style.pointerEvents = 'none';
      if (lastUlStr !== '0') {
        lastUlStr = '0';
        factoryOpenSpan.style.setProperty('--ul', '0');
      }
      section.classList.remove('inv');
    }

    if (stageDone) {
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function update(progress: number): void {
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      if (stage !== 0 || armed) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        reset();
      }
      return;
    }
    const now = performance.now();

    const mobile = isMobile();
    if (stage === 0) {
      const triggerTop = mobile ? viewport.height * 0.25 : viewport.height * 0.12;
      armed = rect.top <= triggerTop;
    }
    if (armed && !rafId) rafId = requestAnimationFrame(tick);

    const enterStage2 = mobile ? 0.26 : 0.18;
    const revertStage1 = mobile ? 0.12 : 0.08;
    let needsTick = false;
    if (stage === 1 && progress >= enterStage2) {
      if (!pendingStage2) needsTick = true;
      pendingStage2 = true;
    } else if (progress < revertStage1) {
      pendingStage2 = false;
      if (stage === 2) {
        stage = 1;
        t1Start = now - 1e5;
        needsTick = true;
      }
    }
    if (!rafId && needsTick) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function resize(): void {
    const mobile = isMobile();
    const yearBottom = yearEl.offsetTop + yearEl.offsetHeight;
    const textBottom =
      textBox.offsetTop +
      Math.max(textA.offsetTop + textA.offsetHeight, textB.offsetTop + textB.offsetHeight);
    const headerBottom = mobile ? textBottom : Math.max(yearBottom, textBottom);
    const captionReserve = mobile ? 80 : Math.max(28, viewport.height * 0.045) + 40;
    const maxWidth = mobile
      ? viewport.width - 48
      : Math.min(viewport.width * 0.55, viewport.height * 0.9);

    // Keep clean breathing room below both #yr3 and #t3, accounting for the ~2.5deg rotated corner on desktop
    const baseGap = mobile ? 32 : 28;
    const estAvail = Math.max(120, viewport.height - captionReserve - (headerBottom + baseGap));
    const estWidth = Math.max(200, Math.min(maxWidth, (estAvail * 1600) / 1100));
    const rotLift = mobile ? 0 : Math.ceil((estWidth / 2) * Math.sin((2.5 * Math.PI) / 180));
    const top = headerBottom + baseGap + rotLift;
    const availableHeight = Math.max(120, viewport.height - captionReserve - top);

    const protestWidth = Math.max(200, Math.min(maxWidth, (availableHeight * 1600) / 1100));
    const workerWidth = Math.max(200, Math.min(maxWidth, (availableHeight * 1006) / 681));

    protestPhoto.style.setProperty('--pw', `${protestWidth}px`);
    protestPhoto.style.setProperty('--pt', `${top}px`);
    workerPhoto.style.top = '';
    workerPhoto.style.setProperty('--ww', `${workerWidth}px`);
    workerPhoto.style.setProperty('--wt', `${top}px`);
  }

  reset();

  return {
    getStage: () => stage,
    resize,
    update,
  };
}
