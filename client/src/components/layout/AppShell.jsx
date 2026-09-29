import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { PageTransition } from '../../motion';
import { layout } from '../../theme/tokens';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

/** Every logged-in page renders inside this: icon rail + top bar + animated page area. */
export default function AppShell() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {isDesktop ? (
        <Drawer
          variant="permanent"
          sx={{
            width: layout.railWidth,
            flexShrink: 0,
            '& .MuiDrawer-paper': { width: layout.railWidth, boxSizing: 'border-box' },
          }}
        >
          <Sidebar variant="rail" />
        </Drawer>
      ) : (
        <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)}>
          <Sidebar variant="list" onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar showMenuButton={!isDesktop} onMenuClick={() => setMobileOpen(true)} />
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            width: '100%',
            maxWidth: layout.contentMaxWidth + 80,
            mx: 'auto',
            px: { xs: 2, md: 5 },
            pt: 2,
            pb: 8,
            boxSizing: 'border-box',
          }}
        >
          <PageTransition />
        </Box>
      </Box>
    </Box>
  );
}
