import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useUnreadCount } from '../../features/notifications/useUnreadCount';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import { palette } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import { navBead, navHoverTile } from './shellGlass';
import { RailUser } from './UserMenu';

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

/**
 * The side rail: brand, one row per page the role can open (the active row is a solid ink pill
 * that slides between rows; hovering a row fades a clear glass tile in under it), the live
 * unread badge on Notifications (a flat red pill), then the user and Log out.
 * Rendered inside a glass card on desktop and inside the drawer on phones.
 */
export default function Sidebar({ onNavigate }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const unread = useUnreadCount();
  const items = getNavigation(user);

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      sx={{
        position: 'relative',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        p: '14px 10px',
      }}
    >
      {/* px matches the rows below so the logo lines up with their icons */}
      <Box sx={{ px: 1.25, pt: 0.5, pb: 1.5 }}>
        <BrandMark size={24} />
      </Box>

      {items.map((item) => {
        const active = isActivePath(pathname, item.path);
        const Icon = item.icon;
        const badge = item.badge === 'unread' ? unread : 0;
        return (
          <Box
            key={item.path}
            component={RouterLink}
            to={item.path}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            sx={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              height: 38,
              px: 1.25,
              borderRadius: 999,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: active ? 600 : 400,
              letterSpacing: '-0.01em',
              color: active ? '#FFFFFF' : 'grey.700',
              transition: 'color 150ms',
              // Hover: a clear glass tile fades in under the row
              '&::before': navHoverTile,
              '&:hover': {
                textDecoration: 'none',
                color: active ? '#FFFFFF' : 'grey.900',
              },
              '&:hover::before': { opacity: active ? 0 : 1 },
              '&:active .nav-icon': { transform: 'scale(0.9)' },
            }}
          >
            {active && (
              <Box
                component={motion.span}
                layoutId="rail-active"
                transition={spring.snappy}
                sx={navBead}
              />
            )}
            <Icon
              className="nav-icon"
              sx={{ position: 'relative', fontSize: 18, transition: 'transform 150ms' }}
            />
            <Box component="span" sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
              {item.label}
            </Box>
            <AnimatePresence>
              {badge > 0 && (
                <Box
                  component={motion.span}
                  key="badge"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={spring.snappy}
                  aria-label={`${badge} unread`}
                  sx={{
                    position: 'relative',
                    minWidth: 20,
                    height: 20,
                    px: '6px',
                    boxSizing: 'border-box',
                    borderRadius: 999,
                    bgcolor: palette.accent[600],
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {badge > 99 ? '99+' : badge}
                </Box>
              )}
            </AnimatePresence>
            {item.dev && (
              <Typography
                component="span"
                sx={{
                  position: 'relative',
                  fontSize: 12,
                  color: active ? 'rgba(255,255,255,.6)' : 'text.disabled',
                }}
              >
                dev
              </Typography>
            )}
          </Box>
        );
      })}

      <Box sx={{ flex: 1 }} />
      <RailUser onNavigate={onNavigate} />
    </Box>
  );
}
