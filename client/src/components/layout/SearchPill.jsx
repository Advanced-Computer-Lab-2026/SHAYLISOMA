import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { liquid } from '../../theme/tokens';
import { useCommandPalette } from './commandPaletteContext';
import { glassBead } from './shellGlass';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * "Search or jump to…" — opens the ⌘K palette. Sits at the right of every page header.
 * A clear liquid-glass pill; the shortcut sits on a small glass key.
 */
export default function SearchPill({ compact = false, sx }) {
  const { openPalette } = useCommandPalette();

  return (
    <ButtonBase
      onClick={openPalette}
      aria-label="Search or jump to a page"
      sx={{
        ...glassBead,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        height: 38,
        minWidth: compact ? 38 : 230,
        px: compact ? 0 : 1.5,
        pr: compact ? 0 : 1,
        justifyContent: compact ? 'center' : 'flex-start',
        borderRadius: 999,
        color: 'text.secondary',
        fontSize: '0.8125rem',
        flexShrink: 0,
        '&:hover': { ...glassBead['&:hover'], color: 'text.primary' },
        '&:active': { transform: 'scale(0.98)' },
        ...sx,
      }}
    >
      <SearchRounded sx={{ fontSize: 17 }} />
      {!compact && (
        <>
          <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
            Search or jump to…
          </Box>
          <Box
            component="kbd"
            sx={{
              fontFamily: 'inherit',
              fontSize: 12,
              px: 0.75,
              lineHeight: '20px',
              borderRadius: '7px',
              color: 'text.secondary',
              ...liquid.groove,
            }}
          >
            {isMac ? '⌘K' : 'Ctrl K'}
          </Box>
        </>
      )}
    </ButtonBase>
  );
}
