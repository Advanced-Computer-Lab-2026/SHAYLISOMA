import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';

/**
 * Skeletons shaped like the real content — never a blank page or a lone spinner.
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
          <Card key={i}>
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
      <Card aria-busy="true">
        <CardContent>
          <Skeleton width="30%" height={28} sx={{ mb: 2 }} />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: '1fr 1fr' } }}>
            {Array.from({ length: rows }, (_, i) => (
              <Box key={i}>
                <Skeleton width="35%" height={16} />
                <Skeleton width="70%" />
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card aria-busy="true">
      <Box sx={{ px: 2, py: 1.75, bgcolor: 'grey.50', borderBottom: 1, borderColor: 'divider' }}>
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
          sx={{ px: 2, py: 1.9, borderBottom: row < rows - 1 ? 1 : 0, borderColor: 'divider' }}
        >
          {Array.from({ length: columns }, (_, col) => (
            <Skeleton key={col} width={`${100 / columns}%`} />
          ))}
        </Stack>
      ))}
    </Card>
  );
}
