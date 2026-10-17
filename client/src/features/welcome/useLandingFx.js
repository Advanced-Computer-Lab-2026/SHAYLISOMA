import { useEffect, useRef } from 'react';

// The app zooms #root on laptops (theme/uiZoom.js); pointer maths happen in unzoomed CSS px
const zoom = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;

/**
 * Page-wide effects for the Welcome page, wired once on its root element:
 * - spotlight: `data-spot` elements get --mx/--my (pointer position) and --so (1 while hovered)
 * - hover-play: `data-play` elements get --ps: running while hovered (see onHover)
 * - ripple: `data-ripple="light|dark"` elements get a ripple from the pointer on press
 * - reveal: `data-reveal` elements get `data-shown` once they scroll into view (see revealIn)
 * Returns a ref with the last pointer position in viewport px (the hero beam's smoke follows it).
 */
export function useLandingFx(rootRef) {
  const pointer = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let lastSpot = null;
    let lastPlay = null;

    const onMove = (event) => {
      pointer.current = { x: event.clientX, y: event.clientY };
      const target = event.target instanceof Element ? event.target : null;
      const spot = target?.closest('[data-spot]') ?? null;
      if (lastSpot && lastSpot !== spot) lastSpot.style.setProperty('--so', '0');
      if (spot) {
        const box = spot.getBoundingClientRect();
        const z = zoom();
        spot.style.setProperty('--mx', `${(event.clientX - box.left) / z}px`);
        spot.style.setProperty('--my', `${(event.clientY - box.top) / z}px`);
        spot.style.setProperty('--so', '1');
      }
      lastSpot = spot;
      const play = target?.closest('[data-play]') ?? null;
      if (lastPlay && lastPlay !== play) lastPlay.style.setProperty('--ps', 'paused');
      if (play) play.style.setProperty('--ps', 'running');
      lastPlay = play;
    };
    const onLeave = () => {
      lastSpot?.style.setProperty('--so', '0');
      lastPlay?.style.setProperty('--ps', 'paused');
      lastSpot = null;
      lastPlay = null;
    };

    const onDown = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const el = target?.closest('[data-ripple]');
      if (!el) return;
      const box = el.getBoundingClientRect();
      const z = zoom();
      const size = (Math.max(box.width, box.height) / z) * 2.4;
      const wave = document.createElement('span');
      wave.setAttribute('aria-hidden', 'true');
      Object.assign(wave.style, {
        position: 'absolute',
        left: `${(event.clientX - box.left) / z}px`,
        top: `${(event.clientY - box.top) / z}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        pointerEvents: 'none',
        background: el.dataset.ripple === 'light' ? 'rgba(255,255,255,.55)' : 'rgba(226,0,26,.28)',
        animation: 'landing-ripple .65s cubic-bezier(.2,.8,.2,1) forwards', // WelcomePage's GlobalStyles
      });
      el.appendChild(wave);
      setTimeout(() => wave.remove(), 700);
    };

    // Touch screens can't hover: let every loop run
    if (window.matchMedia('(hover: none)').matches) root.style.setProperty('--ps', 'running');

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute('data-shown', '');
          io.unobserve(entry.target);
        }),
      { threshold: 0.2 },
    );
    root.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointerdown', onDown);
    return () => {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
      io.disconnect();
    };
  }, [rootRef]);

  return pointer;
}
