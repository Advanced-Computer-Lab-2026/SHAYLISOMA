import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { PageTransition } from '../../motion';
import { layout } from '../../theme/tokens';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

/** Every logged-in page renders inside this (sidebar + top bar + animated page area). */
export default function AppShell() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);

  const paperSx = {
    width: layout.sidebarWidth,
    boxSizing: 'border-box',
    bgcolor: 'background.paper',
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {isDesktop ? (
        <Drawer
          variant="permanent"
          sx={{ width: layout.sidebarWidth, flexShrink: 0, '& .MuiDrawer-paper': paperSx }}
        >
          <Sidebar />
        </Drawer>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{ '& .MuiDrawer-paper': paperSx }}
        >
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar showMenuButton={!isDesktop} onMenuClick={() => setMobileOpen(true)} />
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            width: '100%',
            maxWidth: layout.contentMaxWidth,
            mx: 'auto',
            px: { xs: 2, sm: 3 },
            py: 3,
          }}
        >
          <PageTransition />
        </Box>
      </Box>
    </Box>
  );
}
