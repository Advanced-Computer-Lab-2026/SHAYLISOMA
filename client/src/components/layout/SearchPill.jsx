import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { glass } from '../../theme/tokens';
import { useCommandPalette } from './commandPaletteContext';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** "Search or jump to…" — opens the ⌘K palette. Sits at the right of every page header. */
export default function SearchPill({ compact = false, sx }) {
  const { openPalette } = useCommandPalette();

  return (
    <ButtonBase
      onClick={openPalette}
      aria-label="Search or jump to a page"
      sx={{
        ...glass.pill,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        height: 36,
        minWidth: compact ? 36 : 220,
        px: compact ? 0 : 1.5,
        pr: compact ? 0 : 1.25,
        justifyContent: compact ? 'center' : 'flex-start',
        borderRadius: 999,
        color: 'text.disabled',
        fontSize: '0.8125rem',
        transition: 'background 200ms, transform 200ms',
        '&:hover': { background: 'rgba(255,255,255,.85)' },
        '&:active': { transform: 'scale(0.98)' },
        ...sx,
      }}
    >
      <SearchRounded sx={{ fontSize: 16 }} />
      {!compact && (
        <>
          <Box component="span" sx={{ flex: 1, textAlign: 'left', color: 'text.disabled' }}>
            Search or jump to…
          </Box>
          <Box
            component="kbd"
            sx={{
              fontFamily: 'inherit',
              fontSize: 11,
              px: 0.75,
              lineHeight: '18px',
              border: '1px solid rgba(0,0,0,.1)',
              borderRadius: '6px',
              color: 'text.secondary',
            }}
          >
            {isMac ? '⌘K' : 'Ctrl K'}
          </Box>
        </>
      )}
    </ButtonBase>
  );
}
