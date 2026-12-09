import { AUDIO_TRACKS, type TrackId, trackForSection } from '../data/audio';
import { clamp, isMobile, isTouchDevice, qsRequired } from './dom';

interface TrackRuntime {
  el: HTMLAudioElement;
  volume: number;
  gain: GainNode | null;
  stopTimer: number | undefined;
}

type AudioSessionNavigator = Navigator & {
  audioSession?: { type: string };
};

export interface AudioController {
  isSoundOn(): boolean;
  getCurrentTrack(): TrackId | null;
  setSound(on: boolean): void;
  updateForSection(sectionId: string | null, hard?: boolean): void;
  setVideoInView(inView: boolean, isUserPaused: boolean): void;
  setVideoAudio(on: boolean, isUserPaused?: boolean): void;
  suspend(): void;
  resume(): void;
}

export function createAudioController(
  getCurrentSectionId: () => string | null,
  isVideoUserPaused: () => boolean,
): AudioController {
  const soundButton = qsRequired<HTMLButtonElement>('#snd');
  const adVideo = qsRequired<HTMLVideoElement>('#ad');
  const videoSoundButton = qsRequired<HTMLButtonElement>('#vbtn');

  let audioCtx: AudioContext | null = null;
  let soundOn = false;
  let currentTrack: TrackId | null = null;
  let tracksPrimed = false;

  let videoGain: GainNode | null = null;
  let videoAudioOn = false;
  let videoInView = false;
  let volumeRafRunning = false;

  const tracks = Object.fromEntries(
    (Object.keys(AUDIO_TRACKS) as TrackId[]).map((key) => {
      const config = AUDIO_TRACKS[key];
      const el = new Audio();
      el.src = config.src;
      el.loop = true;
      el.preload = 'none';
      el.crossOrigin = 'anonymous';
      return [
        key,
        {
          el,
          volume: config.volume,
          gain: null,
          stopTimer: undefined,
        } satisfies TrackRuntime,
      ];
    }),
  ) as Record<TrackId, TrackRuntime>;

  function setPlaybackSession(): void {
    try {
      const nav = navigator as AudioSessionNavigator;
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Unsupported browser
    }
  }

  function ensureAudioContext(): AudioContext {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) {
        throw new Error('Web Audio API unavailable');
      }
      audioCtx = new Ctor();
    }
    return audioCtx;
  }

  function ensureTrackNodes(): void {
    if (!audioCtx || tracks.river.gain) return;
    for (const key of Object.keys(tracks) as TrackId[]) {
      const track = tracks[key];
      try {
        const source = audioCtx.createMediaElementSource(track.el);
        const gain = audioCtx.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(audioCtx.destination);
        track.gain = gain;
      } catch {
        // Already attached or blocked
      }
    }
  }

  function ensureVideoGain(): void {
    setPlaybackSession();
    try {
      const ctx = ensureAudioContext();
      void ctx.resume();
      if (!videoGain) {
        const source = ctx.createMediaElementSource(adVideo);
        videoGain = ctx.createGain();
        videoGain.gain.value = 0;
        source.connect(videoGain);
        videoGain.connect(ctx.destination);
      }
      adVideo.volume = 1;
      adVideo.muted = false;
    } catch {
      videoGain = null;
    }
  }

  function tickVideoVolume(): void {
    const target = videoAudioOn && videoInView ? 1 : 0;
    if (videoGain && audioCtx) {
      videoGain.gain.cancelScheduledValues(audioCtx.currentTime);
      videoGain.gain.setTargetAtTime(target, audioCtx.currentTime, target ? 0.6 : 0.12);
      volumeRafRunning = false;
      return;
    }
    const current = adVideo.volume;
    const step = target > current ? 1 / (1.2 * 60) : 1 / (0.4 * 60);
    const next =
      target > current ? Math.min(target, current + step) : Math.max(target, current - step);
    adVideo.volume = clamp(next);
    if (next > 0) adVideo.muted = false;
    if (next === target) {
      volumeRafRunning = false;
      if (next === 0) adVideo.muted = true;
      return;
    }
    requestAnimationFrame(tickVideoVolume);
  }

  function kickVideoVolume(): void {
    if (!volumeRafRunning) {
      volumeRafRunning = true;
      requestAnimationFrame(tickVideoVolume);
    }
  }

  function updateForSection(sectionId: string | null, hard = false): void {
    const wanted = soundOn ? trackForSection(sectionId) : null;
    if (!audioCtx) return;
    ensureTrackNodes();
    const now = audioCtx.currentTime;

    for (const key of Object.keys(tracks) as TrackId[]) {
      const track = tracks[key];
      if (!track.gain) continue;
      const param = track.gain.gain;
      param.cancelScheduledValues(now);

      if (key === wanted) {
        if (track.el.paused) {
          void track.el.play().catch(() => {});
        }
        param.setValueAtTime(param.value, now);
        param.setTargetAtTime(track.volume, now, 0.6);
        window.clearTimeout(track.stopTimer);
      } else if (!soundOn && hard) {
        param.setValueAtTime(0, now);
        track.el.pause();
      } else if (param.value > 0.0005 || !track.el.paused) {
        param.setValueAtTime(param.value, now);
        param.setTargetAtTime(0, now, 0.5);
        window.clearTimeout(track.stopTimer);
        track.stopTimer = window.setTimeout(() => {
          if (currentTrack !== key) {
            track.el.pause();
          }
        }, 3500);
      }
    }
    currentTrack = wanted;
  }

  function setVideoAudio(on: boolean, isUserPaused = isVideoUserPaused()): void {
    if (on && (isTouchDevice || isMobile())) {
      ensureVideoGain();
    }
    videoAudioOn = on;
    videoSoundButton.setAttribute('aria-pressed', String(on));
    videoSoundButton.textContent = `Video sound: ${on ? 'on' : 'off'}`;
    if (on && videoInView && !isUserPaused) {
      void adVideo.play().catch(() => {});
    }
    kickVideoVolume();
  }

  function setSound(on: boolean): void {
    if (on) {
      setPlaybackSession();
    }
    soundOn = on;
    soundButton.classList.toggle('off', !on);
    soundButton.setAttribute('aria-pressed', String(on));

    if (on) {
      const ctx = ensureAudioContext();
      void ctx.resume();
      ensureTrackNodes();
      if (!tracksPrimed) {
        tracksPrimed = true;
        const active = trackForSection(getCurrentSectionId());
        for (const key of Object.keys(tracks) as TrackId[]) {
          const el = tracks[key].el;
          el.preload = 'auto';
          if (key !== active) {
            void el
              .play()
              .then(() => {
                if (currentTrack !== key) el.pause();
              })
              .catch(() => {});
          }
        }
      }
    }
    updateForSection(getCurrentSectionId(), true);
    setVideoAudio(on);
  }

  adVideo.volume = 0;
  adVideo.addEventListener('play', () => {
    try {
      if (videoGain && audioCtx) {
        videoGain.gain.cancelScheduledValues(audioCtx.currentTime);
        videoGain.gain.setValueAtTime(0, audioCtx.currentTime);
      } else if (!adVideo.muted) {
        adVideo.volume = 0;
      }
    } catch {
      // Ignore audio state errors
    }
    kickVideoVolume();
  });

  soundButton.addEventListener('click', () => setSound(!soundOn));
  videoSoundButton.addEventListener('click', (e) => {
    e.stopPropagation();
    setVideoAudio(!videoAudioOn);
  });

  return {
    isSoundOn: () => soundOn,
    getCurrentTrack: () => currentTrack,
    setSound,
    updateForSection,
    setVideoInView(inView: boolean, isUserPaused: boolean): void {
      videoInView = inView;
      if (inView && !isUserPaused && videoAudioOn) {
        void adVideo.play().catch(() => {});
      }
      kickVideoVolume();
    },
    setVideoAudio,
    suspend(): void {
      try {
        if (audioCtx && audioCtx.state === 'running') {
          void audioCtx.suspend();
        }
      } catch {
        // Ignore
      }
    },
    resume(): void {
      try {
        if (audioCtx && audioCtx.state === 'suspended' && soundOn) {
          void audioCtx.resume();
        }
      } catch {
        // Ignore
      }
    },
  };
}
