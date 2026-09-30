import MenuRounded from '@mui/icons-material/MenuRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import { useEffect, useState } from 'react';
import { ScrollProgress } from '../../motion';
import { layout } from '../../theme/tokens';
import { formatToday } from '../../utils/format';
import CommandPalette from './CommandPalette';
import NotificationCenter from '../../features/notifications/components/NotificationCenter';
import UserMenu from './UserMenu';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export default function TopBar({ showMenuButton, onMenuClick }) {
  const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 4 });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const today = formatToday();

  // Ctrl/⌘ + K opens the command palette from anywhere in the app
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <AppBar
      position="sticky"
      sx={{
        bgcolor: 'rgba(243, 243, 246, 0.78)',
        backdropFilter: 'saturate(180%) blur(14px)',
        borderBottom: 1,
        borderColor: scrolled ? 'divider' : 'transparent',
        transition: 'border-color 200ms',
      }}
    >
      <Toolbar
        sx={{
          minHeight: `${layout.topBarHeight}px !important`,
          gap: 1.5,
          px: { xs: 2, md: 5 },
          maxWidth: layout.contentMaxWidth + 80,
          width: '100%',
          mx: 'auto',
          boxSizing: 'border-box',
        }}
      >
        {showMenuButton && (
          <IconButton edge="start" onClick={onMenuClick} aria-label="Open navigation menu">
            <MenuRounded />
          </IconButton>
        )}

        <Typography
          variant="overline"
          sx={{
            display: { xs: 'none', sm: 'block' },
            px: 1.75,
            py: 0.75,
            borderRadius: 999,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            color: 'text.secondary',
            lineHeight: 1.6,
          }}
        >
          {today}
        </Typography>

        <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center' }}>
          <ButtonBase
            onClick={() => setPaletteOpen(true)}
            aria-label="Search and jump to a page"
            sx={{
              width: { xs: 44, md: 420 },
              height: 46,
              borderRadius: '14px',
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'center', md: 'flex-start' },
              gap: 1.25,
              px: { xs: 0, md: 1.75 },
              color: 'text.secondary',
              transition: 'border-color 160ms, box-shadow 200ms, transform 120ms',
              '& .search-icon': { transition: 'transform 220ms cubic-bezier(0.2, 0, 0, 1)' },
              '& kbd': { transition: 'background-color 160ms, color 160ms, border-color 160ms' },
              '&:hover': {
                borderColor: 'grey.300',
                boxShadow: '0 6px 18px -12px rgba(17,17,24,.3)',
              },
              '&:hover .search-icon': { transform: 'scale(1.12) rotate(-8deg)' },
              '&:hover kbd': {
                bgcolor: 'primary.main',
                color: '#fff',
                borderColor: 'primary.main',
              },
              '&:active': { transform: 'scale(0.99)' },
            }}
          >
            <SearchRounded className="search-icon" sx={{ fontSize: 20 }} />
            <Box
              component="span"
              sx={{
                display: { xs: 'none', md: 'block' },
                flexGrow: 1,
                textAlign: 'left',
                fontSize: '0.875rem',
              }}
            >
              Search pages and actions
            </Box>
            <Box
              component="kbd"
              sx={{
                display: { xs: 'none', md: 'block' },
                px: 1,
                py: 0.25,
                borderRadius: 1.5,
                bgcolor: 'grey.50',
                border: 1,
                borderColor: 'divider',
                fontFamily: (theme) => theme.typography.mono.fontFamily,
                fontSize: 11,
              }}
            >
              {isMac ? '⌘ K' : 'Ctrl K'}
            </Box>
          </ButtonBase>
        </Box>

        {/* REQ-5 */}
        <NotificationCenter />
        <UserMenu />
      </Toolbar>
      <ScrollProgress />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </AppBar>
  );
}
