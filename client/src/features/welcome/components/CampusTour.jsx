import Box from '@mui/material/Box';
import { displayFamily } from '../../../theme/tokens';
import { ICON, TOUR_VIDEO_URL } from '../welcomeData';
import { glowPulse, pulse } from '../welcomeMotion';
import { Headline, Icon } from './landingParts';

const WIDE = '@media (min-width: 1100px)';

// The floor plan around the video (≥1100px): walls [x, y, w, h] and rooms
const WALLS = [
  ['0', '30px', '100%', '8px'],
  ['0', '606px', '100%', '8px'],
  ['24%', '30px', '8px', '584px'],
  ['75.4%', '30px', '8px', '584px'],
];
const ROOMS = [
  ['0%', '64px', '22%', '170px', 'Advising Office', 'Dr. Nada Hamed', 'rgba(226,0,26,.35)'],
  ['2%', '252px', '20%', '150px', 'Tutorial T07', 'Sun 10:00', 'rgba(255,176,0,.3)'],
  ['0%', '420px', '23%', '170px', 'Lecture Hall H12', 'CSEN 501 · 08:15', 'rgba(226,0,26,.3)'],
  ['78%', '64px', '22%', '170px', 'Coordinator', '4 pending approvals', 'rgba(255,194,14,.32)'],
  ['79%', '252px', '21%', '150px', 'Lab B4.01', 'DMET 504', 'rgba(226,0,26,.3)'],
  ['77%', '420px', '23%', '170px', 'Student Affairs', 'Payments & wallet', 'rgba(16,163,140,.28)'],
];
const AVATARS = [['#e7e7e7', '#fff2c4'], ['#d8f2ec', '#e7e7e7', '#fde0d6'], ['#fff2c4', '#f4efdc']];
const CONTROLS = [ICON.screen, ICON.mic, ICON.pause, ICON.expand];
const FEATURES = [
  ["Advisor's", 'office', ICON.office, 'linear-gradient(140deg,#E2001A,#B8001A)', 'rgba(226,0,26,.4)'],
  ['Coordinator', 'desk', ICON.check, 'linear-gradient(140deg,#1FBF75,#0F8A55)', 'rgba(31,191,117,.35)'],
  ['Your', 'timetable', ICON.cal, 'linear-gradient(140deg,#FFC20E,#B8001A)', 'rgba(255,194,14,.4)'],
];

/** "Like walking through campus": glowing rooms around the product-tour frame, then 3 features. */
export default function CampusTour() {
  return (
    <Box
      component="section"
      sx={{ position: 'relative', maxWidth: 1240, mx: 'auto', p: '90px 16px 40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4.5, overflow: 'hidden' }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, maxWidth: 700, textAlign: 'center', alignItems: 'center' }}>
        <Headline>
          Like walking through campus.
          <br />
          Without the walking.
        </Headline>
        <Box component="p" sx={{ m: 0, color: '#5E5E5E', fontSize: 17, maxWidth: 540 }}>
          Watch a short tour of how a schedule moves from your advisor to the coordinator and back to you.
        </Box>
      </Box>

      <Box sx={{ position: 'relative', width: '100%', minHeight: 0, [WIDE]: { minHeight: 640 }, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <Box aria-hidden sx={{ display: 'none', [WIDE]: { display: 'block' } }}>
          {WALLS.map(([x, y, w, h]) => (
            <Box
              key={`${x}-${y}`}
              sx={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: '3px', background: 'linear-gradient(180deg, #FFFFFF, #EFEFEF)', boxShadow: '0 1px 0 rgba(20,20,20,.08), 0 6px 14px rgba(20,20,20,.06)' }}
            />
          ))}
          {ROOMS.map(([x, y, w, h, name, meta, glow], i) => (
            <Box
              key={name}
              sx={{
                position: 'absolute',
                left: x,
                top: y,
                width: w,
                height: h,
                boxSizing: 'border-box',
                borderRadius: '6px',
                border: '3px solid #FFFFFF',
                bgcolor: 'rgba(255,255,255,.3)',
                boxShadow: 'inset 0 0 0 1px rgba(226,0,26,.08), 10px 12px 0 -4px rgba(255,255,255,.75), 0 20px 40px rgba(20,20,20,.07)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.75,
                textAlign: 'center',
              }}
            >
              <Box sx={{ position: 'absolute', left: '50%', top: '50%', width: '150%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
                <Box
                  sx={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: `radial-gradient(circle, ${glow}, transparent 62%)`,
                    animation: `${glowPulse} ${(4 + i * 0.7).toFixed(1)}s ease-in-out ${(i * 0.4).toFixed(1)}s infinite`,
                  }}
                />
              </Box>
              <Box component="span" sx={{ position: 'relative', fontSize: 10, color: '#A0001A' }}>
                {meta}
              </Box>
              <Box component="span" sx={{ position: 'relative', fontFamily: displayFamily, fontSize: 16, fontWeight: 500, letterSpacing: '-0.03em', color: '#B8001A' }}>
                {name}
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', pl: 0.75 }}>
                {AVATARS[i % 3].map((c) => (
                  <Box key={c} component="span" sx={{ width: 20, height: 20, ml: '-6px', borderRadius: '50%', bgcolor: c, border: '2px solid #FFFFFF' }} />
                ))}
              </Box>
            </Box>
          ))}
        </Box>

        <Box
          data-spot
          sx={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            [WIDE]: { width: 'min(640px, 54%)' },
            borderRadius: '26px',
            p: 1,
            background: 'linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,255,255,.65))',
            border: '1px solid #FFFFFF',
            boxShadow: '0 0 0 1px rgba(226,0,26,.08), 0 30px 80px rgba(20,20,20,.2), 0 0 60px rgba(226,0,26,.25)',
          }}
        >
          <Box sx={{ position: 'relative', aspectRatio: '16 / 10', borderRadius: '20px', overflow: 'hidden', background: 'radial-gradient(80% 90% at 30% 20%, #303030, #111111 70%)' }}>
            {TOUR_VIDEO_URL ? (
              <Box
                component="video"
                src={TOUR_VIDEO_URL}
                autoPlay
                muted
                loop
                playsInline
                sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <>
                <Box sx={{ position: 'absolute', right: -80, top: -80, width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,194,14,.35), transparent 65%)' }} />
                <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.75, color: '#FFFFFF' }}>
                  <Box
                    component="span"
                    sx={{
                      width: 76,
                      height: 76,
                      borderRadius: '50%',
                      bgcolor: 'rgba(255,255,255,.14)',
                      border: '1px solid rgba(255,255,255,.35)',
                      display: 'grid',
                      placeItems: 'center',
                      boxShadow: '0 0 40px rgba(226,0,26,.6)',
                      animation: `${pulse} 2.4s ease-out infinite`,
                    }}
                  >
                    <Icon d="M8 5.5v13l11-6.5z" size={26} fill="#FFFFFF" />
                  </Box>
                  <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 22, fontWeight: 600, letterSpacing: '-0.04em' }}>
                    Advisa product tour
                  </Box>
                  <Box component="span" sx={{ fontSize: 13, color: '#A6A6A6' }}>
                    Coming soon
                  </Box>
                </Box>
              </>
            )}
            <Box sx={{ position: 'absolute', left: 18, top: 16, display: 'flex', flexDirection: 'column', color: '#FFFFFF' }}>
              <b style={{ fontSize: 14, fontWeight: 600 }}>Product tour</b>
              <Box component="span" sx={{ fontSize: 11, color: '#CFCFCF' }}>
                From draft to processed
              </Box>
            </Box>
            <Box aria-hidden sx={{ position: 'absolute', left: '50%', bottom: 14, transform: 'translateX(-50%)', display: 'flex', gap: 1 }}>
              {CONTROLS.map((d, i) => (
                <Box key={d} component="span" sx={{ width: 34, height: 34, borderRadius: '50%', bgcolor: i === 2 ? '#E2001A' : 'rgba(255,255,255,.16)', display: 'grid', placeItems: 'center' }}>
                  <Icon d={d} size={15} color="#FFFFFF" width={2} />
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      </Box>

      <Box sx={{ width: '100%', maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Box component="p" sx={{ m: 0, fontSize: 19, lineHeight: 1.45, color: '#2B2B2B', textWrap: 'pretty' }}>
          Your advisor&apos;s office, the coordinator&apos;s desk and your timetable all live in one place.
          Every step of your schedule happens online, and you can see where it is at any time.
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 3 }}>
          {FEATURES.map(([t1, t2, d, bg, glow]) => (
            <Box key={t1} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Box component="span" sx={{ width: 34, height: 34, borderRadius: '10px', display: 'grid', placeItems: 'center', background: bg, boxShadow: `0 6px 16px ${glow}` }}>
                <Icon d={d} size={17} color="#FFFFFF" width={2} />
              </Box>
              <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 18, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.15 }}>
                {t1}
                <br />
                {t2}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
