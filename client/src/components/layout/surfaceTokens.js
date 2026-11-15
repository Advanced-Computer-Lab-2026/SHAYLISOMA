// Plain values shared by the approved page language (surfaces.jsx, DenseTable and pages)
import { palette } from '../../theme/tokens';

export const rowRule = '1px solid rgba(17,17,17,.06)';

// Solid tile colours (the small square in a card's corner)
export const TILE = {
  ink: palette.ink[900],
  red: palette.accent[600],
  gold: palette.ember[500],
  rose: palette.accent[200],
  green: palette.success,
  grey: palette.ink[400],
};

/** sx for a small heading with a coloured bar before it (form sections inside dialogs). */
export const barTitleSx = (color = 'red') => ({
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  fontSize: 14,
  fontWeight: 600,
  '&::before': {
    content: '""',
    width: 4,
    height: 14,
    borderRadius: 4,
    bgcolor: TILE[color] ?? color,
  },
});
