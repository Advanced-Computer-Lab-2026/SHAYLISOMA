import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useFetch } from '../../../hooks/useFetch';
import { formatRelative } from '../../../utils/format';
import {
  announceNotificationsChanged,
  notificationsApi,
  onNotificationsChanged,
} from '../../notifications/api';
import NotificationDialog from '../../notifications/components/NotificationDialog';
import { HomeCard, HomeCardHeader } from './HomeCard';

/**
 * The latest 3 notifications (REQ-5). A click marks it read and opens it in full, like on the
 * Notifications page; its "Go to …" button follows the link.
 */
export default function UpdatesCard({ delay, sx }) {
  const [opened, setOpened] = useState(null);
  const { data, loading, reload } = useFetch(() => notificationsApi.list({ limit: 3 }), []);

  useEffect(() => onNotificationsChanged(reload), [reload]);

  const open = async (notification) => {
    if (!notification.isRead) {
      await notificationsApi.markAsRead(notification._id).catch(() => {});
      announceNotificationsChanged();
    }
    setOpened(notification);
  };

  return (
    <HomeCard delay={delay} sx={{ pb: 1, ...sx }}>
      <HomeCardHeader title="Updates" linkTo="/notifications" />
      {loading && !data && (
        <Box sx={{ px: 2.25, pb: 1.5 }}>
          <Skeleton height={34} />
          <Skeleton height={34} />
        </Box>
      )}
      {data?.length === 0 && (
        <Typography sx={{ px: 2.25, pb: 2, fontSize: 13, color: 'text.secondary' }}>
          You&apos;re all caught up.
        </Typography>
      )}
      {data?.map((notification) => (
        <ButtonBase
          key={notification._id}
          onClick={() => open(notification)}
          sx={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: '8px minmax(0, 1fr)',
            gap: 1.25,
            alignItems: 'start',
            px: 2.25,
            py: 1.25,
            textAlign: 'left',
            transition: 'background-color 200ms',
            '&:hover': { bgcolor: 'rgba(255,255,255,.6)' },
          }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              mt: 0.75,
              borderRadius: '50%',
              bgcolor: notification.isRead ? 'transparent' : 'accent.500',
            }}
          />
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <Typography
              component="span"
              sx={{
                fontSize: 13,
                fontWeight: notification.isRead ? 400 : 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {notification.title}
            </Typography>
            <Typography component="span" sx={{ fontSize: 12, color: 'text.disabled' }}>
              {formatRelative(notification.createdAt)}
            </Typography>
          </Box>
        </ButtonBase>
      ))}
      <NotificationDialog notification={opened} onClose={() => setOpened(null)} />
    </HomeCard>
  );
}
