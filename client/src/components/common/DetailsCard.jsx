import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Stagger, StaggerItem } from '../../motion';
import { liquid } from '../../theme/tokens';

/**
 * Label/value grid for details pages (profile, course, offering).
 * Every field is a small glass tile; values are large enough to read at a glance.
 *
 *   <DetailsCard title="Student" columns={2} items={[
 *     { label: 'Student ID', value: '64-12345' },
 *     { label: 'Status', value: <StatusChip status="PROCESSED" /> },
 *   ]} />
 */
export default function DetailsCard({ title, action, items = [], columns = 2, children, sx }) {
  return (
    <Card sx={sx}>
      <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
        {(title || action) && (
          <Stack
            direction="row"
            sx={{ mb: 2.25, alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
          >
            {title && (
              <Typography variant="h5" component="h2">
                {title}
              </Typography>
            )}
            {action}
          </Stack>
        )}
        <Stagger
          component="dl"
          stagger={0.04}
          sx={{
            m: 0,
            display: 'grid',
            gap: 1.25,
            gridTemplateColumns: { xs: '1fr', sm: `repeat(${columns}, minmax(0, 1fr))` },
          }}
        >
          {items.map((item, index) => (
            <StaggerItem
              key={`${item.label}-${index}`}
              index={index}
              sx={{
                ...liquid.tile,
                minWidth: 0,
                px: 2,
                py: 1.5,
                borderRadius: '16px',
                gridColumn: item.fullWidth ? '1 / -1' : undefined,
              }}
            >
              <Typography
                component="dt"
                sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'text.secondary' }}
              >
                {item.label}
              </Typography>
              <Typography
                component="dd"
                sx={{
                  m: 0,
                  mt: 0.5,
                  fontSize: '1.0625rem',
                  fontWeight: 600,
                  letterSpacing: '-0.01em',
                  overflowWrap: 'anywhere',
                  '& .MuiTypography-mono': { fontSize: '1rem' },
                }}
              >
                {item.value === null || item.value === undefined || item.value === ''
                  ? '—'
                  : item.value}
              </Typography>
            </StaggerItem>
          ))}
        </Stagger>
        {children}
      </CardContent>
    </Card>
  );
}
