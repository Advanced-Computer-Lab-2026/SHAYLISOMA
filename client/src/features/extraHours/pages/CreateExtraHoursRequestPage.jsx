import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { Facts, NameCode, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { liquid, radius } from '../../../theme/tokens';
import { schedulesApi } from '../../schedules/api';
import { transcriptApi } from '../../transcript/api';
import ExtraHoursRequestForm from '../components/ExtraHoursRequestForm';
import { extraHoursApi } from '../api';
import { extraHoursLimit, isOnProbation } from '../requestForm';

const STUDENT_ID = /^\d{2}-\d{4,5}$/;

// REQ-83
export default function CreateExtraHoursRequestPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const linked = (searchParams.get('studentId') ?? '').trim();
  const [studentId, setStudentId] = useState(linked);
  const [lookup, setLookup] = useState(STUDENT_ID.test(linked) ? linked : '');
  const [editing, setEditing] = useState(!STUDENT_ID.test(linked));
  const [fieldError, setFieldError] = useState('');
  const [saving, setSaving] = useState(false);
  const [graduation, setGraduation] = useState('');
  const toast = useToast();

  const { data, loading, error, reload } = useFetch(async () => {
    if (!lookup) return { data: null };
    try {
      const { data: options } = await extraHoursApi.options(lookup);
      const [draft, transcript] = await Promise.all([
        schedulesApi.advising(options.student._id),
        transcriptApi.getById(options.student._id),
      ]);
      if (
        draft.data.schedule?.version !== options.scheduleVersion ||
        draft.data.term?._id !== options.term._id
      ) {
        throw new Error('The saved draft changed during lookup. Find the student again.');
      }
      return {
        data: {
          options,
          draft: draft.data.schedule,
          profile: transcript.data.student.studentProfile,
        },
      };
    } catch (error) {
      toast.error(error);
      throw error;
    }
  }, [lookup]);

  function findStudent(event) {
    event.preventDefault();
    if (!showSearch || searching) return;
    const id = studentId.trim();
    if (!STUDENT_ID.test(id)) {
      setFieldError('Use a GUC student ID such as 64-12345');
      return;
    }
    setFieldError('');
    if (result && lookup !== id) setGraduation('');
    setEditing(false);
    if (lookup === id) reload();
    setLookup(id);
  }

  function reset() {
    setStudentId('');
    setLookup('');
    setEditing(true);
    setFieldError('');
    setGraduation('');
    if (searchParams.has('studentId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('studentId');
      setSearchParams(next, { replace: true });
    }
  }

  const result =
    lookup && !loading && !error && data?.options.student.studentId === lookup ? data : null;
  const probation = result && isOnProbation(result.profile);
  const allowance = result?.options.standardAllowance;
  const hasAllowance = Number.isFinite(allowance);
  const eligible = Boolean(result && !probation && extraHoursLimit(allowance, true));
  const searching = Boolean(lookup && (loading || (!result && !error && !editing)));
  const showSearch = editing || !result;

  return (
    <PageLayout
      title="Request extra hours"
      subtitle="Submit an additional credit-hour request for an advising student."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Request extra hours' }]}
      actions={
        <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
          Past requests
        </Button>
      }
    >
      <Panel
        component="form"
        aria-label="Extra-hours request form"
        onSubmit={findStudent}
        noValidate
      >
        <Box component="section" aria-label="Student information">
          <PanelTitle color="ink">Student information</PanelTitle>
          {showSearch ? (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap' }}>
              <TextField
                label="Student ID"
                placeholder="64-12345"
                value={studentId}
                error={Boolean(fieldError)}
                helperText={fieldError}
                onChange={(event) => {
                  setStudentId(event.target.value);
                  setFieldError('');
                }}
                sx={{ flex: { xs: '1 1 100%', sm: '1 1 124px' }, maxWidth: { sm: 320 } }}
              />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: { sm: 3 } }}>
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<SearchRounded />}
                  loading={searching}
                >
                  Find student
                </Button>
                {result && (
                  <Button
                    type="button"
                    onClick={() => {
                      setStudentId(lookup);
                      setFieldError('');
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <NameCode
                  name={result.options.student.fullName}
                  code={result.options.student.studentId}
                />
                <Button
                  type="button"
                  variant="outlined"
                  onClick={() => setEditing(true)}
                  disabled={saving}
                >
                  Change student
                </Button>
              </Box>
              <Facts
                columns={3}
                sx={{
                  gap: 1,
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
                  '& > *': {
                    ...liquid.tile,
                    borderRadius: `${radius.tile}px`,
                    px: 1.5,
                    py: 1,
                  },
                }}
                items={[
                  {
                    label: 'Standard allowance',
                    value: hasAllowance ? `${allowance} credit hours` : 'Unavailable',
                  },
                  { label: 'Academic standing', value: labelFor(result.profile.academicStanding) },
                  {
                    label: 'Extra-hours eligibility',
                    value: eligible ? (
                      <StatusChip status="ACTIVE" label="Eligible" size="small" />
                    ) : (
                      <StatusChip status="PROBATION" label="Ineligible" size="small" />
                    ),
                  },
                ]}
              />
              {probation && (
                <Alert severity="warning">
                  Students on probation cannot receive extra credit hours.
                </Alert>
              )}
              {!probation && !eligible && (
                <Alert severity="warning">
                  {hasAllowance
                    ? 'The standard allowance already reaches the total credit-hour limit.'
                    : 'There is no advising credit-hour allowance for this semester.'}
                </Alert>
              )}
            </Box>
          )}
          {searching && <LoadingState variant="details" rows={2} />}
          {lookup && error && !loading && (
            <ErrorState error={error} onRetry={reload} sx={{ py: 2 }} />
          )}
        </Box>
        <ExtraHoursRequestForm
          key={result ? `${lookup}-${result.options.scheduleVersion}` : 'lookup'}
          options={eligible && !editing ? result.options : null}
          draft={result?.draft}
          graduation={graduation}
          onGraduationChange={setGraduation}
          graduationPlaceholder={
            result && !editing
              ? 'A graduation declaration is only needed for students eligible for extra hours.'
              : 'After finding the student, confirm whether they are graduating within one year.'
          }
          coursePlaceholder={
            result && !editing
              ? 'Extra hours are unavailable for this student.'
              : 'Find an eligible student to see their available courses.'
          }
          onReset={reset}
          onSavingChange={setSaving}
        />
      </Panel>
    </PageLayout>
  );
}
