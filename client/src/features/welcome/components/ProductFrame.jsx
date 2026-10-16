import Box from '@mui/material/Box';
import { glowEdge, monoFamily, palette, subjectFor } from '../../../theme/tokens';
import { enter } from '../welcomeMotion';

// A stylised Advisa window for the hero (Huly shows its product as the hero's evidence).
// Decorative only: screen readers get the page's real text instead.
const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
const BLOCKS = [
  // [day index, row, code, kind]
  [0, 0, 'MATH 501', 'Lecture'],
  [0, 1, 'CSEN 502', 'Lecture'],
  [1, 0, 'DMET 501', 'Lecture'],
  [1, 1, 'DMET 501', 'Tutorial'],
  [2, 0, 'CSEN 501', 'Lecture'],
  [2, 1, 'CSEN 501', 'Tutorial'],
  [2, 3, 'MATH 501', 'Tutorial'],
  [3, 0, 'CSEN 503', 'Lecture'],
  [3, 1, 'CSEN 501', 'Lab'],
  [3, 2, 'CSEN 502', 'Tutorial'],
  [4, 0, 'CSEN 605', 'Lecture'],
  [4, 2, 'CSEN 605', 'Tutorial'],
  [5, 0, 'CSEN 502', 'Lecture'],
  [5, 1, 'CSEN 503', 'Tutorial'],
];
const NAV = ['Home', 'My schedule', 'Registered courses', 'Eligible groups', 'Notifications'];
const UPDATES = [
  ['Swap window open until 29 Oct', true],
  ['Your schedule is ready', false],
  ['Welcome to Advisa', false],
];

export default function ProductFrame() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: 1100,
        mx: 'auto',
        borderRadius: '16px',
        overflow: 'hidden',
        ...glowEdge,
        ...enter('rise', 500),
      }}
    >
      {/* window chrome */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          px: 2,
          height: 36,
          borderBottom: `1px solid ${palette.ink[100]}`,
          bgcolor: palette.ink[50],
        }}
      >
        {['#FF8964', '#FFDA9F', '#8FB0E7'].map((c) => (
          <Box key={c} sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c }} />
        ))}
        <Box
          sx={{
            ml: 2,
            px: 1.5,
            height: 22,
            display: 'flex',
            alignItems: 'center',
            borderRadius: 999,
            bgcolor: '#FFFFFF',
            border: `1px solid ${palette.ink[200]}`,
            fontSize: 11,
            color: 'text.secondary',
          }}
        >
          advisa.guc.edu.eg/my-schedule
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '170px 1fr 230px' } }}>
        {/* sidebar */}
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            flexDirection: 'column',
            gap: 0.5,
            p: 1.5,
            borderRight: `1px solid ${palette.ink[100]}`,
          }}
        >
          <Box sx={{ fontWeight: 600, fontSize: 13, px: 1, pb: 1 }}>Advisa</Box>
          {NAV.map((item, i) => (
            <Box
              key={item}
              sx={{
                fontSize: 12,
                px: 1.25,
                py: 0.75,
                borderRadius: 999,
                color: i === 1 ? 'accent.700' : 'text.secondary',
                bgcolor: i === 1 ? 'rgba(86,131,218,.11)' : 'transparent',
                fontWeight: i === 1 ? 600 : 400,
              }}
            >
              {item}
            </Box>
          ))}
        </Box>
        {/* week */}
        <Box sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1.5 }}>
            <Box sx={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.02em' }}>My schedule</Box>
            <Box sx={{ fontSize: 11, color: 'text.secondary' }}>CS 5 · Group 1</Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0.75 }}>
            {DAYS.map((day) => (
              <Box
                key={day}
                sx={{ fontSize: 10, fontWeight: 600, color: 'text.secondary', textAlign: 'center' }}
              >
                {day}
              </Box>
            ))}
            {Array.from({ length: 4 * 6 }, (_, cell) => {
              const day = cell % 6;
              const row = Math.floor(cell / 6);
              const block = BLOCKS.find(([d, r]) => d === day && r === row);
              if (!block) return <Box key={cell} sx={{ height: 46 }} />;
              const [, , code, kind] = block;
              const tint = subjectFor(code);
              return (
                <Box
                  key={cell}
                  sx={{
                    height: 46,
                    boxSizing: 'border-box',
                    p: '6px 8px',
                    borderRadius: '8px',
                    bgcolor: tint.bg,
                    color: tint.fg,
                    fontFamily: monoFamily,
                    fontSize: 10.5,
                    fontWeight: 600,
                    lineHeight: 1.25,
                  }}
                >
                  {code}
                  <Box sx={{ fontFamily: 'inherit', fontWeight: 400, opacity: 0.75 }}>{kind}</Box>
                </Box>
              );
            })}
          </Box>
        </Box>
        {/* updates */}
        <Box
          sx={{
            display: { xs: 'none', md: 'block' },
            p: 2,
            borderLeft: `1px solid ${palette.ink[100]}`,
          }}
        >
          <Box sx={{ fontWeight: 600, fontSize: 13, mb: 1.25 }}>Updates</Box>
          {UPDATES.map(([title, unread]) => (
            <Box key={title} sx={{ display: 'flex', gap: 1, py: 1 }}>
              <Box
                sx={{
                  mt: '5px',
                  width: 7,
                  height: 7,
                  flexShrink: 0,
                  borderRadius: '50%',
                  bgcolor: unread ? 'ember.500' : 'transparent',
                }}
              />
              <Box sx={{ fontSize: 12, fontWeight: unread ? 600 : 400, lineHeight: 1.35 }}>
                {title}
              </Box>
            </Box>
          ))}
          <Box
            sx={{
              mt: 1.5,
              p: 1.25,
              borderRadius: '10px',
              bgcolor: palette.ink[50],
              border: `1px solid ${palette.ink[100]}`,
              fontSize: 11,
              color: 'text.secondary',
            }}
          >
            Swap deadline
            <Box sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.primary', mt: 0.25 }}>
              Thu 29 Oct, 23:59
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
