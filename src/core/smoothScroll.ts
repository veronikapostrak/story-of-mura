import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { isMobile, isTouchDevice, prefersReducedMotion } from './dom';

export interface SmoothScrollController {
  isActive(): boolean;
  getScrollY(): number;
  scrollToImmediate(y: number): void;
  setLock(reason: string, locked: boolean): void;
  resize(): void;
}

/**
 * Desktop-only Lenis smooth scrolling synchronized with GSAP ScrollTrigger.
 * Mobile and touch devices stay on 100% native scrolling.
 */
export function createSmoothScroll(onScroll: () => void): SmoothScrollController {
  const locks = new Set<string>();
  let lenis: Lenis | null = null;

  const shouldEnable = (): boolean => !isMobile() && !isTouchDevice && !prefersReducedMotion;

  const onTick = (time: number): void => {
    lenis?.raf(time * 1000);
  };

  function mount(): void {
    if (lenis || !shouldEnable()) return;
    lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 1,
    });
    lenis.on('scroll', () => {
      ScrollTrigger.update();
      onScroll();
    });
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
    if (locks.size > 0) {
      lenis.stop();
    }
  }

  function unmount(): void {
    if (!lenis) return;
    gsap.ticker.remove(onTick);
    lenis.destroy();
    lenis = null;
  }

  function setLock(reason: string, locked: boolean): void {
    if (locked) {
      locks.add(reason);
    } else {
      locks.delete(reason);
    }
    if (!lenis) return;
    if (locks.size > 0) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }

  function scrollToImmediate(y: number): void {
    if (lenis) {
      lenis.scrollTo(y, { immediate: true, force: true });
      ScrollTrigger.update();
    } else {
      window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    }
  }

  function getScrollY(): number {
    return lenis ? lenis.scroll : window.scrollY;
  }

  function resize(): void {
    if (shouldEnable()) {
      if (!lenis) {
        mount();
      } else {
        lenis.resize();
      }
    } else if (lenis) {
      unmount();
    }
  }

  mount();

  return {
    isActive: () => Boolean(lenis),
    getScrollY,
    scrollToImmediate,
    setLock,
    resize,
  };
}
