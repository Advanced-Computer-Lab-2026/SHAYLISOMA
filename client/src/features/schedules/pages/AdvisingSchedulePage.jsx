// REQ-58
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { scheduleCoverageApi, schedulesApi } from '../api.js';

import ScheduleBuilder from '../components/advising/ScheduleBuilder';
import StudentPreferences from '../components/advising/StudentPreferences.jsx';
import ConfirmDialog from '../../../components/common/ConfirmDialog.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { Panel } from '../../../components/layout/surfaces';
import AssignedStudentPicker from '../components/advising/AssignedStudentPicker';
import { schedulingStatusLabel, studentScheduleDetails } from '../scheduleStudent';
import { ROLES } from '../../../constants/enums.js';
import { isInAdvisingSystem } from '../../../constants/navigation';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';

function isTemporaryFailure(error) {
  return error.status === 0 || error.status >= 500;
}

function createEditorApi(coverage) {
  const base = coverage ? scheduleCoverageApi : schedulesApi;
  let eligible;
  let pending;
  return {
    ...base,
    eligibleCourses: (target) => {
      // Delegated dialogs reauthorize on every opening. Concurrent identical reads share a promise.
      if (!coverage && eligible && eligible.expires > Date.now())
        return Promise.resolve(eligible.result);
      pending ??= base
        .eligibleCourses(target)
        .then((result) => {
          if (!coverage) eligible = { result, expires: Date.now() + 30_000 };
          return result;
        })
        .finally(() => {
          pending = null;
        });
      return pending;
    },
    invalidateEligible: () => {
      eligible = null;
    },
  };
}

// One screen: the builder (REQ-60, 62, 63, 70, 71–82). Every change in it is saved the moment it
// is made, so there is no second tab of edits waiting for a save.
export default function AdvisingSchedulePage({ coverage = false }) {
  const { id } = useParams();
  const { user } = useAuth();
  return <ScheduleEditor key={String(user?._id) + ':' + id + ':' + coverage} coverage={coverage} />;
}

function ScheduleEditor({ coverage }) {
  const { id } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  const editorScope = String(user?._id) + ':' + id + ':' + coverage;
  const api = useMemo(() => createEditorApi(coverage), [coverage]);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // REQ-58: an advisor jumps from one builder to the next by searching their assigned students
  const [isPickerOpen, setPickerOpen] = useState(false);

  const [data, setData] = useState(null);
  const [mandatoryCourses, setMandatoryCourses] = useState([]);
  const [allowance, setAllowance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState('saved');
  const [reconnecting, setReconnecting] = useState(false);
  const reconnectingRef = useRef(false);
  const reportConnectivity = useCallback(
    (error) => {
      if (!coverage || !isTemporaryFailure(error)) return false;
      reconnectingRef.current = true;
      setReconnecting(true);
      return true;
    },
    [coverage],
  );
  const controls = useRef(null);
  const dirty = saveStatus !== 'saved';
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  // REQ-60: the student's bachelor-project eligibility (REQ-59's rule)
  const [bachelorEligibility, setBachelorEligibility] = useState(null);
  // REQ-79 (Person 8): the draft's validation issues, refreshed after every change
  const [validation, setValidation] = useState(null);
  // the draft version those checks were worked out for: a newer draft means they are not in yet
  const [validatedVersion, setValidatedVersion] = useState(undefined);
  const [validationRevision, setValidationRevision] = useState(0);

  // Each load gets a ticket; answers for an older load (another student, or a reload that was
  // overtaken) are ignored so one student's data can never show on another's page
  const latestLoad = useRef(0);
  const loadedFor = useRef(null); // the student whose data is on screen

  const loadPage = useCallback(async () => {
    const ticket = ++latestLoad.current;
    // Only the first load of a student shows the skeleton. A refresh after a change keeps the
    // builder on screen and swaps the new data in, so each step feels instant
    if (loadedFor.current !== id) setLoading(true);
    setError(null);
    try {
      // Everything the page needs is asked for at once. The checks are asked for too, before
      // knowing whether there is a draft: without one they are simply not used
      const [scheduleResponse, optionsResponse] = await Promise.all([
        api.advising(id),
        api.editorOptions(id),
      ]);
      if (ticket !== latestLoad.current) return;
      setValidation(null);
      setValidatedVersion(undefined);

      loadedFor.current = id;
      setData(scheduleResponse.data);
      setMandatoryCourses(optionsResponse.data?.mandatoryCourses ?? []);
      setAllowance(optionsResponse.data?.creditHourAllowance ?? null);
      if (!coverage) {
        api
          .advisingSummary(id)
          .then((summary) => {
            if (ticket === latestLoad.current)
              setBachelorEligibility(summary.data?.bachelorProject ?? null);
          })
          .catch(() => {});
      }
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      if (ticket === latestLoad.current) setError(requestError);
    } finally {
      if (ticket === latestLoad.current) setLoading(false);
    }
  }, [api, id, coverage]);

  // After a change in the builder only the draft and its checks can differ. The course list and
  // the allowance stay as loaded, so those slower requests are not repeated
  const refreshDraft = useCallback(async () => {
    const ticket = ++latestLoad.current;
    try {
      const scheduleResponse = await api.advising(id);
      if (ticket !== latestLoad.current) return null;
      setData(scheduleResponse.data);
      setValidatedVersion(undefined);
      setValidationRevision((current) => current + 1);
      return scheduleResponse.data;
    } catch (requestError) {
      if (ticket === latestLoad.current) {
        if (reportConnectivity(requestError)) return null;
        setError(requestError);
        if (coverage && [401, 403, 404].includes(requestError.status)) {
          setData(null);
          setSaveStatus('saved');
        }
      }
    }
    return null;
  }, [api, coverage, id, reportConnectivity]);

  const latestCheck = useRef(0);
  const patchDraft = useCallback((next) => setData(next), []);
  const savedVersion = data?.schedule?.version;
  useEffect(() => {
    const ticket = ++latestCheck.current;
    if (reconnecting || saveStatus !== 'saved' || savedVersion === undefined) return;
    const timer = setTimeout(async () => {
      try {
        const response = await api.advisingValidation(id);
        if (ticket !== latestCheck.current) return;
        setValidation(response.data);
        setValidatedVersion(response.data?.version);
      } catch (failure) {
        if (ticket === latestCheck.current && reportConnectivity(failure)) return;
        if (
          ticket === latestCheck.current &&
          coverage &&
          [401, 403, 404].includes(failure.status)
        ) {
          setError(failure);
          setData(null);
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      latestCheck.current += 1;
    };
  }, [
    api,
    id,
    coverage,
    reportConnectivity,
    reconnecting,
    savedVersion,
    saveStatus,
    validationRevision,
  ]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void loadPage();
    }, 0);

    return () => {
      clearTimeout(timeoutId);
      latestLoad.current += 1; // leaving this student: drop any answer still on its way
    };
  }, [loadPage]);

  const hasData = Boolean(data);
  useEffect(() => {
    if (!coverage || !hasData || error) return;
    let current = true;
    let checking = false;
    async function recheckCoverage() {
      if (document.hidden || checking) return;
      checking = true;
      try {
        await api.checkCoverage(id);
        if (current && reconnectingRef.current) {
          reconnectingRef.current = false;
          setReconnecting(false);
          setValidationRevision((revision) => revision + 1);
        }
      } catch (failure) {
        if (current && reportConnectivity(failure)) return;
        if (current && [401, 403, 404].includes(failure.status)) {
          setError(failure);
          setData(null);
          setSaveStatus('saved');
        }
      } finally {
        checking = false;
      }
    }
    const interval = setInterval(recheckCoverage, reconnecting ? 2_000 : 20_000);
    window.addEventListener('online', recheckCoverage);
    document.addEventListener('visibilitychange', recheckCoverage);
    return () => {
      current = false;
      clearInterval(interval);
      window.removeEventListener('online', recheckCoverage);
      document.removeEventListener('visibilitychange', recheckCoverage);
    };
  }, [api, coverage, id, hasData, error, reconnecting, reportConnectivity]);

  const preference = data?.preference ?? null;
  const student = data?.student;
  const profile = student?.studentProfile;
  const term = data?.term;
  const schedule = data?.schedule ?? null;
  const processedAt = schedule?.processedAt;
  // The server says why the draft can't be edited right now (processed, in review, or past the
  // advising deadline): shown read-only with that reason, without Save
  const lock = data?.lock ?? null;
  const readOnly = Boolean(processedAt) || Boolean(lock);
  // REQ-62: nothing is built until a staff member opens a draft for this term
  const hasDraft = Boolean(schedule);

  // REQ-73: the limit is the allowance plus any active extra hours
  const extraHours = data?.creditHours?.extra ?? 0;
  const hourLimit = allowance === null ? null : allowance + extraHours;

  async function handleCreateDraft() {
    setCreating(true);
    try {
      // the answer is the new draft itself: the page is not loaded a second time
      const response = await api.createAdvisingDraft(id);
      toast.success('Draft schedule created');
      if (response.data?.schedule) patchDraft(response.data);
      else await loadPage();
    } catch (requestError) {
      toast.error(requestError?.message ?? 'Failed to create the draft schedule');
    } finally {
      setCreating(false);
    }
  }

  // Arriving from "Build a schedule" (?start=1): the draft is created straight away, so the
  // advisor lands in the builder and not on a page that asks for one more click
  const wantsStart = !coverage && searchParams.get('start') === '1';
  useEffect(() => {
    if (!wantsStart || loading || error) return undefined;
    setSearchParams({}, { replace: true });
    if (data?.schedule || data?.lock) return undefined;
    const timeoutId = setTimeout(() => void handleCreateDraft(), 0);
    return () => clearTimeout(timeoutId);
    // runs once per arrival: the parameter is removed above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsStart, loading, error]);

  // Back to the student: Advisors come from the advising list, Coordinators from the directory
  const [listLabel, listPath] =
    user?.role === ROLES.ADVISOR
      ? ['Advising students', '/advising-students']
      : ['Students', '/students'];
  const breadcrumbs = [
    { label: 'Home', to: '/' },
    ...(coverage
      ? [{ label: 'Delegated Work', to: '/delegated-work' }]
      : [
          { label: listLabel, to: listPath },
          { label: student?.fullName ?? 'Student', to: `${listPath}/${id}` },
        ]),
    { label: 'Advising schedule' },
  ];

  // REQ-74: always say that the draft is saved and when; Save draft is secondary (outlined)
  // because "Send to …" in the builder is the page's main action
  const saveLabels = {
    saved: 'All changes saved',
    unsaved: 'Unsaved changes',
    saving: 'Saving',
    failed: 'Save failed',
    conflict: 'External version conflict',
  };
  const saveActions = hasDraft && !readOnly && (
    <>
      <StatusChip
        status={
          saveStatus === 'saved'
            ? 'COMPLETED'
            : saveStatus === 'failed' || saveStatus === 'conflict'
              ? 'REJECTED'
              : 'PENDING'
        }
        label={saveLabels[saveStatus]}
        size="small"
      />
      <Button
        variant="outlined"
        onClick={() => controls.current?.()}
        disabled={reconnecting || saveStatus === 'saving' || saveStatus === 'saved'}
        startIcon={saveStatus === 'saving' ? <CircularProgress size={16} color="inherit" /> : null}
      >
        {saveStatus === 'conflict'
          ? 'Reload draft'
          : saveStatus === 'failed'
            ? 'Retry save'
            : 'Save draft'}
      </Button>
      {saveStatus === 'failed' && (
        <Button disabled={reconnecting} onClick={() => controls.current?.(true)}>
          Discard failed edits
        </Button>
      )}
    </>
  );

  if (loading) {
    return (
      <PageLayout title="Advising schedule" breadcrumbs={breadcrumbs}>
        <LoadingState variant="cards" count={3} />
      </PageLayout>
    );
  }

  if (error) {
    const unavailable = coverage && [401, 403, 404].includes(error.status);
    return (
      <PageLayout title="Advising schedule" breadcrumbs={breadcrumbs}>
        <Card>
          <ErrorState
            title={
              unavailable
                ? 'Temporary coverage is unavailable'
                : "We couldn't load the advising schedule"
            }
            error={error}
            onRetry={unavailable ? undefined : loadPage}
          />
          {unavailable && (
            <Button onClick={() => navigate('/delegated-work')}>Back to Delegated Work</Button>
          )}
        </Card>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Advising schedule"
      subtitle={[
        term && `${labelFor(term.season)} ${term.academicYear}`,
        term?.advisingDeadline && `advising closes ${formatDateTime(term.advisingDeadline)}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      breadcrumbs={breadcrumbs}
      // the header already carries the student picker and the save state; search stays on Ctrl K
      showSearch={false}
      actions={
        <>
          {!coverage && user?.role === ROLES.ADVISOR && isInAdvisingSystem(user) && (
            <Button variant="outlined" onClick={() => setPickerOpen(true)}>
              Switch student
            </Button>
          )}
          {saveActions}
          {hasDraft && (
            <Button component="a" href="#draft-survivability" sx={{ display: { lg: 'none' } }}>
              View survivability
            </Button>
          )}
        </>
      }
    >
      <Stack spacing={2}>
        {/* whose schedule this is, and where it stands */}
        <Panel
          sx={{
            p: 2,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography component="h2" variant="h5">
              {student?.fullName ?? 'Student'}
            </Typography>
            {student && (
              <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                {studentScheduleDetails(student)}
              </Typography>
            )}
          </Box>
          {profile?.workflowStatus && (
            <StatusChip
              status={profile.workflowStatus}
              label={schedulingStatusLabel(profile.workflowStatus)}
            />
          )}
        </Panel>
        {processedAt ? (
          <Alert severity="success">
            This schedule was processed on {formatDateTime(processedAt)}. It can no longer be
            edited.
          </Alert>
        ) : (
          lock && <Alert severity="warning">{lock}</Alert>
        )}
        {reconnecting && (
          <Alert severity="warning">
            Reconnecting. Schedule edits will resume once access is verified.
          </Alert>
        )}
        <ConfirmDialog
          open={blocker.state === 'blocked'}
          title="Leave with unsaved schedule changes?"
          message="Wait for the save or retry it to keep your latest edits."
          confirmLabel="Leave"
          onClose={() => blocker.reset?.()}
          onConfirm={() => blocker.proceed?.()}
        />
        {hasDraft ? (
          <ScheduleBuilder
            key={editorScope}
            studentId={id}
            api={api}
            coverage={coverage}
            onCoverageSent={() => setTimeout(() => navigate('/delegated-work'), 0)}
            data={data}
            mandatoryCourses={mandatoryCourses}
            validation={validation}
            validationFresh={validatedVersion === data?.schedule?.version}
            hourLimit={hourLimit}
            readOnly={readOnly || reconnecting}
            reconnectingRef={reconnectingRef}
            reconnecting={reconnecting}
            onConnectionFailure={reportConnectivity}
            onChanged={refreshDraft}
            onLocal={patchDraft}
            onSynced={patchDraft}
            onSaveStatus={setSaveStatus}
            saveControlRef={controls}
            bachelorEligibility={bachelorEligibility} // REQ-60
          />
        ) : (
          // REQ-62: no draft yet, so the page's one job is creating it
          <>
            <Panel sx={{ p: 2.5 }}>
              <Typography component="h2" variant="h5">
                No draft schedule yet
              </Typography>
              {!lock && (
                <>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 1.5 }}>
                    Create a draft to review required courses and choose groups.
                  </Typography>
                  <Button
                    variant="contained"
                    onClick={handleCreateDraft}
                    disabled={creating || reconnecting}
                    startIcon={creating ? <CircularProgress size={16} color="inherit" /> : null}
                  >
                    Create draft
                  </Button>
                </>
              )}
            </Panel>
            <Panel sx={{ p: 2 }}>
              <Typography component="h2" variant="h6" sx={{ mb: 0.75 }}>
                Scheduling preferences
              </Typography>
              {preference ? (
                <StudentPreferences preference={preference} />
              ) : (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  No preferences submitted.
                </Typography>
              )}
            </Panel>
          </>
        )}
      </Stack>
      {!coverage && isPickerOpen && (
        <AssignedStudentPicker
          advisorId={user._id}
          title="Switch student"
          currentId={id}
          onClose={() => setPickerOpen(false)}
          onSelect={(next) => {
            setPickerOpen(false);
            // ?start=1 opens the next student's draft straight away, as before
            if (next._id !== id) navigate(`/advising-schedules/${next._id}?start=1`);
          }}
        />
      )}
    </PageLayout>
  );
}
