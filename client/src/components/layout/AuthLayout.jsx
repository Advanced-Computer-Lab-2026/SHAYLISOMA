import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { keyframes } from '@emotion/react';
import { motion } from 'motion/react';
import { APP_NAME, APP_TAGLINE } from '../../constants/app';
import { spring } from '../../motion';
import { brandGradient } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';

// Slow background drift for the brand panel (§7.5 — one of the few allowed infinite animations)
const drift = keyframes`
  0%   { transform: translate(0, 0) scale(1); }
  50%  { transform: translate(40px, -30px) scale(1.08); }
  100% { transform: translate(0, 0) scale(1); }
`;

const ORBS = [
  { size: 420, top: '-12%', left: '-10%', color: 'rgba(94, 234, 212, .35)', duration: 26 },
  { size: 360, top: '55%', left: '55%', color: 'rgba(125, 162, 204, .45)', duration: 32 },
  { size: 260, top: '30%', left: '70%', color: 'rgba(255, 255, 255, .18)', duration: 22 },
];

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

// Decorative schedule blocks: [day column, slot row, kind, label]
const BLOCKS = [
  [1, 1, 'lecture', 'CSEN 301'],
  [1, 2, 'tutorial', 'T-12'],
  [2, 3, 'lab', 'Lab 4'],
  [3, 1, 'lecture', 'MATH 401'],
  [3, 4, 'tutorial', 'T-07'],
  [4, 2, 'lecture', 'DMET 501'],
  [6, 1, 'lab', 'Lab 2'],
  [6, 3, 'lecture', 'CSEN 403'],
];

const BLOCK_COLORS = {
  lecture: { bg: 'rgba(255,255,255,.94)', fg: '#162B47' },
  tutorial: { bg: '#5EEAD4', fg: '#134E4A' },
  lab: { bg: '#C4B5FD', fg: '#3B0764' },
};

function MiniWeekGrid() {
  return (
    <Box
      component={motion.div}
      animate={{ y: [0, -6, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden
      sx={{
        width: '100%',
        maxWidth: 440,
        p: 2,
        borderRadius: '18px',
        bgcolor: 'rgba(255,255,255,.08)',
        border: '1px solid rgba(255,255,255,.16)',
        backdropFilter: 'blur(8px)',
        boxShadow: '0 30px 60px -24px rgba(8, 15, 30, .55)',
      }}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0.75, mb: 1 }}>
        {DAYS.map((day) => (
          <Typography
            key={day}
            variant="caption"
            sx={{ color: 'rgba(255,255,255,.7)', textAlign: 'center' }}
          >
            {day}
          </Typography>
        ))}
      </Box>
      <Box
        component={motion.div}
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.07, delayChildren: 0.35 } } }}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)',
          gridTemplateRows: 'repeat(5, 30px)',
          gap: 0.75,
          position: 'relative',
        }}
      >
        {Array.from({ length: 30 }, (_, i) => (
          <Box
            key={i}
            sx={{
              gridColumn: (i % 6) + 1,
              gridRow: Math.floor(i / 6) + 1,
              borderRadius: '6px',
              bgcolor: 'rgba(255,255,255,.05)',
            }}
          />
        ))}
        {BLOCKS.map(([day, slot, kind, label]) => (
          <Box
            key={`${day}-${slot}`}
            component={motion.div}
            variants={{
              hidden: { opacity: 0, scale: 0.6 },
              visible: { opacity: 1, scale: 1, transition: spring.soft },
            }}
            sx={{
              gridColumn: day,
              gridRow: slot,
              borderRadius: '6px',
              bgcolor: BLOCK_COLORS[kind].bg,
              color: BLOCK_COLORS[kind].fg,
              fontSize: 10,
              fontWeight: 700,
              display: 'grid',
              placeItems: 'center',
              letterSpacing: '0.01em',
              boxShadow: '0 6px 14px -8px rgba(0,0,0,.5)',
            }}
          >
            {label}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/**
 * Split-screen layout for login / forgot password / reset password (AGENTS.md §7.2).
 * Left: animated brand panel (hidden below md). Right: the form.
 */
export default function AuthLayout({ children }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', bgcolor: 'background.paper' }}>
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '0 0 46%',
          position: 'relative',
          overflow: 'hidden',
          background: brandGradient,
          color: '#fff',
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: { md: 5, lg: 7 },
        }}
      >
        {ORBS.map((orb) => (
          <Box
            key={orb.top}
            aria-hidden
            sx={{
              position: 'absolute',
              top: orb.top,
              left: orb.left,
              width: orb.size,
              height: orb.size,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${orb.color} 0%, transparent 70%)`,
              filter: 'blur(20px)',
              animation: `${drift} ${orb.duration}s ease-in-out infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          />
        ))}
        {/* faint grid texture */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
            maskImage: 'radial-gradient(ellipse at 30% 40%, #000 20%, transparent 75%)',
          }}
        />

        <BrandMark inverted sx={{ position: 'relative' }} />

        <Box sx={{ position: 'relative', display: 'grid', gap: 4 }}>
          <Box
            component={motion.div}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }}
          >
            <Typography
              component="h2"
              sx={{
                fontSize: { md: '2rem', lg: '2.5rem' },
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                maxWidth: 460,
              }}
            >
              {APP_TAGLINE}
            </Typography>
            <Typography
              sx={{ mt: 1.5, color: 'rgba(255,255,255,.78)', maxWidth: 420, fontSize: '1rem' }}
            >
              Advising, course offerings and weekly schedules for students, advisors and
              coordinators.
            </Typography>
          </Box>
          <MiniWeekGrid />
        </Box>

        <Typography variant="caption" sx={{ position: 'relative', color: 'rgba(255,255,255,.6)' }}>
          © 2026 {APP_NAME} · ACL Winter 2026
        </Typography>
      </Box>

      <Box
        component="main"
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 3, sm: 6 },
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 400 }}>
          <BrandMark sx={{ display: { xs: 'flex', md: 'none' }, mb: 5 }} />
          {children}
        </Box>
      </Box>
    </Box>
  );
}
