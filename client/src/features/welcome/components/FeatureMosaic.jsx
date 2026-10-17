import Box from '@mui/material/Box';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { displayFamily, glass, monoFamily, subjectFor } from '../../../theme/tokens';
import { DAYS, ICON, SLOT_TIMES } from '../welcomeData';
import { caret, draw, MOVE, nowLine, onHover, pulse, revealIn, spotlight, swapA, swapB } from '../welcomeMotion';
import { CourseCode, Headline, Icon } from './landingParts';

const NARROW = '@media (max-width: 899.95px)';

const CMD = [
  ['CSEN 501', [['CSEN 501 · Lecture', 'Course'], ['CSEN 501 · Tutorial T07', 'Course'], ['My schedule', 'Page']]],
  ['wallet', [['My wallet', 'Page'], ['Refund · 28 Sep', 'Transaction'], ['Extra-hours payment', 'Transaction']]],
  ['swap', [['Request a swap', 'Action'], ['Swap window · until 24 Oct', 'Date'], ['My swap requests', 'Page']]],
];
const WEEK = [
  ['CSEN 501', 'Lecture', 0, 0], ['MATH 501', 'Lecture', 0, 1], ['DMET 502', 'Tutorial', 1, 2],
  ['CSEN 501', 'Tutorial', 2, 0], ['HUMA 101', 'Lecture', 2, 3], ['DMET 502', 'Lecture', 3, 1],
  ['MATH 501', 'Tutorial', 4, 2], ['CSEN 503', 'Lab', 4, 0], ['DMET 504', 'Lab', 5, 1],
];
const REVIEW = [
  ['CSEN 501', 'Data Bases II', 4, '#E2001A'],
  ['DMET 502', 'Computer Graphics', 4, '#FFC20E'],
  ['MATH 501', 'Numerical Analysis', 3, '#10A38C'],
];
const TOASTS = [
  ['Schedule ready for review', 'Dr. Nada Hamed shared it · 1h', ICON.check, 'rgba(226,0,26,.14)', '#B8001A'],
  ['Your swap was matched', 'CSEN 501 Tut moved to Tue · 25m', ICON.swap, 'rgba(255,194,14,.2)', '#7A5300'],
  ['Refund received', 'EGP 1,500 added to wallet', ICON.wallet, 'rgba(16,163,140,.16)', '#0B6E62'],
  ['Review deadline tomorrow', 'Accept or request a change', ICON.bell, 'rgba(232,88,120,.14)', '#A12D4A'],
];
const SPARK = (() => {
  const values = [4000, 5000, 2750, 3600, 2900, 4250];
  const points = values.map((x, i) => [(i * 200) / (values.length - 1), 52 - ((x - 2000) / 3500) * 46]);
  const line = points.map((p) => p.join(',')).join(' ');
  return { line, area: `0,56 ${line} 200,56` };
})();

/** One mosaic card: glass, spotlight, rises in on scroll, lifts and plays its scene on hover */
function Scene({ span, glow, delay = 0, minHeight = 360, caption, children }) {
  const [bold, rest] = caption;
  return (
    <Box
      data-spot
      data-reveal
      data-play
      sx={{
        gridColumn: span,
        [NARROW]: { gridColumn: '1 / -1' },
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '26px',
        ...glass.card,
        minHeight,
        display: 'flex',
        flexDirection: 'column',
        translate: '0 calc(var(--so, 0) * -6px)',
        ...revealIn(delay),
      }}
    >
      <Box sx={spotlight(glow)} />
      {children}
      <Box component="p" sx={{ position: 'relative', m: 0, p: '22px 26px 24px', fontSize: 15, color: '#5E5E5E' }}>
        <b style={{ color: '#111111', fontWeight: 600 }}>{bold}</b> {rest}
      </Box>
    </Box>
  );
}

/** "Everything for your semester": six live scenes that play while hovered. */
export default function FeatureMosaic() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 2400);
    return () => clearInterval(timer);
  }, []);
  const [query, results] = CMD[Math.floor(tick / 3) % 3];
  const selected = tick % 3;

  return (
    <Box
      component="section"
      id="can"
      sx={{ maxWidth: 1200, mx: 'auto', p: '140px 16px 20px', display: 'flex', flexDirection: 'column', gap: 4.5, scrollMarginTop: '90px' }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, maxWidth: 660 }}>
        <Headline>
          Everything for
          <br />
          your semester
        </Headline>
        <Box component="p" sx={{ m: 0, color: '#5E5E5E', fontSize: 17, maxWidth: 520 }}>
          Schedules, reviews, swaps and payments, all in one place. Hover a card to see it in action.
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', [NARROW]: { gridTemplateColumns: 'minmax(0,1fr)' }, gap: 1.75 }}>
        {/* Quick search */}
        <Scene span="span 2" glow="rgba(255,194,14,.16)" caption={['Quick search.', 'Jump to any page, course or update with ⌘K.']}>
          <Box sx={{ position: 'relative', flex: 1, display: 'grid', placeItems: 'center', p: '28px 20px 0' }}>
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                top: -40,
                width: 260,
                height: 200,
                transform: 'translateX(-50%)',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(255,194,14,.45), transparent 70%)',
                pointerEvents: 'none',
              }}
            />
            <Box
              aria-hidden
              sx={{
                position: 'relative',
                width: '100%',
                maxWidth: 300,
                borderRadius: '18px',
                bgcolor: 'rgba(255,255,255,.9)',
                border: '1px solid #FFFFFF',
                boxShadow: '0 18px 40px rgba(20,20,20,.14)',
                overflow: 'hidden',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 44, px: 1.75, borderBottom: '1px solid rgba(17,17,17,.06)', fontSize: 13 }}>
                <Icon d={ICON.search} size={14} color="#8A8A8A" width={2} />
                <span>{query}</span>
                <Box component="span" sx={{ width: '1px', height: 16, bgcolor: '#E2001A', ...onHover(`${caret} 1s steps(1) infinite`) }} />
                <Box sx={{ flex: 1 }} />
                <Box
                  component="b"
                  sx={{ fontFamily: monoFamily, fontSize: 10, fontWeight: 500, color: '#8A8A8A', border: '1px solid rgba(17,17,17,.1)', borderRadius: '5px', px: '5px' }}
                >
                  ⌘K
                </Box>
              </Box>
              <Box sx={{ position: 'relative', p: 0.75 }}>
                <Box
                  sx={{
                    position: 'absolute',
                    left: 6,
                    right: 6,
                    top: `${6 + selected * 36}px`,
                    height: 36,
                    borderRadius: '10px',
                    bgcolor: 'rgba(226,0,26,.10)',
                    transition: `top .4s ${MOVE}`,
                  }}
                />
                {results.map(([label, kind], i) => (
                  <Box key={label} sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, height: 36, px: 1.25, fontSize: 12 }}>
                    <Box component="span" sx={{ fontWeight: i === selected ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {label}
                    </Box>
                    <Box component="span" sx={{ fontSize: 10, color: '#8A8A8A' }}>
                      {kind}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        </Scene>

        {/* Your week */}
        <Scene span="span 4" glow="rgba(226,0,26,.14)" delay={80} caption={['Your week.', 'Every lecture, tutorial and lab from Saturday to Thursday, with your next class on top.']}>
          <Box aria-hidden sx={{ position: 'relative', flex: 1, p: '26px 26px 0', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '40px repeat(6,1fr)' }}>
              <span />
              {DAYS.map((d) => (
                <Box key={d} component="span" sx={{ textAlign: 'center', fontSize: 10, fontWeight: 600, letterSpacing: '.08em', color: '#A6A6A6' }}>
                  {d}
                </Box>
              ))}
            </Box>
            <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: '40px minmax(0,1fr)', minHeight: 220 }}>
              <Box sx={{ display: 'grid', gridTemplateRows: 'repeat(4,1fr)' }}>
                {SLOT_TIMES.map((t) => (
                  <Box key={t} component="span" sx={{ fontFamily: monoFamily, fontSize: 10, color: '#A6A6A6' }}>
                    {t}
                  </Box>
                ))}
              </Box>
              <Box
                sx={{
                  position: 'relative',
                  borderRadius: '14px',
                  background:
                    'repeating-linear-gradient(90deg, rgba(17,17,17,.04) 0 1px, transparent 1px calc(100% / 6)), repeating-linear-gradient(180deg, rgba(17,17,17,.035) 0 1px, transparent 1px 25%)',
                }}
              >
                {WEEK.map(([code, kind, day, slot]) => {
                  const tint = subjectFor(code);
                  return (
                    <Box
                      key={`${code}-${kind}`}
                      sx={{
                        position: 'absolute',
                        left: `calc(${day} * 100% / 6 + 4px)`,
                        top: `calc(${slot} * 25% + 4px)`,
                        width: 'calc(100% / 6 - 8px)',
                        height: 'calc(25% - 8px)',
                        boxSizing: 'border-box',
                        p: '6px 8px',
                        borderRadius: '10px',
                        zIndex: 1,
                        // The tint over white: solid, so the now-line passes behind it
                        background: `linear-gradient(${tint.bg}, ${tint.bg}), #FFFFFF`,
                        color: tint.fg,
                        border: '1px solid #FFFFFF',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                        transition: 'transform .25s',
                        '&:hover': { transform: 'scale(1.05)' },
                      }}
                    >
                      <CourseCode code={code} />
                      <Box component="span" sx={{ fontSize: 9, opacity: 0.75 }}>
                        {kind}
                      </Box>
                    </Box>
                  );
                })}
                <Box
                  sx={{
                    position: 'absolute',
                    left: -6,
                    right: 0,
                    height: 2,
                    bgcolor: '#E2001A',
                    boxShadow: '0 0 12px rgba(226,0,26,.8)',
                    top: '4%',
                    ...onHover(`${nowLine} 9s linear infinite`),
                  }}
                >
                  <Box component="span" sx={{ position: 'absolute', left: 0, top: -4, width: 10, height: 10, borderRadius: '50%', bgcolor: '#E2001A' }} />
                </Box>
              </Box>
            </Box>
          </Box>
        </Scene>

        {/* Review with your advisor */}
        <Scene span="span 4" glow="rgba(255,176,0,.14)" caption={['Review with your advisor.', 'Accept the proposed schedule or ask for a change, then follow it through approval.']}>
          <Box aria-hidden sx={{ position: 'relative', flex: 1, display: 'grid', placeItems: 'center', p: '30px 20px 0' }}>
            <Box sx={{ position: 'absolute', width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,176,0,.22), transparent 65%)' }} />
            <Box sx={{ position: 'relative', width: '100%', maxWidth: 420, height: 230 }}>
              <Box
                sx={{
                  position: 'absolute',
                  inset: '16px 30px auto 30px',
                  height: 190,
                  borderRadius: '18px',
                  bgcolor: 'rgba(255,255,255,.6)',
                  border: '1px solid #FFFFFF',
                  transform: 'rotate(-5deg) translateY(-6px)',
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '20px',
                  bgcolor: '#FFFFFF',
                  border: '1px solid rgba(17,17,17,.05)',
                  boxShadow: '0 22px 50px rgba(20,20,20,.16)',
                  p: 2.25,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.5,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                  <Box component="span" sx={{ display: 'flex', flexDirection: 'column' }}>
                    <Box component="span" sx={{ fontSize: 11, color: '#8A8A8A' }}>
                      From Dr. Nada Hamed · 1h
                    </Box>
                    <Box component="b" sx={{ fontFamily: displayFamily, fontSize: 17, fontWeight: 600, letterSpacing: '-0.03em' }}>
                      Winter 2026 schedule
                    </Box>
                  </Box>
                  <Box component="span" sx={{ whiteSpace: 'nowrap', fontSize: 10, fontWeight: 600, p: '3px 9px', borderRadius: 999, bgcolor: 'rgba(226,0,26,.12)', color: '#B8001A' }}>
                    Ready for review
                  </Box>
                </Box>
                {REVIEW.map(([code, name, ch, color]) => (
                  <Box key={code} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, fontSize: 12 }}>
                    <Box component="span" sx={{ width: 6, height: 22, borderRadius: '3px', bgcolor: color }} />
                    <Box component="span" sx={{ fontFamily: monoFamily, fontWeight: 600, width: 68 }}>
                      {code}
                    </Box>
                    <Box component="span" sx={{ flex: 1, color: '#5E5E5E', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {name}
                    </Box>
                    <Box component="span" sx={{ color: '#8A8A8A', fontFamily: monoFamily, fontSize: 11 }}>
                      {ch} ch
                    </Box>
                  </Box>
                ))}
                <Box sx={{ flex: 1 }} />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Box
                    component="span"
                    sx={{
                      whiteSpace: 'nowrap',
                      height: 34,
                      px: 2,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.75,
                      borderRadius: 999,
                      bgcolor: '#E2001A',
                      color: '#FFFFFF',
                      fontSize: 12,
                      fontWeight: 600,
                      ...onHover(`${pulse} 2.2s ease-out infinite`),
                    }}
                  >
                    <Icon d={ICON.check} size={13} color="#FFFFFF" width={2.6} />
                    Accept
                  </Box>
                  <Box component="span" sx={{ whiteSpace: 'nowrap', height: 34, px: 2, display: 'inline-flex', alignItems: 'center', borderRadius: 999, bgcolor: '#F3F3F3', fontSize: 12, fontWeight: 500 }}>
                    Request change
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </Scene>

        {/* Notifications */}
        <Scene span="span 2" glow="rgba(232,88,120,.12)" delay={80} caption={['Notifications.', 'Know the moment your schedule, swap or payment changes.']}>
          <Box aria-hidden sx={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1, p: '28px 22px 0' }}>
            <Box sx={{ position: 'absolute', left: '50%', top: '50%', width: 240, height: 240, m: '-120px 0 0 -120px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(226,0,26,.18), transparent 65%)' }} />
            {/* Newest on top: every tick a new toast slides in and the oldest fades out */}
            <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1 }}>
              <AnimatePresence initial={false} mode="popLayout">
              {[0, 1, 2].map((k) => {
                const id = tick - k;
                const [title, body, d, bg, fg] = TOASTS[((id % 4) + 4) % 4];
                return (
                  <Box
                    key={id}
                    component={motion.div}
                    layout
                    initial={{ opacity: 0, y: -18, scale: 0.96 }}
                    animate={{ opacity: [1, 0.8, 0.55][k], y: 0, scale: [1, 0.97, 0.94][k] }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.25 } }}
                    transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: '30px minmax(0,1fr) auto',
                      gap: 1.25,
                      alignItems: 'center',
                      p: '10px 12px',
                      borderRadius: '16px',
                      bgcolor: 'rgba(255,255,255,.92)',
                      border: '1px solid #FFFFFF',
                      boxShadow: '0 10px 26px rgba(20,20,20,.10)',
                    }}
                  >
                    <Box component="span" sx={{ width: 30, height: 30, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: bg, color: fg }}>
                      <Icon d={d} size={14} width={2} />
                    </Box>
                    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <Box component="b" sx={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {title}
                      </Box>
                      <Box component="span" sx={{ fontSize: 11, color: '#8A8A8A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {body}
                      </Box>
                    </Box>
                    <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: k === 0 ? '#E2001A' : 'transparent' }} />
                  </Box>
                );
              })}
              </AnimatePresence>
            </Box>
          </Box>
        </Scene>

        {/* Swap tutorials */}
        <Scene span="span 3" glow="rgba(255,194,14,.16)" minHeight={320} caption={['Swap tutorials.', 'Ask to move a tutorial and get matched with a classmate automatically.']}>
          <Box aria-hidden sx={{ position: 'relative', flex: 1, p: '28px 26px 0', display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>
                <Box component="span" sx={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(140deg,#e7e7e7,#fff2c4)', display: 'grid', placeItems: 'center', fontSize: 9, fontWeight: 600 }}>
                  You
                </Box>
                Sun 10:00
              </Box>
              <Box component="span" sx={{ fontSize: 10, fontWeight: 600, p: '3px 9px', borderRadius: 999, bgcolor: 'rgba(31,191,117,.14)', color: '#137A4B' }}>
                Matched
              </Box>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>
                Tue 11:45
                <Box component="span" sx={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(140deg,#d8f2ec,#e7e7e7)', display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 600 }}>
                  OK
                </Box>
              </Box>
            </Box>
            <Box
              sx={{
                position: 'relative',
                flex: 1,
                minHeight: 150,
                borderRadius: '16px',
                background: 'repeating-linear-gradient(90deg, rgba(17,17,17,.04) 0 1px, transparent 1px 50%), rgba(255,255,255,.5)',
                border: '1px dashed rgba(17,17,17,.1)',
              }}
            >
              {[
                ['18%', '6%', 'rgba(226,0,26,.16)', '#B8001A', 'Your tutorial', swapA],
                ['54%', '58%', 'rgba(255,194,14,.2)', '#7A5300', "Omar's tutorial", swapB],
              ].map(([top, left, bg, fg, label, move]) => (
                <Box
                  key={label}
                  sx={{
                    position: 'absolute',
                    top,
                    left,
                    width: '36%',
                    height: '30%',
                    boxSizing: 'border-box',
                    p: '8px 10px',
                    borderRadius: '12px',
                    bgcolor: bg,
                    color: fg,
                    border: '1px solid #FFFFFF',
                    boxShadow: '0 8px 20px rgba(20,20,20,.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    ...onHover(`${move} 5s cubic-bezier(.65,0,.2,1) infinite`),
                  }}
                >
                  <Box component="b" sx={{ fontFamily: monoFamily, fontSize: 11, fontWeight: 600 }}>
                    CSEN 501
                  </Box>
                  <Box component="span" sx={{ fontSize: 10, opacity: 0.75 }}>
                    {label}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Scene>

        {/* Wallet */}
        <Scene span="span 3" glow="rgba(16,163,140,.14)" delay={80} minHeight={320} caption={['Wallet & payments.', 'Pay for extra credit hours and get refunds back as wallet credit.']}>
          <Box aria-hidden sx={{ position: 'relative', flex: 1, p: '28px 26px 0', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <Box component="span" sx={{ fontSize: 12, color: '#8A8A8A', fontWeight: 500 }}>
              Wallet balance
            </Box>
            <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 44, fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 1 }}>
              EGP 4,250
            </Box>
            <Box component="span" sx={{ fontSize: 12, color: '#137A4B', fontWeight: 500 }}>
              + EGP 1,500 refund · 28 Sep
            </Box>
            <Box component="svg" viewBox="0 0 200 56" preserveAspectRatio="none" sx={{ width: '100%', height: 90, mt: 'auto' }}>
              <defs>
                <linearGradient id="landing-wallet" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#10A38C" stopOpacity=".25" />
                  <stop offset="1" stopColor="#10A38C" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={SPARK.area} fill="url(#landing-wallet)" />
              <Box
                component="polyline"
                points={SPARK.line}
                fill="none"
                stroke="#10A38C"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="400"
                sx={{ animation: `${draw} 2s ease .3s both` }}
              />
            </Box>
          </Box>
        </Scene>
      </Box>
    </Box>
  );
}
