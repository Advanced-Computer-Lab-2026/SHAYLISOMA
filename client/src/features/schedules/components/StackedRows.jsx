import Box from '@mui/material/Box';
import Card from '@mui/material/Card';

/**
 * Phone version of a short DataTable: one stacked row per record, so no column hides
 * off-screen. Callers keep DataTable on wider screens and handle loading/error/empty first.
 *
 *   <StackedRows rows={courses} renderRow={(course) => <>…</>} />
 */
export default function StackedRows({ rows, renderRow, getRowId = (row) => row._id, label }) {
  return (
    <Card component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {rows.map((row) => (
        <Box
          component="li"
          key={getRowId(row)}
          sx={{
            px: 2.5,
            py: 2,
            display: 'grid',
            gap: 1,
            '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' },
          }}
        >
          {renderRow(row)}
        </Box>
      ))}
    </Card>
  );
}
