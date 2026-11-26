import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { NameCode } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { liquid, monoFamily, radius } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';

const numericSx = { fontFamily: monoFamily, whiteSpace: 'nowrap' };

// REQ-88: use the saved approved-request snapshot for the itemized breakdown.
export default function RequestCostDetails({ request }) {
  return (
    <Box sx={{ ...liquid.tile, borderRadius: `${radius.tile}px`, overflow: 'hidden' }}>
      <Box role="region" aria-label="Approved course costs" tabIndex={0} sx={{ overflowX: 'auto' }}>
        <Table
          size="small"
          aria-label="Approved courses"
          sx={{
            minWidth: 430,
            '& thead th': {
              backgroundColor: liquid.groove.background,
              color: 'text.secondary',
              fontWeight: 600,
              letterSpacing: '0.025em',
              textTransform: 'uppercase',
            },
            '& tbody tr:not(:last-child) > *': { borderBottom: rowRule },
            '& tbody tr:last-child > *': { borderBottom: 0 },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>Course</TableCell>
              <TableCell align="right">Credit hours</TableCell>
              <TableCell align="right">Price per hour</TableCell>
              <TableCell align="right">Subtotal</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(request.courses ?? []).map((course) => (
              <TableRow key={course.course}>
                <TableCell component="th" scope="row">
                  <NameCode name={course.name} code={course.code} />
                </TableCell>
                <TableCell align="right" sx={numericSx}>
                  {course.creditHours}
                </TableCell>
                <TableCell align="right" sx={numericSx}>
                  {formatMoney(course.pricePerHour)}
                </TableCell>
                <TableCell align="right" sx={{ ...numericSx, fontWeight: 600 }}>
                  {formatMoney(course.subtotal)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 1,
          px: { xs: 1.5, sm: 2.5 },
          py: 1.25,
          borderTop: rowRule,
          backgroundColor: liquid.groove.background,
        }}
      >
        <Typography sx={{ fontWeight: 600 }}>Total cost</Typography>
        <Typography variant="h6" sx={{ ...numericSx, fontSize: '1.125rem', fontWeight: 600 }}>
          {formatMoney(request.totalCost)}
        </Typography>
      </Box>
    </Box>
  );
}
