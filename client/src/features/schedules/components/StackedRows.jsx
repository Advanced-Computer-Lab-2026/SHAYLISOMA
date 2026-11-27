import Card from '@mui/material/Card';
import { Stagger, StaggerItem } from '../../../motion';

/**
 * Phone version of a short DataTable: one stacked row per record, so no column hides
 * off-screen. Callers keep DataTable on wider screens and handle loading/error/empty first.
 *
 *   <StackedRows rows={courses} renderRow={(course) => <>…</>} />
 */
export default function StackedRows({ rows, renderRow, getRowId = (row) => row._id, label }) {
  return (
    <Card>
      <Stagger component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {rows.map((row, index) => (
          <StaggerItem
            component="li"
            key={getRowId(row)}
            index={index}
            sx={{
              px: 2.5,
              py: 2,
              display: 'grid',
              gap: 1,
              // Lists read larger: 15px body, 13px secondary
              '& .MuiTypography-body1': { fontSize: '0.9375rem', fontWeight: 600 },
              '& .MuiTypography-body2': { fontSize: '0.8125rem' },
              '& .MuiTypography-mono': { fontSize: '0.8125rem' },
              '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' },
            }}
          >
            {renderRow(row)}
          </StaggerItem>
        ))}
      </Stagger>
    </Card>
  );
}
