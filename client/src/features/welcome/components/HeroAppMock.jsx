import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  CardHeader,
  DarkList,
  HomeCard,
  InfoTile,
  Tag,
  WeekGrid,
} from '../../home/components/Overview';
import { displayFamily, liquid, palette } from '../../../theme/tokens';
import { ICON } from '../welcomeData';
import { Icon, Mark } from './landingParts';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];
const CLASSES = [
  [0, 0, 'CSEN 501', 'Computer architecture', 'LECTURE'],
  [0, 1, 'MATH 501', 'Numerical methods', 'TUTORIAL'],
  [1, 2, 'DMET 502', 'Media engineering', 'LECTURE'],
  [1, 3, 'MATH 501', 'Numerical methods', 'LECTURE'],
  [2, 0, 'CSEN 501', 'Computer architecture', 'TUTORIAL'],
  [3, 3, 'DMET 502', 'Media engineering', 'LAB'],
  [4, 1, 'CSEN 503', 'Database systems', 'LECTURE'],
  [4, 2, 'CSEN 503', 'Database systems', 'LAB'],
  [5, 0, 'HUMA 601', 'Communication', 'LECTURE'],
];
const rows = DAYS.map((day, d) => ({
  key: day,
  label: day,
  highlight: d === 0,
  cells: TIMES.map((time, t) => {
    const item = CLASSES.find(([dayIndex, slot]) => dayIndex === d && slot === t);
    return item
      ? { title: `${item[3]} · ${time}`, slot: { code: item[2], name: item[3], type: item[4] } }
      : {};
  }),
}));
const steps = [
  ['Draft', 'Your advisor prepared your schedule', 'done'],
  ['Student review', 'Accept or request a change', 'now'],
  ['Approval', 'Your coordinator checks it', 'todo'],
  ['Payment', 'Only for extra credit hours', 'todo'],
  ['Processed', 'Your schedule is confirmed', 'todo'],
].map(([title, meta, mark]) => ({ key: title, title, meta, mark }));

/** Decorative fixture using the actual Home surfaces and timetable, never live account data. */
export default function HeroAppMock() {
  return (
    <Box
      aria-hidden
      inert
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: '160px minmax(0,1fr)' },
        gap: 2,
        p: 2,
        textAlign: 'left',
        color: 'text.primary',
        background: palette.ink[50],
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
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 26 }}>
          Home
        </Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 2 }}>
          Good morning, Farida. Your next step is ready.
        </Typography>
        <HomeCard sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
            <Tag>Ready for student review</Tag>
            <Tag>Due 22 Oct</Tag>
          </Box>
          <Typography variant="h5">Your schedule is ready to review</Typography>
          <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.5 }}>
            Check your courses and let your advisor know what you think.
          </Typography>
          <Button variant="contained" sx={{ alignSelf: 'flex-start', mt: 1.5 }}>
            Review my schedule
          </Button>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2,
              mt: 2,
            }}
          >
            <InfoTile label="Your advisor" value="Mona Hassan" note="mona.hassan@guc.edu.eg" />
            <InfoTile label="Wallet balance" value="EGP 1,400" note="Refund on 16 Oct" mono />
          </Box>
        </HomeCard>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.85fr) minmax(260px,1fr)' },
            gap: 2,
            alignItems: 'start',
          }}
        >
          <HomeCard>
            <CardHeader title="This week" sub="Next class: Sat 08:15 · CSEN 501" />
            <Box sx={{ display: { xs: 'none', md: 'block' } }}>
              <WeekGrid cols={TIMES} rows={rows} cellHeight={52} />
            </Box>
            <Box sx={{ display: { md: 'none' } }}>
              {CLASSES.filter(([day]) => day === 0).map((item) => (
                <Box key={item[2]} sx={{ ...liquid.tile, p: 2, mb: 1, borderRadius: 2 }}>
                  <Typography sx={{ fontSize: 15 }}>{item[3]}</Typography>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                    {TIMES[item[1]]} · {item[2]}
                  </Typography>
                </Box>
              ))}
            </Box>
          </HomeCard>
          <Box sx={{ display: 'grid', gap: 2 }}>
            <DarkList title="Your steps" badge="1 / 5" items={steps} />
            <HomeCard>
              <CardHeader title="Key dates" sub="Winter 2026/2027" />
              <Typography sx={{ fontSize: 15 }}>22 Oct · Advising deadline</Typography>
              <Typography sx={{ fontSize: 15, mt: 1 }}>29 Oct · Swap deadline</Typography>
            </HomeCard>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
