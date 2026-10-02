import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import { roleLabelOf } from '../../constants/labels';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { gradient } from '../../theme/tokens';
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
  const toast = useToast();

  if (!user) return null;

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
    toast.success('You have been logged out');
    navigate('/login', { replace: true });
  };

  return (
    <>
      <ButtonBase
        onClick={() => {
          onNavigate?.();
          navigate('/profile');
        }}
        aria-label="My profile"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 1.25,
          p: 1,
          borderRadius: '12px',
          textAlign: 'left',
          transition: 'background-color 200ms',
          '&:hover': { bgcolor: 'rgba(255,255,255,.7)' },
        }}
      >
        <UserAvatar name={user.fullName} size={30} />
        <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Typography
            component="span"
            sx={{
              fontSize: 13,
              fontWeight: 500,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {user.fullName}
          </Typography>
          <Typography component="span" sx={{ fontSize: 11, color: 'text.disabled' }}>
            {roleLabelOf(user)}
          </Typography>
        </Box>
      </ButtonBase>
      <ButtonBase
        onClick={handleLogout}
        sx={{
          justifyContent: 'flex-start',
          height: 30,
          px: 1.25,
          borderRadius: '8px',
          fontSize: 12,
          color: 'text.disabled',
          transition: 'color 200ms',
          '&:hover': { color: 'text.primary' },
        }}
      >
        Log out
      </ButtonBase>
    </>
  );
}
