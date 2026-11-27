import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { Suspense, useEffect, useState } from 'react';
import { PageTransition, ScrollProgress } from '../../motion';
import { liquid, layout, radius } from '../../theme/tokens';
import LoadingState from '../common/LoadingState';
import { CommandPaletteProvider } from './CommandPalette';
import GlassBackdrop from './GlassBackdrop';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

// The rail: flat liquid glass (the card recipe: a white tint over a blur, hairline edge, no
// sheen or shadow). The phone drawer adds a little more white because it floats over the page.
const railGlass = { ...liquid.card, overscrollBehavior: 'contain' };

// The rail remembers whether it was closed, per browser
const RAIL_KEY = 'advisa.railCollapsed';
function readCollapsed() {
  try {
    return window.localStorage.getItem(RAIL_KEY) === '1';
  } catch {
    return false; // storage blocked (private window): start open
  }
}

/**
 * Every logged-in page renders inside this: drifting colour backdrop, the liquid-glass side rail
 * (a liquid-glass drawer on phones), and the animated page area. ⌘K works everywhere inside.
 */
export default function AppShell() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const toggleRail = () =>
    setCollapsed((current) => {
      try {
        window.localStorage.setItem(RAIL_KEY, current ? '0' : '1');
      } catch {
        // not remembered, still works for this visit
      }
      return !current;
    });

  // Ctrl/⌘ + B closes and opens the rail, like an editor's side bar
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleRail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const railWidth = collapsed ? layout.railCollapsedWidth : layout.railWidth;
  const gap = `${layout.shellGap}px`;

  return (
    <CommandPaletteProvider>
      <GlassBackdrop />
      <ScrollProgress />
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${railWidth}px minmax(0, 1fr)` },
          gap,
          p: { xs: 1.5, md: gap },
          minHeight: layout.screenHeight,
          boxSizing: 'border-box',
        }}
      >
        {isDesktop ? (
          <Box
            component="aside"
            sx={{
              ...railGlass,
              position: 'fixed',
              top: gap,
              left: gap,
              width: railWidth,
              transition: 'width 260ms cubic-bezier(0.65, 0, 0.2, 1)',
              height: `calc(${layout.screenHeight} - ${layout.shellGap * 2}px)`,
              boxSizing: 'border-box',
              borderRadius: `${radius.rail}px`,
              overflow: 'hidden',
            }}
          >
            <Sidebar collapsed={collapsed} onToggle={toggleRail} />
          </Box>
        ) : (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            slotProps={{
              paper: {
                sx: {
                  ...railGlass,
                  // More white under the glass: the drawer floats over page content
                  background: 'rgba(255,255,255,.86)',
                  position: 'fixed',
                  width: 'min(260px, calc(100vw - 24px))',
                  overflow: 'hidden',
                  m: 1.5,
                  height: 'calc(100% - 24px)',
                  borderRadius: `${radius.rail}px`,
                },
              },
            }}
          >
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </Drawer>
        )}

        <Box
          component="main"
          sx={{
            gridColumn: { md: 2 },
            minWidth: 0,
            width: '100%',
            // With the rail closed the page may use the width it freed
            maxWidth: collapsed ? layout.contentMaxWidth + 164 : layout.contentMaxWidth,
            mx: 'auto',
            px: { xs: 0.5, md: 1 },
            pt: { xs: 0, md: 1 },
            pb: { xs: 5, md: 1 },
            boxSizing: 'border-box',
          }}
        >
          {!isDesktop && <TopBar onMenuClick={() => setMobileOpen(true)} />}
          <Suspense fallback={<LoadingState rows={5} />}>
            <PageTransition />
          </Suspense>
        </Box>
      </Box>
    </CommandPaletteProvider>
  );
}
