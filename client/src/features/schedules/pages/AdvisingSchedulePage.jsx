// REQ-58
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import EditCalendarRounded from '@mui/icons-material/EditCalendarRounded';
import { useParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';

import ScheduleBuilder from '../components/advising/ScheduleBuilder';
import StudentPreferences from '../components/advising/StudentPreferences.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { ROLES } from '../../../constants/enums.js';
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
      const [scheduleResponse, optionsResponse, summaryResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
        schedulesApi.advisingSummary(id),
      ]);
      if (ticket !== latestLoad.current) return;
      const validationResponse = scheduleResponse.data?.schedule
        ? await schedulesApi.advisingValidation(id)
        : null;
      if (ticket !== latestLoad.current) return;

      loadedFor.current = id;
      setValidation(validationResponse?.data ?? null);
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
      await schedulesApi.createAdvisingDraft(id);
      toast.success('Draft schedule created');
      await loadPage();
    } catch (requestError) {
      toast.error(requestError?.message ?? 'Failed to create the draft schedule');
    } finally {
      setCreating(false);
    }
  }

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
      title={
        hasDraft
          ? `${readOnly ? '' : 'Build '}${student?.fullName?.split(' ')[0] ?? 'the student'}’s schedule`
          : 'Advising schedule'
      }
      subtitle={[
        profile?.studentId,
        labelFor(profile?.major),
        profile?.currentSemester && `semester ${profile.currentSemester}`,
        term && `${labelFor(term.season)} ${term.academicYear}`,
        term?.advisingDeadline && `advising closes ${formatDateTime(term.advisingDeadline)}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      breadcrumbs={breadcrumbs}
      actions={saveActions}
    >
      {hasDraft ? (
        <Stack spacing={2}>
          {processedAt ? (
            <Alert severity="success">
              This schedule was processed on {formatDateTime(processedAt)}. It can no longer be
              edited.
            </Alert>
          ) : (
            lock && <Alert severity="warning">{lock}</Alert>
          )}
          <ScheduleBuilder
            studentId={id}
            data={data}
            mandatoryCourses={mandatoryCourses}
            validation={validation}
            hourLimit={hourLimit}
            readOnly={readOnly}
            onChanged={loadPage}
            bachelorEligibility={bachelorEligibility} // REQ-60
          />
        </Stack>
      ) : (
        // REQ-62: no draft yet, so the page's one job is creating it. The term and deadline are
        // in the subtitle; the preferences sit beside the button and stay in the builder after
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'stretch',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          <Card>
            <EmptyState
              icon={EditCalendarRounded}
              title="No draft schedule yet"
              description={
                lock ??
                `Create an open draft for ${labelFor(term?.season)} ${term?.academicYear ?? ''}. Then add the must-take courses first.`
              }
              action={
                !lock && (
                  <Button
                    variant="contained"
                    onClick={handleCreateDraft}
                    disabled={creating}
                    startIcon={creating ? <CircularProgress size={16} color="inherit" /> : null}
                  >
                    Create draft
                  </Button>
                )
              }
            />
          </Card>
          <Card>
            <CardContent>
              <Typography variant="h6" component="h2">
                Scheduling preferences
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 1.5 }}>
                Optional. They stay in view in the builder while you place the groups.
              </Typography>
              <StudentPreferences preference={preference} />
            </CardContent>
          </Card>
        </Box>
      )}
    </PageLayout>
  );
}
