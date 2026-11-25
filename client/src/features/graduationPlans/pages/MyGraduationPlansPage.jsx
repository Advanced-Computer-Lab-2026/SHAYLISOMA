import { Link, useNavigate, useSearchParams } from 'react-router';
import { Box, Button, Typography } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Chip, InkPanel, InkRow, Panel, PillTabs } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, palette } from '../../../theme/tokens';
import { formatDate } from '../../../utils/format';
import { graduationApi } from '../api';
import { EarlierVersionsButton, PlanCourse, TermColumn } from '../components/PlanReview';
import StudentExitExamTable from '../components/StudentExitExamTable';
import { termName } from '../planLabels';

const muted = 'rgba(255,255,255,.7)';

const hoursOf = (items, courseDetails) =>
  items.reduce(
    (sum, item) => sum + (courseDetails.find((c) => c._id === item.course)?.creditHours ?? 0),
    0,
  );

// The term running today, if the plan has one
function currentTermId(termDetails) {
  const now = Date.now();
  return termDetails.find(
    (term) =>
      term.startDate &&
      term.endDate &&
      new Date(term.startDate) <= now &&
      now <= new Date(term.endDate),
  )?._id;
}

// REQ-114: no Advisor options, private drafts or mutation controls are loaded here.
// One screen (docs/approved-designs/MyGraduation): when you graduate (black) beside your
// exit-exam requests, then the remaining courses term by term. The plan shown is kept as ?plan=.
export default function MyGraduationPlansPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const plans = useFetch(() => graduationApi.list({ page: 1 }), []);
  const exits = useFetch(() => graduationApi.exits(1), []);
  const planId = searchParams.get('plan') ?? plans.data?.[0]?._id ?? null;
  const details = useFetch(() => (planId ? graduationApi.get(planId) : { data: null }), [planId]);
  const plan = details.data;

  const termIds = plan
    ? plan.terms.length
      ? plan.terms
      : [...new Set(plan.items.map((item) => item.term))]
    : [];
  const lastUsed = plan
    ? [...termIds].reverse().find((id) => plan.items.some((item) => item.term === id))
    : null;
  const graduationTerm = plan?.termDetails.find((term) => term._id === lastUsed);
  const nowId = plan ? currentTermId(plan.termDetails) : null;
  const accepted = plan?.reviews?.at(-1);
  const exit = plan?.exitExamDetails.find((entry) => entry._id === plan.exitExamRequest);

  return (
    <PageLayout
      title="My graduation plan"
      subtitle="Plans appear here after Coordinator acceptance."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My graduation plans' }]}
      showSearch={false}
      actions={
        <>
          <PillTabs
            label="Graduation views"
            value="plan"
            onChange={(value) => value === 'exits' && navigate('/my-exit-exams')}
            items={[
              { value: 'plan', label: 'Plan' },
              { value: 'exits', label: 'Exit-exam requests', count: exits.meta?.total },
            ]}
          />
          {plan && <EarlierVersionsButton plan={plan} />}
        </>
      }
    >
      {plans.loading ? (
        <LoadingState variant="details" />
      ) : plans.error ? (
        <ErrorState error={plans.error} onRetry={plans.reload} />
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              mb: 2,
              gridTemplateColumns: { xs: '1fr', lg: '340px minmax(0, 1fr)' },
            }}
          >
            <InkPanel aria-label="Plan summary">
              <Typography sx={{ fontSize: 12.5, color: muted }}>You graduate after</Typography>
              <Typography
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 30,
                  letterSpacing: '-0.04em',
                  lineHeight: 1.2,
                }}
              >
                {details.loading
                  ? '…'
                  : graduationTerm
                    ? termName(graduationTerm)
                    : 'No accepted plan yet'}
              </Typography>
              <Typography sx={{ fontSize: 13, color: muted, mb: 1.25 }}>
                {plan
                  ? `${termIds.length} ${termIds.length === 1 ? 'term' : 'terms'} · ${plan.items.length} courses · ${hoursOf(plan.items, plan.courseDetails)} credit hours left`
                  : 'Your graduation plan becomes visible after the Coordinator accepts it.'}
              </Typography>
              {plan && (
                <>
                  <InkRow
                    label="Plan"
                    value={
                      <StatusChip
                        size="small"
                        status={plan.status}
                        label={`${labelFor(plan.status)} · version ${plan.version}`}
                      />
                    }
                  />
                  <InkRow label="Advisor" value={plan.advisorDetails?.fullName ?? 'Unavailable'} />
                  {accepted?.decidedAt && (
                    <InkRow label="Accepted" value={formatDate(accepted.decidedAt)} />
                  )}
                  {exit && (
                    <InkRow
                      label="Exit exam"
                      value={`${exit.course?.code} · ${labelFor(exit.status)}`}
                      tone="gold"
                    />
                  )}
                </>
              )}
            </InkPanel>

            <Panel flush aria-label="Exit-exam requests">
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  px: '22px',
                  pt: 2,
                  pb: 0.5,
                }}
              >
                <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                  Exit-exam requests
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                  For failed courses you can’t repeat before graduating
                </Typography>
              </Box>
              <StudentExitExamTable
                rows={exits.data ?? []}
                loading={exits.loading}
                error={exits.error}
                onRetry={exits.reload}
                pageSize={3}
                onRowClick={(row) => navigate(`/my-exit-exams/${row._id}`)}
              />
            </Panel>
          </Box>

          <Panel
            className="page-fill"
            aria-label="Remaining courses"
            sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
                mb: 1.25,
              }}
            >
              <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, flex: 1 }}>
                Remaining courses, term by term
              </Typography>
              {/* More than one accepted plan: pick which one to read */}
              {plans.data?.length > 1 &&
                plans.data.map((entry, index) => (
                  <Chip
                    key={entry._id}
                    active={entry._id === planId}
                    onClick={() =>
                      setSearchParams((params) => {
                        const next = new URLSearchParams(params);
                        next.set('plan', entry._id);
                        return next;
                      })
                    }
                  >
                    Plan {plans.data.length - index} · {entry.advisor?.fullName ?? 'Advisor'}
                  </Chip>
                ))}
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                Read-only. Ask your advisor to change it.
              </Typography>
              {plan && (
                <Button
                  component={Link}
                  to={`/my-graduation-plans/${plan._id}`}
                  variant="outlined"
                  size="small"
                >
                  View plan
                </Button>
              )}
            </Box>
            {!planId ? (
              <EmptyState
                title="No accepted graduation plans"
                description="Your graduation plan becomes visible after the Coordinator accepts it."
              />
            ) : details.error ? (
              <ErrorState error={details.error} onRetry={details.reload} />
            ) : !plan ? (
              // also covers the first render after the plan is picked, before the request starts
              <LoadingState variant="cards" count={4} />
            ) : !plan.items.length ? (
              <Typography sx={{ fontSize: 14, color: 'text.secondary', py: 1 }}>
                No courses assigned in this plan.
              </Typography>
            ) : (
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: {
                    xs: '1fr',
                    md: `repeat(${Math.max(1, termIds.length)}, minmax(0, 1fr))`,
                  },
                  gridTemplateRows: { md: 'minmax(0, 1fr)' },
                }}
              >
                {termIds.map((id) => {
                  const term = plan.termDetails.find((entry) => entry._id === id);
                  const items = plan.items.filter((item) => item.term === id);
                  const now = id === nowId;
                  const last = id === lastUsed;
                  return (
                    <TermColumn
                      key={id}
                      dark={now}
                      title={term ? termName(term) : id}
                      chip={
                        now ? (
                          <Box
                            component="span"
                            sx={{
                              px: 1,
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 600,
                              bgcolor: palette.ember[500],
                              color: palette.ink[900],
                            }}
                          >
                            Now
                          </Box>
                        ) : last ? (
                          <StatusChip size="small" status="PASSED" label="Graduation" />
                        ) : null
                      }
                      sub={`${items.length} course${items.length === 1 ? '' : 's'} · ${hoursOf(items, plan.courseDetails)} hours`}
                    >
                      {items.length ? (
                        items.map((item) => {
                          const course = plan.courseDetails.find((c) => c._id === item.course);
                          return (
                            <PlanCourse
                              key={item.course}
                              dark={now}
                              name={course?.name}
                              code={course?.code ?? item.course}
                            />
                          );
                        })
                      ) : (
                        <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                          No courses this term.
                        </Typography>
                      )}
                    </TermColumn>
                  );
                })}
              </Box>
            )}
          </Panel>
        </>
      )}
    </PageLayout>
  );
}
