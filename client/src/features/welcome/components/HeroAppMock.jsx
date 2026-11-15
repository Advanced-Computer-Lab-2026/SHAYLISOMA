import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  FigureCard,
  HeroCard,
  HomeCard,
  CardTitle,
  DetailRows,
  KeyDatesStrip,
  NoteTile,
  PillLink,
  SessionLegend,
  Tag,
  TodoCard,
  WeekBoard,
} from '../../home/components/Overview';
import { displayFamily, liquid, palette } from '../../../theme/tokens';
import { ICON } from '../welcomeData';
import { Icon, Mark } from './landingParts';

// The student Home (docs/approved-designs/Main.dc.html) with sample data: never live account data.
const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
const TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];
// [day, slot, name, code, room, type, next?]
const CLASSES = [
  [0, 0, 'Databases I', 'CSEN 501', 'H5', 'LECTURE'],
  [0, 1, 'Databases I', 'CSEN 501', 'C3.2', 'TUTORIAL'],
  [1, 1, 'Theory of Computation', 'CSEN 502', 'H8', 'TUTORIAL', true],
  [1, 2, 'Databases I lab', 'CSEN 501', 'C6.1', 'LAB'],
  [2, 0, 'Discrete Math', 'MATH 501', 'H10', 'LECTURE'],
  [2, 3, 'Theory of Computation', 'CSEN 502', 'C3.3', 'TUTORIAL'],
  [3, 1, 'Computer Networks', 'CSEN 503', 'H10', 'LECTURE'],
  [3, 4, 'Discrete Math', 'MATH 501', 'C3.3', 'TUTORIAL'],
  [5, 0, 'Digital Systems', 'CSEN 605', 'H10', 'LECTURE'],
  [5, 1, 'Computer Networks', 'CSEN 503', 'C3.3', 'TUTORIAL'],
];
const rows = DAYS.map((label, d) => ({
  key: label,
  label,
  today: d === 1,
  cells: TIMES.map((_, t) => {
    const c = CLASSES.find(([day, slot]) => day === d && slot === t);
    return c ? { name: c[2], code: c[3], room: c[4], type: c[5], group: 1, next: c[6] } : null;
  }),
}));
const todo = [
  {
    key: 'prefs',
    title: 'Submit scheduling preferences',
    meta: 'Helps your advisor',
    action: { label: 'Start', primary: true },
  },
  {
    key: 'notes',
    title: 'Read 2 new notifications',
    meta: 'Refund credited · schedule ready',
    action: { label: 'Open' },
  },
  { key: 'pay', title: 'Pay for extra hours', meta: 'Not needed', done: true },
];
// Sample term dates around today, so the strip always shows upcoming dates
const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
const term = {
  name: 'Winter 2026/2027',
  startDate: inDays(6),
  teachingStartDate: inDays(6),
  advisingDeadline: inDays(11),
  swapDeadline: inDays(18),
  teachingEndDate: inDays(110),
};

/** Decorative fixture using the actual Home surfaces and timetable, never live account data. */
export default function HeroAppMock() {
  return (
    <Box
      aria-hidden
      inert
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: '140px minmax(0,1fr)' },
        gap: 2,
        p: 2,
        textAlign: 'left',
        color: 'text.primary',
        background: '#E4E2E3',
        borderRadius: 3,
      }}
    >
      <Box
        sx={{
          ...liquid.card,
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          gap: 1,
          p: 2,
          borderRadius: 3,
        }}
      >
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 3 }}>
          <Mark size={24} />
          <Typography sx={{ fontFamily: displayFamily, fontWeight: 600 }}>Advisa</Typography>
        </Box>
        {['Home', 'Registered courses', 'My schedule', 'Transcript', 'Wallet', 'Notifications'].map(
          (label, i) => (
            <Box
              key={label}
              sx={{
                display: 'flex',
                gap: 1,
                alignItems: 'center',
                p: 1,
                borderRadius: 2,
                fontSize: 13,
                ...(i === 0 && { ...liquid.tile, fontWeight: 600, color: 'accent.700' }),
              }}
            >
              <Icon d={i === 0 ? ICON.home : ICON.cal} size={14} />
              {label}
            </Box>
          ),
        )}
      </Box>
      <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography
            sx={{
              fontFamily: displayFamily,
              fontWeight: 500,
              fontSize: 26,
              letterSpacing: '-0.04em',
            }}
          >
            Overview
          </Typography>
          <Tag sx={{ bgcolor: 'rgba(255,255,255,.7)', fontWeight: 400 }}>Sunday, 18 October</Tag>
          <Typography sx={{ ml: 'auto', fontSize: 13, color: 'text.secondary' }}>
            Good morning, Farida
          </Typography>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 260px' },
            gap: 1.75,
          }}
        >
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(3, minmax(0,1fr))' },
                gap: 1.75,
              }}
            >
              <HeroCard
                badge="Due 29 Oct"
                line="Step 2 of 5"
                title="Review your schedule"
                actions={[
                  <PillLink key="a">Accept</PillLink>,
                  <PillLink key="b" tone="glass">
                    Request a change
                  </PillLink>,
                ]}
              />
              <FigureCard
                icon={ScheduleRounded}
                label="Next class"
                value="CSEN 502 · H8"
                tag="in 1h 20m"
              />
              <FigureCard
                icon={AccountBalanceWalletRounded}
                label="Wallet balance"
                mono
                value="EGP 1,400"
                tag="+1,000 refund"
                tagTone="green"
              />
            </Box>
            <HomeCard sx={{ gap: 1.25, display: { xs: 'none', md: 'flex' } }}>
              <CardTitle title="This week" right={<SessionLegend />} />
              <Box sx={{ height: 360, display: 'flex' }}>
                <WeekBoard cols={TIMES} rows={rows} />
              </Box>
            </HomeCard>
          </Box>
          <Box
            sx={{
              minWidth: 0,
              display: { xs: 'none', md: 'flex' },
              flexDirection: 'column',
              gap: 1.75,
            }}
          >
            <TodoCard items={todo} />
            <HomeCard sx={{ flex: 1, gap: 1.25 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                    Your advisor
                  </Typography>
                  <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 18 }}>
                    Mona Hassan
                  </Typography>
                </Box>
                <PillLink tone="ink">Email</PillLink>
              </Box>
              <NoteTile>
                <b>Your note to Mona · 2h ago</b>
                <br />
                Prefer morning classes and Sunday when possible.
              </NoteTile>
              <DetailRows
                items={[
                  { label: 'Your schedule', value: 'Ready for review' },
                  { label: 'Standing', value: 'Probation', tone: 'red' },
                  { label: 'Programme', value: 'CS · semester 5' },
                ]}
              />
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Tag sx={{ bgcolor: '#F4F3F4', fontWeight: 500, color: palette.ink[700] }}>
                  Prefers Sun
                </Tag>
                <Tag sx={{ bgcolor: '#F4F3F4', fontWeight: 500, color: palette.ink[700] }}>
                  08:15–11:30
                </Tag>
              </Box>
            </HomeCard>
          </Box>
        </Box>
        <KeyDatesStrip term={term} />
      </Box>
    </Box>
  );
}
