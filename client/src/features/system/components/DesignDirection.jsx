import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { useSearchParams } from 'react-router';
import { Stagger, StaggerItem } from '../../../motion';
import { displayFamily, palette, liveGradient, sessionTone, liquid } from '../../../theme/tokens';

const steps = [
  'Set your preferences',
  'Review your schedule',
  'Advisor approval',
  'Choose payment',
  'Ready for the semester',
];
const sessions = [
  ['LECTURE', '08:15', 'Visualization and Animation', 'DMET 702 · H14'],
  ['TUTORIAL', '10:00', 'Visualization and Animation', 'DMET 702 · C7.203'],
  ['LAB', '11:45', 'Advanced Media Lab', 'DMET 706 · C7.02'],
];

// Illustrative data belongs only to this development-only style guide.
export default function DesignDirection() {
  const [, setParams] = useSearchParams();
  return (
    <Box>
      <Stack
        direction="row"
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          flexWrap: 'wrap',
          mb: 2,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="overline" sx={{ color: 'accent.700' }}>
            THE ADVISA DIRECTION
          </Typography>
          <Typography variant="h4" sx={{ fontFamily: displayFamily }}>
            A clearer day. A brighter semester.
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Design preview · Sample data
        </Typography>
      </Stack>
      <Stagger
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.5fr) minmax(280px, 0.85fr)' },
          gridTemplateAreas: { xs: '"steps" "schedule"', md: '"schedule steps"' },
          gap: 2,
          // A quiet colour field remains visible through the frosted surfaces.
          background: `linear-gradient(120deg, ${alpha(palette.accent[200], 0.22)}, ${alpha(palette.paper, 0.12)} 45%, ${alpha(palette.ember[500], 0.18)})`,
          borderRadius: 6,
        }}
      >
        <StaggerItem variant="drop" index={0} sx={{ gridArea: 'steps', minWidth: 0 }}>
          <Card
            sx={{
              ...liquid.card,
              p: 3,
              height: '100%',
              background: alpha(palette.ink[900], 0.9),
              borderColor: alpha(palette.paper, 0.2),
              color: palette.paper,
            }}
          >
            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}
            >
              <Typography variant="h5">Your steps</Typography>
              <Box
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 99,
                  bgcolor: palette.ember[500],
                  color: palette.ink[900],
                  fontWeight: 600,
                }}
              >
                1 / 5
              </Box>
            </Stack>
            <Typography
              sx={{
                fontFamily: displayFamily,
                fontSize: 28,
                fontWeight: 600,
                lineHeight: 1.2,
                mb: 1,
              }}
            >
              One step closer.
            </Typography>
            <Typography sx={{ color: palette.ink[300], mb: 3 }}>
              Your preferences are in. Your schedule is ready for a look.
            </Typography>
            <Box
              role="progressbar"
              aria-label="Advising steps completed"
              aria-valuemin={0}
              aria-valuemax={5}
              aria-valuenow={1}
              sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5, mb: 3 }}
            >
              {steps.map((step, index) => (
                <Box
                  key={step}
                  sx={{
                    height: 6,
                    borderRadius: 99,
                    bgcolor: index === 0 ? palette.ember[500] : palette.ink[700],
                  }}
                />
              ))}
            </Box>
            <Stack spacing={2.5} component="ol" sx={{ p: 0, m: 0, listStyle: 'none' }}>
              {steps.map((label, index) => (
                <Stack
                  component="li"
                  key={label}
                  direction="row"
                  sx={{ alignItems: 'center', gap: 1.5 }}
                >
                  <Box
                    sx={{
                      width: 24,
                      height: 24,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {index === 0 ? (
                      <CheckRounded sx={{ color: palette.ember[500], fontSize: 22 }} />
                    ) : (
                      <Box
                        sx={{
                          width: index === 1 ? 12 : 8,
                          height: index === 1 ? 12 : 8,
                          borderRadius: '50%',
                          bgcolor: index === 1 ? palette.accent[500] : palette.ink[500],
                        }}
                      />
                    )}
                  </Box>
                  <Typography
                    sx={{
                      color: index < 2 ? palette.paper : palette.ink[400],
                      fontWeight: index === 1 ? 600 : 400,
                    }}
                  >
                    {label}
                    {index === 1 && (
                      <Box
                        component="span"
                        sx={{ display: 'block', fontSize: 12, color: palette.ink[300] }}
                      >
                        Current step
                      </Box>
                    )}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Card>
        </StaggerItem>
        <StaggerItem variant="drop" index={1} sx={{ gridArea: 'schedule', minWidth: 0 }}>
          <Card
            sx={{
              ...liquid.card,
              p: 3,
              height: '100%',
              background: alpha(palette.paper, 0.46),
              borderColor: alpha(palette.paper, 0.72),
            }}
          >
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                gap: 1.5,
                mb: 3,
                pb: 2,
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Box sx={{ p: 1.5, borderRadius: 4, bgcolor: palette.ember[500], display: 'flex' }}>
                <CalendarMonthRounded />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h5">Your day, at a glance</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Saturday · Group 1 · Tutorial 3
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography
                  sx={{ fontFamily: displayFamily, fontSize: 36, fontWeight: 600, lineHeight: 1.1 }}
                >
                  03
                </Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>sessions</Typography>
              </Box>
            </Stack>
            <Stack spacing={1.5}>
              {sessions.map(([type, time, name, code]) => (
                <Box
                  key={type}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '56px minmax(0, 1fr)',
                    gap: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <Typography variant="mono" sx={{ fontSize: 13 }}>
                    {time}
                  </Typography>
                  <Box
                    sx={{
                      ...liquid.tile,
                      p: 2,
                      borderRadius: 4,
                      background: alpha(sessionTone(type).bg, type === 'LECTURE' ? 0.94 : 0.78),
                      borderColor: alpha(sessionTone(type).bg, 0.3),
                      color: sessionTone(type).fg,
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) auto' },
                      columnGap: 2,
                    }}
                  >
                    <Typography
                      sx={{ fontSize: 12, fontWeight: 600, mb: 0.5, gridColumn: '1 / -1' }}
                    >
                      {type}
                    </Typography>
                    <Typography sx={{ fontWeight: 600 }}>{name}</Typography>
                    <Typography variant="mono" sx={{ fontSize: 13 }}>
                      {code}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
            <Button
              endIcon={<ArrowForwardRounded />}
              sx={{ mt: 2 }}
              onClick={() =>
                setParams((current) => {
                  const next = new URLSearchParams(current);
                  next.set('tab', 'the-grid');
                  return next;
                })
              }
            >
              Explore the timetable
            </Button>
          </Card>
        </StaggerItem>
      </Stagger>
      <Box
        sx={{
          ...liquid.card,
          mt: 2,
          p: 2,
          borderRadius: 4,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Box
          sx={{ width: 48, height: 6, borderRadius: 99, background: liveGradient, flexShrink: 0 }}
        />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          A compact overview, a clear next step, and room to breathe. Frosted panels keep the colour
          soft; ink gives the page its focus.
        </Typography>
      </Box>
    </Box>
  );
}
