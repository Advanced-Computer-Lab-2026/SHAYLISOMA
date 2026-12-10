import { useRef, useState } from 'react';
import EditRounded from '@mui/icons-material/EditRounded';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { Panel } from '../../../components/layout/surfaces';
import { glass, radius } from '../../../theme/tokens';
import { peerBridgeApi } from '../api';
import TutorContributionTable from '../components/TutorContributionTable';

const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];
const formValuesFrom = (settings) =>
  settings && {
    minimumTutorGrade: settings.minimumTutorGrade,
    minimumCompletedPeriods: settings.minimumCompletedPeriods,
    maxConcurrentActiveSessions: settings.maxConcurrentActiveSessions,
    challengingCourseGrade: settings.challengingCourseGrade,
  };

function exportCsv(report) {
  const rows = [
    ['Section', 'Name', 'Value'],
    ['Summary', 'Requests', report.summary.requests],
    ['Summary', 'Acceptance rate (%)', report.summary.acceptanceRate.toFixed(1)],
    ['Summary', 'Completion rate (%)', report.summary.completionRate.toFixed(1)],
    ['Summary', 'Cancellation rate (%)', report.summary.cancellationRate.toFixed(1)],
    ['Summary', 'Average rating', report.summary.averageRating ?? 'No ratings'],
    ...report.byStatus.map((row) => ['Status', row.status, row.count]),
    ...report.byCourse.map((row) => ['Course', row.course?.code ?? 'Unknown', row.requests]),
    ...report.byAcademicPeriod.map((row) => ['Academic period', row.period, row.requests]),
    ...report.tutorContributions.map((row) => [
      'Tutor contribution',
      row.tutor?.fullName ?? 'Unknown',
      `${row.sessionsCompleted} sessions; ${row.hoursTutored} hours; ${row.averageRating ?? 'no rating'} average; ${row.studentsHelped} students`,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tutoring-report.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function ReportTable({ headers, rows, renderRow, empty }) {
  if (!rows?.length)
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
        {empty}
      </Typography>
    );
  return (
    <TableContainer sx={{ maxHeight: 420, overflow: 'auto' }}>
              <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            {headers.map((header) => (
                      <TableCell
                        key={header}
                        sx={{
                          bgcolor: 'rgba(222, 231, 250, 0.92)',
                          color: '#45516B',
                          fontWeight: 700,
                          borderBottomColor: 'rgba(108, 125, 166, 0.22)',
                        }}
                      >
                        {header}
                      </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>{rows.map(renderRow)}</TableBody>
      </Table>
    </TableContainer>
  );
}

// REQ-17, REQ-26
export default function TutoringManagementPage() {
  const tutorsQuery = useFetch(peerBridgeApi.eligibleStudents, []);
  const settingsQuery = useFetch(peerBridgeApi.settings, []);
  const [draft, setDraft] = useState({ from: '', to: '', courseId: '', tutorId: '' });
  const [filters, setFilters] = useState({});
  const reportQuery = useFetch(() => peerBridgeApi.tutoringReport(filters), [filters]);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const saveSequence = useRef(0);
  const toast = useToast();
  const settings = savedSettings ?? settingsQuery.data;
  const currentValues = values ?? formValuesFrom(settings);
  const report = reportQuery.data;

  const changeCriteria = (field) => (event) => {
    const value = ['minimumCompletedPeriods', 'maxConcurrentActiveSessions'].includes(field)
      ? Number(event.target.value)
      : event.target.value;
    setValues((previous) => ({ ...(previous ?? formValuesFrom(settings)), [field]: value }));
  };
  const saveCriteria = async (event) => {
    event.preventDefault();
    const requestId = ++saveSequence.current;
    setSaving(true);
    setSaveError(null);
    try {
      const response = await peerBridgeApi.updateSettings(currentValues);
      if (requestId !== saveSequence.current) return;
      setSavedSettings(response.data);
      setValues(formValuesFrom(response.data));
      setEditing(false);
      tutorsQuery.reload();
      toast.success('PeerBridge criteria saved');
    } catch (failure) {
      if (requestId !== saveSequence.current) return;
      setSaveError(failure);
      toast.error(failure);
    } finally {
      if (requestId === saveSequence.current) setSaving(false);
    }
  };
  const applyFilters = () =>
    setFilters(Object.fromEntries(Object.entries(draft).filter(([, value]) => value)));
  const eligibleCourseCount = (tutorsQuery.data ?? []).reduce(
    (count, row) => count + row.eligibleCourses.length,
    0,
  );

  return (
    <PageLayout
      title="Tutoring Management"
      subtitle="Manage tutor eligibility, academic criteria, and tutoring performance."
    >
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <Panel sx={{ width: '100%', p: 0 }}>
          <CardContent sx={{ p: { xs: 2, md: 2.5 }, '&:last-child': { pb: { xs: 2, md: 2.5 } } }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={2}
              sx={{ mb: 2, flexWrap: 'wrap', rowGap: 1.5 }}
            >
              <Box sx={{ flex: '1 1 280px', minWidth: 0 }}>
                <Typography variant="h6">Academic Eligibility Criteria</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                  Rules used to calculate tutor eligibility.
                </Typography>
              </Box>
              <Button
                variant="contained"
                startIcon={<EditRounded />}
                onClick={() => {
                  setValues(formValuesFrom(settings));
                  setEditing(true);
                }}
                disabled={!settings}
              >
                Edit Criteria
              </Button>
            </Stack>
            {settingsQuery.loading && !settings ? (
              <LoadingState variant="cards" count={1} />
            ) : settingsQuery.error && !settings ? (
              <ErrorState error={settingsQuery.error} onRetry={settingsQuery.reload} />
            ) : (
              settings && (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' },
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Typography variant="overline">Minimum completed periods</Typography>
                    <Typography variant="h6">{settings.minimumCompletedPeriods}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="overline">Minimum final grade</Typography>
                    <Typography variant="h6">{settings.minimumTutorGrade} or stronger</Typography>
                  </Box>
                  <Box>
                    <Typography variant="overline">Eligible courses</Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      Passed final results meeting the grade threshold
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="overline">Eligible course matches</Typography>
                    <Typography variant="h6">{eligibleCourseCount}</Typography>
                  </Box>
                  <Typography
                    variant="caption"
                    sx={{ gridColumn: '1 / -1', color: 'text.secondary' }}
                  >
                    Challenging-course threshold: {settings.challengingCourseGrade} · Maximum active
                    sessions per tutor: {settings.maxConcurrentActiveSessions}
                  </Typography>
                </Box>
              )
            )}
          </CardContent>
        </Panel>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2fr) minmax(0, 3fr)' },
            gap: 2,
            alignItems: 'start',
          }}
        >
          <Panel sx={{ minWidth: 0, p: 0 }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Eligible Tutors
              </Typography>
              {tutorsQuery.loading && !tutorsQuery.data ? (
                <LoadingState variant="table" columns={5} />
              ) : tutorsQuery.error && !tutorsQuery.data ? (
                <ErrorState error={tutorsQuery.error} onRetry={tutorsQuery.reload} />
              ) : (tutorsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  title="No eligible tutors yet"
                  description="Students appear when they meet the current criteria."
                />
              ) : (
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        {[
                          'Student',
                          'Student ID',
                          'Major',
                          'Completed periods',
                          'Courses meeting criteria',
                        ].map((header) => (
                          <TableCell
                            key={header}
                            sx={{
                              bgcolor: 'rgba(222, 231, 250, 0.72)',
                              color: '#45516B',
                              fontWeight: 700,
                              borderBottomColor: 'rgba(108, 125, 166, 0.22)',
                            }}
                          >
                            {header}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tutorsQuery.data.map((row) => (
                        <TableRow key={row.student._id} hover>
                          <TableCell sx={{ minWidth: 120 }}>{row.student.fullName}</TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            {row.student.studentId}
                          </TableCell>
                          <TableCell>{row.student.major}</TableCell>
                          <TableCell align="center">{row.completedPeriods}</TableCell>
                          <TableCell
                            sx={{ minWidth: 150, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                          >
                            {row.eligibleCourses
                              .map((course) => `${course.code} (${course.grade})`)
                              .join(', ')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Panel>

          <Panel sx={{ minWidth: 0, p: 0 }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={1}
                sx={{ mb: 1.5 }}
              >
                <Typography variant="h6">Tutoring Reports</Typography>
                {report && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => exportCsv(report)}
                    disabled={!report.summary.requests}
                  >
                    Export CSV
                  </Button>
                )}
              </Stack>
              <Stack
                direction={{ xs: 'column', lg: 'row' }}
                spacing={1}
                alignItems={{ lg: 'center' }}
                sx={{ mb: 1.5 }}
              >
                <TextField
                  size="small"
                  label="From date"
                  type="date"
                  value={draft.from}
                  onChange={(event) => setDraft({ ...draft, from: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  size="small"
                  label="To date"
                  type="date"
                  value={draft.to}
                  onChange={(event) => setDraft({ ...draft, to: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  size="small"
                  select
                  label="Course"
                  value={draft.courseId}
                  onChange={(event) => setDraft({ ...draft, courseId: event.target.value })}
                  sx={{ minWidth: 130 }}
                >
                  <MenuItem value="">All courses</MenuItem>
                  {(report?.byCourse ?? []).map(
                    (row) =>
                      row.course && (
                        <MenuItem key={row.course._id} value={row.course._id}>
                          {row.course.code} · {row.course.name}
                        </MenuItem>
                      ),
                  )}
                </TextField>
                <TextField
                  size="small"
                  select
                  label="Tutor"
                  value={draft.tutorId}
                  onChange={(event) => setDraft({ ...draft, tutorId: event.target.value })}
                  sx={{ minWidth: 130 }}
                >
                  <MenuItem value="">All tutors</MenuItem>
                  {(report?.tutors ?? []).map((tutor) => (
                    <MenuItem key={tutor._id} value={tutor._id}>
                      {tutor.fullName}
                    </MenuItem>
                  ))}
                </TextField>
                <Button variant="contained" onClick={applyFilters} sx={{ flexShrink: 0 }}>
                  Apply Filters
                </Button>
              </Stack>
              {reportQuery.loading && !report ? (
                <LoadingState variant="cards" count={1} />
              ) : reportQuery.error && !report ? (
                <ErrorState error={reportQuery.error} onRetry={reportQuery.reload} />
              ) : (
                report && (
                  <>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: 'repeat(2, minmax(0, 1fr))',
                          sm: 'repeat(5, minmax(0, 1fr))',
                        },
                        gap: 1,
                        mb: 1.5,
                      }}
                    >
                      {[
                        ['Requests', report.summary.requests],
                        ['Accepted', report.summary.accepted],
                        ['Completed', report.summary.completed],
                        ['Cancelled', report.summary.cancelled],
                        [
                          'Average rating',
                          report.summary.averageRating === null ||
                          report.summary.averageRating === undefined
                            ? '—'
                            : `${report.summary.averageRating.toFixed(1)} / 5`,
                        ],
                      ].map(([label, value]) => (
                        <Box
                          key={label}
                          sx={{
                            ...glass.tile,
                            minWidth: 0,
                            p: 1,
                            borderRadius: `${radius.tile}px`,
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{ display: 'block', color: 'text.secondary' }}
                          >
                            {label}
                          </Typography>
                          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                            {value}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                    {report.summary.requests === 0 ? (
                      <EmptyState
                        title="No tutoring sessions in this range"
                        description="Try a wider date range or clear a filter."
                      />
                    ) : (
                      <Stack spacing={0.5}>
                        <Accordion
                          disableGutters
                          elevation={0}
                          sx={{
                            bgcolor: 'rgba(215, 196, 240, 0.82)',
                            borderTop: '1px solid rgba(120, 94, 164, .22)',
                            '&:before': { display: 'none' },
                          }}
                        >
                          <AccordionSummary
                            expandIcon={<ExpandMoreRounded />}
                            sx={{
                              bgcolor: 'rgba(215, 196, 240, 0.82)',
                              borderRadius: 2,
                              '&:hover': { bgcolor: 'rgba(204, 180, 235, 0.92)' },
                            }}
                          >
                            <Typography variant="subtitle2">Sessions by Status</Typography>
                          </AccordionSummary>
                          <AccordionDetails sx={{ pt: 0, bgcolor: 'rgba(255, 255, 255, 0.92)' }}>
                            <ReportTable
                              headers={['Status', 'Sessions']}
                              rows={report.byStatus}
                              empty="No status data."
                              renderRow={(row) => (
                                <TableRow key={row.status}>
                                  <TableCell>{row.status}</TableCell>
                                  <TableCell>{row.count}</TableCell>
                                </TableRow>
                              )}
                            />
                            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>
                              Participation by academic period
                            </Typography>
                            <ReportTable
                              headers={['Academic period', 'Requests', 'Completed', 'Cancelled']}
                              rows={report.byAcademicPeriod}
                              empty="No academic period data."
                              renderRow={(row) => (
                                <TableRow key={String(row._id)}>
                                  <TableCell>{row.period}</TableCell>
                                  <TableCell>{row.requests}</TableCell>
                                  <TableCell>{row.completed}</TableCell>
                                  <TableCell>{row.cancelled}</TableCell>
                                </TableRow>
                              )}
                            />
                            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>
                              Tutor contributions
                            </Typography>
                            <TableContainer sx={{ overflowX: 'auto' }}>
                              <TutorContributionTable rows={report.tutorContributions} />
                            </TableContainer>
                          </AccordionDetails>
                        </Accordion>
                        <Accordion
                          disableGutters
                          elevation={0}
                          sx={{
                            bgcolor: 'rgba(215, 196, 240, 0.82)',
                            borderTop: '1px solid rgba(120, 94, 164, .22)',
                            borderBottom: '1px solid rgba(120, 94, 164, .22)',
                            '&:before': { display: 'none' },
                          }}
                        >
                          <AccordionSummary
                            expandIcon={<ExpandMoreRounded />}
                            sx={{
                              bgcolor: 'rgba(215, 196, 240, 0.82)',
                              borderRadius: 2,
                              '&:hover': { bgcolor: 'rgba(204, 180, 235, 0.92)' },
                            }}
                          >
                            <Typography variant="subtitle2">Participation by Course</Typography>
                          </AccordionSummary>
                          <AccordionDetails sx={{ pt: 0, bgcolor: 'rgba(255, 255, 255, 0.92)' }}>
                            <ReportTable
                              headers={['Course', 'Requests', 'Completed', 'Cancelled']}
                              rows={report.byCourse}
                              empty="No course data."
                              renderRow={(row) => (
                                <TableRow key={row._id}>
                                  <TableCell sx={{ whiteSpace: 'normal' }}>
                                    {row.course?.code} · {row.course?.name}
                                  </TableCell>
                                  <TableCell>{row.requests}</TableCell>
                                  <TableCell>{row.completed}</TableCell>
                                  <TableCell>{row.cancelled}</TableCell>
                                </TableRow>
                              )}
                            />
                          </AccordionDetails>
                        </Accordion>
                      </Stack>
                    )}
                  </>
                )
              )}
            </CardContent>
          </Panel>
        </Box>
      </Stack>

      <Dialog open={editing} onClose={() => !saving && setEditing(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={saveCriteria}>
          <DialogTitle>Edit Academic Eligibility Criteria</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Grades use the GUC scale; lower point values are stronger.
              </Typography>
              <TextField
                select
                label="Minimum grade in a tutoring course"
                value={currentValues?.minimumTutorGrade ?? 'B'}
                onChange={changeCriteria('minimumTutorGrade')}
                disabled={saving}
                required
              >
                {GRADES.map((grade) => (
                  <MenuItem key={grade} value={grade}>
                    {grade}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                type="number"
                label="Minimum completed academic periods"
                value={currentValues?.minimumCompletedPeriods ?? 2}
                onChange={changeCriteria('minimumCompletedPeriods')}
                slotProps={{ htmlInput: { min: 1, max: 20, step: 1 } }}
                disabled={saving}
                required
              />
              <TextField
                type="number"
                label="Maximum concurrent active sessions per tutor"
                value={currentValues?.maxConcurrentActiveSessions ?? 3}
                onChange={changeCriteria('maxConcurrentActiveSessions')}
                slotProps={{ htmlInput: { min: 1, max: 100, step: 1 } }}
                disabled={saving}
                required
              />
              <TextField
                select
                label="Challenging-course grade threshold"
                value={currentValues?.challengingCourseGrade ?? 'C'}
                onChange={changeCriteria('challengingCourseGrade')}
                disabled={saving}
                required
              >
                {GRADES.map((grade) => (
                  <MenuItem key={grade} value={grade}>
                    {grade}
                  </MenuItem>
                ))}
              </TextField>
              {saveError && (
                <Typography role="alert" color="error">
                  {saveError.message}
                </Typography>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving || !currentValues}>
              {saving ? 'Saving…' : 'Save criteria'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </PageLayout>
  );
}
