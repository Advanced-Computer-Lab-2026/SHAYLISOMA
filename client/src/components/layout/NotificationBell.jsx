import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Tooltip from '@mui/material/Tooltip';
import { motion, useAnimationControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { liquid, shadows } from '../../theme/tokens';
import EmptyState from '../common/EmptyState';
import { glassBead } from './shellGlass';

// A wiggle: full strength when a notification arrives, half on hover
const ring = (controls, strength = 1) =>
  controls.start({
    rotate: [0, -14, 12, -8, 6, 0].map((deg) => deg * strength),
    transition: { duration: 0.6 },
  });

/**
 * Bell with unread count, on a clear glass bead. Wiggles once when the count goes up (§7.5).
 * The popover is a liquid-glass sheet.
 * `children` is the popover content; pass a function `({ close }) => …` to close it from inside.
 * `onOpen` runs each time the popover opens (e.g. to load the latest notifications). REQ-5
 */
export default function NotificationBell({ count = 0, onOpen, children }) {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  const controls = useAnimationControls();
  const previous = useRef(count);

  useEffect(() => {
    if (count > previous.current) ring(controls);
    previous.current = count;
  }, [count, controls]);

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton
          onClick={(event) => {
            setAnchor(event.currentTarget);
            onOpen?.();
          }}
          onMouseEnter={() => ring(controls, 0.5)}
          aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
          sx={{ ...glassBead, width: 38, height: 38, borderRadius: '50%' }}
        >
          <Badge badgeContent={count} color="error" max={99}>
            <motion.span
              animate={controls}
              style={{ display: 'inline-flex', transformOrigin: '50% 10%' }}
            >
              <NotificationsNoneRounded sx={{ fontSize: 20 }} />
            </motion.span>
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              ...liquid.card,
              // More white under the glass and a soft floating shadow: the sheet floats over
              // the page (floating menus are the one place a shadow is allowed)
              background: 'rgba(255,255,255,.86)',
              boxShadow: shadows.md,
              position: 'absolute', // the popover places its paper
              borderRadius: '20px',
              width: 380,
              maxWidth: 'calc(100vw - 32px)',
              mt: 1,
            },
          },
        }}
      >
        {(typeof children === 'function' ? children({ close }) : children) ?? (
          <EmptyState
            icon={NotificationsNoneRounded}
            title="You're all caught up"
            description="New notifications will show up here."
            sx={{ py: 4 }}
          />
        )}
      </Popover>
    </>
  );
}
