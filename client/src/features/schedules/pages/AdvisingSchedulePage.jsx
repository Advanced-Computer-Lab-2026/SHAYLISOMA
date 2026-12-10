// REQ-58
import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';

import ScheduleBuilder from '../components/advising/ScheduleBuilder';
import StudentPreferences from '../components/advising/StudentPreferences.jsx';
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
import { formatDateTime, formatShortDateTime } from '../../../utils/format.js';

// One screen: the builder (REQ-60, 62, 63, 70, 71–82). Every change in it is saved the moment it
// is made, so there is no second tab of edits waiting for a save.
export default function AdvisingSchedulePage() {
  const { id } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // REQ-58: an advisor jumps from one builder to the next by searching their assigned students
  const [isPickerOpen, setPickerOpen] = useState(false);

  const [data, setData] = useState(null);
  const [mandatoryCourses, setMandatoryCourses] = useState([]);
  const [allowance, setAllowance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  // REQ-60: the student's bachelor-project eligibility (REQ-59's rule)
  const [bachelorEligibility, setBachelorEligibility] = useState(null);
  // REQ-79 (Person 8): the draft's validation issues, refreshed after every change
  const [validation, setValidation] = useState(null);
  // the draft version those checks were worked out for: a newer draft means they are not in yet
  const [validatedVersion, setValidatedVersion] = useState(undefined);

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
      const [scheduleResponse, optionsResponse, summaryResponse, checks] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
        schedulesApi.advisingSummary(id),
        schedulesApi.advisingValidation(id).catch(() => null),
      ]);
      if (ticket !== latestLoad.current) return;
      const validationResponse = scheduleResponse.data?.schedule ? checks : null;

      loadedFor.current = id;
      setValidation(validationResponse?.data ?? null);
      setValidatedVersion(scheduleResponse.data?.schedule?.version);
      setData(scheduleResponse.data);
      setMandatoryCourses(optionsResponse.data?.mandatoryCourses ?? []);
      setAllowance(optionsResponse.data?.creditHourAllowance ?? null);
      setBachelorEligibility(summaryResponse.data?.bachelorProject ?? null);
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      if (ticket === latestLoad.current) setError(requestError);
    } finally {
      if (ticket === latestLoad.current) setLoading(false);
    }
  }, [id]);

  // After a change in the builder only the draft and its checks can differ. The course list and
  // the allowance stay as loaded, so those slower requests are not repeated
  const refreshDraft = useCallback(async () => {
    const ticket = ++latestLoad.current;
    try {
      const [scheduleResponse, validationResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingValidation(id).catch(() => null),
      ]);
      if (ticket !== latestLoad.current) return null;
      setData(scheduleResponse.data);
      setValidation(validationResponse?.data ?? null);
      setValidatedVersion(scheduleResponse.data?.schedule?.version);
      return scheduleResponse.data;
    } catch (requestError) {
      if (ticket === latestLoad.current) setError(requestError);
    }
    return null;
  }, [id]);

  // The builder shows a change the moment it is clicked and saves it behind the scenes.
  // `patchDraft` puts that expected draft on screen; `applyDraft` swaps in the server's answer to
  // the save (every save answers with the whole draft, so nothing is loaded a second time) and
  // fetches the checks without holding the page up.
  const currentId = useRef(id);
  useEffect(() => {
    currentId.current = id;
  }, [id]);
  const latestCheck = useRef(0);
  const patchDraft = useCallback((next) => setData(next), []);
  const applyDraft = useCallback(
    (fresh) => {
      // an answer that arrives after the advisor moved to another student is dropped
      if (currentId.current !== id || !fresh?.schedule) return;
      setData(fresh);
      const ticket = ++latestCheck.current;
      schedulesApi
        .advisingValidation(id)
        .then((response) => {
          if (ticket !== latestCheck.current || currentId.current !== id) return;
          setValidation(response.data ?? null);
          setValidatedVersion(fresh.schedule.version);
        })
        .catch(() => {});
    },
    [id],
  );

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void loadPage();
    }, 0);

    return () => {
      clearTimeout(timeoutId);
      latestLoad.current += 1; // leaving this student: drop any answer still on its way
    };
  }, [loadPage]);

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

  // REQ-74: every builder change is already saved. "Save draft" saves the draft as it stands
  // again (so the saved time moves on) and confirms it can be continued later. The server keeps
  // every course already in the draft, including other courses still waiting for groups.
  async function handleSave() {
    setSaving(true);
    try {
      const items = (schedule?.items ?? []).filter((item) => item.course);
      const mandatoryIds = new Set(mandatoryCourses.map((entry) => String(entry.course?._id)));
      await schedulesApi.saveAdvising(id, {
        slotIds: items.flatMap((item) => (item.slots ?? []).map((slot) => String(slot._id))),
        courseIds: items
          .map((item) => String(item.course._id))
          .filter((courseId) => mandatoryIds.has(courseId)),
        bachelorProject: schedule?.bachelorProject?.season
          ? { season: schedule.bachelorProject.season }
          : null,
        version: schedule?.version,
      });
      await loadPage();
      toast.success('Draft saved. You can continue editing it later');
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      toast.error(requestError?.message ?? 'Failed to save the advising schedule');
      await loadPage();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateDraft() {
    setCreating(true);
    try {
      // the answer is the new draft itself: the page is not loaded a second time
      const response = await schedulesApi.createAdvisingDraft(id);
      toast.success('Draft schedule created');
      if (response.data?.schedule) applyDraft(response.data);
      else await loadPage();
    } catch (requestError) {
      toast.error(requestError?.message ?? 'Failed to create the draft schedule');
    } finally {
      setCreating(false);
    }
  }

  // Arriving from "Build a schedule" (?start=1): the draft is created straight away, so the
  // advisor lands in the builder and not on a page that asks for one more click
  const wantsStart = searchParams.get('start') === '1';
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
    { label: listLabel, to: listPath },
    { label: student?.fullName ?? 'Student', to: `${listPath}/${id}` },
    { label: 'Advising schedule' },
  ];

  // REQ-74: always say that the draft is saved and when; Save draft is secondary (outlined)
  // because "Send to …" in the builder is the page's main action
  const saveActions = hasDraft && !readOnly && (
    <>
      {schedule?.updatedAt && (
        <StatusChip
          status="COMPLETED"
          label={`All changes saved · ${formatShortDateTime(schedule.updatedAt)}`}
          size="small"
        />
      )}
      <Button
        variant="outlined"
        onClick={handleSave}
        disabled={saving}
        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
      >
        Save draft
      </Button>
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
    return (
      <PageLayout title="Advising schedule" breadcrumbs={breadcrumbs}>
        <Card>
          <ErrorState
            title="We couldn't load the advising schedule"
            error={error}
            onRetry={loadPage}
          />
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
          {user?.role === ROLES.ADVISOR && isInAdvisingSystem(user) && (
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
        {hasDraft ? (
          <ScheduleBuilder
            key={id}
            studentId={id}
            data={data}
            mandatoryCourses={mandatoryCourses}
            validation={validation}
            validationFresh={validatedVersion === data?.schedule?.version}
            hourLimit={hourLimit}
            readOnly={readOnly}
            onChanged={refreshDraft}
            onLocal={patchDraft}
            onSynced={applyDraft}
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
                    disabled={creating}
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
      {isPickerOpen && (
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
