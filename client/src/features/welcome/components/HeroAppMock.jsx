import Box from '@mui/material/Box';
import { displayFamily, monoFamily, subjectFor } from '../../../theme/tokens';
import { DAYS, ICON, PREVIEW_BLOCKS, SLOT_TIMES } from '../welcomeData';
import { pop, pulse, rise } from '../welcomeMotion';
import { Icon, Mark } from './landingParts';

const WIDE = '@media (min-width: 1100px)';
const MID = '@media (min-width: 900px)';

const RAIL = [ICON.home, ICON.cal, ICON.wallet, ICON.bell, ICON.user];
const NAV = [['Home', true], ['My schedule'], ['Wallet'], ['Notifications', false, 2], ['Profile']];
const STEPS = ['Draft', 'Review', 'Approval', 'Payment', 'Processed'];
const QUICK = [
  ['My schedule', ICON.cal, 'rgba(226,0,26,.12)', '#B8001A'],
  ['Swap tutorial', ICON.swap, 'rgba(255,194,14,.2)', '#7A5300'],
  ['Wallet', ICON.wallet, 'rgba(20,190,170,.16)', '#0B6E62'],
  ['Message advisor', ICON.chat, 'rgba(17,17,17,.06)', '#3C3C3C'],
];
const UPDATES = [
  ['NH', 'Dr. Nada Hamed shared your schedule', '1h', true, 'linear-gradient(140deg,#e7e7e7,#f4efdc)'],
  ['AD', 'Swap window opens Saturday', '1d', true, 'linear-gradient(140deg,#fff2c4,#fde0d6)'],
  ['W', 'EGP 1,500 refund received', '28 Sep', false, 'linear-gradient(140deg,#d8f2ec,#e3f6ef)'],
  ['SY', 'Password changed', '20 Sep', false, '#efefef'],
];
const BLOCKS = [...PREVIEW_BLOCKS, ['MATH 501', 'Lec', 5, 0]];
const card = { borderRadius: '18px', bgcolor: '#FFFFFF', border: '1px solid rgba(17,17,17,.05)' };

/** A mock of an advising student's Home, inside the hero frame. Decorative. */
export default function HeroAppMock() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: 'minmax(0,1fr)',
        [MID]: { gridTemplateColumns: '56px minmax(0,1fr) 230px' },
        [WIDE]: { gridTemplateColumns: '56px 190px minmax(0,1fr) 250px' },
        minHeight: 640,
        borderRadius: '20px',
        overflow: 'hidden',
        bgcolor: '#F8F8F8',
        textAlign: 'left',
      }}
    >
      {/* Icon rail */}
      <Box
        sx={{
          display: 'none',
          [MID]: { display: 'flex' },
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px',
          py: '14px',
          bgcolor: '#EFEFEF',
          borderRight: '1px solid rgba(17,17,17,.05)',
        }}
      >
        <Mark size={30} />
        <Box
          sx={{
            width: 30,
            height: 64,
            borderRadius: '9px',
            background: 'linear-gradient(180deg, #E2001A, #FFB000)',
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: monoFamily,
            fontSize: 11,
            fontWeight: 600,
            lineHeight: 1.1,
          }}
        >
          <span>2</span>
          <Box component="span" sx={{ fontSize: 8, opacity: 0.8 }}>
            /5
          </Box>
        </Box>
        {RAIL.map((d, i) => (
          <Box
            key={d}
            sx={{
              width: 30,
              height: 30,
              borderRadius: '9px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: i === 0 ? '#FFFFFF' : 'transparent',
              color: i === 0 ? '#E2001A' : '#8A8A8A',
            }}
          >
            <Icon d={d} />
          </Box>
        ))}
      </Box>

      {/* Sidebar */}
      <Box
        sx={{
          display: 'none',
          [WIDE]: { display: 'flex' },
          flexDirection: 'column',
          gap: 0.5,
          p: '16px 12px',
          borderRight: '1px solid rgba(17,17,17,.05)',
        }}
      >
        <Box
          component="span"
          sx={{ fontFamily: displayFamily, fontSize: 15, fontWeight: 600, letterSpacing: '-0.03em', p: '0 8px 10px' }}
        >
          Advisa
        </Box>
        {NAV.map(([label, active, badge]) => (
          <Box
            key={label}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: 32,
              px: 1.25,
              borderRadius: '9px',
              bgcolor: active ? '#FFFFFF' : 'transparent',
              color: active ? '#B8001A' : '#4B4B4B',
              fontSize: 13,
              fontWeight: active ? 600 : 400,
              boxShadow: active ? '0 1px 4px rgba(20,20,20,.08)' : 'none',
            }}
          >
            <span>{label}</span>
            {badge && (
              <Box
                component="span"
                sx={{
                  minWidth: 18,
                  height: 18,
                  borderRadius: '9px',
                  bgcolor: '#E2001A',
                  color: '#FFFFFF',
                  fontSize: 10,
                  fontWeight: 600,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {badge}
              </Box>
            )}
          </Box>
        ))}
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1 }}>
          <Avatar initials="SY" size={28} bg="linear-gradient(140deg,#e7e7e7,#fff2c4)" />
          <Box component="span" sx={{ display: 'flex', flexDirection: 'column', fontSize: 12, lineHeight: 1.2 }}>
            <b style={{ fontWeight: 500 }}>Salma Youssef</b>
            <Box component="span" sx={{ color: '#8A8A8A', fontSize: 11 }}>
              Advising Student
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Main column */}
      <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '14px', p: '18px 20px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
          <Box
            component="span"
            sx={{ fontFamily: displayFamily, fontSize: 20, fontWeight: 600, letterSpacing: '-0.04em' }}
          >
            Home
          </Box>
          <Box
            component="span"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              height: 30,
              px: 1.25,
              borderRadius: 999,
              bgcolor: '#FFFFFF',
              border: '1px solid rgba(17,17,17,.06)',
              fontSize: 11,
              color: '#8A8A8A',
              whiteSpace: 'nowrap',
            }}
          >
            Search or jump to…
            <Box
              component="b"
              sx={{
                fontFamily: monoFamily,
                fontWeight: 500,
                border: '1px solid rgba(17,17,17,.1)',
                borderRadius: '5px',
                px: '5px',
              }}
            >
              ⌘K
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            ...card,
            position: 'relative',
            overflow: 'hidden',
            p: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              right: -60,
              top: -80,
              width: 220,
              height: 220,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(226,0,26,.18), transparent 65%)',
            }}
          />
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 1.5,
              flexWrap: 'wrap',
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <Box component="span" sx={{ fontSize: 11, color: '#8A8A8A', fontWeight: 500 }}>
                Winter 2026 · Schedule
              </Box>
              <Box
                component="span"
                sx={{ fontFamily: displayFamily, fontSize: 19, fontWeight: 600, letterSpacing: '-0.04em' }}
              >
                Your schedule is ready for review
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              <MiniButton primary>Review schedule</MiniButton>
              <MiniButton>Request change</MiniButton>
            </Box>
          </Box>
          <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(5,1fr)' }}>
            <Box sx={{ position: 'absolute', left: 0, right: 0, top: 7, height: 2, bgcolor: 'rgba(17,17,17,.07)' }} />
            <Box
              sx={{
                position: 'absolute',
                left: 0,
                top: 7,
                height: 2,
                width: '25%',
                background: 'linear-gradient(90deg, #E2001A, #FFB000)',
              }}
            />
            {STEPS.map((label, i) => (
              <Box
                key={label}
                sx={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: i === 0 ? 'flex-start' : i === 4 ? 'flex-end' : 'center',
                  gap: 0.75,
                }}
              >
                <Box
                  component="span"
                  sx={{
                    width: 16,
                    height: 16,
                    boxSizing: 'border-box',
                    borderRadius: '50%',
                    background: i < 1 ? 'linear-gradient(140deg, #E2001A, #B8001A)' : '#FFFFFF',
                    border: i === 1 ? '2px solid #E2001A' : i < 1 ? 'none' : '2px solid rgba(17,17,17,.12)',
                    animation: i === 1 ? `${pulse} 2s ease-out infinite` : 'none',
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    fontSize: 10,
                    whiteSpace: 'nowrap',
                    color: i <= 1 ? '#111111' : '#A6A6A6',
                    fontWeight: i === 1 ? 600 : 400,
                  }}
                >
                  {label}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 1 }}>
          {QUICK.map(([label, d, bg, fg]) => (
            <Box
              key={label}
              component="span"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                minWidth: 0,
                p: '8px 10px',
                borderRadius: '12px',
                bgcolor: '#FFFFFF',
                border: '1px solid rgba(17,17,17,.05)',
                fontSize: 11,
                fontWeight: 500,
                whiteSpace: 'nowrap',
              }}
            >
              <Box
                component="span"
                sx={{ width: 24, height: 24, flex: 'none', borderRadius: '8px', bgcolor: bg, color: fg, display: 'grid', placeItems: 'center' }}
              >
                <Icon d={d} size={13} width={2} />
              </Box>
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {label}
              </Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ ...card, flex: 1, display: 'flex', flexDirection: 'column', gap: 1, p: '14px 16px' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: 13, fontWeight: 600 }}>
              This week
            </Box>
            <Box component="span" sx={{ fontSize: 11, color: '#8A8A8A' }}>
              Next: <b style={{ color: '#111111', fontWeight: 600 }}>Sat 08:15 · CSEN 501</b>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '34px minmax(0,1fr)', gap: '4px 6px', flex: 1 }}>
            <span />
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)' }}>
              {SLOT_TIMES.map((t) => (
                <Box key={t} component="span" sx={{ fontFamily: monoFamily, fontSize: 9, color: '#A6A6A6', pl: 0.5 }}>
                  {t}
                </Box>
              ))}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateRows: 'repeat(6,1fr)' }}>
              {DAYS.map((d) => (
                <Box
                  key={d}
                  component="span"
                  sx={{ display: 'flex', alignItems: 'center', fontSize: 9, fontWeight: 600, letterSpacing: '.08em', color: '#A6A6A6' }}
                >
                  {d}
                </Box>
              ))}
            </Box>
            <Box
              sx={{
                position: 'relative',
                minHeight: 200,
                borderRadius: '12px',
                background:
                  'repeating-linear-gradient(90deg, rgba(17,17,17,.04) 0 1px, transparent 1px 25%), repeating-linear-gradient(180deg, rgba(17,17,17,.035) 0 1px, transparent 1px calc(100% / 6))',
              }}
            >
              <Box
                sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: 'calc(100% / 6)', borderRadius: '10px', bgcolor: 'rgba(226,0,26,.06)' }}
              />
              {BLOCKS.map(([code, kind, day, slot], i) => {
                const tint = subjectFor(code);
                return (
                  <Box
                    key={`${code}-${kind}-${day}`}
                    sx={{
                      position: 'absolute',
                      left: `calc(${slot} * 25% + 3px)`,
                      top: `calc(${day} * 100% / 6 + 2px)`,
                      width: 'calc(25% - 6px)',
                      height: 'calc(100% / 6 - 4px)',
                      boxSizing: 'border-box',
                      px: '7px',
                      borderRadius: '7px',
                      bgcolor: tint.bg,
                      color: tint.fg,
                      border: '1px solid #FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 0.5,
                      overflow: 'hidden',
                      animation: `${pop} .5s cubic-bezier(.3,1.4,.5,1) ${900 + i * 80}ms both`,
                    }}
                  >
                    <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 9, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {code}
                    </Box>
                    <Box component="span" sx={{ fontSize: 8, opacity: 0.7 }}>
                      {kind}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Updates panel */}
      <Box
        sx={{
          display: 'none',
          [MID]: { display: 'flex' },
          flexDirection: 'column',
          gap: '2px',
          p: '16px 12px',
          bgcolor: '#FBFBFB',
          borderLeft: '1px solid rgba(17,17,17,.05)',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: '0 8px 8px' }}>
          <Box component="span" sx={{ fontSize: 14, fontWeight: 600 }}>
            Updates
          </Box>
          <Box
            component="span"
            sx={{ fontSize: 10, fontWeight: 600, p: '2px 8px', borderRadius: 999, bgcolor: 'rgba(226,0,26,.12)', color: '#B8001A' }}
          >
            2 new
          </Box>
        </Box>
        {UPDATES.map(([initials, title, time, unread, bg], i) => (
          <Box
            key={title}
            sx={{
              display: 'grid',
              gridTemplateColumns: '28px minmax(0,1fr)',
              gap: 1.25,
              p: '10px 8px',
              borderRadius: '12px',
              bgcolor: unread ? 'rgba(226,0,26,.06)' : 'transparent',
              animation: `${rise} .5s ease ${1100 + i * 90}ms both`,
            }}
          >
            <Avatar initials={initials} size={28} bg={bg} />
            <Box component="span" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <Box component="span" sx={{ fontSize: 12, fontWeight: unread ? 600 : 400, lineHeight: 1.3 }}>
                {title}
              </Box>
              <Box component="span" sx={{ fontSize: 10, color: '#8A8A8A' }}>
                {time}
              </Box>
            </Box>
          </Box>
        ))}
        <Box sx={{ flex: 1 }} />
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 1.25,
            borderRadius: '14px',
            bgcolor: '#FFFFFF',
            border: '1px solid rgba(17,17,17,.05)',
          }}
        >
          <Avatar initials="NH" size={30} bg="linear-gradient(140deg,#e7e7e7,#f4efdc)" />
          <Box component="span" sx={{ flex: 1, display: 'flex', flexDirection: 'column', fontSize: 11, lineHeight: 1.25 }}>
            <Box component="span" sx={{ color: '#8A8A8A' }}>
              Your advisor
            </Box>
            <b style={{ fontWeight: 600 }}>Dr. Nada Hamed</b>
          </Box>
          <Box
            component="span"
            sx={{ height: 24, px: 1.25, display: 'inline-flex', alignItems: 'center', borderRadius: 999, bgcolor: '#111111', color: '#FFFFFF', fontSize: 10 }}
          >
            Email
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function Avatar({ initials, size, bg }) {
  return (
    <Box
      component="span"
      sx={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        background: bg,
        display: 'grid',
        placeItems: 'center',
        fontSize: size >= 30 ? 10 : 11,
        fontWeight: 600,
        color: '#2B2B2B',
      }}
    >
      {initials}
    </Box>
  );
}

function MiniButton({ primary, children }) {
  return (
    <Box
      component="span"
      sx={{
        whiteSpace: 'nowrap',
        height: 30,
        px: 1.5,
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: 999,
        bgcolor: primary ? '#E2001A' : '#F3F3F3',
        color: primary ? '#FFFFFF' : '#111111',
        fontSize: 11,
        fontWeight: 500,
        animation: primary ? `${pulse} 2.2s ease-out 1.5s infinite` : 'none',
      }}
    >
      {children}
    </Box>
  );
}
