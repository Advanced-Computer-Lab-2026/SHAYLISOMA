import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { roleLabelOf } from '../../constants/labels';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { glass, gradient } from '../../theme/tokens';
import { initials } from '../../utils/format';

/**
 * Initials avatar. `ring` adds the rotating blue → violet → teal ring (profile hero).
 *   <UserAvatar name={user.fullName} size={30} />
 */
export function UserAvatar({ name, size = 30, ring = false }) {
  const disc = (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        borderRadius: '50%',
        background: 'linear-gradient(#F4F5F8, #DFE2E8)',
        border: ring ? '3px solid #FFFFFF' : 'none',
        display: 'grid',
        placeItems: 'center',
        fontSize: size * 0.36,
        fontWeight: 600,
        letterSpacing: '-0.03em',
        color: '#2C2C30',
      }}
    >
      {initials(name)}
    </Box>
  );

  return (
    <Box aria-hidden sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {ring && (
        <Box
          sx={{
            position: 'absolute',
            inset: -4,
            borderRadius: '50%',
            background: gradient.ring,
            animation: 'advisa-ring 8s linear infinite',
            '@keyframes advisa-ring': { to: { transform: 'rotate(360deg)' } },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      )}
      {disc}
    </Box>
  );
}

/** Bottom of the rail: who's logged in (opens My profile, REQ-4) and Log out (REQ-3). */
export function RailUser({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  if (!user) return null;
  const onProfile = pathname === '/profile';

  // REQ-3
  const handleLogout = async () => {
    setLeaving(true);
    onNavigate?.();
    await logout();
    toast.success('You have been logged out');
    navigate('/', { replace: true }); // the Welcome page
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        pt: 1.25,
        mt: 0.5,
        borderTop: '1px solid rgba(0,0,0,.06)',
      }}
    >
      {/* REQ-4: the whole tile opens My profile */}
      <ButtonBase
        onClick={() => {
          onNavigate?.();
          navigate('/profile');
        }}
        aria-label={`My profile: ${user.fullName}, ${roleLabelOf(user)}`}
        aria-current={onProfile ? 'page' : undefined}
        sx={{
          ...glass.tile,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 1.25,
          p: '8px 8px 8px 8px',
          borderRadius: '14px',
          textAlign: 'left',
          bgcolor: onProfile ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)',
          boxShadow: onProfile ? '0 1px 4px rgba(0,0,0,.06)' : glass.tile.boxShadow,
          transition: 'background-color 200ms, box-shadow 200ms, transform 200ms',
          '&:hover': {
            bgcolor: 'rgba(255,255,255,.95)',
            boxShadow: '0 4px 14px rgba(30,40,80,.08)',
          },
          '&:hover .rail-user-arrow': { transform: 'translateX(2px)', color: 'text.primary' },
          '&:active': { transform: 'scale(.98)' },
        }}
      >
        <UserAvatar name={user.fullName} size={32} />
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Typography
            component="span"
            sx={{
              fontSize: 13,
              fontWeight: 600,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {user.fullName}
          </Typography>
          <Typography
            component="span"
            sx={{
              fontSize: 11,
              lineHeight: 1.3,
              color: onProfile ? 'accent.600' : 'text.secondary',
            }}
          >
            {onProfile ? 'Viewing my profile' : roleLabelOf(user)}
          </Typography>
        </Box>
        <ChevronRightRounded
          className="rail-user-arrow"
          sx={{ fontSize: 18, color: 'text.disabled', transition: 'transform 200ms, color 200ms' }}
        />
      </ButtonBase>

      {/* REQ-3: a full-width row like the menu items above it; turns red on hover */}
      <ButtonBase
        onClick={handleLogout}
        disabled={leaving}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 1.25,
          height: 36,
          px: 1.25,
          borderRadius: '10px',
          fontSize: 14,
          color: 'grey.700',
          transition: 'background-color 150ms, color 150ms',
          '&:hover': { bgcolor: 'rgba(255,59,48,.08)', color: '#C4140B' },
          '&:active': { transform: 'scale(.98)' },
        }}
      >
        {leaving ? (
          <CircularProgress size={16} color="inherit" />
        ) : (
          <LogoutRounded sx={{ fontSize: 18 }} />
        )}
        {leaving ? 'Logging out…' : 'Log out'}
      </ButtonBase>
    </Box>
  );
}
