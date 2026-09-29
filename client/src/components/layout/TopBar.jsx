import MenuRounded from '@mui/icons-material/MenuRounded';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import { layout } from '../../theme/tokens';
import NotificationBell from './NotificationBell';
import UserMenu from './UserMenu';

export default function TopBar({ showMenuButton, onMenuClick }) {
  return (
    <AppBar
      position="sticky"
      sx={{
        bgcolor: 'rgba(246, 248, 251, 0.8)',
        backdropFilter: 'saturate(180%) blur(12px)',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Toolbar
        sx={{ minHeight: `${layout.topBarHeight}px !important`, gap: 1, px: { xs: 2, sm: 3 } }}
      >
        {showMenuButton && (
          <IconButton edge="start" onClick={onMenuClick} aria-label="Open navigation menu">
            <MenuRounded />
          </IconButton>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <NotificationBell />
        <UserMenu />
      </Toolbar>
    </AppBar>
  );
}
