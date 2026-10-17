import Box from '@mui/material/Box';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { ICON } from '../welcomeData';
import { pop, pulse, rise } from '../welcomeMotion';
import { Icon, Mark } from './landingParts';

// The app's real Home ("Overview") for an advising student, as a decorative mock in the hero
// frame. Mirrors features/home: three tiles (dark hero first), the week as a heat-grid, the key
// date strip, and a right rail with the steps bar, the dark steps list and the wallet.

const WIDE = '@media (min-width: 1100px)';
const MID = '@media (min-width: 900px)';
const RED = '#E2001A';
const ROSE = '#F5A3AD';
const GOLD = '#FFC20E';
const PALE = '#FFE7B3';

const NAV = [['Home', ICON.home, true], ['Registered courses', ICON.cal], ['My schedule', ICON.cal], ['Transcript', ICON.check], ['Wallet', ICON.wallet], ['Notifications', ICON.bell, false, 2]];
const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
const SLOTS = ['08:15', '10:00', '11:45', '13:45', '15:45'];
// [slot, day, code, L|T|B]
const CLASSES = [[0, 0, 'CSEN 501', 'L'], [1, 0, 'MATH 501', 'T'], [0, 2, 'CSEN 501', 'T'], [2, 1, 'DMET 502', 'L'], [3, 3, 'DMET 502', 'B'], [1, 4, 'CSEN 503', 'L'], [2, 4, 'CSEN 503', 'B'], [0, 5, 'HUMA 601', 'L'], [3, 1, 'MATH 501', 'L']];
const TONE = { L: [RED, '#FFFFFF'], T: [ROSE, '#7D0011'], B: [GOLD, '#5A3D00'] };
const STEPS = [['Draft', 'Mona Hassan built it', 'done'], ['Student review', 'Accept or request a change', 'now'], ['Approval', 'The coordinator checks it', 'todo'], ['Payment', 'Only for extra credit hours', 'todo'], ['Processed', 'By 22 Oct', 'todo']];
const DATES = ['17 Oct', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31'];
const PILLS = [[0, 'Lectures start', '#111111', 0], [5, 'Advising deadline', RED, 0], [7, 'Tutorials start', '#FFB000', 1], [12, 'Swap deadline', '#B8001A', 0]];

const card = { borderRadius: '16px', bgcolor: '#F7F6F6', border: '1px solid rgba(255,255,255,.9)', p: '12px 14px' };
const title = { fontSize: 12, fontWeight: 500, letterSpacing: '-0.02em' };

function Tile({ hero, icon, label, value, badge, delay }) {
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: 104,
        borderRadius: '16px',
        bgcolor: hero ? '#1A0A0B' : '#F7F6F6',
        border: hero ? 'none' : '1px solid rgba(255,255,255,.9)',
        color: hero ? '#FFFFFF' : '#111111',
        animation: `${rise} .5s ease ${delay}ms both`,
      }}
    >
      {hero && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(90% 120% at 100% 0%, #FFC20E 0%, #FF6A00 22%, #E2001A 42%, #3A0008 72%, #120405 100%)',
          }}
        />
      )}
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          p: '10px 12px',
          minHeight: hero ? 78 : 104,
          boxSizing: 'border-box',
          ...(hero && { mt: '26px', borderRadius: '13px 13px 16px 16px', bgcolor: 'rgba(24,10,10,.55)', backdropFilter: 'blur(12px)', borderTop: '1px solid rgba(255,255,255,.18)' }),
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box
            component="span"
            sx={{ width: 20, height: 20, borderRadius: '6px', display: 'grid', placeItems: 'center', bgcolor: hero ? '#FFFFFF' : '#111111', color: hero ? '#111111' : '#FFFFFF' }}
          >
            <Icon d={icon} size={11} width={2.2} />
          </Box>
          <Box
            component="span"
            sx={{ fontSize: 9, px: 0.75, py: 0.25, borderRadius: 999, bgcolor: hero ? 'rgba(255,255,255,.16)' : '#E8E6E6', color: hero ? '#FFFFFF' : '#5E5E5E' }}
          >
            {badge}
          </Box>
        </Box>
        <Box component="span" sx={{ mt: 'auto', fontSize: 11, fontWeight: 500 }}>
          {label}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 0.5 }}>
          <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 17, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.05 }}>
            {value}
          </Box>
          <Box component="span" sx={{ display: 'flex', gap: '2px', pb: '3px' }}>
            {[RED, '#FFB000', hero ? '#FFFFFF' : PALE].map((c) => (
              <Box key={c} component="span" sx={{ width: 8, height: 3, borderRadius: 2, bgcolor: c }} />
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

/** A mock of an advising student's Home, inside the hero frame. Decorative. */
export default function HeroAppMock() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: 'minmax(0,1fr)',
        [WIDE]: { gridTemplateColumns: '196px minmax(0,1fr)' },
        gap: '14px',
        minHeight: 640,
        p: '14px',
        boxSizing: 'border-box',
        borderRadius: '20px',
        overflow: 'hidden',
        background:
          'radial-gradient(500px 360px at 20% 0%, #FFFFFF, rgba(255,255,255,0) 70%), linear-gradient(180deg, #F1F1F3, #E8E8EB)',
        textAlign: 'left',
        color: '#111111',
      }}
    >
      {/* Sidebar, like the app's glass rail */}
      <Box
        sx={{
          display: 'none',
          [WIDE]: { display: 'flex' },
          flexDirection: 'column',
          gap: '3px',
          p: '12px 8px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, rgba(255,255,255,.75), rgba(255,255,255,.45))',
          border: '1px solid #FFFFFF',
          boxShadow: '0 8px 24px rgba(20,20,20,.05)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: '2px 8px 12px' }}>
          <Mark size={22} />
          <Box component="span" sx={{ fontSize: 13, fontWeight: 600, letterSpacing: '-0.02em' }}>
            Advisa
          </Box>
        </Box>
        {NAV.map(([label, d, active, badge]) => (
          <Box
            key={label}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              height: 28,
              px: 1,
              borderRadius: '8px',
              fontSize: 11,
              fontWeight: active ? 600 : 400,
              color: active ? '#B8001A' : '#3C3C3C',
              bgcolor: active ? 'rgba(255,255,255,.95)' : 'transparent',
              boxShadow: active ? '0 1px 4px rgba(0,0,0,.06)' : 'none',
            }}
          >
            <Icon d={d} size={12} />
            <Box component="span" sx={{ flex: 1 }}>
              {label}
            </Box>
            {badge && (
              <Box component="span" sx={{ minWidth: 15, height: 15, borderRadius: '8px', bgcolor: RED, color: '#FFFFFF', fontSize: 9, fontWeight: 600, display: 'grid', placeItems: 'center' }}>
                {badge}
              </Box>
            )}
          </Box>
        ))}
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: '10px', bgcolor: 'rgba(255,255,255,.6)' }}>
          <Box component="span" sx={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(140deg,#e7e7e7,#fff2c4)', display: 'grid', placeItems: 'center', fontSize: 9, fontWeight: 600 }}>
            FS
          </Box>
          <Box component="span" sx={{ display: 'flex', flexDirection: 'column', fontSize: 10, lineHeight: 1.25 }}>
            <b style={{ fontWeight: 600 }}>Farida Samir</b>
            <Box component="span" sx={{ color: '#8A8A8A', fontSize: 9 }}>
              Advising Student
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Main */}
      <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '10px', p: '4px 2px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 20, fontWeight: 600, letterSpacing: '-0.04em' }}>
            Home
          </Box>
          <Box
            component="span"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 26, px: 1.25, borderRadius: 999, bgcolor: 'rgba(255,255,255,.8)', fontSize: 10, color: '#8A8A8A', whiteSpace: 'nowrap' }}
          >
            Search or jump to…
            <Box component="b" sx={{ fontFamily: monoFamily, fontWeight: 500, border: '1px solid rgba(17,17,17,.1)', borderRadius: '4px', px: '4px' }}>
              ⌘K
            </Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: '-4px', fontSize: 11, color: '#5E5E5E' }}>
          <Box component="span" sx={{ fontSize: 9, px: 1, py: '2px', borderRadius: 999, bgcolor: '#FFFFFF' }}>
            Saturday, 17 Oct 2026
          </Box>
          Good evening, Farida. Your schedule is ready for review.
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', [MID]: { gridTemplateColumns: 'minmax(0,2.3fr) minmax(200px,1fr)' }, gap: '10px', alignItems: 'start' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '10px' }}>
              <Tile hero icon={ICON.cal} label="Schedule status" value="Ready for review" badge="Due 22 Oct" delay={900} />
              <Tile icon={ICON.check} label="Credit hours" value="18 ch" badge="6 courses" delay={980} />
              <Tile icon={ICON.bell} label="Next class" value="Sat 08:15" badge="CSEN 501" delay={1060} />
            </Box>

            <Box sx={card}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box component="span" sx={title}>
                  This week
                </Box>
                <Box component="span" sx={{ display: 'flex', gap: 1, fontSize: 9, color: '#5E5E5E' }}>
                  {[['Lecture', RED], ['Tutorial', ROSE], ['Lab', GOLD]].map(([label, c]) => (
                    <Box key={label} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box component="span" sx={{ width: 7, height: 7, borderRadius: '2px', bgcolor: c }} />
                      {label}
                    </Box>
                  ))}
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '38px minmax(0,1fr)', rowGap: '4px', columnGap: '6px', alignItems: 'center' }}>
                <span />
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: '4px' }}>
                  {DAYS.map((d) => (
                    <Box key={d} component="span" sx={{ fontSize: 8, fontWeight: 500, color: '#8A8A8A', textAlign: 'center' }}>
                      {d}
                    </Box>
                  ))}
                </Box>
                {SLOTS.map((time, s) => (
                  <Box key={time} sx={{ display: 'contents' }}>
                    <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 8, color: '#8A8A8A' }}>
                      {time}
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: '4px' }}>
                      {DAYS.map((day, d) => {
                        const c = CLASSES.find((x) => x[0] === s && x[1] === d);
                        const [bg, fg] = c ? TONE[c[3]] : ['#E4E2E2', '#111111'];
                        return (
                          <Box
                            key={day}
                            component="span"
                            sx={{
                              height: 22,
                              borderRadius: '5px',
                              display: 'grid',
                              placeItems: 'center',
                              fontFamily: monoFamily,
                              fontSize: 7.5,
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              bgcolor: bg,
                              color: fg,
                              animation: c ? `${pop} .5s cubic-bezier(.3,1.4,.5,1) ${1100 + (s * 6 + d) * 25}ms both` : 'none',
                            }}
                          >
                            {c?.[2]}
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ ...card, pb: 1.5 }}>
              <Box component="span" sx={{ ...title, display: 'block', mb: 1 }}>
                Key dates · Winter 2026/2027
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(15, minmax(0,1fr))', fontSize: 7.5, color: '#8A8A8A' }}>
                {DATES.map((d, i) => (
                  <Box key={d} component="span" sx={{ textAlign: 'center', ...(i === 0 && { color: '#111111', fontWeight: 600 }) }}>
                    {d}
                  </Box>
                ))}
              </Box>
              <Box sx={{ position: 'relative', height: 50 }}>
                <Box sx={{ position: 'absolute', left: 0, right: 0, top: 15, height: '1px', bgcolor: '#CFCBCB' }} />
                {PILLS.map(([day, label, color, row]) => (
                  <Box
                    key={label}
                    component="span"
                    sx={{
                      position: 'absolute',
                      left: `${((day + 0.5) / 15) * 100}%`,
                      top: row ? 26 : 6,
                      translate: day < 2 ? '-8px 0' : '-50% 0',
                      whiteSpace: 'nowrap',
                      fontSize: 8,
                      fontWeight: 500,
                      px: 1,
                      py: '3px',
                      borderRadius: 999,
                      color: '#FFFFFF',
                      bgcolor: color,
                    }}
                  >
                    {label}
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          {/* Right rail */}
          <Box sx={{ display: 'none', [MID]: { display: 'flex' }, flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            <Box sx={card}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
                <Box component="span" sx={title}>
                  Your schedule
                </Box>
                <Box component="span" sx={{ fontSize: 10, fontWeight: 600 }}>
                  Step 2 of 5
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: '4px' }}>
                {[['20%', 'Done', 20, RED], ['20%', 'Now: Review', 20, ROSE], ['60%', 'To go', 60, PALE]].map(([pct, label, flex, c]) => (
                  <Box key={label} sx={{ flex: `${flex} 1 0`, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <Box component="span" sx={{ fontSize: 9, fontWeight: 500 }}>
                      {pct}
                    </Box>
                    <Box component="span" sx={{ height: 30, borderRadius: '7px', bgcolor: c }} />
                    <Box component="span" sx={{ fontSize: 8, color: '#5E5E5E', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {label}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ position: 'relative', pt: '18px' }}>
              <Box sx={{ position: 'absolute', left: 24, right: 24, top: 0, height: 40, borderRadius: '16px', bgcolor: '#8F8B8B' }} />
              <Box sx={{ position: 'absolute', left: 12, right: 12, top: 8, height: 40, borderRadius: '16px', bgcolor: '#4A4646' }} />
              <Box sx={{ position: 'relative', borderRadius: '16px', bgcolor: '#121010', color: '#FFFFFF', p: '12px 14px 8px' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                  <Box component="span" sx={title}>
                    Your steps
                  </Box>
                  <Box component="span" sx={{ fontSize: 9, fontWeight: 600, px: 0.75, py: '1px', borderRadius: 999, bgcolor: GOLD, color: '#111111' }}>
                    1 / 5
                  </Box>
                </Box>
                {STEPS.map(([step, meta, state], i) => (
                  <Box
                    key={step}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1, py: '6px', borderTop: '1px solid rgba(255,255,255,.07)', animation: `${rise} .5s ease ${1200 + i * 80}ms both` }}
                  >
                    <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                      <Box component="span" sx={{ fontSize: 10 }}>
                        {step}
                      </Box>
                      <Box component="span" sx={{ fontSize: 8, color: '#8A8A8A' }}>
                        {meta}
                      </Box>
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        width: 15,
                        height: 15,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 8,
                        fontWeight: 700,
                        bgcolor: state === 'done' ? GOLD : state === 'now' ? RED : 'rgba(255,255,255,.12)',
                        color: state === 'done' ? '#111111' : '#FFFFFF',
                        animation: state === 'now' ? `${pulse} 2s ease-out 1.6s infinite` : 'none',
                      }}
                    >
                      {state === 'done' ? '✓' : state === 'now' ? '•' : ''}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ ...card, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={title}>
                  Wallet balance
                </Box>
                <Box component="span" sx={{ fontSize: 9, fontWeight: 600, px: 0.75, py: '1px', borderRadius: 999, bgcolor: RED, color: '#FFFFFF' }}>
                  +EGP 1,000
                </Box>
              </Box>
              <Box sx={{ height: '1px', bgcolor: '#E2DFDF' }} />
              <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 18, fontWeight: 600, letterSpacing: '-0.04em' }}>
                EGP 1,400
              </Box>
              <Box component="span" sx={{ fontSize: 9, color: '#5E5E5E' }}>
                Refund on 16 Oct
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
