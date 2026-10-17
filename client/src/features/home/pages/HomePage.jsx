import AutoStoriesRounded from '@mui/icons-material/AutoStoriesRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import PageLayout from '../../../components/layout/PageLayout';
import { ROLES, STUDENT_TYPES, WALLET_TX_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { ease } from '../../../motion';
import { gradient, liquid } from '../../../theme/tokens';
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
  scheduleDays,
  weeklyMeetings,
} from '../../schedules/scheduleCalendar';
import { studentsApi } from '../../students/api';
import { walletApi } from '../../wallet/api';
import { welcomeApi } from '../../welcome/api';
import {
  CardTitle,
  DateStrip,
  HeatGrid,
  Legend,
  OverviewCard,
  SideStat,
  SplitBars,
  StackedList,
  StatTile,
  Tag,
} from '../components/Overview';
import {
  ATTENTION_STATUSES,
  GOLD,
  RED,
  ROSE,
  DONE_STATUSES,
  JOURNEYS,
  ROLE_LINE,
  STUDENT_HERO,
  studentJourney,
} from '../homeData';

const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];
const DAY_LABELS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const STEPS = JOURNEYS.ADVISING.steps;
const STUCK = ['REOPENED', 'CHANGE_REQUEST_PENDING', 'AWAITING_PAYMENT_CHOICE'];
// Statuses where the advisor has to act
const ADVISOR_ACTION = ['NOT_STARTED', 'DRAFT', 'CHANGE_REQUEST_PENDING', 'REOPENED'];
const STEP_HINTS = {
  ADVISING: [
    'Your advisor builds it',
    'Accept it or request a change',
    'The coordinator checks it',
    'Only for extra credit hours',
    'Your schedule is final',
  ],
  NORMAL: [
    'Your group schedule is published',
    'Check your week',
    'Swap your whole tutorial if you need to',
    'No more changes',
  ],
};

const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');

// Two columns on laptops: the main area and a right rail
const layout = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2.3fr) minmax(300px, 1fr)' },
  gap: 1.75,
  alignItems: 'start',
};
const column = { display: 'flex', flexDirection: 'column', gap: 1.75, minWidth: 0 };
const tiles = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
  gap: 1.75,
};

/** Key dates of the current term: the strip under the main grid, on every role's Home */
function KeyDatesCard({ term, delay }) {
  return (
    <OverviewCard delay={delay} sx={{ pb: 2.5 }}>
      <CardTitle right={<Tag>Next 2 weeks</Tag>}>
        Key dates{term ? ` · ${term.name}` : ''}
      </CardTitle>
      {term ? (
        <DateStrip term={term} />
      ) : (
        <EmptyState icon={CalendarMonthRounded} title="No current term yet" sx={{ py: 1 }} />
      )}
    </OverviewCard>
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
  const creditHours = items.reduce((sum, item) => sum + (item.course?.creditHours ?? 0), 0);
  const next = nextMeeting(meetings);
  const journey = studentJourney(type, status, term);
  const current = Math.min(journey.current, journey.steps.length);
  const n = journey.steps.length;
  const latestTx = history.data?.[0];

  const deadline =
    type === 'ADVISING'
      ? term?.advisingDeadline && `Due ${shortDay(term.advisingDeadline)}`
      : term?.swapDeadline && `Swaps until ${shortDay(term.swapDeadline)}`;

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
        title: `${meeting.course?.name ?? block.code} · ${block.code} · ${labelFor(block.type)}`,
        slot: {
          name: meeting.course?.name,
          code: block.code,
          type: block.type,
          state: next && meeting.key === next.key ? 'next' : undefined,
        },
      };
    }),
  }));

  return (
    <Box sx={layout}>
      <Box sx={column}>
        <Box sx={tiles}>
          <StatTile
            hero
            delay={0.05}
            icon={CalendarMonthRounded}
            label="Schedule status"
            value={labelFor(status)}
            badge={deadline}
            to="/my-schedule"
          />
          <StatTile
            delay={0.1}
            icon={AutoStoriesRounded}
            label="Credit hours"
            value={items.length ? `${creditHours} ch` : '—'}
            badge={
              items.length
                ? `${items.length} ${items.length === 1 ? 'course' : 'courses'}`
                : 'No schedule yet'
            }
            loading={schedule.loading}
            to="/registered-courses"
          />
          <StatTile
            delay={0.15}
            icon={ScheduleRounded}
            label="Next class"
            value={next ? `${labelFor(next.day).slice(0, 3)} ${next.startTime}` : '—'}
            badge={next?.course?.code}
            loading={schedule.loading}
            to="/my-schedule"
          />
        </Box>

        <OverviewCard delay={0.2}>
          <CardTitle
            right={
              <Legend
                items={[
                  ['Lecture', RED],
                  ['Tutorial', ROSE],
                  ['Lab', GOLD],
                ]}
              />
            }
          >
            This week
          </CardTitle>
          {schedule.loading ? (
            <Skeleton variant="rounded" height={280} />
          ) : meetings.length ? (
            <HeatGrid mono labelWidth={64} cellHeight={42} cols={SLOT_TIMES} rows={rows} />
          ) : (
            <EmptyState
              icon={CalendarMonthRounded}
              title="No timetable yet"
              description="Your timetable will appear after assignment or when your advising schedule is ready for review."
              sx={{ py: 1.5 }}
            />
          )}
          <Link
            component={RouterLink}
            to="/my-schedule"
            sx={{ display: 'inline-block', mt: 2, fontSize: 14 }}
          >
            Open weekly schedule →
          </Link>
        </OverviewCard>

        <KeyDatesCard term={term} delay={0.3} />
      </Box>

      <Box sx={column}>
        <OverviewCard delay={0.15}>
          <CardTitle
            right={
              <Box component="span" sx={{ fontFamily: 'inherit', fontSize: 15, fontWeight: 600 }}>
                Step {Math.min(current + 1, n)} of {n}
              </Box>
            }
          >
            Your schedule
          </CardTitle>
          <SplitBars
            parts={[
              { label: 'Done', value: (current / n) * 100 },
              {
                label: current < n ? `Now: ${journey.steps[current]}` : 'Now',
                value: current < n ? 100 / n : 0,
              },
              { label: 'To go', value: Math.max(0, ((n - current - 1) / n) * 100) },
            ]}
          />
        </OverviewCard>

        <StackedList
          delay={0.25}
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

        {type === 'ADVISING' ? (
          <SideStat
            delay={0.35}
            to="/wallet"
            title="Wallet balance"
            badge={
              latestTx &&
              `${latestTx.type === WALLET_TX_TYPES.CREDIT ? '+' : '−'}${formatMoney(latestTx.amount)}`
            }
            value={wallet.data ? formatMoney(wallet.data.balance) : '—'}
            loading={wallet.loading}
            note={
              latestTx
                ? `${latestTx.type === WALLET_TX_TYPES.CREDIT ? 'Refund' : 'Payment'} on ${shortDay(latestTx.createdAt)}`
                : 'No transactions yet'
            }
          />
        ) : (
          <SideStat
            delay={0.35}
            to="/eligible-swap-groups"
            title="Swap window"
            badge={term?.swapDeadline && shortDay(term.swapDeadline)}
            value={
              term?.swapDeadline
                ? new Date() <= new Date(term.swapDeadline)
                  ? `Until ${shortDay(term.swapDeadline)}`
                  : 'Closed'
                : '—'
            }
            note="Trade your whole tutorial schedule with a student in another tutorial."
          />
        )}

        {type === 'ADVISING' && (
          <SideStat
            delay={0.4}
            title="Your advisor"
            value={advisor?.fullName ?? 'Not assigned yet'}
            note={
              advisor
                ? advisor.email
                : 'The coordinator will assign one, and they will build your schedule.'
            }
          >
            {advisor && (
              // Opens a drafted message to the advisor in GUC webmail
              <Button
                variant="contained"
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
                sx={{ alignSelf: 'flex-start' }}
              >
                Email
              </Button>
            )}
          </SideStat>
        )}
      </Box>
    </Box>
  );
}

/* ─────────────── Shared by staff ─────────────── */

/** Where each student is in the advising steps: one heat-grid row per student */
function StepsGrid({ students, onOpen }) {
  return (
    <HeatGrid
      cols={STEPS}
      labelWidth={120}
      rows={students.map((student) => {
        const status = student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
        const step = status === 'NOT_STARTED' ? -1 : (JOURNEYS.ADVISING.stepOf[status] ?? -1);
        const stuck = STUCK.includes(status);
        return {
          key: student._id,
          label: student.fullName,
          onClick: () => onOpen(student),
          cells: STEPS.map((name, i) => ({
            bg: i < step ? RED : i === step ? (stuck ? GOLD : ROSE) : undefined,
            title: i === step ? `${student.fullName}: ${labelFor(status)}` : name,
          })),
        };
      })}
    />
  );
}

function progressParts(students) {
  const total = students.length || 1;
  const done = students.filter((s) =>
    DONE_STATUSES.includes(s.studentProfile?.workflowStatus),
  ).length;
  const notStarted = students.filter(
    (s) => (s.studentProfile?.workflowStatus ?? 'NOT_STARTED') === 'NOT_STARTED',
  ).length;
  return {
    done,
    parts: [
      { label: 'Done', value: (done / total) * 100 },
      { label: 'In progress', value: ((total - done - notStarted) / total) * 100 },
      { label: 'Not started', value: (notStarted / total) * 100 },
    ],
  };
}

function AdvisorLoad({ students, loading, delay }) {
  const byAdvisor = new Map();
  for (const student of students) {
    const advisor = student.studentProfile?.assignedAdvisor;
    if (!advisor) continue;
    const entry = byAdvisor.get(advisor.email) ?? { name: advisor.fullName, count: 0, open: 0 };
    entry.count += 1;
    if (!DONE_STATUSES.includes(student.studentProfile?.workflowStatus)) entry.open += 1;
    byAdvisor.set(advisor.email, entry);
  }
  const advisors = [...byAdvisor.values()].sort((a, b) => b.count - a.count).slice(0, 4);
  const most = Math.max(1, ...advisors.map((advisor) => advisor.count));

  return (
    <SideStat
      delay={delay}
      title="Advisor load"
      badge={advisors.length ? `${byAdvisor.size} advisors` : null}
      to="/advisors"
    >
      {loading && <Skeleton height={40} />}
      {!loading && advisors.length === 0 && (
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          No advising students are assigned to an Advisor yet.
        </Typography>
      )}
      {advisors.map((advisor, index) => (
        <Box key={advisor.name} sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 1,
              fontSize: 14,
              color: 'text.primary',
            }}
          >
            <Box component="span" sx={{ fontWeight: 500 }}>
              {advisor.name}
            </Box>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {advisor.count} · {advisor.open} open
            </Box>
          </Box>
          {/* A glass tube filling with red → gold liquid */}
          <Box
            sx={{
              height: 12,
              p: '2px',
              boxSizing: 'border-box',
              borderRadius: 999,
              ...liquid.groove,
            }}
          >
            <Box
              component={motion.div}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1, ease: ease.grow, delay: 0.45 + index * 0.12 }}
              sx={{
                height: '100%',
                width: `${(advisor.count / most) * 100}%`,
                borderRadius: 999,
                backgroundImage: `${liquid.gloss}, ${gradient.progress}`,
                boxShadow: '0 0 8px rgba(255,140,0,.35)',
                transformOrigin: 'left',
              }}
            />
          </Box>
        </Box>
      ))}
    </SideStat>
  );
}

function SemesterSetup({ delay }) {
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
      label: currentTerm ? `Academic term · ${currentTerm.name}` : 'Academic term',
      state: currentTerm ? 'done' : 'current',
      meta: currentTerm ? 'Done' : 'Set the current term',
    },
    {
      label: 'Course catalogue',
      state: courseCount ? 'done' : currentTerm ? 'current' : 'todo',
      meta: courseCount ? `${courseCount} courses` : '',
    },
    {
      label: 'Course offerings',
      state: offeringCount ? 'done' : courseCount ? 'current' : 'todo',
      meta: offeringCount ? `${offeringCount} this term` : '',
    },
    // Schedule groups are built by the Coordinator once offerings are published
    { label: 'Schedule groups', state: offeringCount ? 'current' : 'todo', meta: 'Coordinator' },
    {
      label: 'Advising window',
      state: currentTerm?.advisingDeadline ? 'done' : 'todo',
      meta: currentTerm?.advisingDeadline ? `Until ${shortDay(currentTerm.advisingDeadline)}` : '',
    },
  ];
  const doneCount = steps.filter((step) => step.state === 'done').length;

  return (
    <SideStat delay={delay} title="Semester setup" badge={`${doneCount} of ${steps.length}`}>
      {steps.map((step) => (
        <Box key={step.label} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.25 }}>
          <Box
            sx={{
              width: 20,
              height: 20,
              flex: 'none',
              boxSizing: 'border-box',
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              color: '#FFFFFF',
              // Done: a glossy red bead; current: a glass bead ringed in red; to do: an empty well
              ...(step.state === 'done'
                ? { bgcolor: RED, backgroundImage: liquid.gloss, boxShadow: liquid.glossInset }
                : step.state === 'current'
                  ? { ...liquid.tile, border: `2px solid ${RED}` }
                  : liquid.groove),
            }}
          >
            {step.state === 'done' && <CheckRounded sx={{ fontSize: 13 }} />}
          </Box>
          <Typography
            component="span"
            sx={{
              flex: 1,
              fontSize: 14,
              fontWeight: step.state === 'current' ? 600 : 400,
              color: step.state === 'todo' ? 'text.disabled' : 'text.primary',
            }}
          >
            {step.label}
          </Typography>
          <Typography component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
            {step.meta}
          </Typography>
        </Box>
      ))}
    </SideStat>
  );
}

/* ─────────────── Coordinator + Admin ─────────────── */

function StaffHome({ user, term }) {
  const navigate = useNavigate();
  // Up to 100 students is plenty for the course data; a summary endpoint can replace this later
  const { data, meta, loading, error, reload } = useFetch(
    () => studentsApi.list({ limit: 100 }),
    [],
  );
  const students = data ?? [];
  const attention = students.filter((s) =>
    ATTENTION_STATUSES.includes(s.studentProfile?.workflowStatus),
  );
  const total = meta?.total ?? students.length;
  const isAdmin = user.role === ROLES.ADMIN;
  const { done, parts } = progressParts(students);
  const open = (student) => navigate(`/students?selected=${student._id}`);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <Box sx={layout}>
      <Box sx={column}>
        <Box sx={tiles}>
          <StatTile
            hero
            delay={0.05}
            icon={GroupsRounded}
            label="Students this term"
            value={total}
            badge={term?.name}
            loading={loading}
            to="/students"
          />
          <StatTile
            delay={0.1}
            icon={PriorityHighRounded}
            label="Need attention"
            value={attention.length}
            badge={total ? `${Math.round((attention.length / total) * 100)}% of students` : null}
            loading={loading}
            to="/students"
          />
          <StatTile
            delay={0.15}
            icon={CheckRounded}
            label="Schedules done"
            value={done}
            badge={`${Math.round(parts[0].value)}%`}
            loading={loading}
            to="/student-schedules"
          />
        </Box>

        <OverviewCard delay={0.2}>
          <CardTitle
            right={
              <Legend
                items={[
                  ['Done', RED],
                  ['Current', ROSE],
                  ['Stuck', GOLD],
                ]}
              />
            }
          >
            Where students are
          </CardTitle>
          {loading ? (
            <Skeleton variant="rounded" height={190} />
          ) : attention.length ? (
            <StepsGrid students={attention.slice(0, 7)} onOpen={open} />
          ) : (
            <EmptyState
              icon={CheckRounded}
              title="Nothing needs attention"
              description="Every student is on track right now."
              sx={{ py: 1.5 }}
            />
          )}
        </OverviewCard>

        <KeyDatesCard term={term} delay={0.3} />
      </Box>

      <Box sx={column}>
        <OverviewCard delay={0.15}>
          <CardTitle
            right={
              <Box component="span" sx={{ fontSize: 15, fontWeight: 600 }}>
                {Math.round(parts[0].value)}%
              </Box>
            }
          >
            {isAdmin ? 'Semester readiness' : 'Advising progress'}
          </CardTitle>
          {loading ? <Skeleton variant="rounded" height={80} /> : <SplitBars parts={parts} />}
        </OverviewCard>

        <StackedList
          delay={0.25}
          title="Needs attention"
          badge={loading ? null : attention.length}
          loading={loading}
          empty="Nothing needs attention right now."
          items={attention.slice(0, 5).map((student) => {
            const status = student.studentProfile?.workflowStatus;
            return {
              key: student._id,
              title: student.fullName,
              meta: `${labelFor(status)} · ${formatRelative(student.studentProfile?.workflowUpdatedAt)}`,
              mark: status === 'REOPENED' ? 'red' : status === 'NOT_STARTED' ? 'todo' : 'warn',
              onClick: () => open(student),
            };
          })}
          footer={
            attention.length > 5 && (
              <Link
                component={RouterLink}
                to="/students"
                sx={{ display: 'inline-block', mt: 1.25, fontSize: 14 }}
              >
                All {attention.length} students →
              </Link>
            )
          }
        />

        {isAdmin ? (
          <SemesterSetup delay={0.35} />
        ) : (
          <AdvisorLoad students={students} loading={loading} delay={0.35} />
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
  const waiting = students.filter((s) =>
    ADVISOR_ACTION.includes(s.studentProfile?.workflowStatus ?? 'NOT_STARTED'),
  );
  const { parts } = progressParts(students);
  const emailList = (emails.data ?? []).slice(0, 5);
  const emailTotal = emails.meta?.total ?? 0;
  const nextDraft = waiting[0];
  const open = (student) => navigate(`/advising-students/${student._id}`);

  return (
    <Box sx={layout}>
      <Box sx={column}>
        <Box sx={tiles}>
          <StatTile
            hero
            delay={0.05}
            icon={GroupsRounded}
            label={isMember ? 'Your advising students' : 'Advising system'}
            value={isMember ? students.length : 'Not a member'}
            badge={term?.name}
            loading={mine.loading}
            to={isMember ? '/advising-students' : undefined}
          />
          <StatTile
            delay={0.1}
            icon={PriorityHighRounded}
            label="Waiting on you"
            value={isMember ? waiting.length : '—'}
            badge={isMember ? 'Drafts & requests' : null}
            loading={mine.loading}
            to={isMember ? '/advising-students' : undefined}
          />
          <StatTile
            delay={0.15}
            icon={MailOutlineRounded}
            label="Inbox"
            value={emailTotal}
            badge={emailList[0] && `Latest ${shortDay(emailList[0].createdAt)}`}
            loading={emails.loading}
            to="/inbox"
          />
        </Box>

        <OverviewCard delay={0.2}>
          <CardTitle
            right={
              <Legend
                items={[
                  ['Done', RED],
                  ['Current', ROSE],
                  ['Stuck', GOLD],
                ]}
              />
            }
          >
            Your advising students
          </CardTitle>
          {mine.loading ? (
            <Skeleton variant="rounded" height={190} />
          ) : students.length ? (
            <StepsGrid students={students.slice(0, 8)} onOpen={open} />
          ) : (
            <EmptyState
              icon={GroupsRounded}
              title="No advising students yet"
              description={
                isMember
                  ? 'No advising students are assigned to you yet.'
                  : 'You are not in the advising system, so no advising students are assigned to you. A coordinator can add you.'
              }
              sx={{ py: 1.5 }}
            />
          )}
          {students.length > 8 && (
            <Link
              component={RouterLink}
              to="/advising-students"
              sx={{ display: 'inline-block', mt: 1.75, fontSize: 14 }}
            >
              All {students.length} students →
            </Link>
          )}
        </OverviewCard>

        <KeyDatesCard term={term} delay={0.3} />
      </Box>

      <Box sx={column}>
        <OverviewCard delay={0.15}>
          <CardTitle
            right={
              <Box component="span" sx={{ fontSize: 15, fontWeight: 600 }}>
                {Math.round(parts[0].value)}%
              </Box>
            }
          >
            Your caseload
          </CardTitle>
          {mine.loading ? <Skeleton variant="rounded" height={80} /> : <SplitBars parts={parts} />}
        </OverviewCard>

        <StackedList
          delay={0.25}
          title="Latest emails"
          badge={emails.loading ? null : emailTotal}
          loading={emails.loading}
          empty="No emails yet."
          items={emailList.map((email) => ({
            key: email._id,
            title: email.subject,
            meta: formatShortDateTime(email.createdAt),
            mark: 'now',
            onClick: () => navigate(`/inbox/${email._id}`),
          }))}
          footer={
            <Link
              component={RouterLink}
              to="/inbox"
              sx={{ display: 'inline-block', mt: 1.25, fontSize: 14 }}
            >
              Open inbox →
            </Link>
          }
        />

        {isMember && (
          <SideStat
            delay={0.35}
            title="Next to do"
            badge={term?.advisingDeadline && shortDay(term.advisingDeadline)}
            value={nextDraft ? nextDraft.fullName : 'All caught up'}
            loading={mine.loading}
            note={
              nextDraft
                ? `${labelFor(nextDraft.studentProfile?.workflowStatus ?? 'NOT_STARTED')}${term?.advisingDeadline ? ` · before the ${shortDay(term.advisingDeadline)} deadline` : ''}`
                : 'Nothing is waiting on you.'
            }
            to={nextDraft ? `/advising-students/${nextDraft._id}` : undefined}
          />
        )}
      </Box>
    </Box>
  );
}

/** Role home (option A "Overview"): stat tiles, a heat-grid, key dates and a right rail per role. */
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

  // Students get the line for their current status ("Your schedule is ready for review …")
  let line = ROLE_LINE[roleKey] ?? '';
  if (isStudent) {
    const status = user.studentProfile?.workflowStatus ?? 'NOT_STARTED';
    const copy = STUDENT_HERO[status];
    const [title] = Array.isArray(copy) ? copy : (copy?.[roleKey] ?? []);
    if (title) line = `${title}.`;
  }

  return (
    // Home is denser than other pages, so it is a little smaller on large screens; laptops are
    // already scaled down by the app-wide zoom (theme/uiZoom.js), so never go below that
    <Box sx={{ zoom: { xs: 1, md: homeZoom() } }}>
      <PageLayout
        title="Home"
        subtitle={
          <>
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                fontSize: 12,
                px: 1.5,
                py: 0.5,
                mr: 1.25,
                borderRadius: 999,
                ...liquid.tile,
                position: 'static',
                color: 'text.secondary',
                verticalAlign: 'middle',
              }}
            >
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </Box>
            {greeting()}, {firstName}. {line}
          </>
        }
      >
        {isStudent && <StudentHome user={user} term={term} />}
        {(user.role === ROLES.COORDINATOR || user.role === ROLES.ADMIN) && (
          <StaffHome user={user} term={term} />
        )}
        {user.role === ROLES.ADVISOR && (
          <AdvisorHome user={user} term={term} isMember={isAdvisingMember} />
        )}
      </PageLayout>
    </Box>
  );
}

function homeZoom() {
  const appZoom =
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;
  return Math.min(appZoom, 0.85) / appZoom;
}
