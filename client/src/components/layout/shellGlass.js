// Liquid-glass recipes shared by the app shell's chrome (the rail, its user tile, the search pill,
// the Back and menu buttons). Built from the `liquid` tokens; spread into sx.
import { liquid } from '../../theme/tokens';

// The active rail row: a glossy, nearly opaque glass bead with a rim of light and a faint red
// glow underneath. Absolutely positioned behind the row's icon and label.
export const navBead = {
  ...liquid.tile,
  position: 'absolute',
  inset: 0,
  borderRadius: '12px',
  background: `${liquid.gloss}, linear-gradient(160deg, rgba(255,255,255,.98), rgba(255,255,255,.62) 60%, rgba(255,255,255,.82))`,
  border: '1px solid rgba(255,255,255,.9)',
  boxShadow: `inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(17,17,17,.12), 0 1px 2px rgba(20,20,30,.06), 0 10px 20px -12px rgba(226,0,26,.42)`,
  '&::after': liquid.rim(1),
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

// A clear glass bead for icon buttons and the search pill: rim-lit, brighter on hover with a
// red rim glow (like the outlined button). Put your own size and radius after the spread.
export const glassBead = {
  ...liquid.tile,
  background:
    'linear-gradient(180deg, rgba(255,255,255,.82), rgba(255,255,255,.34) 60%, rgba(255,255,255,.52))',
  border: '1px solid rgba(255,255,255,.75)',
  boxShadow:
    'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(17,17,17,.10), 0 0 0 1px rgba(17,17,17,.05), 0 6px 16px -8px rgba(20,20,30,.22)',
  transition: 'background 200ms, box-shadow 200ms, transform 200ms',
  '&::after': liquid.rim(0.9),
  '&:hover': {
    background:
      'linear-gradient(180deg, #FFFFFF, rgba(255,255,255,.62) 60%, rgba(255,255,255,.78))',
    boxShadow:
      'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(17,17,17,.10), 0 0 0 1px rgba(226,0,26,.20), 0 10px 22px -10px rgba(226,0,26,.32)',
  },
};
