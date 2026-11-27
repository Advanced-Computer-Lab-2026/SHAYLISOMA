// Laptops with 125-175% Windows scaling show only ~1300-1700 x 650-900 CSS px, so the app looked
// zoomed in and pages needed scrolling. Every page is designed on a 1440 x 900 frame: shrink the
// app until that frame fits the window, like browser zoom.
// Phones and big monitors keep 100%. Media queries still see the real screen size.
// Only #root (and dialogs, see MuiDialog in theme.js) is zoomed: menus, selects and tooltips are
// placed from on-screen coordinates, so inside a zoomed parent they'd open in the wrong spot.
const FIT_WIDTH = 1440; // the design frame's width: narrower windows shrink
const FIT_HEIGHT = 880; // the design frame's height, less the browser's own rounding
const MIN_ZOOM = 0.7; // below this text gets too small to read; the page scrolls instead
const PHONE_WIDTH = 900; // the phone layout (theme `md`) has room enough

export function fitZoom(width, height) {
  if (width < PHONE_WIDTH) return 1;
  const zoom = Math.min(1, width / FIT_WIDTH, height / FIT_HEIGHT);
  return Math.max(MIN_ZOOM, Math.floor(zoom * 100) / 100);
}

let currentZoom = null;
let frameId = 0;

function applyZoom() {
  const zoom = fitZoom(window.innerWidth, window.innerHeight);
  if (zoom === currentZoom) return;
  currentZoom = zoom;
  document.getElementById('root').style.zoom = zoom === 1 ? '' : String(zoom);
  // Zoom shrinks 100vh too: layout.screenHeight divides this back out
  document.documentElement.style.setProperty('--ui-zoom', String(zoom));
}

export function startUiZoom() {
  applyZoom();
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(applyZoom);
  });
}
