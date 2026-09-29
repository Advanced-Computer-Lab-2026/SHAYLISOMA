import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import { layout } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

/**
 * Navigation. `rail` (desktop): slim icon rail with labels, the active item's black pill slides
 * between items. `list` (mobile drawer): full-width rows.
 */
export default function Sidebar({ variant = 'rail', onNavigate }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const items = getNavigation(user);
  const rail = variant === 'rail';

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      sx={{
        width: rail ? layout.railWidth : 280,
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: rail ? 'center' : 'stretch',
        py: 2.75,
        px: rail ? 0 : 2,
        gap: 0.75,
        bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ mb: 3, px: rail ? 0 : 1 }}>
        <BrandMark size={40} showName={!rail} />
      </Box>

      {items.map((item) => {
        const active = isActivePath(pathname, item.path);
        const Icon = item.icon;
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
              flexDirection: rail ? 'column' : 'row',
              alignItems: 'center',
              gap: rail ? 0.6 : 1.5,
              width: rail ? 76 : 'auto',
              py: rail ? 0.75 : 1,
              px: rail ? 0 : 1.5,
              borderRadius: rail ? '16px' : '14px',
              textDecoration: 'none',
              color: active ? 'text.primary' : 'text.secondary',
              transition: 'color 160ms',
              '&:hover': { color: 'text.primary' },
              '&:hover .nav-icon': { bgcolor: active ? undefined : 'grey.50' },
              '&:active .nav-icon': { transform: 'scale(0.94)' },
              '&:hover .nav-glyph': { transform: active ? 'none' : 'translateY(-1px) scale(1.1)' },
            }}
          >
            <Box
              className="nav-icon"
              sx={{
                position: 'relative',
                width: 46,
                height: 34,
                borderRadius: 999,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                transition: 'background-color 160ms, transform 120ms',
              }}
            >
              {active && (
                <Box
                  component={motion.span}
                  layoutId={`nav-pill-${variant}`}
                  transition={spring.snappy}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 999,
                    bgcolor: 'primary.main',
                  }}
                />
              )}
              <Icon
                className="nav-glyph"
                sx={{
                  position: 'relative',
                  fontSize: 20,
                  color: active ? '#FFFFFF' : 'inherit',
                  transition: 'color 160ms, transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              />
            </Box>
            <Typography
              component="span"
              sx={{
                fontSize: rail ? '0.6875rem' : '0.875rem',
                fontWeight: active ? 600 : 500,
                lineHeight: 1.2,
                textAlign: 'center',
                letterSpacing: rail ? '0' : '-0.005em',
              }}
            >
              {item.label}
            </Typography>
            {item.dev && (
              <Box
                component="span"
                sx={{
                  position: rail ? 'absolute' : 'static',
                  top: -2,
                  right: 0,
                  ml: rail ? 0 : 'auto',
                  px: 0.75,
                  borderRadius: 999,
                  bgcolor: 'grey.100',
                  color: 'text.secondary',
                  fontFamily: (theme) => theme.typography.mono.fontFamily,
                  fontSize: 8,
                  lineHeight: '14px',
                }}
              >
                DEV
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
