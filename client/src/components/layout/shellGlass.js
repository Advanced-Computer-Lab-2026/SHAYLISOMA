// Flat liquid-glass recipes shared by the app shell's chrome (the rail, its user tile, the search
// pill, the Back and menu buttons). 2D: a tint and a hairline edge, no gloss or shadow.
import { liquid } from '../../theme/tokens';

// The active rail row: a solid ink pill (the approved designs). Absolutely positioned behind the
// row's icon and label, which turn white.
export const navBead = {
  position: 'absolute',
  inset: 0,
  borderRadius: 999,
  background: '#1D1D1F',
};

// A rail row's hover: a clear glass tile that fades in (use as the row's `&::before`)
export const navHoverTile = {
  ...liquid.tile,
  content: '""',
  position: 'absolute',
  inset: 0,
  borderRadius: 'inherit',
  opacity: 0,
  transition: 'opacity 200ms',
  pointerEvents: 'none',
};

// Clear glass for icon buttons and the search pill; whiter on hover. Put your own size and
// radius after the spread.
export const glassBead = {
  ...liquid.tile,
  background: 'rgba(255,255,255,.6)',
  transition: 'background 200ms, border-color 200ms',
  '&:hover': { background: 'rgba(255,255,255,.88)', borderColor: 'rgba(17,17,17,.14)' },
};
