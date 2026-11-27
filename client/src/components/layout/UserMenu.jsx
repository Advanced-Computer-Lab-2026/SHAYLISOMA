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
import { liquid, progressColor } from '../../theme/tokens';
import { initials } from '../../utils/format';
import { navBead, navHoverTile } from './shellGlass';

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
        background: '#E8E8EB', // flat: no gradient, so the disc reads 2D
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
            background: progressColor,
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
export function RailUser({ onNavigate, collapsed = false }) {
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
          ...liquid.tile,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 1.25,
          // Same left inset as the rail rows, so the avatar lines up with their icons
          py: 1,
          pl: collapsed ? 0 : 1.25,
          pr: collapsed ? 0 : 1,
          ...(collapsed && { justifyContent: 'center' }),
          borderRadius: '14px',
          textAlign: 'left',
          // On My profile the tile is the rail's active bead
          ...(onProfile && {
            ...navBead,
            position: 'relative',
            inset: 'auto',
            borderRadius: '14px',
            color: '#FFFFFF',
          }),
          transition: 'background 200ms, border-color 200ms, transform 200ms',
          '&:hover': onProfile
            ? { background: navBead.background }
            : { background: 'rgba(255,255,255,.92)', borderColor: 'rgba(17,17,17,.12)' },
          '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500', outlineOffset: 2 },
          '&:hover .rail-user-arrow': { transform: 'translateX(2px)', color: 'text.primary' },
          '&:active': { transform: 'scale(.98)' },
        }}
      >
        <UserAvatar name={user.fullName} size={32} />
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            display: collapsed ? 'none' : 'flex',
            flexDirection: 'column',
          }}
        >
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
              fontSize: 12,
              lineHeight: 1.3,
              color: onProfile ? 'ember.500' : 'text.secondary',
            }}
          >
            {onProfile ? 'Viewing my profile' : roleLabelOf(user)}
          </Typography>
        </Box>
        <ChevronRightRounded
          className="rail-user-arrow"
          sx={{
            display: collapsed ? 'none' : 'block',
            fontSize: 18,
            color: 'text.disabled',
            transition: 'transform 200ms, color 200ms',
          }}
        />
      </ButtonBase>

      {/* REQ-3: a full-width row like the menu items above it; turns red on hover */}
      <ButtonBase
        onClick={handleLogout}
        disabled={leaving}
        aria-label="Log out"
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: 1.25,
          height: 38,
          px: collapsed ? 0 : 1.25,
          borderRadius: '12px',
          fontSize: 14,
          color: 'grey.700',
          transition: 'color 150ms, transform 150ms',
          // Hover: a flat red-tinted glass tile, like the rail rows above
          '&::before': {
            ...navHoverTile,
            background: 'rgba(255,59,48,.08)',
            borderColor: 'rgba(255,59,48,.14)',
          },
          '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500', outlineOffset: 2 },
          '&:hover': { color: '#C4140B' },
          '&:hover::before': { opacity: 1 },
          '& > *': { position: 'relative' },
          '&:active': { transform: 'scale(.98)' },
        }}
      >
        {leaving ? (
          <CircularProgress size={16} color="inherit" />
        ) : (
          <LogoutRounded sx={{ fontSize: 18 }} />
        )}
        {!collapsed && <span>{leaving ? 'Logging out…' : 'Log out'}</span>}
      </ButtonBase>
    </Box>
  );
}
