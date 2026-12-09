import AddRounded from '@mui/icons-material/AddRounded';
import KeyboardDoubleArrowLeftRounded from '@mui/icons-material/KeyboardDoubleArrowLeftRounded';
import KeyboardDoubleArrowRightRounded from '@mui/icons-material/KeyboardDoubleArrowRightRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { ROLES } from '../../constants/enums';
import { getNavigation, isInAdvisingSystem } from '../../constants/navigation';
import { advisorStudentsApi } from '../../features/advisorStudents/api';
import { useUnreadCount } from '../../features/notifications/useUnreadCount';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import { preloadRoleChunks, preloadRoute } from '../../routes/routePreload';
import { palette } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import StatusChip from '../common/StatusChip';
import { glassBead, navBead, navHoverTile } from './shellGlass';
import { RailUser } from './UserMenu';

const SCHEDULE_QUEUE = '/advising-students?scheduleStatus=NOT_STARTED';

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
  // REQ-58: building a schedule is one click from anywhere. The button opens a short list of the
  // advisor's own students, those who still need a schedule first; picking one opens the builder
  // for that student (and starts the draft). Nothing is chosen for the advisor.
  const [picker, setPicker] = useState(null); // { anchor, students } | null
  const NEEDS = ['NOT_STARTED', 'REOPENED', 'DRAFT'];
  const openPicker = async (event) => {
    event.preventDefault();
    const anchor = event.currentTarget;
    setPicker({ anchor, students: null });
    try {
      const { data } = await advisorStudentsApi.list({ advisor: user._id, limit: 100 });
      const rank = (student) => {
        const at = NEEDS.indexOf(student.studentProfile?.workflowStatus);
        return at === -1 ? NEEDS.length : at;
      };
      setPicker({ anchor, students: [...(data ?? [])].sort((x, y) => rank(x) - rank(y)) });
    } catch {
      setPicker(null);
      onNavigate?.();
      navigate(SCHEDULE_QUEUE);
    }
  };
  const pick = (student) => {
    const needsBuilding = NEEDS.includes(student.studentProfile?.workflowStatus);
    setPicker(null);
    onNavigate?.();
    navigate(`/advising-schedules/${student._id}${needsBuilding ? '?start=1' : ''}`);
  };
  const unread = useUnreadCount();
  const items = getNavigation(user);
  const preloadKey = items.map((item) => item.path).join('|');
  useEffect(() => preloadRoleChunks(preloadKey ? preloadKey.split('|') : []), [preloadKey]);
  const activePath = items.reduce(
    (best, item) =>
      isActivePath(pathname, item.path) && item.path.length > best.length ? item.path : best,
    '',
  );

  const renderItem = (item) => {
    const active = item.path === activePath;
    const Icon = item.icon;
    const badge = item.badge === 'unread' ? unread : 0;
    return (
      <Tooltip key={item.path} title={collapsed ? item.label : ''} placement="right">
        <Box
          component={RouterLink}
          to={item.path}
          onClick={onNavigate}
          onMouseEnter={() => {
            if (!active) preloadRoute(item.path, { withData: true });
          }}
          onFocus={() => {
            if (!active) preloadRoute(item.path, { withData: true });
          }}
          aria-current={active ? 'page' : undefined}
          aria-label={collapsed ? item.label : undefined}
          sx={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            height: { xs: 38, md: 36 },
            px: collapsed ? 0 : 1.25,
            justifyContent: collapsed ? 'center' : 'flex-start',
            borderRadius: 999,
            textDecoration: 'none',
            fontSize: 15,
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
            <Box
              component="span"
              title={item.label}
              sx={{
                position: 'relative',
                flex: 1,
                minWidth: 0,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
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
  };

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
        boxSizing: 'border-box',
        p: { xs: '14px 10px', md: '10px' },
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
          pb: { xs: 1.5, md: 1 },
          flexShrink: 0,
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
            to={SCHEDULE_QUEUE}
            onClick={openPicker}
            aria-haspopup="menu"
            aria-label="Build a schedule"
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.75,
              height: { xs: 42, md: 38 },
              flexShrink: 0,
              mb: 1,
              borderRadius: 999,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 600,
              color: '#FFFFFF',
              // one solid royal blue (no gradient or background image); a darker solid on hover
              backgroundColor: '#4169E1',
              backgroundImage: 'none',
              transition: 'background-color 150ms, transform 150ms',
              '&:hover': { textDecoration: 'none', color: '#FFFFFF', backgroundColor: '#3457C4' },
              '&:active': { transform: 'scale(.98)' },
            }}
          >
            <AddRounded sx={{ fontSize: 18 }} />
            {!collapsed && 'Build a schedule'}
          </Box>
        </Tooltip>
      )}
      {picker && (
        <Menu
          open
          anchorEl={picker.anchor}
          onClose={() => setPicker(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          transformOrigin={{ vertical: 'top', horizontal: 'left' }}
          slotProps={{
            // whiter than other menus: it opens over the page's main card and must stay readable
            paper: {
              sx: { width: 370, maxHeight: 420, mt: 0.5, background: 'rgba(255,255,255,.95)' },
            },
          }}
        >
          <Typography sx={{ px: 2, pt: 0.5, pb: 0.75, fontSize: 12.5, color: 'text.secondary' }}>
            Whose schedule?
          </Typography>
          {picker.students === null && (
            <Typography sx={{ px: 2, py: 1, fontSize: 13.5, color: 'text.secondary' }}>
              Loading your students…
            </Typography>
          )}
          {picker.students?.length === 0 && (
            <Typography sx={{ px: 2, py: 1, fontSize: 13.5, color: 'text.secondary' }}>
              No advising students are assigned to you yet.
            </Typography>
          )}
          {(picker.students ?? []).map((student) => (
            <MenuItem
              key={student._id}
              onClick={() => pick(student)}
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, py: 0.875 }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{student.fullName}</Typography>
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {student.studentProfile?.studentId}
                </Typography>
              </Box>
              <StatusChip
                status={student.studentProfile?.workflowStatus}
                size="small"
                sx={{ flexShrink: 0 }}
              />
            </MenuItem>
          ))}
        </Menu>
      )}

      <Box
        sx={{
          flex: '1 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          gap: { xs: 0.5, md: 0.25 },
          mx: -0.5,
          px: 0.5,
          '& > *': { flexShrink: 0 },
        }}
      >
        {items.map(renderItem)}
      </Box>

      <Box sx={{ flexShrink: 0 }}>
        <RailUser onNavigate={onNavigate} collapsed={collapsed} />
      </Box>
    </Box>
  );
}
