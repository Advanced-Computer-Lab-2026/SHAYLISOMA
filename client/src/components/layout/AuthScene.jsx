import Box from '@mui/material/Box';

// The auth pages' background (docs/approved-designs/Login): a neutral page lit from the top left,
// a faint dot grid that fades out towards the edges and one soft red → gold beam falling behind
// the cards. Flat 2D: colour and blur only, no shapes with edges, no motion.

export default function AuthScene() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        background: 'radial-gradient(900px 600px at 20% 0%, #FFFFFF, transparent 60%), #ECECEE',
      }}
    >
      {/* The dot grid, strongest in the middle */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(17,17,17,.07) 1px, transparent 1.2px)',
          backgroundSize: '22px 22px',
          WebkitMaskImage: 'radial-gradient(700px 500px at 50% 50%, #000, transparent)',
          maskImage: 'radial-gradient(700px 500px at 50% 50%, #000, transparent)',
        }}
      />
      {/* One blurred beam, red at the top turning gold */}
      <Box
        sx={{
          position: 'absolute',
          left: 'calc(50% - 390px)',
          top: '-9%',
          width: 340,
          height: '118%',
          rotate: '14deg',
          background:
            'linear-gradient(180deg, rgba(226,0,26,0) 0%, rgba(226,0,26,.55) 30%, rgba(255,150,0,.6) 62%, rgba(255,194,14,0) 100%)',
          filter: 'blur(60px)',
        }}
      />
    </Box>
  );
}
