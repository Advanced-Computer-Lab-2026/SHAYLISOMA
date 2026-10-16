import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';
import { dotGrid, gradient } from '../../theme/tokens';

// The beam breathes very slowly (AGENTS.md §7.5: one of the few infinite animations)
const breathe = keyframes`
  0%, 100% { opacity: .85; transform: translateX(-50%) scaleX(1); }
  50% { opacity: 1; transform: translateX(-50%) scaleX(1.08); }
`;

/**
 * Fixed, behind everything (z-index 0). Put page content in a sibling with z-index 1.
 * `variant`: "app" (a calm dot grid with a faint iris/ember haze) or "login" (the aurora beam).
 * The file keeps its old name so existing imports still work.
 */
export default function GlassBackdrop({ variant = 'app' }) {
  return (
    <Box
      aria-hidden
      sx={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      {/* Huly's texture: a faint dot grid, fading out from the top */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          ...dotGrid,
          maskImage:
            variant === 'login'
              ? 'radial-gradient(60% 70% at 50% 40%, #000 0%, transparent 75%)'
              : 'radial-gradient(70% 60% at 85% 0%, #000 0%, transparent 70%)',
          WebkitMaskImage:
            variant === 'login'
              ? 'radial-gradient(60% 70% at 50% 40%, #000 0%, transparent 75%)'
              : 'radial-gradient(70% 60% at 85% 0%, #000 0%, transparent 70%)',
        }}
      />
      {variant === 'login' && (
        <>
          {/* The aurora: a narrow iris→ember beam with a warm sunburst at its foot */}
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              top: '-10%',
              width: { xs: 90, md: 140 },
              height: '78%',
              background: gradient.aurora,
              filter: 'blur(28px)',
              borderRadius: '50%',
              animation: `${breathe} 9s ease-in-out infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              top: '-10%',
              width: 3,
              height: '74%',
              transform: 'translateX(-50%)',
              background:
                'linear-gradient(180deg, rgba(86,131,218,0), rgba(86,131,218,.9) 35%, rgba(255,137,100,.95) 75%, #FFFFFF)',
              filter: 'blur(1px)',
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              top: '58%',
              width: { xs: 360, md: 620 },
              height: { xs: 220, md: 320 },
              transform: 'translate(-50%, -50%)',
              background: gradient.sunburst,
              opacity: 0.7,
              filter: 'blur(10px)',
            }}
          />
        </>
      )}
    </Box>
  );
}
