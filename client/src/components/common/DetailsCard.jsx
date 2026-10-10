import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/**
 * Label/value grid for details pages (profile, course, offering).
 *
 *   <DetailsCard title="Student" columns={2} items={[
 *     { label: 'Student ID', value: '64-12345' },
 *     { label: 'Status', value: <StatusChip status="PROCESSED" /> },
 *   ]} />
 */
export default function DetailsCard({ title, action, items = [], columns = 2, children, sx }) {
  return (
    <Card sx={sx}>
      <CardContent>
        {(title || action) && (
          <Stack
            direction="row"
            sx={{ mb: 2, alignItems: 'center', justifyContent: 'space-between' }}
          >
            {title && <Typography variant="h6">{title}</Typography>}
            {action}
          </Stack>
        )}
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            columnGap: 3,
            rowGap: 2.5,
            gridTemplateColumns: { xs: '1fr', sm: `repeat(${columns}, minmax(0, 1fr))` },
          }}
        >
          {items.map((item, index) => (
            <Box
              key={`${item.label}-${index}`}
              sx={{ minWidth: 0, gridColumn: item.fullWidth ? '1 / -1' : undefined }}
            >
              <Typography sx={{ color: 'text.secondary' }} component="dt" variant="caption">
                {item.label}
              </Typography>
              <Typography
                component="dd"
                variant="body1"
                sx={{ m: 0, mt: 0.25, fontWeight: 500, overflowWrap: 'anywhere' }}
              >
                {item.value === null || item.value === undefined || item.value === ''
                  ? '—'
                  : item.value}
              </Typography>
            </Box>
          ))}
        </Box>
        {children}
      </CardContent>
    </Card>
  );
}
