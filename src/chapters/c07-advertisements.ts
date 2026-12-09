import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { AudioController } from '../core/audio';
import { isMobile, prefersReducedMotion, qsRequired, segment, viewport } from '../core/dom';

export interface Chapter07Controller {
  update(): void;
  resize(): void;
  leaveSection(): void;
  isUserPaused(): boolean;
}

export function initChapter07(audio: AudioController): Chapter07Controller {
  const section = qsRequired<HTMLElement>('#c07');
  const vbox = qsRequired<HTMLElement>('#vbox');
  const heading = qsRequired<HTMLElement>('#h07');
  const caption = qsRequired<HTMLElement>('#cap07');
  const textEl = qsRequired<HTMLElement>('#t07');
  const adVideo = qsRequired<HTMLVideoElement>('#ad');
  const soundBtn = qsRequired<HTMLButtonElement>('#vbtn');
  const playBtn = qsRequired<HTMLButtonElement>('#vplay');
  const enlargeBtn = qsRequired<HTMLButtonElement>('#vbig');

  let videoActive = false;
  let enlarged = false;
  let userPaused = prefersReducedMotion;
  let videoInView = false;
  let flashTimer = 0;
  let lastMobileGeomKey = '';
  let desktopStylesCleared = false;

  function layoutVideoBox(): void {
    if (enlarged) {
      vbox.style.left = '0px';
      vbox.style.top = '0px';
      vbox.style.width = `${viewport.width}px`;
      vbox.style.height = `${viewport.height}px`;
      return;
    }
    const bw = Math.min(viewport.width * 0.58, viewport.height * 0.66 * 1.327);
    const bh = bw / 1.327;
    const bx = (viewport.width - bw) / 2;
    const by = Math.max(
      viewport.height * 0.128,
      (viewport.height - bh) / 2 - viewport.height * 0.06,
    );
    vbox.style.left = `${bx}px`;
    vbox.style.top = `${by}px`;
    vbox.style.width = `${bw}px`;
    vbox.style.height = `${bh}px`;
    textEl.style.top = `${by + bh + Math.max(24, viewport.height * 0.035)}px`;
  }

  function setEnlarged(on: boolean): void {
    enlarged = on;
    section.classList.toggle('big7', on);
    document.body.classList.toggle('big7', on);
    enlargeBtn.setAttribute('aria-label', on ? 'Make video smaller' : 'Enlarge video');
    layoutVideoBox();
  }

  function syncPlayButton(): void {
    const paused = adVideo.paused;
    playBtn.classList.toggle('paused', paused);
    playBtn.setAttribute('aria-label', paused ? 'Play video' : 'Pause video');
  }

  function flashMobilePlayIcon(): void {
    playBtn.classList.add('show');
    window.clearTimeout(flashTimer);
    if (!adVideo.paused) {
      flashTimer = window.setTimeout(() => playBtn.classList.remove('show'), 1300);
    }
  }

  function syncSoundButtonParent(): void {
    const desired = isMobile() ? document.body : vbox;
    if (soundBtn.parentNode !== desired) {
      desired.appendChild(soundBtn);
    }
  }

  playBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (adVideo.paused) {
      userPaused = false;
      void adVideo.play().catch(() => {});
    } else {
      userPaused = true;
      adVideo.pause();
    }
  });

  adVideo.addEventListener('play', syncPlayButton);
  adVideo.addEventListener('pause', () => {
    syncPlayButton();
    if (isMobile()) flashMobilePlayIcon();
  });

  vbox.addEventListener('mousemove', (e) => {
    const rect = vbox.getBoundingClientRect();
    const nearCenter =
      Math.abs(e.clientX - (rect.left + rect.width / 2)) <= 110 &&
      Math.abs(e.clientY - (rect.top + rect.height / 2)) <= 110;
    playBtn.classList.toggle('near', nearCenter);
  });
  vbox.addEventListener('mouseleave', () => playBtn.classList.remove('near'));

  enlargeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setEnlarged(!enlarged);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && enlarged) setEnlarged(false);
  });

  window.addEventListener('resize', () => {
    if (!isMobile() && videoActive) layoutVideoBox();
  });

  vbox.addEventListener('click', (e) => {
    if (!isMobile() || (e.target as HTMLElement).closest('#vbtn')) return;
    if (adVideo.paused) {
      userPaused = false;
      void adVideo.play().catch(() => {
        adVideo.muted = true;
        void adVideo.play().catch(() => {});
      });
    } else {
      userPaused = true;
      adVideo.pause();
    }
    flashMobilePlayIcon();
  });

  function progressFromRect(rect: DOMRect): number {
    const distance = rect.height - viewport.height;
    return distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : rect.top < 0 ? 1 : 0;
  }

  function layoutMobileBox(): void {
    const geomKey = `${viewport.width}|${viewport.height}`;
    if (geomKey === lastMobileGeomKey) return;
    lastMobileGeomKey = geomKey;

    const bw = Math.min(viewport.width - 48, viewport.height * 0.66 * 1.327);
    const bh = bw / 1.327;
    const bx = (viewport.width - bw) / 2;
    const by = Math.max(
      viewport.height * 0.128,
      (viewport.height - bh) / 2 - viewport.height * 0.06,
    );
    vbox.style.left = `${bx}px`;
    vbox.style.top = `${by}px`;
    vbox.style.width = `${bw}px`;
    vbox.style.height = `${bh}px`;
    textEl.style.top = `${by + bh + Math.max(24, viewport.height * 0.035)}px`;
  }

  function updateMobile(): void {
    desktopStylesCleared = false;
    const rect = section.getBoundingClientRect();
    const p = progressFromRect(rect);
    const inV =
      rect.top < viewport.height * 0.6 &&
      rect.bottom > viewport.height * 0.4 &&
      p > 0.01 &&
      p < 0.98;

    heading.style.opacity = String(1 - segment(p, 0, 0.04));
    heading.style.pointerEvents = p > 0.03 ? 'none' : '';

    const vo = segment(p, 0.02, 0.08);
    vbox.style.opacity = String(vo);
    vbox.style.pointerEvents = vo > 0.5 ? 'auto' : 'none';

    layoutMobileBox();

    caption.style.opacity = String(vo * (1 - segment(p, 0.9, 0.97)));
    soundBtn.style.opacity = String(vo);
    soundBtn.style.pointerEvents = vo > 0.5 ? 'auto' : 'none';

    textEl.classList.add('fadeup');
    textEl.classList.toggle('on', p > 0.08);

    document.body.classList.toggle('vid7', vo > 0.5);

    if (inV !== videoInView) {
      videoInView = inV;
      if (inV) {
        if (!userPaused) {
          void adVideo.play().catch(() => {
            adVideo.muted = true;
            void adVideo.play().catch(() => {});
          });
        }
        window.setTimeout(flashMobilePlayIcon, 350);
      } else {
        adVideo.pause();
        userPaused = false;
        playBtn.classList.remove('show');
      }
      audio.setVideoInView(inV, userPaused);
    }

    if (rect.bottom < viewport.height * 0.5 || rect.top > viewport.height * 0.5) {
      document.body.classList.remove('vid7');
      soundBtn.style.opacity = '0';
      soundBtn.style.pointerEvents = 'none';
    }
  }

  function update(): void {
    syncSoundButtonParent();
    if (isMobile()) {
      updateMobile();
      return;
    }

    lastMobileGeomKey = '';
    const rect = section.getBoundingClientRect();
    const p = progressFromRect(rect);
    const inCenterBand = rect.top < viewport.height * 0.5 && rect.bottom > viewport.height * 0.5;
    const isOffscreen = rect.bottom <= 0 || rect.top >= viewport.height;

    // Hysteresis on desktop (enter >= 0.30, revert < 0.20); keep .v7 while exiting downward so #h07 never flashes back
    let nextVisualActive = videoActive;
    if (isOffscreen) {
      nextVisualActive = false;
    } else if (!videoActive && p >= 0.3 && inCenterBand) {
      nextVisualActive = true;
    } else if (videoActive && p < 0.2) {
      nextVisualActive = false;
    }

    if (nextVisualActive !== videoActive) {
      videoActive = nextVisualActive;
      section.classList.toggle('v7', videoActive);
      if (!videoActive && enlarged) setEnlarged(false);
      layoutVideoBox();
    }

    if (!desktopStylesCleared) {
      desktopStylesCleared = true;
      vbox.style.opacity = '';
      caption.style.opacity = '';
      textEl.style.opacity = '';
      heading.style.opacity = '';
      soundBtn.style.opacity = '';
      soundBtn.style.pointerEvents = '';
    }

    const activePlayback = videoActive && inCenterBand;
    vbox.style.pointerEvents = activePlayback ? 'auto' : 'none';
    if (!activePlayback && enlarged) setEnlarged(false);
    document.body.classList.toggle('vid7', activePlayback);

    if (activePlayback !== videoInView) {
      videoInView = activePlayback;
      if (activePlayback) {
        if (!userPaused) void adVideo.play().catch(() => {});
      } else {
        adVideo.pause();
      }
      audio.setVideoInView(activePlayback, userPaused);
    }
  }

  function leaveSection(): void {
    const rect = section.getBoundingClientRect();
    const exitingDownward = !isMobile() && rect.bottom > 0 && rect.top < 0;
    if (enlarged) setEnlarged(false);
    document.body.classList.remove('vid7');
    if (videoInView) {
      videoInView = false;
      adVideo.pause();
      audio.setVideoInView(false, userPaused);
    }
    if (!exitingDownward && videoActive) {
      videoActive = false;
      section.classList.remove('v7');
    }
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
    onLeave: leaveSection,
    onLeaveBack: leaveSection,
  });

  return {
    update,
    resize: () => {
      if (isMobile()) {
        lastMobileGeomKey = '';
        layoutMobileBox();
      } else if (videoActive) {
        layoutVideoBox();
      }
    },
    leaveSection,
    isUserPaused: () => userPaused,
  };
}
