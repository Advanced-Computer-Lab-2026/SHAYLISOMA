import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { PageTransition, ScrollProgress } from '../../motion';
import { liquid, layout, radius } from '../../theme/tokens';
import { CommandPaletteProvider } from './CommandPalette';
import GlassBackdrop from './GlassBackdrop';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

// The rail: flat liquid glass (the card recipe: a white tint over a blur, hairline edge, no
// sheen or shadow). The phone drawer adds a little more white because it floats over the page.
const railGlass = { ...liquid.card, overscrollBehavior: 'contain' };

/**
 * Every logged-in page renders inside this: drifting colour backdrop, the liquid-glass side rail
 * (a liquid-glass drawer on phones), and the animated page area. ⌘K works everywhere inside.
 */
export default function AppShell() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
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
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${layout.railWidth}px minmax(0, 1fr)` },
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
              position: 'sticky',
              top: gap,
              alignSelf: 'start',
              height: `calc(${layout.screenHeight} - ${layout.shellGap * 2}px)`,
              boxSizing: 'border-box',
              borderRadius: `${radius.rail}px`,
              overflowY: 'auto',
            }}
          >
            <Sidebar />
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
                  width: 260,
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
            minWidth: 0,
            width: '100%',
            maxWidth: layout.contentMaxWidth,
            mx: 'auto',
            px: { xs: 0.5, md: 1 },
            pt: { xs: 0, md: 1 },
            pb: 5,
            boxSizing: 'border-box',
          }}
        >
          {!isDesktop && <TopBar onMenuClick={() => setMobileOpen(true)} />}
          <PageTransition />
        </Box>
      </Box>
    </CommandPaletteProvider>
  );
}
