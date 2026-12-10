import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { formatDate, formatDateTime } from '../../../utils/format';
import { graduationApi } from '../api';
import { termName } from '../planLabels';

const base = '/my-graduation-plans';
const secondary = { color: 'text.secondary' };
const divider = { borderTop: 1, borderColor: 'divider' };
const seasons = ['WINTER', 'SPRING', 'SUMMER'];

// REQ-114: list and detail use the existing student-scoped accepted-plan endpoints.
export default function MyGraduationPlansPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const plans = useFetch(() => (id ? { data: [] } : graduationApi.list({ page })), [id, page]);
  const selectedId = id ?? params.get('plan') ?? plans.data?.[0]?._id;
  const details = useFetch(
    () => (selectedId ? graduationApi.get(selectedId) : { data: null }),
    [selectedId],
  );
  const plan =
    details.data?._id === selectedId && details.data?.status === 'ACCEPTED' ? details.data : null;
  const approvedReviews = plan?.reviews?.filter((review) => review.decision === 'APPROVED') ?? [];
  const breadcrumbs = id
    ? [{ label: 'My graduation plans', to: base }, { label: 'Accepted plan' }]
    : [{ label: 'Home', to: '/' }, { label: 'My graduation plans' }];
  const error = (!id && plans.error) || details.error;
  const loading =
    (!id && plans.loading) ||
    (selectedId && (details.loading || (details.data && details.data._id !== selectedId)));
  const options = plans.data ?? [];

  function selectPage(value) {
    const next = new URLSearchParams();
    if (value > 1) next.set('page', value);
    setParams(next);
  }

  return (
    <PageLayout
      title="My graduation plan"
      subtitle="View your accepted graduation plan and remaining courses."
      breadcrumbs={breadcrumbs}
      showSearch={false}
      actions={
        plan &&
        approvedReviews.length > 0 && (
          <StudentHistoryButton key={plan._id} plan={plan} reviews={approvedReviews} />
        )
      }
    >
      {!id &&
        !plans.loading &&
        !plans.error &&
        (options.length > 1 || plans.meta?.total > plans.meta?.limit) && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', mb: 2 }}>
            <TextField
              select
              size="small"
              label="Accepted plan"
              value={options.some((option) => option._id === selectedId) ? selectedId : ''}
              onChange={(event) => {
                const next = new URLSearchParams(params);
                next.set('plan', event.target.value);
                setParams(next);
              }}
              sx={{ width: '100%', maxWidth: 340 }}
            >
              {options.map((option) => (
                <MenuItem key={option._id} value={option._id}>
                  {option.advisor?.fullName ?? 'Advisor'} · {formatDate(option.submittedAt)} · v
                  {option.version}
                </MenuItem>
              ))}
            </TextField>
            {plans.meta.total > plans.meta.limit && (
              <Pagination
                aria-label="Accepted plan pages"
                page={page}
                count={Math.ceil(plans.meta.total / plans.meta.limit)}
                onChange={(_, value) => selectPage(value)}
              />
            )}
          </Box>
        )}
      {error ? (
        <ErrorState error={error} onRetry={plans.error ? plans.reload : details.reload} />
      ) : loading ? (
        <LoadingState variant="details" />
      ) : plan ? (
        <StudentAcceptedPlan plan={plan} acceptance={approvedReviews.at(-1)} />
      ) : (
        <Panel>
          <EmptyState
            title="No accepted graduation plan"
            description="Your plan will appear here after the Coordinator accepts it."
          />
        </Panel>
      )}
    </PageLayout>
  );
}

function StudentAcceptedPlan({ plan, acceptance }) {
  const courses = new Map(plan.courseDetails.map((course) => [course._id, course]));
  const byId = new Map(plan.termDetails.map((term) => [term._id, term]));
  const terms = orderedTerms(plan, byId);
  const lastTerm = [...terms]
    .reverse()
    .find((term) => plan.items.some((item) => item.term === term._id));
  const estimatedTerm =
    lastTerm?.season &&
    plan.items.every((item) => {
      const term = byId.get(item.term);
      return term?.season && Number.isFinite(Date.parse(term.startDate));
    })
      ? termName(lastTerm)
      : undefined;
  const plannedCredits = plannedCreditsOf(plan.items, courses);
  const linkedExit = plan.exitExamDetails?.find((request) => request._id === plan.exitExamRequest);

  return (
    <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
      <Panel aria-labelledby="student-plan-summary">
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
            mb: 1.5,
          }}
        >
          <Typography id="student-plan-summary" component="h2" variant="h5">
            Plan summary
          </Typography>
          <StatusChip status="ACCEPTED" size="small" />
        </Box>
        <Facts
          items={[
            { label: 'Expected graduation term', value: estimatedTerm ?? 'Unavailable' },
            { label: 'Remaining courses planned', value: plan.items.length },
            { label: 'Total planned credit hours', value: plannedCredits ?? 'Unavailable' },
            { label: 'Advisor', value: plan.advisorDetails?.fullName ?? 'Unavailable' },
            {
              label: 'Accepted',
              value: acceptance?.decidedAt
                ? formatDateTime(acceptance.decidedAt)
                : 'Date unavailable',
            },
            { label: 'Plan version', value: plan.version },
          ]}
        />
        {estimatedTerm && (
          <Typography variant="body2" sx={{ ...secondary, mt: 1.5 }}>
            The expected term is a planning estimate based on the final term with assigned courses.
          </Typography>
        )}
      </Panel>
      <Panel aria-labelledby="student-term-plan">
        <Typography id="student-term-plan" component="h2" variant="h5" sx={{ mb: 1 }}>
          Academic term plan
        </Typography>
        <StudentTermRows terms={terms} plannedItems={plan.items} courses={courses} />
      </Panel>
      <Panel aria-labelledby="student-plan-decision">
        <Typography id="student-plan-decision" component="h2" variant="h5" sx={{ mb: 1 }}>
          Coordinator decision
        </Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {acceptance?.responseNote || 'No response note is available.'}
        </Typography>
        {linkedExit?.status === 'APPROVED' && (
          <Typography variant="body2" sx={{ ...secondary, mt: 1 }}>
            This plan includes an approved exit-exam exception
            {linkedExit.course?.code ? ' for ' + linkedExit.course.code : ''}.
          </Typography>
        )}
      </Panel>
    </Box>
  );
}

function orderedTerms({ terms, items }, byId) {
  const termIds = terms.length ? terms : [...new Set(items.map((item) => item.term))];
  return termIds
    .map((id) => byId.get(id) ?? { _id: id })
    .sort((a, b) => (Date.parse(a.startDate) || Infinity) - (Date.parse(b.startDate) || Infinity));
}

function plannedCreditsOf(items, courses) {
  return items.every((item) => Number.isFinite(courses.get(item.course)?.creditHours))
    ? items.reduce((sum, item) => sum + courses.get(item.course).creditHours, 0)
    : undefined;
}

function StudentTermRows({ terms, plannedItems, courses, heading = 'h3' }) {
  const missingSeasons = seasons.filter((season) => !terms.some((term) => term.season === season));
  return (
    <>
      {[...terms, ...missingSeasons.map((season) => ({ season }))].map((term) => {
        const items = plannedItems.filter((item) => item.term === term._id);
        const hours = plannedCreditsOf(items, courses);
        const title = term.academicYear
          ? termName(term)
          : term.season
            ? term.season.toLowerCase()
            : 'Term details unavailable';
        return (
          <Box component="section" key={term._id ?? term.season} sx={{ ...divider, py: 1.25 }}>
            <Box
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
            >
              <Typography component={heading} variant="h6" sx={{ textTransform: 'capitalize' }}>
                {title}
              </Typography>
              {term._id && (
                <Typography variant="body2" sx={secondary}>
                  {items.length} {items.length === 1 ? 'course' : 'courses'} ·{' '}
                  {hours === undefined ? 'Credit hours unavailable' : hours + ' credit hours'}
                </Typography>
              )}
            </Box>
            {items.length ? (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, mt: 0.5 }}>
                {items.map((item) => {
                  const course = courses.get(item.course);
                  return (
                    <Box
                      component="li"
                      key={item.course}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: 1,
                        py: 0.75,
                        overflowWrap: 'anywhere',
                        '& + &': divider,
                      }}
                    >
                      <NameCode
                        name={course?.name ?? 'Course details unavailable'}
                        code={course?.code}
                      />
                      <Typography variant="body2" sx={{ ...secondary, flexShrink: 0 }}>
                        {Number.isFinite(course?.creditHours)
                          ? course.creditHours + ' credits'
                          : '—'}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <Typography variant="body2" sx={secondary}>
                {term._id ? 'No planned courses' : 'Planning term unavailable'}
              </Typography>
            )}
          </Box>
        );
      })}
    </>
  );
}

// REQ-114: callers pass only approved reviews from the student's accepted plan.
function StudentHistoryButton({ plan, reviews }) {
  const [open, setOpen] = useState(false);
  const courses = new Map(plan.courseDetails.map((course) => [course._id, course]));
  const terms = new Map(plan.termDetails.map((term) => [term._id, term]));
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Earlier versions {reviews.length}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="md"
        fullWidth
        scroll="paper"
        aria-labelledby="student-history-title"
      >
        <DialogTitle id="student-history-title">Submission and decision history</DialogTitle>
        <DialogContent dividers>
          {[...reviews].reverse().map((review) => {
            const exit = plan.exitExamDetails?.find(
              (entry) => entry._id === review.exitExamRequest,
            );
            return (
              <Box
                component="section"
                key={review.submissionVersion}
                sx={{
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  '& + &': { ...divider, mt: 2, pt: 2 },
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Typography component="h3" variant="h6">
                    Submission version {review.submissionVersion}
                  </Typography>
                  <StatusChip status={review.decision} size="small" />
                </Box>
                <Typography variant="body2" sx={secondary}>
                  Submitted {formatDateTime(review.submittedAt)}
                  {review.decidedAt && ' · Approved ' + formatDateTime(review.decidedAt)}
                </Typography>
                {review.responseNote && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Coordinator response
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {review.responseNote}
                    </Typography>
                  </Box>
                )}
                <Box sx={{ mt: 1.5 }}>
                  <StudentTermRows
                    terms={orderedTerms(review, terms)}
                    plannedItems={review.items}
                    courses={courses}
                    heading="h4"
                  />
                </Box>
                {exit?.status === 'APPROVED' && (
                  <Typography variant="body2" sx={{ ...secondary, whiteSpace: 'pre-wrap' }}>
                    Approved exit exam{exit.course?.code ? ' · ' + exit.course.code : ''}
                    {exit.responseNote ? ' · ' + exit.responseNote : ''}
                  </Typography>
                )}
              </Box>
            );
          })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
