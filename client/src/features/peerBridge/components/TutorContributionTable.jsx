import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';

// REQ-26
export default function TutorContributionTable({ rows = [] }) {
  return (
    <Table size="small" aria-label="Tutor contributions">
      <TableHead>
        <TableRow>
          <TableCell>Tutor</TableCell>
          <TableCell align="right">Sessions completed</TableCell>
          <TableCell align="right">Hours tutored</TableCell>
          <TableCell align="right">Average rating</TableCell>
          <TableCell align="right">Students helped</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.tutor?._id ?? 'me'}>
            <TableCell>{row.tutor?.fullName ?? 'My contributions'}</TableCell>
            <TableCell align="right">{row.sessionsCompleted}</TableCell>
            <TableCell align="right">{Number(row.hoursTutored).toFixed(1)}</TableCell>
            <TableCell align="right">
              {row.averageRating === null || row.averageRating === undefined
                ? 'No ratings'
                : `${row.averageRating.toFixed(1)} / 5`}
            </TableCell>
            <TableCell align="right">{row.studentsHelped}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
