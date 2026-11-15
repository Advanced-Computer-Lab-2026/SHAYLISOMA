import Box from '@mui/material/Box';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { ICON } from '../welcomeData';
import { revealIn, spotlight } from '../welcomeMotion';
import { Eyebrow, Headline, Icon } from './landingParts';

const NARROW = '@media (max-width: 899.95px)';
// Chip tones on the dark band: [background, text]
const DARK_TONE = {
  amber: ['rgba(255,194,14,.18)', '#FFE07A'],
  rose: ['rgba(232,88,120,.2)', '#FFB3C4'],
  red: ['rgba(226,0,26,.25)', '#FFE07A'],
  green: ['rgba(31,191,117,.2)', '#9BE8C3'],
};
const PIPE = [
  [2, 'rgba(255,255,255,.25)'],
  [3, '#E2001A'],
  [4, '#FFC20E'],
  [1, '#E85878'],
  [2, '#1FBF75'],
];
const ROWS = [
  ['Youssef Mahmoud', '49-3021', 'Advisor review of change request', 'Change Request Pending', 'amber', '09:14'],
  ['Nour El-Din Adel', '50-4410', 'Coordinator approval', 'Pending Approval', 'amber', '08:21'],
  ['Mariam Fouad', '48-6623', 'Advisor rework', 'Reopened', 'rose', '10:02'],
  ['Salma Youssef', '49-8812', 'Student review', 'Ready for Student Review', 'red', 'Yesterday'],
  ['Farida Hassan', '50-9902', 'Nothing blocking', 'Processed', 'green', '25 Sep'],
];
const FEATURES = [
  ['Needs attention', 'first', 'Students waiting on you rise to the top, with the blocking step next to each name.', ICON.warn, 'linear-gradient(140deg,#FFC20E,#B8001A)', 'rgba(255,194,14,.4)'],
  ['Pipeline', 'at a glance', 'See how many students are in draft, review, approval or done in one bar.', ICON.bars, 'linear-gradient(140deg,#E2001A,#B8001A)', 'rgba(226,0,26,.45)'],
  ['Approve', 'in one place', 'Coordinators approve or reopen schedules without leaving the list.', ICON.check, 'linear-gradient(140deg,#1FBF75,#0F8A55)', 'rgba(31,191,117,.4)'],
  ['Advisor', 'load', "Balance caseloads by seeing every advisor's open students.", ICON.team, 'linear-gradient(140deg,#FFB000,#7D0011)', 'rgba(255,176,0,.45)'],
  ['Keyboard', 'first', '⌘K to jump to any page or student from anywhere in the app.', ICON.keys, 'linear-gradient(140deg,#E85878,#B8304F)', 'rgba(232,88,120,.4)'],
  ['Semester', 'setup', 'Admins set up terms, courses and offerings before advising opens.', ICON.gear, 'linear-gradient(140deg,#10A38C,#0B6E62)', 'rgba(16,163,140,.4)'],
];

/** Dark band for advisors and coordinators: a "Needs attention" queue and six features. */
export default function StaffBand() {
  return (
    <Box component="section" id="staff" sx={{ mt: 15, bgcolor: '#111111', color: '#FFFFFF', position: 'relative', overflow: 'hidden', scrollMarginTop: '70px' }}>
      <Box
        sx={{
          position: 'absolute',
          left: '50%',
          top: '38%',
          width: 900,
          height: 600,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(ellipse at 40% 50%, rgba(226,0,26,.30), transparent 60%), radial-gradient(ellipse at 75% 70%, rgba(255,194,14,.22), transparent 60%)',
          pointerEvents: 'none',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          backgroundImage: 'radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px)',
          backgroundSize: '6px 6px',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 40%, #000, transparent 70%)',
          maskImage: 'radial-gradient(ellipse at 50% 40%, #000, transparent 70%)',
        }}
      />
      <Box sx={{ position: 'relative', maxWidth: 1100, mx: 'auto', p: '130px 16px 120px', display: 'flex', flexDirection: 'column', gap: 7 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, maxWidth: 640 }}>
          <Eyebrow color="#FFC20E">For advisors &amp; coordinators</Eyebrow>
          <Headline size="clamp(40px, 5.6vw, 72px)">
            Every student.
            <br />
            One clear queue.
          </Headline>
          <Box component="p" sx={{ m: 0, color: '#A6A6A6', fontSize: 17, maxWidth: 520 }}>
            See who needs you, what is blocking them and where every schedule stands, without spreadsheets or email threads.
          </Box>
        </Box>

        <Box
          data-spot
          data-reveal
          aria-hidden
          sx={{
            position: 'relative',
            borderRadius: '22px',
            p: '6px',
            background: 'linear-gradient(135deg, rgba(255,255,255,.58), rgba(255,255,255,.18) 50%, rgba(255,255,255,.40))',
            boxShadow: '0 0 0 1px rgba(255,255,255,.14), -20px -20px 70px rgba(226,0,26,.45), 24px 24px 80px rgba(255,194,14,.35)',
            ...revealIn(),
          }}
        >
          <Box sx={spotlight('rgba(226,0,26,.25)')} />
          <Box sx={{ position: 'relative', borderRadius: '17px', bgcolor: '#161616', overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, p: '16px 20px', borderBottom: '1px solid rgba(255,255,255,.06)', flexWrap: 'wrap' }}>
              <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 17, fontWeight: 600, letterSpacing: '-0.03em' }}>
                Needs attention
              </Box>
              <Box sx={{ flex: '1 1 240px', display: 'flex', gap: '3px', height: 8, minWidth: 200 }}>
                {PIPE.map(([n, c]) => (
                  <Box key={c} sx={{ flexGrow: n, flexBasis: 0, borderRadius: '4px', bgcolor: c }} />
                ))}
              </Box>
              <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 11, color: '#8A8A8A' }}>
                12 students
              </Box>
            </Box>
            {ROWS.map(([name, sid, block, status, tone, time]) => (
              <Box
                key={sid}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1.4fr) auto 90px',
                  [NARROW]: { gridTemplateColumns: 'minmax(0,1fr) auto' },
                  gap: 2,
                  alignItems: 'center',
                  p: '13px 20px',
                  borderBottom: '1px solid rgba(255,255,255,.05)',
                  transition: 'background .2s',
                  '&:hover': { bgcolor: 'rgba(255,255,255,.04)' },
                }}
              >
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                  <Box component="span" sx={{ width: 30, height: 30, flex: 'none', borderRadius: '50%', bgcolor: 'rgba(255,255,255,.08)', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600 }}>
                    {name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  </Box>
                  <Box component="span" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <Box component="span" sx={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {name}
                    </Box>
                    <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 10, color: '#8A8A8A' }}>
                      {sid}
                    </Box>
                  </Box>
                </Box>
                <Box component="span" sx={{ [NARROW]: { display: 'none' }, fontSize: 12, color: '#A6A6A6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {block}
                </Box>
                <span>
                  <Box component="span" sx={{ whiteSpace: 'nowrap', fontSize: 11, fontWeight: 500, p: '3px 10px', borderRadius: 999, bgcolor: DARK_TONE[tone][0], color: DARK_TONE[tone][1] }}>
                    {status}
                  </Box>
                </span>
                <Box component="span" sx={{ [NARROW]: { display: 'none' }, textAlign: 'right', fontFamily: monoFamily, fontSize: 11, color: '#8A8A8A' }}>
                  {time}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '40px 32px' }}>
          {FEATURES.map(([t1, t2, body, d, bg, glow], i) => (
            <Box key={t1} data-reveal sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, ...revealIn((i % 3) * 90) }}>
              <Box component="span" sx={{ width: 38, height: 38, borderRadius: '11px', display: 'grid', placeItems: 'center', background: bg, boxShadow: `0 6px 18px ${glow}` }}>
                <Icon d={d} size={18} color="#FFFFFF" width={2} />
              </Box>
              <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 20, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.1 }}>
                {t1}
                <br />
                {t2}
              </Box>
              <Box component="span" sx={{ fontSize: 13, color: '#8A8A8A', maxWidth: 260 }}>
                {body}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
