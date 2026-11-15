import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { InkPanel, Panel } from '../../../components/layout/surfaces';
import SearchPill from '../../../components/layout/SearchPill';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { ROLES } from '../../../constants/enums';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { displayFamily, palette } from '../../../theme/tokens';
import { notificationsApi } from '../../notifications/api';

// The 404 / 403 board (docs/approved-designs/NotFound): a black card with an empty week and the
// message, beside a glass card of places to go next, the search pill and a way back.

// A 4 × 3 week with a few coloured classes and one empty, outlined slot (where the page would be)
const CELLS = [
  palette.accent[600],
  null,
  '#F5A3AD',
  null,
  null,
  palette.ember[500],
  null,
  null,
  null,
  null,
  'empty',
  null,
];

/** Where each role most likely wanted to go (only pages that role can open) */
function placesFor(user) {
  if (!user) return [];
  if (user.role === ROLES.STUDENT) {
    return [{ label: 'My schedule', meta: "This term's week", to: '/my-schedule' }];
  }
  if (user.role === ROLES.ADVISOR) {
    return user.advisorProfile?.isInAdvisingSystem
      ? [
          {
            label: 'Advising students',
            meta: 'Your students and their schedules',
            to: '/advising-students',
          },
        ]
      : [{ label: 'Inbox', meta: 'Emails about the advising system', to: '/inbox' }];
  }
  if (user.role === ROLES.COORDINATOR) {
    return [{ label: 'Pending work', meta: 'Every student by workflow step', to: '/pending-work' }];
  }
  return [{ label: 'Course offerings', meta: "This term's offerings", to: '/course-offerings' }];
}

function Place({ label, meta, to, primary }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.25,
        py: 1.125,
        borderTop: rowRule,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{label}</Typography>
        <Typography noWrap sx={{ fontSize: 12.5, color: 'text.secondary' }}>
          {meta}
        </Typography>
      </Box>
      <Button
        size="small"
        variant={primary ? 'contained' : 'outlined'}
        component={RouterLink}
        to={to}
        aria-label={`Open ${label}`}
        sx={{ flexShrink: 0 }}
      >
        Open
      </Button>
    </Box>
  );
}

/** `code` 404 or 403; `title` the big line on the black card; `line` the reason under it */
export default function ErrorBoard({ code, title, line, heading, sub }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const unread = useFetch(
    () => (user ? notificationsApi.list({ status: 'unread', limit: 1 }) : Promise.resolve({})),
    [user?._id],
  );
  const unreadCount = unread.meta?.unreadCount ?? unread.meta?.total;
  const places = [
    { label: 'Home', meta: 'Your next step and this week', to: '/' },
    ...placesFor(user),
    user && {
      label: 'Notifications',
      meta:
        unread.loading || unreadCount === undefined
          ? 'Updates about your requests'
          : unreadCount
            ? `${unreadCount} unread`
            : 'Nothing new',
      to: '/notifications',
    },
  ].filter(Boolean);

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/'));

  return (
    <Box
      sx={{
        display: 'grid',
        placeItems: 'center',
        minHeight: { lg: 'clamp(560px, calc(100vh / var(--ui-zoom, 1) - 120px), 820px)' },
        py: { xs: 2, lg: 0 },
      }}
    >
      <FadeIn
        variant="drop"
        sx={{
          display: 'grid',
          gap: '18px',
          width: '100%',
          maxWidth: { xs: 420, md: 838 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 420px) minmax(0, 400px)' },
          alignItems: 'stretch',
        }}
      >
        <InkPanel
          sx={{ borderRadius: '28px', p: '34px', display: 'flex', flexDirection: 'column' }}
        >
          <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 16 }}>
            Advisa
          </Typography>
          <Box
            aria-hidden
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 64px)',
              gridTemplateRows: 'repeat(3, 44px)',
              gap: '6px',
              mt: '40px',
              mb: '30px',
            }}
          >
            {CELLS.map((cell, index) => (
              <Box
                key={index}
                sx={{
                  borderRadius: '10px',
                  bgcolor: cell === 'empty' ? 'transparent' : (cell ?? 'rgba(255,255,255,.1)'),
                  border: cell === 'empty' ? '1.5px solid rgba(255,255,255,.5)' : 'none',
                }}
              />
            ))}
          </Box>
          <Typography
            component="h1"
            sx={{
              mt: 'auto',
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: { xs: 34, md: 44 },
              lineHeight: 1.1,
              letterSpacing: '-0.04em',
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ mt: 1.25, fontSize: 14, color: 'rgba(255,255,255,.72)' }}>
            Error {code} · {line}
          </Typography>
        </InkPanel>

        <Panel
          sx={{ borderRadius: '28px', p: '34px 32px', display: 'flex', flexDirection: 'column' }}
        >
          <Typography
            component="h2"
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 24,
              letterSpacing: '-0.035em',
            }}
          >
            {heading}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.75, mb: 1.75 }}>
            {sub}
          </Typography>
          {places.map((place, index) => (
            <Place key={place.to} {...place} primary={index === 0} />
          ))}
          <SearchPill sx={{ mt: 1.75, width: '100%' }} />
          {/* At the foot of the card, as on the board; the card is as tall as the black one */}
          <Box sx={{ mt: 'auto', pt: 3 }}>
            <Button fullWidth variant="outlined" startIcon={<ArrowBackRounded />} onClick={goBack}>
              Back to the previous page
            </Button>
          </Box>
        </Panel>
      </FadeIn>
    </Box>
  );
}
