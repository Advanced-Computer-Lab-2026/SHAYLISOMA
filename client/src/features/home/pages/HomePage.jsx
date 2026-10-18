import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import Rail from '../../../components/common/Rail';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { ROLES, STUDENT_TYPES, WALLET_TX_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import {
  formatDate,
  formatMoney,
  formatRelative,
  formatShortDateTime,
  greeting,
} from '../../../utils/format';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { academicTermsApi } from '../../academicTerms/api';
import { advisorEmailsApi } from '../../advisorEmails/api';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { coursesApi } from '../../courses/api';
import { offeringsApi } from '../../offerings/api';
import { profileApi } from '../../profile/api';
import { schedulesApi } from '../../schedules/api';
import {
  compactTimetable,
  currentCairoDay,
  meetingsByDay,
  scheduleDays,
  weeklyMeetings,
} from '../../schedules/scheduleCalendar';
import { studentsApi } from '../../students/api';
import { walletApi } from '../../wallet/api';
import { welcomeApi } from '../../welcome/api';
import {
  Bar,
  CardHeader,
  CardLink,
  DarkList,
  DayList,
  HomeCard,
  InfoTile,
  KeyDatesList,
  NextStepCard,
  PeopleList,
  SessionLegend,
  Tag,
  WeekGrid,
} from '../components/Overview';
import {
  ATTENTION_STATUSES,
  DONE_STATUSES,
  ROLE_LINE,
  STAGES,
  STEP_HINTS,
  STUDENT_HERO,
  studentJourney,
} from '../homeData';

const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];
const DAY_LABELS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const STUCK = ['REOPENED', 'CHANGE_REQUEST_PENDING', 'AWAITING_PAYMENT_CHOICE'];
// Statuses where the advisor has to act
const ADVISOR_ACTION = ['NOT_STARTED', 'DRAFT', 'CHANGE_REQUEST_PENDING', 'REOPENED'];

const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const statusOf = (student) => student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
const updatedOf = (student) => student.studentProfile?.workflowUpdatedAt;
const newestFirst = (a, b) => new Date(updatedOf(b) ?? 0) - new Date(updatedOf(a) ?? 0);

// The next action spans the dashboard; the timetable or queue leads below it.
const columns = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.85fr) minmax(300px, 1fr)' },
  gridTemplateAreas: {
    xs: '"action" "main" "side" "secondary"',
    md: '"action action" "main side" "main secondary"',
  },
  gap: 2,
  alignItems: 'start',
};
const column = { display: 'contents' };

function KeyDatesCard({ term, delay }) {
  return (
    <HomeCard delay={delay} sx={{ gridArea: 'secondary' }}>
      <CardHeader title="Key dates" sub={term?.name} />
      <KeyDatesList term={term} />
    </HomeCard>
  );
}

/** "Needs attention" (staff): the newest five students waiting on someone, in the dark list */
function AttentionList({ attention, loading, onOpen, delay }) {
  return (
    <DarkList
      gridArea="side"
      delay={delay}
      title="Needs attention"
      badge={loading ? null : attention.length}
      loading={loading}
      empty="Nothing needs attention right now."
      items={[...attention]
        .sort(newestFirst)
        .slice(0, 5)
        .map((student) => {
          const status = statusOf(student);
          return {
            key: student._id,
            title: student.fullName,
            meta: `${labelFor(status)} · ${formatRelative(updatedOf(student))}`,
            mark: status === 'REOPENED' ? 'red' : status === 'NOT_STARTED' ? 'todo' : 'warn',
            onClick: () => onOpen(student),
          };
        })}
      footer={
        attention.length > 5 && (
          <Link component={RouterLink} to="/students">
            All {attention.length} students →
          </Link>
        )
      }
    />
  );
}

/** The next meeting from now (Cairo time), or null */
function nextMeeting(meetings, now = new Date()) {
  if (!meetings.length) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const minutes =
    Number(parts.find((p) => p.type === 'hour').value) * 60 +
    Number(parts.find((p) => p.type === 'minute').value);
  const today = currentCairoDay(now); // -1 on Friday
  const toMin = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  for (let offset = 0; offset < 7; offset += 1) {
    const day = today < 0 ? offset : (today + offset) % 6;
    if (today < 0 && offset >= 6) break;
    const candidates = meetings
      .filter((m) => scheduleDays.indexOf(m.day) === day)
      .filter((m) => offset > 0 || today < 0 || toMin(m.startTime) > minutes)
      .sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
    if (candidates.length) return candidates[0];
  }
  return null;
}

/* ─────────────── Students (Normal + Advising) ─────────────── */

/** The one or two buttons that move a student forward from their status */
function studentActions(type, status, swapOpen) {
  const mySchedule = (variant) => (
    <Button key="schedule" variant={variant} component={RouterLink} to="/my-schedule">
      My schedule
    </Button>
  );
  if (type === 'ADVISING') {
    if (status === 'READY_FOR_STUDENT_REVIEW') {
      return (
        <Button variant="contained" component={RouterLink} to="/my-schedule">
          Review my schedule
        </Button>
      );
    }
    if (status === 'AWAITING_PAYMENT_CHOICE') {
      return (
        <Button variant="contained" component={RouterLink} to="/my-schedule">
          Choose how to pay
        </Button>
      );
    }
    if (['NOT_STARTED', 'DRAFT', 'REOPENED'].includes(status)) {
      return (
        <Button variant="contained" component={RouterLink} to="/preferences">
          Scheduling preferences
        </Button>
      );
    }
    return mySchedule('outlined');
  }
  if (status === 'NOT_STARTED') return null;
  if (status === 'SWAP_REQUEST_OPEN') {
    return [
      <Button key="swap" variant="contained" component={RouterLink} to="/eligible-swap-groups">
        View my swap request
      </Button>,
      mySchedule('outlined'),
    ];
  }
  if (swapOpen && status !== 'SWAP_COMPLETED') {
    return [
      <Button key="swap" variant="contained" component={RouterLink} to="/eligible-swap-groups">
        Find a swap
      </Button>,
      mySchedule('outlined'),
    ];
  }
  return mySchedule('outlined');
}

function StudentHome({ user, term }) {
  const { data: profile } = useFetch(() => profileApi.getMine(), []);
  const student = profile?.studentProfile ?? user.studentProfile ?? {};
  const type = student.studentType === STUDENT_TYPES.ADVISING ? 'ADVISING' : 'NORMAL';
  const status = student.workflowStatus ?? 'NOT_STARTED';
  const advisor = student.assignedAdvisor;
  const schedule = useFetch(() => schedulesApi.mine(), []);
  const wallet = useFetch(
    () => (type === 'ADVISING' ? walletApi.getBalance() : Promise.resolve({ data: null })),
    [type],
  );
  const history = useFetch(
    () =>
      type === 'ADVISING'
        ? walletApi.listTransactions({ limit: 1 })
        : Promise.resolve({ data: [] }),
    [type],
  );

  const items = schedule.error ? [] : (schedule.data?.schedule?.items ?? []);
  const meetings = weeklyMeetings(items);
  const { blocks } = compactTimetable(meetings);
  const next = nextMeeting(meetings);
  const journey = studentJourney(type, status, term);
  const n = journey.steps.length;
  const current = Math.min(journey.current, n);
  const latestTx = history.data?.[0];
  const swapOpen = Boolean(term?.swapDeadline) && new Date() <= new Date(term.swapDeadline);

  const copy = STUDENT_HERO[status];
  const [title, line] = Array.isArray(copy) ? copy : (copy?.[type] ?? [labelFor(status), '']);
  const deadline =
    type === 'ADVISING'
      ? term?.advisingDeadline && `Due ${shortDay(term.advisingDeadline)}`
      : term?.swapDeadline &&
        `Swaps ${swapOpen ? 'until' : 'closed'} ${shortDay(term.swapDeadline)}`;

  const today = currentCairoDay();
  // The week: days down the left, slots across; each block shows the course name, code under it
  const rows = DAY_LABELS.map((day, dayIndex) => ({
    key: day,
    label: day,
    highlight: dayIndex === today,
    cells: SLOT_TIMES.map((_, slot) => {
      const index = blocks.findIndex((b) => b.day === dayIndex && b.slot === slot);
      if (index < 0) return {};
      const block = blocks[index];
      const meeting = meetings[index]; // compactTimetable keeps the meetings' order
      return {
        title: `${meeting.course?.name ?? block.code} · ${block.code} · ${labelFor(block.type)}${meeting.room ? ` · ${meeting.room}` : ''}`,
        slot: {
          name: meeting.course?.name,
          code: block.code,
          type: block.type,
          state: next && meeting.key === next.key ? 'next' : undefined,
        },
      };
    }),
  }));
  // Phones: one day at a time
  const days = meetingsByDay(meetings).map((d, i) => ({
    key: d.day,
    label: DAY_LABELS[i],
    meetings: d.meetings.map((m) => ({
      key: m.key,
      startTime: m.startTime,
      name: m.course?.name,
      code: m.course?.code,
      type: m.type,
      room: m.room,
      next: next?.key === m.key,
    })),
  }));

  return (
    <Box sx={columns}>
      <Box sx={column}>
        <NextStepCard
          chips={
            <>
              <StatusChip status={status} size="small" />
              {deadline && <Tag>{deadline}</Tag>}
            </>
          }
          title={title}
          line={line}
          actions={studentActions(type, status, swapOpen)}
          aside={
            type === 'ADVISING' && (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 1.5,
                }}
              >
                <InfoTile
                  label="Your advisor"
                  value={advisor?.fullName ?? 'Not assigned yet'}
                  note={advisor ? advisor.email : 'The coordinator will assign one.'}
                >
                  {advisor && (
                    // Opens a drafted message to the advisor in GUC webmail
                    <Button
                      variant="outlined"
                      size="small"
                      href={gucMailComposeUrl({
                        to: advisor.email,
                        subject: `Advising: ${user.fullName} (${student.studentId})`,
                        body: [
                          `Dear ${advisor.fullName},`,
                          '',
                          '',
                          'Best regards,',
                          user.fullName,
                          `${student.studentId} · ${student.major} ${student.currentSemester}`,
                        ].join('\n'),
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      startIcon={<MailOutlineRounded />}
                      sx={{ alignSelf: 'flex-start', mt: 1 }}
                    >
                      Email
                    </Button>
                  )}
                </InfoTile>
                <InfoTile
                  to="/wallet"
                  label="Wallet balance"
                  mono
                  value={
                    wallet.loading ? (
                      <Skeleton width={100} />
                    ) : wallet.data ? (
                      formatMoney(wallet.data.balance)
                    ) : (
                      '—'
                    )
                  }
                  note={
                    latestTx
                      ? `${latestTx.type === WALLET_TX_TYPES.CREDIT ? 'Refund +' : 'Payment −'}${formatMoney(latestTx.amount)} on ${shortDay(latestTx.createdAt)}`
                      : 'No transactions yet'
                  }
                />
              </Box>
            )
          }
        />

        <HomeCard delay={0.1} sx={{ gridArea: 'main' }}>
          <CardHeader
            title="This week"
            sub={
              next
                ? `Next class: ${labelFor(next.day).slice(0, 3)} ${next.startTime} · ${next.course?.code ?? ''}`
                : undefined
            }
            right={meetings.length > 0 && <SessionLegend />}
          />
          {schedule.loading ? (
            <Skeleton variant="rounded" height={320} />
          ) : meetings.length ? (
            <>
              <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                <WeekGrid cols={SLOT_TIMES} rows={rows} />
              </Box>
              <Box sx={{ display: { md: 'none' } }}>
                <DayList days={days} initial={Math.max(0, today)} />
              </Box>
            </>
          ) : (
            <EmptyState
              icon={CalendarMonthRounded}
              title="No timetable yet"
              description={
                type === 'ADVISING'
                  ? 'Your week appears here once your advisor shares your schedule for review.'
                  : 'Your week appears here once your schedule group is published.'
              }
              sx={{ py: 2, my: 'auto' }}
            />
          )}
          {meetings.length > 0 && <CardLink to="/my-schedule">Open my schedule</CardLink>}
        </HomeCard>
      </Box>

      <Box sx={column}>
        <DarkList
          gridArea="side"
          delay={0.15}
          title="Your steps"
          badge={`${current} / ${n}`}
          items={journey.steps.map((step, i) => ({
            key: step,
            title: step,
            meta: journey.notes[i] ?? STEP_HINTS[type][i],
            mark:
              i < current
                ? 'done'
                : i === current
                  ? STUCK.includes(status)
                    ? 'warn'
                    : 'now'
                  : 'todo',
          }))}
        />
        <KeyDatesCard term={term} delay={0.2} />
      </Box>
    </Box>
  );
}

/* ─────────────── Shared by staff ─────────────── */

/** "4 not started · 3 pending approval": what the attention list is made of */
const attentionLine = (students) =>
  ATTENTION_STATUSES.map((status) => [status, students.filter((s) => statusOf(s) === status)])
    .filter(([, list]) => list.length > 0)
    .map(([status, list]) => `${list.length} ${labelFor(status).toLowerCase()}`)
    .join(' · ');

/** Where every student is in the workflow: one bar per stage */
function StagesCard({ students, total, loading, delay }) {
  const done = students.filter((s) => DONE_STATUSES.includes(statusOf(s))).length;
  const count = students.length || 1;
  return (
    <HomeCard delay={delay} sx={{ gridArea: 'main' }}>
      <CardHeader
        title="Where students are"
        sub={loading ? undefined : `${done} of ${total} schedules done`}
      />
      {loading ? (
        <Skeleton variant="rounded" height={220} />
      ) : (
        <Box component="dl" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          {STAGES.map((stage, index) => {
            const value = students.filter((s) => stage.statuses.includes(statusOf(s))).length;
            return (
              <Box
                key={stage.label}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '130px minmax(0, 1fr) 32px',
                    sm: '170px minmax(0, 1fr) 40px',
                  },
                  alignItems: 'center',
                  columnGap: 2,
                }}
              >
                <Typography component="dt" noWrap sx={{ fontSize: 15 }}>
                  {stage.label}
                </Typography>
                <Box component="dd" sx={{ m: 0, display: 'contents' }}>
                  <Bar value={value / count} delay={0.3 + index * 0.06} />
                  <Typography
                    variant="mono"
                    sx={{ fontSize: 15, fontWeight: 600, textAlign: 'right' }}
                  >
                    {value}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
      <CardLink to="/student-schedules">Student schedules</CardLink>
    </HomeCard>
  );
}

function AdvisorLoadCard({ students, loading, delay }) {
  const byAdvisor = new Map();
  for (const student of students) {
    const advisor = student.studentProfile?.assignedAdvisor;
    if (!advisor) continue;
    const entry = byAdvisor.get(advisor.email) ?? { name: advisor.fullName, count: 0, open: 0 };
    entry.count += 1;
    if (!DONE_STATUSES.includes(statusOf(student))) entry.open += 1;
    byAdvisor.set(advisor.email, entry);
  }
  const advisors = [...byAdvisor.values()].sort((a, b) => b.count - a.count).slice(0, 4);
  const most = Math.max(1, ...advisors.map((advisor) => advisor.count));

  return (
    <HomeCard delay={delay} sx={{ gridArea: 'secondary' }}>
      <CardHeader
        title="Advisor load"
        right={byAdvisor.size > 0 && <Tag>{plural(byAdvisor.size, 'advisor')}</Tag>}
      />
      {loading && <Skeleton variant="rounded" height={80} />}
      {!loading && advisors.length === 0 && (
        <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>
          No advising students are assigned to an advisor yet.
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {advisors.map((advisor, index) => (
          <Box key={advisor.name}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
              <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
                {advisor.name}
              </Typography>
              <Typography sx={{ fontSize: 13, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {advisor.count} · {advisor.open} open
              </Typography>
            </Box>
            <Bar value={advisor.count / most} delay={0.35 + index * 0.08} />
          </Box>
        ))}
      </Box>
      {advisors.length > 0 && <CardLink to="/advisors">All advisors</CardLink>}
    </HomeCard>
  );
}

// Where the admin finishes each setup step
const SETUP_LINKS = {
  term: ['/academic-terms', 'Academic terms'],
  catalogue: ['/courses', 'Course catalogue'],
  offerings: ['/course-offerings', 'Course offerings'],
  window: ['/academic-terms', 'Academic terms'],
};

/** The admin's semester setup: term → catalogue → offerings → groups → advising window */
function useSemesterSetup() {
  const terms = useFetch(() => academicTermsApi.list(1), []);
  const courses = useFetch(() => coursesApi.list(1), []);
  const currentTerm = terms.data?.find((term) => term.isCurrent);
  const courseCount = courses.meta?.total ?? 0;
  const offerings = useFetch(
    () =>
      currentTerm
        ? offeringsApi.list({ term: currentTerm._id, limit: 1 })
        : Promise.resolve({ data: [], meta: { total: 0 } }),
    [currentTerm?._id],
  );
  const offeringCount = offerings.meta?.total ?? 0;

  const steps = [
    {
      key: 'term',
      label: 'Term',
      done: Boolean(currentTerm),
      caption: currentTerm ? 'Set' : undefined,
      todo: 'Set the current academic term',
    },
    {
      key: 'catalogue',
      label: 'Catalogue',
      done: courseCount > 0,
      caption: courseCount ? `${courseCount} courses` : undefined,
      todo: 'Add courses to the catalogue',
    },
    {
      key: 'offerings',
      label: 'Offerings',
      done: offeringCount > 0,
      caption: offeringCount ? `${offeringCount} offered` : undefined,
      todo: 'Offer courses for this term',
    },
    // Schedule groups are built by the Coordinator once offerings are published
    { key: 'groups', label: 'Groups', done: false, caption: 'Coordinator' },
    {
      key: 'window',
      label: 'Advising',
      done: Boolean(currentTerm?.advisingDeadline),
      caption: currentTerm?.advisingDeadline
        ? `Until ${shortDay(currentTerm.advisingDeadline)}`
        : undefined,
      todo: 'Set the advising deadline',
    },
  ];
  // The admin's next step; the groups step waits on the coordinator
  const next = steps.find((step) => !step.done && step.key !== 'groups');
  const current = next ?? steps[3];
  return {
    loading: terms.loading || courses.loading,
    steps,
    next,
    doneCount: steps.filter((step) => step.done).length,
    railSteps: steps.map((step) => ({
      label: step.label,
      caption: step.caption,
      state: step.done ? 'done' : step === current ? 'current' : 'upcoming',
    })),
  };
}

/* ─────────────── Coordinator + Admin ─────────────── */

function StaffHome({ user, term }) {
  const navigate = useNavigate();
  const isAdmin = user.role === ROLES.ADMIN;
  // Up to 100 students is plenty for the counts; a summary endpoint can replace this later
  const { data, meta, loading, error, reload } = useFetch(
    () => studentsApi.list({ limit: 100 }),
    [],
  );
  const setup = useSemesterSetup();
  const students = data ?? [];
  const attention = students.filter((s) => ATTENTION_STATUSES.includes(statusOf(s)));
  const total = meta?.total ?? students.length;
  const open = (student) => navigate(`/students?selected=${student._id}`);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  const chips = (
    <>
      {term?.name && <Tag>{term.name}</Tag>}
      {term?.advisingDeadline && <Tag>Advising deadline {shortDay(term.advisingDeadline)}</Tag>}
    </>
  );
  const nextLink = setup.next && SETUP_LINKS[setup.next.key];

  return (
    <Box sx={columns}>
      <Box sx={column}>
        {isAdmin ? (
          <NextStepCard
            loading={setup.loading}
            chips={chips}
            title={setup.next ? setup.next.todo : 'The semester is set up'}
            line={`${setup.doneCount} of ${setup.steps.length} setup steps done. The coordinator builds the schedule groups.`}
            actions={
              <>
                {nextLink && (
                  <Button variant="contained" component={RouterLink} to={nextLink[0]}>
                    Open {nextLink[1].toLowerCase()}
                  </Button>
                )}
                <Button variant="outlined" component={RouterLink} to="/students">
                  Students
                </Button>
              </>
            }
            aside={
              <>
                <Rail sx={{ display: { xs: 'none', sm: 'grid' } }} steps={setup.railSteps} />
                <Typography sx={{ display: { sm: 'none' }, fontSize: 13, color: 'text.secondary' }}>
                  Setup: {setup.doneCount} of {setup.steps.length} steps done
                </Typography>
              </>
            }
          />
        ) : (
          <NextStepCard
            loading={loading}
            chips={chips}
            title={
              attention.length
                ? `${plural(attention.length, 'student')} ${attention.length === 1 ? 'needs' : 'need'} attention`
                : 'Every student is on track'
            }
            line={
              attention.length ? attentionLine(attention) : 'Nothing is waiting on you right now.'
            }
            actions={
              <>
                <Button variant="contained" component={RouterLink} to="/students">
                  Review students
                </Button>
                <Button variant="outlined" component={RouterLink} to="/advisors">
                  Advisors
                </Button>
              </>
            }
          />
        )}
        <StagesCard students={students} total={total} loading={loading} delay={0.1} />
      </Box>

      <Box sx={column}>
        <AttentionList attention={attention} loading={loading} onOpen={open} delay={0.15} />
        {isAdmin ? (
          <KeyDatesCard term={term} delay={0.2} />
        ) : (
          <AdvisorLoadCard students={students} loading={loading} delay={0.2} />
        )}
      </Box>
    </Box>
  );
}

/* ─────────────── Advisor ─────────────── */

function AdvisorHome({ user, term, isMember }) {
  const navigate = useNavigate();
  const emails = useFetch(() => advisorEmailsApi.list(1), []);
  const mine = useFetch(
    () =>
      isMember
        ? advisorStudentsApi.list({ advisor: user._id, limit: 100 })
        : Promise.resolve({ data: [], meta: { total: 0 } }),
    [isMember, user._id],
  );
  const students = mine.data ?? [];
  const waiting = students.filter((s) => ADVISOR_ACTION.includes(statusOf(s)));
  const nextUp = waiting[0];
  const emailTotal = emails.meta?.total ?? 0;
  const open = (student) => navigate(`/advising-students/${student._id}`);
  // Students waiting on the advisor first, then the rest
  const ordered = [...waiting, ...students.filter((s) => !waiting.includes(s))];

  return (
    <Box sx={columns}>
      <Box sx={column}>
        {isMember ? (
          <NextStepCard
            loading={mine.loading}
            chips={
              <>
                {term?.name && <Tag>{term.name}</Tag>}
                {term?.advisingDeadline && (
                  <Tag>Advising deadline {shortDay(term.advisingDeadline)}</Tag>
                )}
              </>
            }
            title={
              waiting.length
                ? `${plural(waiting.length, 'student')} ${waiting.length === 1 ? 'is' : 'are'} waiting on you`
                : 'All caught up'
            }
            line={
              nextUp
                ? `Next: ${nextUp.fullName} (${labelFor(statusOf(nextUp)).toLowerCase()}).`
                : 'Nothing is waiting on you right now.'
            }
            actions={
              <>
                {nextUp && (
                  <Button
                    variant="contained"
                    component={RouterLink}
                    to={`/advising-students/${nextUp._id}`}
                  >
                    Open {nextUp.fullName.split(' ')[0]}&apos;s schedule
                  </Button>
                )}
                <Button variant="outlined" component={RouterLink} to="/advising-students">
                  Advising students
                </Button>
              </>
            }
          />
        ) : (
          <NextStepCard
            title="You're not in the advising system"
            line="No advising students are assigned to you. A coordinator can add you to the advising system."
            actions={
              <Button variant="outlined" component={RouterLink} to="/inbox">
                Open inbox
              </Button>
            }
          />
        )}

        <HomeCard delay={0.1} sx={{ gridArea: 'main' }}>
          <CardHeader
            title="Your advising students"
            sub={
              isMember && !mine.loading && students.length
                ? `${students.length} students · waiting on you first`
                : undefined
            }
          />
          <PeopleList
            loading={mine.loading}
            items={ordered.map((student) => ({
              key: student._id,
              name: student.fullName,
              sub: student.studentProfile?.studentId,
              status: statusOf(student),
              updatedAt: updatedOf(student),
              onClick: () => open(student),
            }))}
            empty={
              <EmptyState
                icon={GroupsRounded}
                title="No advising students yet"
                description={
                  isMember
                    ? 'Students appear here once the coordinator assigns them to you.'
                    : 'You are not in the advising system, so no students are assigned to you.'
                }
                sx={{ py: 2 }}
              />
            }
          />
          {students.length > 6 && (
            <CardLink to="/advising-students">All {students.length} students</CardLink>
          )}
        </HomeCard>
      </Box>

      <Box sx={column}>
        <DarkList
          gridArea="side"
          delay={0.15}
          title="Latest emails"
          badge={emails.loading ? null : emailTotal}
          loading={emails.loading}
          empty="No emails yet."
          items={(emails.data ?? []).slice(0, 3).map((email) => ({
            key: email._id,
            title: email.subject,
            meta: formatShortDateTime(email.createdAt),
            onClick: () => navigate(`/inbox/${email._id}`),
          }))}
          footer={
            <Link component={RouterLink} to="/inbox">
              Open inbox →
            </Link>
          }
        />
        <KeyDatesCard term={term} delay={0.2} />
      </Box>
    </Box>
  );
}

/** Role Home: the next step first, the main list or timetable under it, a short side column. */
export default function HomePage() {
  const { user } = useAuth();
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);
  const isStudent = user.role === ROLES.STUDENT;
  const isAdvisingMember = user.advisorProfile?.isInAdvisingSystem === true;
  const roleKey = isStudent
    ? user.studentProfile?.studentType === STUDENT_TYPES.ADVISING
      ? 'ADVISING'
      : 'NORMAL'
    : user.role === ROLES.ADVISOR && !isAdvisingMember
      ? 'ADVISOR_OUTSIDE'
      : user.role;
  const firstName = user.firstName ?? user.fullName?.split(' ')[0];
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <PageLayout
      title="Home"
      subtitle={`${today} · ${greeting()}, ${firstName}. ${ROLE_LINE[roleKey] ?? ''}`}
    >
      {isStudent && <StudentHome user={user} term={term} />}
      {(user.role === ROLES.COORDINATOR || user.role === ROLES.ADMIN) && (
        <StaffHome user={user} term={term} />
      )}
      {user.role === ROLES.ADVISOR && (
        <AdvisorHome user={user} term={term} isMember={isAdvisingMember} />
      )}
    </PageLayout>
  );
}
