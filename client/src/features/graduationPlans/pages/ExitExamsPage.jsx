import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import { formatDate, formatDateTime } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { schedulesApi } from '../../schedules/api';
import { transcriptApi } from '../../transcript/api';
import { graduationApi } from '../api';
import { exitAcademicEvidence } from '../exitAcademicEvidence.js';
import { termName } from '../planLabels';

const PATH = '/exit-exams';
const STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const dashboardCrumbs = [{ label: 'Home', to: '/' }, { label: 'Exit-exam requests' }];
const secondary = { color: 'text.secondary' };
const sectionStack = { display: 'grid', gap: 2, minWidth: 0 };
const prose = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };
const line = { borderTop: 1, borderColor: 'divider', pt: 1.25 };
const listSx = { listStyle: 'none', m: 0, p: 0 };
const isPending = (request) => request.status === 'PENDING';
const exitPath = (params) => (params.size ? PATH + '?' + params.toString() : PATH);

async function loadRequests() {
  const first = await graduationApi.exits(1);
  const pages = Math.ceil(first.meta.total / first.meta.limit);
  const requests = new Map(first.data.map((request) => [request._id, request]));
  // The exit list endpoint supports page numbers only. Search and counts use all loaded pages.
  for (let page = 2; page <= pages; page++) {
    const next = await graduationApi.exits(page);
    if (next.meta.total !== first.meta.total)
      throw new Error('The request list changed while loading. Try again.');
    for (const request of next.data) requests.set(request._id, request);
  }
  if (requests.size !== first.meta.total)
    throw new Error('The request list changed while loading. Try again.');
  return { data: [...requests.values()], meta: first.meta };
}

// REQ-109
export default function ExitExamsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('selected');
  const dashboard = new URLSearchParams(params);
  dashboard.delete('selected');
  if (selected) {
    return <ExitReview key={selected} id={selected} backTo={exitPath(dashboard)} />;
  }
  return <ExitDashboard params={dashboard} setParams={setParams} />;
}

function ExitDashboard({ params, setParams }) {
  const state = useFetch(loadRequests, []);
  const search = params.get('search') ?? '';
  const requestedStatus = params.get('status');
  const status = STATUSES.includes(requestedStatus) ? requestedStatus : '';
  const query = search.trim().toLowerCase();
  const requests = state.data ?? [];
  const counts = Object.fromEntries(
    STATUSES.map((value) => [value, requests.filter((request) => request.status === value).length]),
  );
  const matches = requests
    .filter(
      (request) =>
        (!status || request.status === status) &&
        (!query ||
          [
            request.student?.fullName,
            request.student?.studentProfile?.studentId,
            request.course?.code,
          ].some((value) => value?.toLowerCase().includes(query))),
    )
    .sort((a, b) => Number(isPending(b)) - Number(isPending(a)));
  const pageSize = state.meta?.limit ?? 20;
  const pageCount = Math.ceil(matches.length / pageSize);
  const page = Math.min(Math.max(parseInt(params.get('page'), 10) || 1, 1), Math.max(pageCount, 1));
  const rows = matches.slice((page - 1) * pageSize, page * pageSize);

  function updateFilter(field, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value);
    else next.delete(field);
    next.delete('page');
    setParams(next, { replace: true });
  }

  function reviewPath(id) {
    const next = new URLSearchParams(params);
    next.set('selected', id);
    return exitPath(next);
  }

  return (
    <PageLayout
      title="Exit-exam requests"
      subtitle="Review student requests and record academic decisions."
      breadcrumbs={dashboardCrumbs}
      showSearch={false}
      actions={
        <Button component={Link} to="/graduation-plans" variant="outlined">
          Graduation plans
        </Button>
      }
    >
      {state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : state.loading ? (
        <LoadingState variant="table" rows={5} />
      ) : (
        <Box sx={sectionStack}>
          <Panel aria-label="Request counts">
            <Facts
              items={STATUSES.map((value) => ({ label: labelFor(value), value: counts[value] }))}
              sx={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
            />
          </Panel>
          <Panel aria-label="Exit-exam request list">
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 360px) minmax(0, 160px)' },
                mb: 1,
              }}
            >
              <TextField
                size="small"
                label="Search requests"
                placeholder="Student name, ID or course code"
                value={search}
                onChange={(event) => updateFilter('search', event.target.value)}
              />
              <TextField
                select
                size="small"
                label="Status"
                value={status}
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                onChange={(event) => updateFilter('status', event.target.value)}
              >
                <MenuItem value="">All</MenuItem>
                {STATUSES.map((value) => (
                  <MenuItem key={value} value={value}>
                    {labelFor(value)}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            <Typography variant="body2" role="status" sx={secondary}>
              {matches.length} {matches.length === 1 ? 'request' : 'requests'}
            </Typography>
            {rows.length ? (
              <Box component="ul" sx={{ ...listSx, mt: 1 }}>
                {rows.map((request) => (
                  <Box
                    component="li"
                    key={request._id}
                    sx={{
                      ...line,
                      display: 'grid',
                      gap: 1,
                      pb: 1.25,
                      alignItems: 'center',
                      overflowWrap: 'anywhere',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr) auto',
                        lg: 'minmax(0, 2fr) minmax(0, 2fr) minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr) 120px',
                      },
                    }}
                  >
                    <NameCode
                      name={request.student?.fullName ?? 'Student unavailable'}
                      code={request.student?.studentProfile?.studentId}
                    />
                    <Box
                      sx={{
                        gridColumn: { xs: '1 / -1', lg: 'auto' },
                        gridRow: { xs: 2, lg: 'auto' },
                      }}
                    >
                      <NameCode
                        name={request.course?.name ?? 'Course unavailable'}
                        code={request.course?.code}
                      />
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{ ...secondary, gridColumn: { xs: '1 / -1', lg: 'auto' } }}
                    >
                      {request.advisor?.fullName
                        ? 'Advisor ' + request.advisor.fullName
                        : 'Advisor unavailable'}
                    </Typography>
                    <Box
                      sx={{
                        gridColumn: { xs: 2, lg: 'auto' },
                        gridRow: { xs: 1, lg: 'auto' },
                        justifySelf: { xs: 'end', lg: 'start' },
                      }}
                    >
                      <StatusChip status={request.status} size="small" />
                    </Box>
                    <Typography variant="body2" sx={secondary}>
                      {formatDate(request.createdAt)}
                    </Typography>
                    <Button
                      component={Link}
                      to={reviewPath(request._id)}
                      size="small"
                      variant="outlined"
                      sx={{ justifySelf: 'end' }}
                      aria-label={
                        (isPending(request) ? 'Review request for ' : 'View decision for ') +
                        (request.student?.fullName ?? 'student')
                      }
                    >
                      {isPending(request) ? 'Review' : 'View decision'}
                    </Button>
                  </Box>
                ))}
              </Box>
            ) : (
              <EmptyState
                title={requests.length ? 'No matching requests' : 'No exit-exam requests'}
                description={
                  requests.length
                    ? 'Try a different search or status.'
                    : 'Requests appear when an Advisor submits a failed course for review.'
                }
              />
            )}
            {pageCount > 1 && (
              <Pagination
                count={pageCount}
                page={page}
                aria-label="Exit-exam request pages"
                onChange={(_, value) => {
                  const next = new URLSearchParams(params);
                  next.set('page', value);
                  setParams(next);
                }}
              />
            )}
          </Panel>
        </Box>
      )}
    </PageLayout>
  );
}

function ExitReview({ id, backTo }) {
  const details = useFetch(() => graduationApi.getExit(id), [id]);
  const request = details.data;
  return (
    <PageLayout
      title="Exit-exam review"
      showSearch={false}
      breadcrumbs={[{ label: 'Exit-exam requests', to: backTo }, { label: 'Review' }]}
    >
      {details.error ? (
        <ErrorState error={details.error} onRetry={details.reload} />
      ) : details.loading || !request ? (
        <LoadingState variant="details" />
      ) : (
        <Box sx={sectionStack}>
          <Panel aria-label="Request details">
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 1,
                flexWrap: 'wrap',
                overflowWrap: 'anywhere',
              }}
            >
              <NameCode
                name={request.student?.fullName ?? 'Student unavailable'}
                code={request.student?.studentProfile?.studentId}
              />
              <StatusChip status={request.status} size="small" />
            </Box>
            <Facts
              sx={{ mt: 2 }}
              items={[
                {
                  label: 'Course',
                  value:
                    [request.course?.code, request.course?.name].filter(Boolean).join(' · ') ||
                    'Unavailable',
                },
                { label: 'Submitting Advisor', value: request.advisor?.fullName ?? 'Unavailable' },
                { label: 'Submitted', value: formatDateTime(request.createdAt) },
              ]}
            />
          </Panel>
          <Panel aria-labelledby="exit-justification">
            <Heading id="exit-justification">Advisor’s justification</Heading>
            <Typography sx={prose}>{request.reason || 'No justification is available.'}</Typography>
          </Panel>
          <AcademicEvidence request={request} />
          {isPending(request) ? (
            <Decision
              key={request.version}
              request={request}
              reload={details.reload}
              backTo={backTo}
            />
          ) : (
            <Panel aria-labelledby="exit-decision">
              <Heading id="exit-decision">Coordinator response</Heading>
              <Typography sx={prose}>
                {request.responseNote || 'No response note is available.'}
              </Typography>
              {(request.decidedAt || request.decidedBy?.fullName) && (
                <Typography variant="body2" sx={{ ...secondary, mt: 1 }}>
                  {[
                    request.decidedBy?.fullName,
                    request.decidedAt && formatDateTime(request.decidedAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
              )}
            </Panel>
          )}
        </Box>
      )}
    </PageLayout>
  );
}

function Heading({ id, children }) {
  return (
    <Typography id={id} component="h2" variant="h5" sx={{ mb: 1 }}>
      {children}
    </Typography>
  );
}

function AcademicEvidence({ request }) {
  const studentId = request.student?._id;
  const transcript = useFetch(
    () => (studentId ? transcriptApi.getById(studentId) : { data: null }),
    [studentId],
  );
  const options = useFetch(
    () => (studentId ? schedulesApi.advisingOptions(studentId) : { data: null }),
    [studentId],
  );
  const { attempts, availability, checks } = exitAcademicEvidence(request, transcript, options);
  const satisfied = checks.filter((check) => check.value === true).length;
  const notSatisfied = checks.filter((check) => check.value === false);
  const unverified = checks.filter((check) => check.value === null);
  const needsAttention = [...notSatisfied, ...unverified];
  const evidenceStatus = notSatisfied.length
    ? 'Conditions need attention'
    : unverified.length
      ? 'Verification incomplete'
      : 'All conditions confirmed satisfied';
  const unverifiedTerms = availability
    .filter(({ term, available }) => available === null && term?.season)
    .map(({ term }) => termName(term));
  const repeatDetail = unverifiedTerms.length
    ? 'Published repeat-offering information is incomplete for ' +
      new Intl.ListFormat('en', { type: 'conjunction' }).format(unverifiedTerms) +
      '.'
    : 'The planning terms need more evidence before repeat availability can be verified.';
  const repeatCheck = checks.find(
    (check) => check.label === 'No eligible published repeat in the planning terms',
  );
  const collapsibleOfferings =
    repeatCheck?.value !== null &&
    availability.length > 0 &&
    availability.every(({ available }) => available !== null);
  return (
    <Panel aria-labelledby="exit-academics">
      <Heading id="exit-academics">Academic eligibility review</Heading>
      {studentId && (
        <Button
          component={Link}
          to={'/student-transcript/' + studentId}
          variant="outlined"
          size="small"
        >
          Review academic history
        </Button>
      )}
      <Box sx={{ mt: 1.5 }}>
        {transcript.error && <ErrorState error={transcript.error} onRetry={transcript.reload} />}
        {transcript.loading && (
          <Typography variant="body2" role="status" sx={secondary}>
            Loading academic history…
          </Typography>
        )}
        <Box role="status" sx={{ mb: 1 }}>
          <Typography variant="h6" component="h3">
            {evidenceStatus}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.75, sm: 2 } }}>
            <Typography variant="body2">
              {satisfied} of {checks.length} conditions confirmed satisfied
            </Typography>
            <Typography variant="body2" sx={secondary}>
              {notSatisfied.length} confirmed not satisfied
            </Typography>
            <Typography variant="body2" sx={secondary}>
              {unverified.length} not verified
            </Typography>
          </Box>
        </Box>
        {needsAttention.length > 0 && (
          <Box aria-label="Conditions requiring attention">
            <EligibilityChecks
              checks={needsAttention.map((check) =>
                check.value === null && check === repeatCheck
                  ? {
                      ...check,
                      label: 'Repeat-course availability needs verification',
                      detail: repeatDetail,
                    }
                  : check,
              )}
            />
          </Box>
        )}
        <Box component="details" sx={{ ...line, mb: 0.75 }}>
          <Typography component="summary" variant="body2" sx={evidenceDisclosure}>
            Show all eligibility checks
          </Typography>
          <EligibilityChecks checks={checks} />
        </Box>
        {attempts.length > 0 && (
          <Box component="details" sx={{ mb: 1 }}>
            <Typography component="summary" variant="body2" sx={evidenceDisclosure}>
              Show course results
            </Typography>
            <Box component="ul" sx={listSx}>
              {attempts.map((attempt) => (
                <Box
                  component="li"
                  key={attempt._id}
                  sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, py: 0.5 }}
                >
                  <Typography variant="body2">
                    {labelFor(attempt.period)} {attempt.academicYear}
                    {attempt.grade && ' · Grade ' + attempt.grade}
                  </Typography>
                  <StatusChip status={attempt.status} size="small" />
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Box>
      <Box component={collapsibleOfferings ? 'details' : 'section'} sx={{ ...line, mt: 1 }}>
        <Typography
          component={collapsibleOfferings ? 'summary' : 'h3'}
          variant="h6"
          id="exit-offerings"
          sx={collapsibleOfferings ? evidenceDisclosure : undefined}
        >
          Repeat offering availability
        </Typography>
        <Typography variant="body2" sx={{ ...secondary, mb: 1 }}>
          Catalogue seasons rule out some terms. A missing slot in current-term advising options
          leaves publication unverified.
        </Typography>
        {options.error && (
          <Alert
            severity="info"
            action={
              <Button size="small" onClick={options.reload}>
                Retry
              </Button>
            }
          >
            Current-term offering evidence could not be loaded.
          </Alert>
        )}
        {availability.length ? (
          <Box
            component="table"
            aria-labelledby="exit-offerings"
            sx={{
              width: '100%',
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              textAlign: 'left',
            }}
          >
            <Box component="thead">
              <Box component="tr">
                <Box
                  component="th"
                  scope="col"
                  sx={{ width: { xs: '37%', sm: '30%' }, py: 1, pr: 1 }}
                >
                  Planning term
                </Box>
                <Box component="th" scope="col" sx={{ py: 1 }}>
                  Availability
                </Box>
              </Box>
            </Box>
            <Box component="tbody">
              {availability.map(({ term, available, detail }, index) => (
                <Box
                  component="tr"
                  key={term?._id ?? index}
                  sx={{ borderTop: 1, borderColor: 'divider' }}
                >
                  <Box
                    component="th"
                    scope="row"
                    sx={{ py: 1, pr: 1, verticalAlign: 'top', overflowWrap: 'anywhere' }}
                  >
                    {term?.season ? termName(term) : 'Term unavailable'}
                  </Box>
                  <Box component="td" sx={{ py: 1, overflowWrap: 'anywhere' }}>
                    <EvidenceStatus value={available} term />
                    <Typography variant="body2" sx={secondary}>
                      {detail}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        ) : (
          <Typography variant="body2" sx={secondary}>
            No planning-term details are available.
          </Typography>
        )}
      </Box>
    </Panel>
  );
}

const evidenceDisclosure = {
  cursor: 'pointer',
  fontWeight: 600,
  py: 0.75,
  '&:focus-visible': { outline: '2px solid', outlineColor: 'secondary.main', outlineOffset: 2 },
};

function EligibilityChecks({ checks }) {
  return (
    <Box component="ul" sx={listSx}>
      {checks.map(({ label, value, detail }) => (
        <Box component="li" key={label} sx={{ ...line, py: 1 }}>
          <Box
            sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 0.5 }}
          >
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {label}
            </Typography>
            <EvidenceStatus value={value} />
          </Box>
          <Typography variant="body2" sx={secondary}>
            {detail}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function EvidenceStatus({ value, term = false }) {
  const Icon =
    value === true
      ? CheckCircleOutlineRounded
      : value === false
        ? ErrorOutlineRounded
        : HelpOutlineRounded;
  const label =
    value === true
      ? term
        ? 'Published repeat available'
        : 'Confirmed satisfied'
      : value === false
        ? term
          ? 'No eligible published repeat'
          : 'Confirmed not satisfied'
        : 'Not verified';
  return (
    <Typography
      component="span"
      variant="body2"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        fontWeight: 600,
        color:
          value === true
            ? 'success.dark'
            : value === false && !term
              ? 'error.dark'
              : 'text.secondary',
      }}
    >
      <Icon aria-hidden fontSize="inherit" sx={{ flexShrink: 0 }} />
      {label}
    </Typography>
  );
}

function Decision({ request, reload, backTo }) {
  const [scope, shake] = useShake();
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submitting = useRef(false);
  const toast = useToast();
  const valid = !!decision && !!note.trim() && note.trim().length <= 3000;
  const conflict = error?.status === 409 && error.message.startsWith('This request changed');

  async function submit() {
    if (!valid || submitting.current || conflict) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await graduationApi.decide(request._id, {
        version: request.version,
        decision,
        responseNote: note,
      });
      toast.success('Decision saved');
      setConfirmOpen(false);
      reload();
    } catch (err) {
      shake();
      setError(err);
      toast.error(err);
      setConfirmOpen(false);
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <Panel ref={scope} aria-labelledby="exit-decision">
      <Heading id="exit-decision">Your decision</Heading>
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 1.5 }}
          action={
            conflict ? (
              <Button onClick={reload} size="small">
                Reload request
              </Button>
            ) : undefined
          }
        >
          {error.message}
        </Alert>
      )}
      <FormControl disabled={busy || conflict}>
        <FormLabel id="exit-decision-choice">Decision</FormLabel>
        <RadioGroup
          aria-labelledby="exit-decision-choice"
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
          sx={{ flexDirection: { xs: 'column', sm: 'row' }, columnGap: 2 }}
        >
          <FormControlLabel value="APPROVED" control={<Radio />} label="Approve request" />
          <FormControlLabel value="REJECTED" control={<Radio />} label="Reject request" />
        </RadioGroup>
      </FormControl>
      {decision && (
        <TextField
          id="exit-response"
          label="Response to Advisor"
          required
          multiline
          fullWidth
          minRows={3}
          disabled={busy || conflict}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          error={!!error?.fieldErrors?.responseNote || note.trim().length > 3000}
          helperText={error?.fieldErrors?.responseNote ?? 'Required. Up to 3,000 characters.'}
          sx={{ mt: 1.5 }}
        />
      )}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end', mt: 2 }}>
        <Button component={Link} to={backTo} disabled={busy}>
          Back to requests
        </Button>
        <Button
          variant="contained"
          disabled={!valid || busy || conflict}
          onClick={() => setConfirmOpen(true)}
        >
          Submit decision
        </Button>
      </Box>
      <ConfirmDialog
        open={confirmOpen}
        title={decision === 'APPROVED' ? 'Approve exit-exam request?' : 'Reject exit-exam request?'}
        message={note}
        confirmLabel="Confirm decision"
        destructive={decision === 'REJECTED'}
        loading={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={submit}
      />
    </Panel>
  );
}
