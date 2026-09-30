import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROLES } from '../../constants/enums';
import { labelFor } from '../../constants/labels';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { liveGradient } from '../../theme/tokens';
import { initials } from '../../utils/format';

/** Initials inside a live-gradient ring. */
export function UserAvatar({ name, size = 40 }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        p: '2px',
        boxSizing: 'border-box',
        background: liveGradient,
        flexShrink: 0,
      }}
    >
      <Box
        sx={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          bgcolor: 'background.paper',
          display: 'grid',
          placeItems: 'center',
          fontSize: size * 0.33,
          fontWeight: 600,
          letterSpacing: '-0.02em',
        }}
      >
        {initials(name)}
      </Box>
    </Box>
  );
}

export default function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [anchor, setAnchor] = useState(null);

  if (!user) return null;

  const roleLabel =
    user.role === ROLES.STUDENT ? labelFor(user.studentProfile?.studentType) : labelFor(user.role);

  // REQ-3
  const handleLogout = async () => {
    setAnchor(null);
    await logout();
    toast.success('You have been logged out');
    navigate('/login', { replace: true });
  };

  return (
    <>
      <ButtonBase
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-label="Account menu"
        aria-haspopup="menu"
        sx={{
          borderRadius: 999,
          pl: 0.5,
          pr: 1.25,
          py: 0.5,
          gap: 1.25,
          transition: 'background-color 160ms, transform 120ms',
          '&:hover': { bgcolor: 'grey.50' },
          '&:active': { transform: 'scale(0.98)' },
        }}
      >
        <UserAvatar name={user.fullName} />
        <Box sx={{ textAlign: 'left', display: { xs: 'none', sm: 'block' } }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.25 }}>
            {user.fullName}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {roleLabel}
          </Typography>
        </Box>
        <ExpandMoreRounded
          fontSize="small"
          sx={{
            color: 'text.secondary',
            transition: 'transform 200ms',
            transform: anchor ? 'rotate(180deg)' : 'none',
          }}
        />
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 260 } } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1.25 }}>
          <UserAvatar name={user.fullName} size={36} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {user.fullName}
            </Typography>
            <Typography variant="mono" sx={{ fontSize: 11, color: 'text.secondary' }}>
              {user.email}
            </Typography>
          </Box>
        </Box>
        <Divider sx={{ my: 0.75 }} />
        {/* REQ-4 */}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            navigate('/profile');
          }}
        >
          <ListItemIcon>
            <PersonOutlineRounded fontSize="small" />
          </ListItemIcon>
          My profile
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <LogoutRounded fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}
