import AddRounded from '@mui/icons-material/AddRounded';
import KeyboardDoubleArrowLeftRounded from '@mui/icons-material/KeyboardDoubleArrowLeftRounded';
import KeyboardDoubleArrowRightRounded from '@mui/icons-material/KeyboardDoubleArrowRightRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { ROLES } from '../../constants/enums';
import { getNavigation, isInAdvisingSystem } from '../../constants/navigation';
import { advisorStudentsApi } from '../../features/advisorStudents/api';
import { useUnreadCount } from '../../features/notifications/useUnreadCount';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import { palette } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import { glassBead, navBead, navHoverTile } from './shellGlass';
import { RailUser } from './UserMenu';

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

/**
 * The side rail: brand, one row per page the role can open (the active row is a solid ink pill
 * that slides between rows; hovering a row fades a clear glass tile in under it), the live
 * unread badge on Notifications (a flat red pill), then the user and Log out.
 * Rendered inside a glass card on desktop and inside the drawer on phones.
 * `collapsed` shows icons only (labels become tooltips) so the page gets more room; `onToggle`
 * adds the button that closes and opens it (desktop only).
 */
export default function Sidebar({ onNavigate, collapsed = false, onToggle }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // REQ-58: one click from anywhere to the builder itself. Opens the advisor's next student who
  // still needs a schedule (not started, then reopened, then an unfinished draft); the list
  // only when nobody is waiting, or if the lookup fails.
  const buildNext = async (event) => {
    event.preventDefault();
    onNavigate?.();
    try {
      const { data } = await advisorStudentsApi.list({ advisor: user._id, limit: 100 });
      const next = ['NOT_STARTED', 'REOPENED', 'DRAFT']
        .map((status) => (data ?? []).find((s) => s.studentProfile?.workflowStatus === status))
        .find(Boolean);
      navigate(next ? `/advising-schedules/${next._id}?start=1` : '/advising-students');
    } catch {
      navigate('/advising-students');
    }
  };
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
      <Box
        sx={{
          display: 'flex',
          flexDirection: collapsed ? 'column' : 'row',
          alignItems: 'center',
          gap: 1,
          px: collapsed ? 0 : 1.25,
          pt: 0.5,
          pb: 1.5,
        }}
      >
        <BrandMark size={24} showName={!collapsed} />
        {onToggle && (
          <Tooltip
            title={collapsed ? 'Open sidebar (Ctrl B)' : 'Close sidebar (Ctrl B)'}
            placement="right"
          >
            <IconButton
              onClick={onToggle}
              aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
              aria-expanded={!collapsed}
              sx={{
                ...glassBead,
                width: 30,
                height: 30,
                borderRadius: '50%',
                ml: collapsed ? 0 : 'auto',
                color: 'text.secondary',
              }}
            >
              {collapsed ? (
                <KeyboardDoubleArrowRightRounded sx={{ fontSize: 17 }} />
              ) : (
                <KeyboardDoubleArrowLeftRounded sx={{ fontSize: 17 }} />
              )}
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* REQ-58: building a schedule is the advisor's main job, so it is one click from anywhere */}
      {user?.role === ROLES.ADVISOR && isInAdvisingSystem(user) && (
        <Tooltip title={collapsed ? 'Build a schedule' : ''} placement="right">
          <Box
            component={RouterLink}
            to="/advising-students"
            onClick={buildNext}
            aria-label="Build a schedule"
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.75,
              height: 42,
              mb: 1,
              borderRadius: 999,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 600,
              color: '#FFFFFF',
              background: `linear-gradient(135deg, ${palette.accent[500]}, #004499)`,
              transition: 'filter 150ms, transform 150ms',
              '&:hover': { textDecoration: 'none', color: '#FFFFFF', filter: 'brightness(1.08)' },
              '&:active': { transform: 'scale(.98)' },
            }}
          >
            <AddRounded sx={{ fontSize: 18 }} />
            {!collapsed && 'Build a schedule'}
          </Box>
        </Tooltip>
      )}

      {items.map((item) => {
        const active = isActivePath(pathname, item.path);
        const Icon = item.icon;
        const badge = item.badge === 'unread' ? unread : 0;
        return (
          <Tooltip key={item.path} title={collapsed ? item.label : ''} placement="right">
            <Box
              component={RouterLink}
              to={item.path}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? item.label : undefined}
              sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                height: 38,
                px: collapsed ? 0 : 1.25,
                justifyContent: collapsed ? 'center' : 'flex-start',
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
              {!collapsed && (
                <Box component="span" sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  {item.label}
                </Box>
              )}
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
                      // closed rail: the count sits on the icon's corner
                      position: collapsed ? 'absolute' : 'relative',
                      ...(collapsed && { top: 0, right: 6, transform: 'scale(.8)' }),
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
              {item.dev && !collapsed && (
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
          </Tooltip>
        );
      })}

      <Box sx={{ flex: 1 }} />
      <RailUser onNavigate={onNavigate} collapsed={collapsed} />
    </Box>
  );
}
