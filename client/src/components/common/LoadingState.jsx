import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { keyframes } from '@emotion/react';

// A band of light sweeps across the glass while it loads
const sweep = keyframes`
  from { transform: translateX(-100%) skewX(-18deg); }
  to { transform: translateX(260%) skewX(-18deg); }
`;
const loadingGlass = {
  '&::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '40%',
    zIndex: 2,
    pointerEvents: 'none',
    background:
      'var(--advisa-decoration-fill, linear-gradient(100deg, rgba(255,255,255,0), rgba(255,255,255,.55) 45%, rgba(255,215,106,.18) 55%, rgba(255,255,255,0)))',
    animation: `${sweep} 1.8s cubic-bezier(0.4, 0, 0.2, 1) infinite`,
  },
  '@media (prefers-reduced-motion: reduce)': { '&::before': { display: 'none' } },
};

/**
 * Skeletons shaped like the real content — never a blank page or a lone spinner.
 * Glass skeletons, with a band of light sweeping across the card.
 * <LoadingState variant="table" rows={6} />   <LoadingState variant="cards" count={4} />
 */
export default function LoadingState({ variant = 'table', rows = 6, columns = 4, count = 3 }) {
  if (variant === 'cards') {
    return (
      <Box
        aria-busy="true"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        }}
      >
        {Array.from({ length: count }, (_, i) => (
          <Card key={i} sx={loadingGlass}>
            <CardContent>
              <Skeleton variant="rounded" width={40} height={40} sx={{ mb: 2 }} />
              <Skeleton width="60%" />
              <Skeleton width="40%" height={36} />
            </CardContent>
          </Card>
        ))}
      </Box>
    );
  }

  if (variant === 'details') {
    return (
      <Card aria-busy="true" sx={loadingGlass}>
        <CardContent>
          <Skeleton width="30%" height={30} sx={{ mb: 2 }} />
          <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { sm: '1fr 1fr' } }}>
            {Array.from({ length: rows }, (_, i) => (
              <Skeleton key={i} variant="rounded" height={64} sx={{ borderRadius: '16px' }} />
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card aria-busy="true" sx={loadingGlass}>
      <Box
        sx={{
          px: 2.5,
          py: 2,
          bgcolor: 'rgba(255,255,255,.3)',
          borderBottom: '1px solid rgba(17,17,17,.06)',
        }}
      >
        <Stack direction="row" spacing={3}>
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} width={`${100 / columns}%`} height={18} />
          ))}
        </Stack>
      </Box>
      {Array.from({ length: rows }, (_, row) => (
        <Stack
          key={row}
          direction="row"
          spacing={3}
          sx={{
            px: 2.5,
            py: 2.25,
            borderBottom: row < rows - 1 ? '1px solid rgba(17,17,17,.06)' : 0,
          }}
        >
          {Array.from({ length: columns }, (_, col) => (
            <Skeleton key={col} width={`${100 / columns}%`} />
          ))}
        </Stack>
      ))}
    </Card>
  );
}
