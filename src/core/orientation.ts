import type { AudioController } from './audio';
import { qs, qsa } from './dom';

/** Shows the Mura care-label rotate prompt on small touch devices held in landscape. */
export function initOrientationGuard(
  audio: AudioController,
  onScrollLock?: (locked: boolean) => void,
): void {
  const overlay = qs<HTMLElement>('#rot');
  if (!overlay) return;

  const touchMq = matchMedia('(hover: none) and (pointer: coarse)');
  let visible = false;
  let debounceTimer = 0;
  let pausedVideos: HTMLVideoElement[] = [];

  const shouldShow = (): boolean =>
    touchMq.matches &&
    window.innerWidth > window.innerHeight &&
    Math.min(window.screen.width, window.screen.height) <= 1100;

  function show(): void {
    visible = true;
    overlay!.classList.add('vis');
    requestAnimationFrame(() => overlay!.classList.add('on'));
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    onScrollLock?.(true);
    pausedVideos = qsa<HTMLVideoElement>('video').filter((v) => !v.paused);
    pausedVideos.forEach((v) => v.pause());
    audio.suspend();
  }

  function hide(): void {
    visible = false;
    overlay!.classList.remove('on', 'vis');
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    onScrollLock?.(false);
    pausedVideos.forEach((v) => {
      void v.play().catch(() => {});
    });
    pausedVideos = [];
    audio.resume();
  }

  function check(): void {
    const want = shouldShow();
    if (want && !visible) show();
    else if (!want && visible) hide();
  }

  const scheduleCheck = (): void => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(check, 120);
  };

  window.addEventListener('resize', scheduleCheck);
  window.addEventListener('orientationchange', scheduleCheck);
  window.screen.orientation?.addEventListener?.('change', scheduleCheck);
  check();
}
