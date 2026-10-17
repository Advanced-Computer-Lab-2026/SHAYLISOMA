import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useUnreadCount } from '../../features/notifications/useUnreadCount';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import BrandMark from '../common/BrandMark';
import { RailUser } from './UserMenu';

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

/**
 * The side rail: brand, one row per page the role can open (the active row's iris pill
 * slides between rows), the live unread badge on Notifications, then the user and Log out.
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
      sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 0.5, p: '14px 10px' }}
    >
      <Box sx={{ px: 1, pt: 0.5, pb: 1.75 }}>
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
              height: 36,
              px: 1.25,
              borderRadius: '10px',
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: active ? 600 : 400,
              letterSpacing: '-0.01em',
              color: active ? 'accent.700' : 'grey.700',
              transition: 'background-color 150ms, color 150ms',
              '&:hover': {
                bgcolor: active ? undefined : 'rgba(255,255,255,.7)',
                textDecoration: 'none',
                color: active ? 'accent.700' : 'grey.900',
              },
              '&:active .nav-icon': { transform: 'scale(0.9)' },
            }}
          >
            {active && (
              <Box
                component={motion.span}
                layoutId="rail-active"
                transition={spring.snappy}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '10px',
                  bgcolor: 'rgba(255,255,255,.95)',
                  boxShadow: '0 1px 4px rgba(0,0,0,.06)',
                }}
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
                    minWidth: 18,
                    height: 18,
                    px: '5px',
                    boxSizing: 'border-box',
                    borderRadius: '9px',
                    bgcolor: 'accent.600',
                    color: '#FFFFFF',
                    fontSize: 11,
                    fontWeight: 600,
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
                sx={{ position: 'relative', fontSize: 10, color: 'text.disabled' }}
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
