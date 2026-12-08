import { useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { peerBridgeApi } from '../api';
import TutorContributionTable from '../components/TutorContributionTable';

function exportCsv(report) {
  const csvCell = (value) => {
    const text = String(value);
    const safeText = /^[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  const rows = [
    ['Section', 'Name', 'Requests / Value', 'Completed', 'Cancelled'],
    ['Summary', 'Requests', report.summary.requests],
    ['Summary', 'Acceptance rate (%)', report.summary.acceptanceRate.toFixed(1)],
    ['Summary', 'Completion rate (%)', report.summary.completionRate.toFixed(1)],
    ['Summary', 'Cancellation rate (%)', report.summary.cancellationRate.toFixed(1)],
    ['Summary', 'Average rating', report.summary.averageRating ?? 'No ratings'],
    ...report.byStatus.map((row) => ['Status', row.status, row.count]),
    ...report.byCourse.map((row) => ['Course', row.course?.code ?? 'Unknown', row.requests, row.completed, row.cancelled]),
    ...report.byAcademicPeriod.map((row) => ['Academic period', row.period, row.requests, row.completed, row.cancelled]),
    ...report.tutorContributions.map((row) => [
      'Tutor contribution',
      row.tutor?.fullName ?? 'Unknown',
      `${row.sessionsCompleted} sessions; ${row.hoursTutored} hours; ${row.averageRating ?? 'no rating'} average; ${row.studentsHelped} students`,
    ]),
  ];
  const csv = rows
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tutoring-report.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function Summary({ summary }) {
  return (
    <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
      {[
        ['Requests', summary.requests],
        ['Accepted', `${summary.accepted} (${summary.acceptanceRate.toFixed(1)}%)`],
        ['Completed', `${summary.completionRate.toFixed(1)}%`],
        ['Cancelled', `${summary.cancellationRate.toFixed(1)}%`],
        [
          'Average rating',
          summary.averageRating === null || summary.averageRating === undefined
            ? 'No ratings'
            : `${summary.averageRating.toFixed(1)} / 5`,
        ],
      ].map(([label, value]) => (
        <Card key={label} sx={{ flex: '1 1 145px' }}>
          <CardContent>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            <Typography variant="h6">{value}</Typography>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}

// REQ-26
export default function TutoringReportsPage() {
  const [draft, setDraft] = useState({ from: '', to: '', courseId: '', tutorId: '' });
  const [filters, setFilters] = useState({});
  const { data, loading, error, reload } = useFetch(
    () => peerBridgeApi.tutoringReport(filters),
    [filters],
  );
  const report = data;
  const courses = report?.byCourse ?? [];

  return (
    <PageLayout title="Tutoring reports" subtitle="Participation and tutor contributions." maxWidth={1200}>
      {error && !loading ? <ErrorState error={error} onRetry={reload} /> : null}
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">Filters</Typography>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <TextField label="From" type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField label="To" type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField select label="Course" value={draft.courseId} onChange={(event) => setDraft({ ...draft, courseId: event.target.value })} sx={{ minWidth: 180 }}>
                <MenuItem value="">All courses</MenuItem>
                {courses.map((row) => row.course && <MenuItem key={row.course._id} value={row.course._id}>{row.course.code} · {row.course.name}</MenuItem>)}
              </TextField>
              <TextField select label="Tutor" value={draft.tutorId} onChange={(event) => setDraft({ ...draft, tutorId: event.target.value })} sx={{ minWidth: 180 }}>
                <MenuItem value="">All tutors</MenuItem>
                {(report?.tutors ?? []).map((tutor) => <MenuItem key={tutor._id} value={tutor._id}>{tutor.fullName}</MenuItem>)}
              </TextField>
              <Button variant="contained" onClick={() => setFilters(Object.fromEntries(Object.entries(draft).filter(([, value]) => value)))}>Apply filters</Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
      {loading ? <LoadingState variant="cards" count={3} /> : report ? (
        report.summary.requests === 0 ? (
          <Card><EmptyState title="No tutoring sessions in this range" description="Try a wider date range or clear a filter." /></Card>
        ) : (
          <Stack spacing={2}>
            <Summary summary={report.summary} />
            <Card><CardContent><Typography variant="h6" gutterBottom>Sessions by status</Typography>
              <Table size="small"><TableHead><TableRow><TableCell>Status</TableCell><TableCell align="right">Sessions</TableCell></TableRow></TableHead><TableBody>{report.byStatus.map((row) => <TableRow key={row.status}><TableCell>{row.status}</TableCell><TableCell align="right">{row.count}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent></Card>
            <Card><CardContent><Typography variant="h6" gutterBottom>Participation by course</Typography>
              <Table size="small"><TableHead><TableRow><TableCell>Course</TableCell><TableCell align="right">Requests</TableCell><TableCell align="right">Completed</TableCell><TableCell align="right">Cancelled</TableCell></TableRow></TableHead><TableBody>{report.byCourse.map((row) => <TableRow key={row._id}><TableCell>{row.course?.code} · {row.course?.name}</TableCell><TableCell align="right">{row.requests}</TableCell><TableCell align="right">{row.completed}</TableCell><TableCell align="right">{row.cancelled}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent></Card>
            <Card><CardContent><Typography variant="h6" gutterBottom>Participation by academic period</Typography>
              <Table size="small"><TableHead><TableRow><TableCell>Academic period</TableCell><TableCell align="right">Requests</TableCell><TableCell align="right">Completed</TableCell><TableCell align="right">Cancelled</TableCell></TableRow></TableHead><TableBody>{report.byAcademicPeriod.map((row) => <TableRow key={String(row._id)}><TableCell>{row.period}</TableCell><TableCell align="right">{row.requests}</TableCell><TableCell align="right">{row.completed}</TableCell><TableCell align="right">{row.cancelled}</TableCell></TableRow>)}</TableBody></Table>
            </CardContent></Card>
            <Card><CardContent><Typography variant="h6" gutterBottom>Tutor contributions</Typography><TutorContributionTable rows={report.tutorContributions} /></CardContent></Card>
          </Stack>
        )
      ) : null}
      {report && <Button variant="outlined" onClick={() => exportCsv(report)} disabled={!report.summary.requests}>Export displayed report as CSV</Button>}
    </PageLayout>
  );
}
