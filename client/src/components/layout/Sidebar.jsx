import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';
import BrandMark from '../common/BrandMark';

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

/** Role-based navigation. The active pill slides between items (layoutId, §7.5). */
export default function Sidebar({ onNavigate }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const items = getNavigation(user);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', px: 2, py: 2.5 }}>
      <BrandMark sx={{ px: 1, mb: 3.5 }} />

      <Typography variant="overline" sx={{ color: 'text.disabled', px: 1.5, mb: 0.5 }}>
        Menu
      </Typography>

      <List
        component="nav"
        aria-label="Main navigation"
        disablePadding
        sx={{ display: 'grid', gap: 0.5 }}
      >
        {items.map((item) => {
          const active = isActivePath(pathname, item.path);
          const Icon = item.icon;
          return (
            <ListItemButton
              key={item.path}
              component={RouterLink}
              to={item.path}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              sx={{
                position: 'relative',
                px: 1.5,
                py: 1,
                color: active ? 'primary.main' : 'text.secondary',
                transition: 'color 150ms',
                '&:hover': { bgcolor: active ? 'transparent' : 'grey.100', color: 'primary.main' },
              }}
            >
              {active && (
                <Box
                  component={motion.span}
                  layoutId="nav-pill"
                  transition={spring.snappy}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '8px',
                    bgcolor: 'primary.50',
                    boxShadow: (theme) => `inset 3px 0 0 ${theme.palette.primary.main}`,
                  }}
                />
              )}
              <ListItemIcon sx={{ minWidth: 34, color: 'inherit', position: 'relative' }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                sx={{ position: 'relative', my: 0 }}
                slotProps={{
                  primary: { fontSize: '0.875rem', fontWeight: active ? 600 : 500, noWrap: true },
                }}
              />
              {item.dev && (
                <Chip
                  label="dev"
                  size="small"
                  sx={{ position: 'relative', height: 20, fontSize: 11 }}
                />
              )}
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ flexGrow: 1 }} />

      <Typography variant="caption" sx={{ color: 'text.disabled', px: 1.5 }}>
        ACL Winter 2026
      </Typography>
    </Box>
  );
}
