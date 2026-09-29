import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Tooltip from '@mui/material/Tooltip';
import { motion, useAnimationControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import EmptyState from '../common/EmptyState';

// A wiggle: full strength when a notification arrives, half on hover
const ring = (controls, strength = 1) =>
  controls.start({
    rotate: [0, -14, 12, -8, 6, 0].map((deg) => deg * strength),
    transition: { duration: 0.6 },
  });

/**
 * Bell with unread count. Wiggles once when the count goes up (§7.5).
 * Person 2 (Req 5): pass the real `count` and replace the popover content with the notification list.
 */
export default function NotificationBell({ count = 0, children }) {
  const [anchor, setAnchor] = useState(null);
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
          onClick={(event) => setAnchor(event.currentTarget)}
          onMouseEnter={() => ring(controls, 0.5)}
          aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
        >
          <Badge badgeContent={count} color="error" max={99}>
            <motion.span
              animate={controls}
              style={{ display: 'inline-flex', transformOrigin: '50% 10%' }}
            >
              <NotificationsNoneRounded />
            </motion.span>
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 360, mt: 1 } } }}
      >
        {children ?? (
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
