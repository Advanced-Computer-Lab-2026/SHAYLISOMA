// Laptops with 125-175% Windows scaling show only ~1300-1700 x 700-900 CSS px, so the app looked
// zoomed in and the dashboard needed scrolling. Shrink the app to fit, like browser zoom.
// Phones and big monitors keep 100%. Media queries still see the real screen size.
// Only #root (and dialogs, see MuiDialog in theme.js) is zoomed: menus, selects and tooltips are
// placed from on-screen coordinates, so inside a zoomed parent they'd open in the wrong spot.
const FIT_WIDTH = 1560; // narrower than this: shrink
const FIT_HEIGHT = 820; // the student dashboard fits in this height at 100%
const MIN_ZOOM = 0.85; // never smaller than this: smaller felt too zoomed out
const PHONE_WIDTH = 900; // the phone layout (theme `md`) has room enough

export function fitZoom(width, height) {
  if (width < PHONE_WIDTH) return 1;
  const zoom = Math.min(1, width / FIT_WIDTH, height / FIT_HEIGHT);
  return Math.max(MIN_ZOOM, Math.floor(zoom * 100) / 100);
}

function applyZoom() {
  const zoom = fitZoom(window.innerWidth, window.innerHeight);
  document.getElementById('root').style.zoom = zoom === 1 ? '' : String(zoom);
  // Zoom shrinks 100vh too: layout.screenHeight divides this back out
  document.documentElement.style.setProperty('--ui-zoom', String(zoom));
}

export function startUiZoom() {
  applyZoom();
  window.addEventListener('resize', applyZoom);
}
