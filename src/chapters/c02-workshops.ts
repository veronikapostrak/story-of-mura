import { isMobileTapAllowed, qsa, qsRequired, viewport } from '../core/dom';
import { bindSectionTypewriter } from '../core/textEffects';

export interface Chapter02Controller {
  resize(): void;
  checkTypewriter(): void;
}

export function initChapter02(): Chapter02Controller {
  const section = qsRequired<HTMLElement>('#c02');
  const stickyText = qsRequired<HTMLElement>('#tx02');
  const paragraph = qsRequired<HTMLElement>('#p02');
  const photos = qsa<HTMLElement>('#ph02 .pf');

  const photoObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
        }
      });
    },
    { rootMargin: '0px 0px -12% 0px' },
  );

  photos.forEach((fig) => {
    photoObserver.observe(fig);
    fig.addEventListener('click', () => {
      if (isMobileTapAllowed()) fig.classList.toggle('tap');
    });
  });

  const typewriter = bindSectionTypewriter({
    el: paragraph,
    section,
    shouldStart: () => section.classList.contains('in'),
    delayMs: 600,
    markTyped: false,
  });

  function resize(): void {
    stickyText.style.top = `${Math.max(20, (viewport.height - stickyText.offsetHeight) / 2 - 50)}px`;
  }

  return {
    resize,
    checkTypewriter: typewriter.check,
  };
}
