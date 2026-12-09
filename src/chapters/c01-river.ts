import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  isMobileTapAllowed,
  prefersReducedMotion,
  qs,
  qsRequired,
  segment,
  viewport,
} from '../core/dom';
import { createTypewriter } from '../core/textEffects';

export interface Chapter01Controller {
  isIntroActive(): boolean;
  update(): void;
  startLoader(onReady: () => void): void;
}

const RIVER_DRAW_MS = 4500;
const RIVER_HOLD_MS = 3000;
const RIVER_FADE_MS = 500;
const RIVER_CYCLE_MS = RIVER_DRAW_MS + RIVER_HOLD_MS + RIVER_FADE_MS;

export function initChapter01(): Chapter01Controller {
  const section = qsRequired<HTMLElement>('#c01');
  const cloth = qsRequired<SVGSVGElement>('#cloth');
  const clothPath = qsRequired<SVGPathElement>('#clothPath');
  const loader = qsRequired<HTMLElement>('#loader');
  const logo = qsRequired<HTMLElement>('#logo');
  const hint = qsRequired<HTMLElement>('#hint');
  const river = qsRequired<SVGPathElement>('#river');
  const mapBox = qsRequired<HTMLElement>('#mapBox');
  const dot = qsRequired<HTMLElement>('#dot');
  const intro = qsRequired<HTMLElement>('#intro');
  const msLab = qsRequired<HTMLElement>('#msLab');

  const tw1 = createTypewriter(qsRequired<HTMLElement>('#rTxt1'));
  const tw2 = createTypewriter(qsRequired<HTMLElement>('#rTxt2'));

  // Precompute river polyline segments for reliable iOS progressive drawing (no stroke-dasharray artifacts)
  const rawPoints = (river.getAttribute('d') ?? '')
    .match(/-?[\d.]+,-?[\d.]+/g)
    ?.map((pair) => pair.split(',').map(Number) as [number, number]) ?? [[0, 0]];
  const cumLen: number[] = [0];
  for (let i = 1; i < rawPoints.length; i++) {
    cumLen.push(
      cumLen[i - 1] +
        Math.hypot(rawPoints[i][0] - rawPoints[i - 1][0], rawPoints[i][1] - rawPoints[i - 1][1]),
    );
  }
  const totalRiverLen = cumLen[cumLen.length - 1] || 1;
  const pointStrings = rawPoints.map(([x, y]) => `${x},${y}`);

  let lastRiverLen = -1;
  let introActive = true;
  let clothProgress = -1;
  let clothRaf = 0;
  const clothStartTime = performance.now();

  let riverStartTime = 0;
  let riverRaf = 0;

  function drawRiverFraction(fraction: number): void {
    const targetLen = fraction * totalRiverLen;
    if (targetLen === lastRiverLen) return;
    lastRiverLen = targetLen;

    if (targetLen <= 0) {
      river.setAttribute('d', `M${pointStrings[0]}`);
      river.style.visibility = 'hidden';
      return;
    }

    river.style.visibility = '';
    let idx = 1;
    while (idx < cumLen.length - 1 && cumLen[idx] < targetLen) idx++;
    const a = rawPoints[idx - 1];
    const b = rawPoints[idx];
    const ratio = Math.min(1, (targetLen - cumLen[idx - 1]) / (cumLen[idx] - cumLen[idx - 1] || 1));
    const x = (a[0] + (b[0] - a[0]) * ratio).toFixed(1);
    const y = (a[1] + (b[1] - a[1]) * ratio).toFixed(1);
    river.setAttribute('d', `M${pointStrings.slice(0, idx).join(' L')} L${x},${y}`);
  }

  function setRiverVisual(progress: number, fade: number): void {
    const clamped = clamp(progress);
    drawRiverFraction(clamped);
    river.style.opacity = String(fade);
    dot.style.transform = `scale(${easeOutCubic(segment(progress, 0.9, 1))})`;
    dot.style.opacity = String(fade);
    msLab.style.opacity = String(segment(progress, 0.94, 1) * fade);
  }

  function setRiverParagraph(elapsedMs: number): void {
    tw2.setProgress(0, 1);
    if (elapsedMs < 0) {
      tw1.setProgress(0, 1);
      return;
    }
    tw1.setProgress(prefersReducedMotion ? 1 : elapsedMs / Math.max(1, tw1.durationMs), 1);
  }

  function tickRiver(): void {
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > viewport.height) {
      setRiverRunning(false);
      return;
    }
    const elapsed = performance.now() - riverStartTime;
    if (prefersReducedMotion) {
      setRiverVisual(1, 1);
    } else {
      const riverElapsed = elapsed - 400;
      if (riverElapsed < 0) {
        setRiverVisual(0, 1);
      } else {
        const cyclePos = riverElapsed % RIVER_CYCLE_MS;
        const fade =
          cyclePos > RIVER_DRAW_MS + RIVER_HOLD_MS
            ? 1 - (cyclePos - RIVER_DRAW_MS - RIVER_HOLD_MS) / RIVER_FADE_MS
            : 1;
        setRiverVisual(cyclePos / RIVER_DRAW_MS, fade);
      }
    }
    setRiverParagraph(elapsed - 700);
    riverRaf = requestAnimationFrame(tickRiver);
  }

  function setRiverRunning(active: boolean): void {
    if (active === Boolean(riverRaf)) return;
    section.classList.toggle('rgo', active);
    if (active) {
      riverStartTime = performance.now();
      riverRaf = requestAnimationFrame(tickRiver);
    } else {
      cancelAnimationFrame(riverRaf);
      riverRaf = 0;
      setRiverVisual(0, 1);
      setRiverParagraph(-1);
    }
  }

  let lastClipState = '';
  function clipLoader(pc: number): void {
    if (pc <= 0) {
      if (lastClipState !== 'none') {
        lastClipState = 'none';
        loader.style.clipPath = 'none';
      }
      return;
    }
    if (pc >= 1) {
      if (lastClipState !== 'hidden') {
        lastClipState = 'hidden';
        loader.style.clipPath = 'inset(0 0 100% 0)';
      }
      return;
    }

    lastClipState = 'anim';
    const w = window.innerWidth;
    const h = viewport.height;
    cloth.setAttribute('viewBox', `0 0 ${w} ${h}`);
    clothPath.setAttribute('d', '');

    const eased = easeOutCubic(pc);
    const y0 = (h + 60) * (1 - eased) - 30 * (1 - eased);
    const amp = Math.sin(Math.PI * Math.min(1, pc * 1.15)) * h * 0.065;
    const tilt = (1 - eased) * h * 0.09;
    const t = (performance.now() - clothStartTime) / 1000;

    let path = `M0,0 L${w},0`;
    const steps = 48;
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const x = u * w;
      const wave =
        0.55 * Math.sin(u * Math.PI * 2 * 1.25 + t * 1.7) +
        0.3 * Math.sin(u * Math.PI * 2 * 2.6 - t * 2.4 + 1) +
        0.15 * Math.sin(u * Math.PI * 2 * 5.1 + t * 3.1);
      const y = y0 + tilt * (u - 0.5) - amp * wave;
      path += ` L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    loader.style.clipPath = `path('${path} Z')`;
  }

  // Only animate cloth wave while loader is actively mid-curtain (0 < pc < 1) — zero idle RAF!
  function ensureClothAnimation(pc: number): void {
    const active = pc > 0 && pc < 1;
    if (active && !clothRaf) {
      const loop = (): void => {
        if (clothProgress > 0 && clothProgress < 1) {
          clipLoader(clothProgress);
          clothRaf = requestAnimationFrame(loop);
        } else {
          clothRaf = 0;
        }
      };
      clothRaf = requestAnimationFrame(loop);
    } else if (!active && clothRaf) {
      cancelAnimationFrame(clothRaf);
      clothRaf = 0;
    }
  }

  let lastLoaderHidden = false;
  let maskCleared = false;

  function update(): void {
    const rect = section.getBoundingClientRect();
    const scrolled = -rect.top;
    const pc = clamp(scrolled / viewport.height);
    clothProgress = pc;

    clipLoader(pc);
    ensureClothAnimation(pc);

    document.body.classList.toggle('rev', pc > 0.01);
    const loaderHidden = pc >= 1;
    if (loaderHidden !== lastLoaderHidden) {
      lastLoaderHidden = loaderHidden;
      loader.style.visibility = loaderHidden ? 'hidden' : 'visible';
      cloth.style.visibility = loaderHidden ? 'hidden' : 'visible';
    }
    if (!loaderHidden) {
      logo.style.transform = `translate(-50%, calc(-50% - ${pc * 9}vh)) scale(${1 - pc * 0.06})`;
      hint.style.visibility = pc > 0.02 ? 'hidden' : 'visible';
    }

    const p = clamp((scrolled - viewport.height) / (rect.height - 2 * viewport.height));
    const introOut = introActive
      ? p >= 0.25 || rect.bottom < viewport.height * 0.5
      : p >= 0.16 || rect.bottom < viewport.height * 0.5;
    if (introOut !== intro.classList.contains('out')) {
      intro.classList.toggle('out', introOut);
      intro.classList.toggle('gone', introOut);
    }
    introActive = !introOut;
    document.body.classList.toggle('introOn', introActive);

    setRiverRunning(introOut && rect.bottom > 0);
    if (!maskCleared) {
      maskCleared = true;
      mapBox.style.webkitMaskImage = 'none';
      mapBox.style.maskImage = 'none';
    }
  }

  mapBox.addEventListener('click', () => {
    if (isMobileTapAllowed()) mapBox.classList.toggle('tap');
  });

  setRiverVisual(0, 1);

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom top',
    onUpdate: update,
    onLeave: () => setRiverRunning(false),
  });

  // GSAP-powered loader SVG draw-in + 5s idle replay loop + unlock
  function animateLogoOnce(): Promise<void> {
    const wdRect = qsRequired<SVGRectElement>('#wdR');
    const ovPath = qsRequired<SVGPathElement>('#ovR');

    if (prefersReducedMotion) {
      wdRect.setAttribute('width', '742');
      const ring = qs<SVGPathElement>('#logo svg path[mask]');
      ring?.removeAttribute('mask');
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const state = { w: 0, dash: 0 };
      const ring =
        qs<SVGPathElement>('#logo svg path[mask]') ?? qs<SVGPathElement>('#logo svg [data-mk]');
      if (ring && !ring.getAttribute('mask') && ring.dataset.mk) {
        ring.setAttribute('mask', ring.dataset.mk);
      }
      ovPath.style.visibility = 'hidden';
      ovPath.style.strokeDasharray = '0 99999';
      wdRect.setAttribute('width', '0');

      const ringLen = ovPath.getTotalLength();

      const tl = gsap.timeline({
        onComplete: () => {
          if (ring) {
            if (!ring.dataset.mk) {
              ring.dataset.mk = ring.getAttribute('mask') ?? '';
            }
            ring.removeAttribute('mask');
          }
          resolve();
        },
      });

      tl.to(state, {
        w: 1,
        duration: 1.3,
        ease: easeInOutCubic,
        onUpdate: () => wdRect.setAttribute('width', (state.w * 742).toFixed(1)),
      })
        .call(() => {
          ovPath.style.strokeDasharray = `${ringLen} ${ringLen + 40}`;
          ovPath.style.strokeDashoffset = String(ringLen + 20);
          ovPath.style.visibility = 'visible';
        })
        .to(state, {
          dash: 1,
          duration: 1.1,
          ease: easeInOutCubic,
          onUpdate: () => {
            ovPath.style.strokeDashoffset = ((1 - state.dash) * (ringLen + 20)).toFixed(2);
          },
        });
    });
  }

  function scheduleReplay(): void {
    if (prefersReducedMotion) return;
    window.setTimeout(() => {
      if (window.scrollY > 2) {
        scheduleReplay();
        return;
      }
      void animateLogoOnce().then(scheduleReplay);
    }, 5000);
  }

  function startLoader(onReady: () => void): void {
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', () => resolve(), { once: true });
    });

    const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 5000));

    void Promise.all([animateLogoOnce(), Promise.race([loaded, timeout])]).then(() => {
      document.documentElement.classList.remove('lock');
      hint.classList.add('on');
      onReady();
      scheduleReplay();
    });
  }

  return {
    isIntroActive: () => introActive,
    update,
    startLoader,
  };
}
