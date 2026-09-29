import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import Avatar from '@mui/material/Avatar';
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
import { initials } from '../../utils/format';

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
        sx={{ borderRadius: 2, px: 1, py: 0.5, gap: 1.25, '&:hover': { bgcolor: 'grey.100' } }}
      >
        <Avatar
          sx={{
            width: 34,
            height: 34,
            fontSize: '0.8125rem',
            fontWeight: 600,
            bgcolor: 'primary.100',
            color: 'primary.800',
          }}
        >
          {initials(user.fullName)}
        </Avatar>
        <Box sx={{ textAlign: 'left', display: { xs: 'none', sm: 'block' } }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
            {user.fullName}
          </Typography>
          <Typography sx={{ color: 'text.secondary' }} variant="caption">
            {roleLabel}
          </Typography>
        </Box>
        <ExpandMoreRounded fontSize="small" sx={{ color: 'text.secondary' }} />
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {user.fullName}
          </Typography>
          <Typography sx={{ color: 'text.secondary' }} variant="caption">
            {user.email}
          </Typography>
        </Box>
        <Divider sx={{ my: 0.5 }} />
        {/* Person 2 (Req 4): enable once /profile exists */}
        <MenuItem disabled onClick={() => navigate('/profile')}>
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
