import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import LayersRounded from '@mui/icons-material/LayersRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import PersonOffRounded from '@mui/icons-material/PersonOffRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import { ROLES, STUDENT_TYPES, WALLET_TX_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily } from '../../../theme/tokens';
import { formatDate, formatMoney, formatRelative } from '../../../utils/format';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { academicTermsApi } from '../../academicTerms/api';
import { advisorEmailsApi } from '../../advisorEmails/api';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { coursesApi } from '../../courses/api';
import { notificationsApi } from '../../notifications/api';
import { offeringsApi } from '../../offerings/api';
import { getMySchedulingPreferences } from '../../preferences/api';
import { profileApi } from '../../profile/api';
import { registrationApi } from '../../registration/api';
import { schedulesApi } from '../../schedules/api';
import { currentCairoDay, scheduleDays, weeklyMeetings } from '../../schedules/scheduleCalendar';
import { studentsApi } from '../../students/api';
import { usersApi } from '../../users/api';
import { walletApi } from '../../wallet/api';
import { welcomeApi } from '../../welcome/api';
import { keyDateTiles } from '../../welcome/welcomeData';
import {
  Bar,
  CardTitle,
  DetailRows,
  FigureCard,
  FillList,
  HeroCard,
  HomeCard,
  HomeFrame,
  HomeHeader,
  KeyDatesStrip,
  NoteTile,
  PeopleTiles,
  PillLink,
  RowList,
  SessionLegend,
  StageBoard,
  Tag,
  TodoCard,
  WeekBoard,
} from '../components/Overview';
import {
  ATTENTION_STATUSES,
  DONE_STATUSES,
  JOURNEYS,
  STAGES,
  STEP_HINTS,
  STUDENT_HERO,
  studentJourney,
} from '../homeData';

const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];
// Statuses where the advisor has to act
const ADVISOR_ACTION = ['NOT_STARTED', 'DRAFT', 'CHANGE_REQUEST_PENDING', 'REOPENED'];
// Who an advising student is waiting on, by status
const BALL = [
  ['You', ADVISOR_ACTION],
  ['The student', ['READY_FOR_STUDENT_REVIEW', 'AWAITING_PAYMENT_CHOICE']],
  ['The coordinator', ['PENDING_APPROVAL', 'READY_TO_PROCESS', 'DEFERRED_TO_NEXT_INSTALLMENT']],
  ['Done', ['PROCESSED']],
];
const STUCK = ['REOPENED', 'CHANGE_REQUEST_PENDING', 'AWAITING_PAYMENT_CHOICE'];

const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const statusOf = (student) => student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
const updatedOf = (student) => student.studentProfile?.workflowUpdatedAt;
const oldestFirst = (a, b) => new Date(updatedOf(a) ?? 0) - new Date(updatedOf(b) ?? 0);
const toMin = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const daysUntil = (value) => {
  const day = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  return Math.round((day(value) - day(new Date())) / 86_400_000);
};
const inDays = (value) => {
  const days = daysUntil(value);
  return days < 0 ? 'Passed' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`;
};

/** The next meeting from now (Cairo time) and how many minutes away it is, or null */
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
  for (let offset = 0; offset < 7; offset += 1) {
    const day = today < 0 ? offset : (today + offset) % 6;
    if (today < 0 && offset >= 6) break;
    const candidates = meetings
      .filter((m) => scheduleDays.indexOf(m.day) === day)
      .filter((m) => offset > 0 || today < 0 || toMin(m.startTime) > minutes)
      .sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
    if (candidates.length) {
      // Days ahead in the calendar (Friday sits between Thursday and Saturday)
      const calendarDays = today < 0 ? offset + 1 : offset + (today + offset >= 6 ? 1 : 0);
      return {
        meeting: candidates[0],
        away: calendarDays * 1440 + toMin(candidates[0].startTime) - minutes,
      };
    }
  }
  return null;
}

/** "in 1h 20m" today, otherwise "Sat 08:15"; "Starts 24 Oct" before teaching begins */
function countdown(next, term) {
  if (term?.teachingStartDate && daysUntil(term.teachingStartDate) > 0) {
    return `Starts ${shortDay(term.teachingStartDate)}`;
  }
  if (next.away < 1440) {
    const h = Math.floor(next.away / 60);
    const m = next.away % 60;
    return `in ${[h && `${h}h`, (m || !h) && `${m}m`].filter(Boolean).join(' ')}`;
  }
  return `${labelFor(next.meeting.day).slice(0, 3)} ${next.meeting.startTime}`;
}

/** The next key date as a top-row figure (when there is no class or wallet to show) */
function NextDateCard({ term, delay }) {
  const next = keyDateTiles(term).find((item) => item.highlight);
  return (
    <FigureCard
      delay={delay}
      icon={EventRounded}
      label={next?.label ?? 'Key dates'}
      value={next ? next.date : 'Not set yet'}
      tag={next?.when}
      tagTone="red"
    />
  );
}

/* ─────────────── Students (Normal + Advising) ─────────────── */

/** The hero's buttons for a student's status: they link to the existing flows */
function studentActions(type, status, swapOpen) {
  const link = (label, to, tone = 'white') => (
    <PillLink key={label} to={to} tone={tone}>
      {label}
    </PillLink>
  );
  if (type === 'ADVISING') {
    if (status === 'READY_FOR_STUDENT_REVIEW') {
      return [link('Accept', '/my-schedule'), link('Request a change', '/my-schedule', 'glass')];
    }
    if (status === 'AWAITING_PAYMENT_CHOICE') return link('Choose how to pay', '/my-schedule');
    if (['NOT_STARTED', 'DRAFT', 'REOPENED'].includes(status)) {
      return link('Scheduling preferences', '/preferences');
    }
    return link('My schedule', '/my-schedule');
  }
  if (status === 'NOT_STARTED') return link('Notifications', '/notifications');
  if (status === 'SWAP_REQUEST_OPEN') {
    return [
      link('View my swap request', '/eligible-swap-groups'),
      link('My schedule', '/my-schedule', 'glass'),
    ];
  }
  if (swapOpen && status !== 'SWAP_COMPLETED') {
    return [
      link('Find a student', '/eligible-swap-groups'),
      link('My schedule', '/my-schedule', 'glass'),
    ];
  }
  return link('My schedule', '/my-schedule');
}

const FULL_DAYS = scheduleDays.map((day) => labelFor(day));

function StudentHome({ user, term, header }) {
  const { data: profile } = useFetch(() => profileApi.getMine(), []);
  const student = profile?.studentProfile ?? user.studentProfile ?? {};
  const type = student.studentType === STUDENT_TYPES.ADVISING ? 'ADVISING' : 'NORMAL';
  const advising = type === 'ADVISING';
  const status = student.workflowStatus ?? 'NOT_STARTED';
  const advisor = student.assignedAdvisor;
  const schedule = useFetch(() => schedulesApi.mine(), []);
  const unread = useFetch(() => notificationsApi.list({ status: 'unread', limit: 3 }), []);
  const recent = useFetch(() => notificationsApi.list({ limit: 10 }), []);
  const eligible = useFetch(
    () => (advising ? Promise.resolve({ data: null }) : registrationApi.eligibleGroups()),
    [advising],
  );
  const wallet = useFetch(
    () => (advising ? walletApi.getBalance() : Promise.resolve({ data: null })),
    [advising],
  );
  const history = useFetch(
    () => (advising ? walletApi.listTransactions({ limit: 1 }) : Promise.resolve({ data: [] })),
    [advising],
  );
  const prefs = useFetch(
    () => (advising ? getMySchedulingPreferences() : Promise.resolve({ data: null })),
    [advising],
  );

  const items = schedule.error ? [] : (schedule.data?.schedule?.items ?? []);
  const group = schedule.data?.schedule?.template;
  const meetings = weeklyMeetings(items);
  const next = nextMeeting(meetings);
  const journey = studentJourney(type, status, term);
  const n = journey.steps.length;
  const current = Math.min(journey.current, n);
  const latestTx = history.data?.[0];
  const swapOpen = Boolean(term?.swapDeadline) && daysUntil(term.swapDeadline) >= 0;
  const preference = prefs.data?.preference;
  const unreadCount = unread.meta?.unreadCount ?? unread.meta?.total ?? 0;

  const copy = STUDENT_HERO[status];
  const [heroTitle] = Array.isArray(copy) ? copy : (copy?.[type] ?? [labelFor(status)]);
  const title = status === 'READY_FOR_STUDENT_REVIEW' ? 'Review your schedule' : heroTitle;
  const stepLine =
    current >= n
      ? `All ${n} steps done`
      : `Step ${current + 1} of ${n} · ${STEP_HINTS[type][current].toLowerCase()}`;
  const deadline = advising
    ? term?.advisingDeadline && `Due ${shortDay(term.advisingDeadline)}`
    : term?.swapDeadline && `Swaps ${swapOpen ? 'until' : 'closed'} ${shortDay(term.swapDeadline)}`;

  // The week: days down the left, the five slots across
  const today = currentCairoDay();
  const rows = scheduleDays.map((day, d) => ({
    key: day,
    label: FULL_DAYS[d],
    today: d === today,
    cells: SLOT_TIMES.map((time) => {
      const meeting = meetings.find((m) => m.day === day && m.startTime === time);
      if (!meeting) return null;
      const code = meeting.course?.code;
      return {
        name: meeting.course?.name,
        code,
        room: meeting.room,
        type: meeting.type,
        group: meeting.groupNumber,
        next: next?.meeting.key === meeting.key,
        title: `${meeting.course?.name ?? code} · ${code} · ${labelFor(meeting.type)} · ${time}–${meeting.endTime}${meeting.room ? ` · ${meeting.room}` : ''}`,
      };
    }),
  }));

  // To do: real tasks only, open ones first
  const todo = [];
  if (advising) {
    if (status === 'READY_FOR_STUDENT_REVIEW') {
      todo.push({
        key: 'review',
        title: 'Accept or request a change',
        meta: 'Your advisor shared your schedule',
        action: { label: 'Review', to: '/my-schedule', primary: true },
      });
    }
    if (status === 'AWAITING_PAYMENT_CHOICE') {
      todo.push({
        key: 'pay',
        title: 'Choose how to pay for extra hours',
        meta: 'Needed before processing',
        action: { label: 'Choose', to: '/my-schedule', primary: true },
      });
    }
    if (!prefs.loading) {
      todo.push(
        preference
          ? {
              key: 'prefs',
              title: 'Scheduling preferences sent',
              meta: `Updated ${formatRelative(preference.updatedAt)}`,
              done: true,
            }
          : {
              key: 'prefs',
              title: 'Submit scheduling preferences',
              meta: `Helps your advisor${term?.advisingDeadline ? ` · due ${shortDay(term.advisingDeadline)}` : ''}`,
              action: { label: 'Start', to: '/preferences', primary: true },
            },
      );
    }
  } else if (meetings.length) {
    if (status === 'SWAP_REQUEST_OPEN') {
      todo.push({
        key: 'swap',
        title: 'Your swap request is open',
        meta: 'Waiting for a student who takes exactly your courses',
        action: { label: 'View', to: '/eligible-swap-groups', primary: true },
      });
    } else if (swapOpen && status !== 'SWAP_COMPLETED') {
      todo.push({
        key: 'swap',
        title: 'Find a student to swap with',
        meta: `Trade whole tutorial schedules · until ${shortDay(term.swapDeadline)}`,
        action: { label: 'Find', to: '/eligible-swap-groups', primary: true },
      });
    }
    todo.push({
      key: 'week',
      title: 'Check your week',
      meta: `${plural(items.length, 'course')} · ${plural(meetings.length, 'class', 'classes')} a week`,
      action: { label: 'Open', to: '/my-schedule' },
    });
  }
  if (!unread.loading) {
    todo.push(
      unreadCount
        ? {
            key: 'notes',
            title: `Read ${plural(unreadCount, 'new notification')}`,
            meta: (unread.data ?? []).map((note) => note.title).join(' · '),
            action: { label: 'Open', to: '/notifications' },
          }
        : { key: 'notes', title: 'No new notifications', meta: "You're up to date", done: true },
    );
  }
  todo.sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)));

  const nextCard = next ? (
    <FigureCard
      delay={0.05}
      icon={ScheduleRounded}
      label="Next class"
      value={`${next.meeting.course?.code ?? ''}${next.meeting.room ? ` · ${next.meeting.room}` : ''}`}
      tag={countdown(next, term)}
      to="/my-schedule"
    />
  ) : (
    <NextDateCard term={term} delay={0.05} />
  );

  const thirdCard = advising ? (
    <FigureCard
      delay={0.1}
      icon={AccountBalanceWalletRounded}
      label="Wallet balance"
      mono
      value={
        wallet.loading ? (
          <Skeleton width={120} />
        ) : wallet.data ? (
          formatMoney(wallet.data.balance)
        ) : (
          '—'
        )
      }
      tag={
        latestTx &&
        `${latestTx.type === WALLET_TX_TYPES.CREDIT ? '+' : '−'}${formatMoney(latestTx.amount).replace('EGP ', '')} ${latestTx.type === WALLET_TX_TYPES.CREDIT ? 'refund' : 'paid'}`
      }
      tagTone={latestTx?.type === WALLET_TX_TYPES.CREDIT ? 'green' : 'red'}
      to="/wallet"
    />
  ) : group ? (
    <FigureCard
      delay={0.1}
      icon={GroupsRounded}
      label="Your tutorial"
      value={`${group.major} ${group.semester} · G${group.groupNumber} T${group.tutorialNumber}`}
      tag={plural(items.length, 'course')}
      to="/my-schedule"
    />
  ) : (
    <FigureCard
      delay={0.1}
      icon={NotificationsNoneRounded}
      label="Notifications"
      value={unread.loading ? <Skeleton width={80} /> : `${unreadCount} unread`}
      tag={unreadCount ? 'New' : undefined}
      tagTone="red"
      to="/notifications"
    />
  );

  const week = (
    <HomeCard delay={0.12} sx={{ flex: 1, gap: 1.25 }}>
      <CardTitle title="This week" right={<SessionLegend />} />
      {schedule.loading ? (
        <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 300 }} />
      ) : (
        <WeekBoard
          cols={SLOT_TIMES}
          rows={rows}
          overlay={
            !meetings.length && (
              <Box
                sx={{
                  bgcolor: '#FFFFFF',
                  borderRadius: '18px',
                  p: '18px 22px',
                  maxWidth: 380,
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.25,
                }}
              >
                <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 18 }}>
                  No timetable yet
                </Typography>
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                  {advising
                    ? 'Your week fills in once your advisor shares your schedule. Tell them what suits you meanwhile.'
                    : 'Your week fills in as soon as your schedule group is published.'}
                </Typography>
                {advising ? (
                  <PillLink tone="ink" to="/preferences">
                    Scheduling preferences
                  </PillLink>
                ) : (
                  <PillLink tone="ink" to="/notifications">
                    Notifications
                  </PillLink>
                )}
              </Box>
            )
          }
        />
      )}
    </HomeCard>
  );

  const side = advising ? (
    <AdvisorCard
      user={user}
      student={student}
      status={status}
      advisor={advisor}
      preference={preference}
      notes={recent.data ?? []}
    />
  ) : (
    <SwapCard
      term={term}
      status={status}
      hasSchedule={meetings.length > 0}
      courses={items.length}
      classes={meetings.length}
      notes={recent.data ?? []}
      groups={eligible.error ? [] : (eligible.data?.groups ?? [])}
    />
  );

  return (
    <HomeFrame
      header={header}
      top={
        <>
          <HeroCard
            badge={deadline}
            line={stepLine}
            title={title}
            actions={studentActions(type, status, swapOpen)}
          />
          {nextCard}
          {thirdCard}
        </>
      }
      main={week}
      todo={
        <TodoCard
          items={todo}
          loading={unread.loading && prefs.loading}
          empty="Nothing to do right now."
        />
      }
      side={side}
      bottom={<KeyDatesStrip term={term} />}
    />
  );
}

const PREF_LABEL = {
  PREFERRED_DAY: (v) => `Prefers ${labelFor(v).slice(0, 3)}`,
  AVOIDED_DAY: (v) => `Avoids ${labelFor(v).slice(0, 3)}`,
  PREFERRED_TIME: (v) => v.replace('-', '–'),
  PREFERRED_GROUP: (v) => `Group ${v}`,
};

/** The advising student's advisor: who, Email, and what the student told them */
function AdvisorCard({ user, student, status, advisor, preference, notes }) {
  const pills = (preference?.items ?? [])
    .map((item) => PREF_LABEL[item.kind]?.(item.value))
    .filter(Boolean)
    .slice(0, 4);
  return (
    <HomeCard delay={0.18} sx={{ flex: 1, gap: 1.25 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Your advisor</Typography>
          <Typography noWrap sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 20 }}>
            {advisor?.fullName ?? 'Not assigned yet'}
          </Typography>
        </Box>
        {advisor && (
          <PillLink
            tone="ink"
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
          >
            Email
          </PillLink>
        )}
      </Box>
      <NoteTile>
        {advisor ? (
          preference ? (
            <>
              <b>
                Your note to {advisor.fullName.split(' ')[0]} ·{' '}
                {formatRelative(preference.updatedAt)}
              </b>
              <br />
              {preference.note || 'No note added to your preferences.'}
            </>
          ) : (
            <>
              <b>No preferences sent yet</b>
              <br />
              Tell your advisor which days and times suit you before they build your schedule.
            </>
          )
        ) : (
          'The coordinator will assign you an advisor. You will get a notification.'
        )}
      </NoteTile>
      <DetailRows
        items={[
          advisor && { label: 'Email', value: advisor.email, mono: true },
          {
            label: 'Your schedule',
            value: `${labelFor(status)} · ${formatRelative(student.workflowUpdatedAt)}`,
          },
          student.academicStanding && {
            label: 'Standing',
            value: labelFor(student.academicStanding),
            tone: student.academicStanding === 'GOOD_STANDING' ? undefined : 'red',
          },
          student.major && {
            label: 'Programme',
            value: `${student.major} · semester ${student.currentSemester}`,
          },
        ].filter(Boolean)}
      />
      <FillList
        title="Recent notifications"
        items={notes.map((note) => ({
          key: note._id,
          title: note.title,
          meta: `${note.isRead ? '' : 'New · '}${formatRelative(note.createdAt)}`,
          to: note.link || '/notifications',
        }))}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {pills.map((label) => (
          <Tag key={label} sx={{ bgcolor: '#F4F3F4', fontWeight: 500 }}>
            {label}
          </Tag>
        ))}
        <PillLink tone="soft" size={12} to="/preferences" sx={{ ml: 'auto' }}>
          {preference ? 'Edit preferences' : 'Add preferences'}
        </PillLink>
      </Box>
    </HomeCard>
  );
}

/** A normal student's swap window: until when, what a swap is, the button */
function SwapCard({ term, status, hasSchedule, courses, classes, notes, groups }) {
  const deadline = term?.swapDeadline;
  const open = deadline && daysUntil(deadline) >= 0;
  return (
    <HomeCard delay={0.18} sx={{ flex: 1, gap: 1.25 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Swap window</Typography>
          <Typography noWrap sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 20 }}>
            {deadline
              ? `${open ? 'Open until' : 'Closed on'} ${shortDay(deadline)}`
              : 'Not set yet'}
          </Typography>
        </Box>
        {open && hasSchedule && status !== 'SWAP_COMPLETED' && (
          <PillLink tone="ink" to="/eligible-swap-groups">
            {status === 'SWAP_REQUEST_OPEN' ? 'My request' : 'Find a student'}
          </PillLink>
        )}
      </Box>
      <DetailRows
        items={[
          { label: 'Your schedule', value: labelFor(status) },
          courses > 0 && { label: 'Courses', value: `${courses} · ${classes} classes a week` },
          deadline && {
            label: 'Swap deadline',
            value: `${shortDay(deadline)} · ${open ? inDays(deadline) : 'closed'}`,
            tone: open ? 'red' : undefined,
          },
        ].filter(Boolean)}
      />
      {open && status !== 'SWAP_COMPLETED' && (
        <FillList
          title="Students in these tutorials can swap with you"
          items={groups.map((g) => ({
            key: g._id,
            title: `${g.major} ${g.semester} · Group ${g.groupNumber} · Tutorial ${g.tutorialNumber}`,
            meta: `Same ${plural(g.items?.length ?? 0, 'course')} as you`,
            to: '/eligible-swap-groups',
          }))}
        />
      )}
      <FillList
        title="Recent notifications"
        items={notes.map((note) => ({
          key: note._id,
          title: note.title,
          meta: `${note.isRead ? '' : 'New · '}${formatRelative(note.createdAt)}`,
          to: note.link || '/notifications',
        }))}
      />
    </HomeCard>
  );
}

/* ─────────────── Shared by staff ─────────────── */

/** Students in the six workflow stages, each a button that opens the student */
function stageColumns(students, onOpen) {
  return STAGES.map((stage) => ({
    label: stage.label,
    tone:
      stage.label === 'Student review' || stage.label === 'Approval & payment' ? 'red' : undefined,
    students: students
      .filter((s) => stage.statuses.includes(statusOf(s)))
      .sort(oldestFirst)
      .map((s) => ({
        key: s._id,
        name: s.fullName,
        meta: formatRelative(updatedOf(s)),
        onClick: () => onOpen(s),
      })),
  }));
}

function StagesPanel({ title, students, total, loading, onOpen }) {
  const done = students.filter((s) => DONE_STATUSES.includes(statusOf(s))).length;
  return (
    <HomeCard delay={0.12} sx={{ flex: 1, gap: 1.25 }}>
      <CardTitle
        title={title}
        right={
          !loading && (
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
              {done} of {total} done · oldest first
            </Typography>
          )
        }
      />
      <StageBoard
        stages={stageColumns(students, onOpen)}
        total={students.length}
        loading={loading}
      />
    </HomeCard>
  );
}

function AdvisorLoadCard({ students, loading }) {
  const byAdvisor = new Map();
  for (const student of students) {
    const advisor = student.studentProfile?.assignedAdvisor;
    if (!advisor) continue;
    const entry = byAdvisor.get(advisor.email) ?? { name: advisor.fullName, count: 0, open: 0 };
    entry.count += 1;
    if (!DONE_STATUSES.includes(statusOf(student))) entry.open += 1;
    byAdvisor.set(advisor.email, entry);
  }
  const advisors = [...byAdvisor.values()].sort((a, b) => b.open - a.open);
  const most = Math.max(1, ...advisors.map((a) => a.count));
  const unassigned = students.filter(
    (s) =>
      s.studentProfile?.studentType === STUDENT_TYPES.ADVISING &&
      !s.studentProfile?.assignedAdvisor,
  ).length;
  return (
    <HomeCard delay={0.18} sx={{ flex: 1, gap: 1.25 }}>
      <CardTitle
        title="Advisor load"
        right={
          <PillLink tone="ink" size={12} to="/advisors">
            Advisors
          </PillLink>
        }
      />
      {loading && <Skeleton variant="rounded" height={120} />}
      {!loading && !advisors.length && (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          No advising students are assigned to an advisor yet.
        </Typography>
      )}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          flex: 1,
          justifyContent: 'space-around',
        }}
      >
        {advisors.slice(0, 5).map((advisor, index) => (
          <Box key={advisor.name}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
              <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
                {advisor.name}
              </Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {plural(advisor.count, 'student')} · {advisor.open} open
              </Typography>
            </Box>
            <Bar value={advisor.count / most} delay={0.35 + index * 0.08} />
          </Box>
        ))}
      </Box>
      {unassigned > 0 && (
        <NoteTile>
          <b>{plural(unassigned, 'advising student')} without an advisor.</b> Assign one from
          Students.
        </NoteTile>
      )}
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

/** The admin's semester setup: term → catalogue → offerings → (groups) → advising window */
function useSemesterSetup(enabled) {
  const terms = useFetch(
    () => (enabled ? academicTermsApi.list(1) : Promise.resolve({ data: [] })),
    [enabled],
  );
  const courses = useFetch(
    () => (enabled ? coursesApi.list(1, 1) : Promise.resolve({ data: [], meta: { total: 0 } })),
    [enabled],
  );
  const currentTerm = terms.data?.find((term) => term.isCurrent);
  const courseCount = courses.meta?.total ?? 0;
  const offerings = useFetch(
    () =>
      currentTerm
        ? offeringsApi.list({ term: currentTerm._id, limit: 100 })
        : Promise.resolve({ data: [], meta: { total: 0 } }),
    [currentTerm?._id],
  );
  const offeringCount = offerings.meta?.total ?? 0;
  const unpublished = (offerings.data ?? []).filter((o) => !o.isPublished).length;
  const steps = [
    {
      key: 'term',
      label: 'Current term set',
      done: Boolean(currentTerm),
      todo: 'Set the current academic term',
    },
    {
      key: 'catalogue',
      label: `${courseCount} courses in the catalogue`,
      done: courseCount > 0,
      todo: 'Add courses to the catalogue',
    },
    {
      key: 'offerings',
      label: `${offeringCount} courses offered`,
      done: offeringCount > 0,
      todo: 'Offer courses for this term',
    },
    {
      key: 'window',
      label: currentTerm?.advisingDeadline
        ? `Advising until ${shortDay(currentTerm.advisingDeadline)}`
        : 'Advising deadline',
      done: Boolean(currentTerm?.advisingDeadline),
      todo: 'Set the advising deadline',
    },
  ];
  return {
    loading: terms.loading || courses.loading,
    offeringsLoading: offerings.loading,
    steps,
    next: steps.find((step) => !step.done),
    doneCount: steps.filter((step) => step.done).length,
    offeringCount,
    unpublished,
  };
}

/* ─────────────── Coordinator + Admin ─────────────── */

function StaffHome({ user, term, header }) {
  const navigate = useNavigate();
  const isAdmin = user.role === ROLES.ADMIN;
  // Up to 100 students is plenty for the counts; a summary endpoint can replace this later
  const { data, meta, loading, error, reload } = useFetch(
    () => studentsApi.list({ limit: 100 }),
    [],
  );
  const setup = useSemesterSetup(isAdmin);
  const users = useFetch(
    () => (isAdmin ? usersApi.list({ limit: 100 }) : Promise.resolve({ data: [], meta: {} })),
    [isAdmin],
  );
  const students = data ?? [];
  const total = meta?.total ?? students.length;
  const open = (student) => navigate(`/students?selected=${student._id}`);
  const openSchedule = (student) => navigate(`/advising-schedules/${student._id}`);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  const attention = students
    .filter((s) => ATTENTION_STATUSES.includes(statusOf(s)))
    .sort(oldestFirst);
  const pending = attention.filter((s) => statusOf(s) === 'PENDING_APPROVAL');
  const stuck = students.filter((s) => STUCK.includes(statusOf(s)));
  const notStarted = students.filter((s) => statusOf(s) === 'NOT_STARTED');
  const badge = term?.advisingDeadline && `Advising due ${shortDay(term.advisingDeadline)}`;

  let hero;
  if (isAdmin) {
    const link = setup.next && SETUP_LINKS[setup.next.key];
    hero = (
      <HeroCard
        loading={setup.loading}
        badge={term?.name}
        line={`Semester setup · ${setup.doneCount} of ${setup.steps.length} steps done`}
        title={setup.next ? setup.next.todo : 'The semester is set up'}
        actions={[
          link ? (
            <PillLink key="next" to={link[0]}>
              Open {link[1].toLowerCase()}
            </PillLink>
          ) : (
            <PillLink key="terms" to="/academic-terms">
              Academic terms
            </PillLink>
          ),
          <PillLink key="students" to="/students" tone="glass">
            Students
          </PillLink>,
        ]}
      />
    );
  } else {
    const first = pending[0] ?? attention[0];
    hero = (
      <HeroCard
        loading={loading}
        badge={badge}
        line={
          pending.length
            ? `Approval queue · oldest ${formatRelative(updatedOf(pending[0]))}`
            : `${plural(attention.length, 'student')} need${attention.length === 1 ? 's' : ''} attention`
        }
        title={
          pending.length
            ? `${plural(pending.length, 'schedule')} awaiting approval`
            : attention.length
              ? 'Students need attention'
              : 'Every student is on track'
        }
        actions={[
          first && (
            <PillLink
              key="first"
              onClick={() =>
                statusOf(first) === 'PENDING_APPROVAL' ? openSchedule(first) : open(first)
              }
            >
              {pending.length ? 'Review' : 'Open'} {first.fullName.split(' ')[0]}
            </PillLink>
          ),
          <PillLink key="all" to="/students" tone="glass">
            All students
          </PillLink>,
        ].filter(Boolean)}
      />
    );
  }

  const usersList = users.data ?? [];
  const inactive = usersList.filter((u) => u.isActive === false);
  const top = isAdmin ? (
    <>
      {hero}
      <FigureCard
        delay={0.05}
        icon={GroupsRounded}
        label="User accounts"
        value={users.loading ? <Skeleton width={80} /> : (users.meta?.total ?? usersList.length)}
        tag={inactive.length ? `${inactive.length} inactive` : 'All active'}
        tagTone={inactive.length ? 'red' : 'green'}
        to="/users"
      />
      <FigureCard
        delay={0.1}
        icon={LayersRounded}
        label="Offered this term"
        value={
          setup.offeringsLoading ? <Skeleton width={80} /> : plural(setup.offeringCount, 'course')
        }
        tag={setup.unpublished ? `${setup.unpublished} unpublished` : 'All published'}
        tagTone={setup.unpublished ? 'gold' : 'green'}
        to="/course-offerings"
      />
    </>
  ) : (
    <>
      {hero}
      <FigureCard
        delay={0.05}
        icon={WarningAmberRounded}
        label="Stuck students"
        value={loading ? <Skeleton width={60} /> : stuck.length}
        tag={stuck.length ? 'Reopened · changes · payment' : 'None'}
        tagTone={stuck.length ? 'gold' : 'green'}
        to="/students"
      />
      <FigureCard
        delay={0.1}
        icon={PersonOffRounded}
        label="Not started"
        value={loading ? <Skeleton width={60} /> : notStarted.length}
        tag={`of ${total} students`}
        to="/students"
      />
    </>
  );

  const todo = isAdmin
    ? [
        ...setup.steps
          .filter((step) => !step.done)
          .map((step) => ({
            key: step.key,
            title: step.todo,
            meta: 'Semester setup',
            action: { label: 'Open', to: SETUP_LINKS[step.key][0], primary: true },
          })),
        ...(setup.unpublished
          ? [
              {
                key: 'unpublished',
                title: `Publish ${plural(setup.unpublished, 'offering')}`,
                meta: 'Students and advisors cannot see them yet',
                action: { label: 'Fix', to: '/course-offerings', primary: true },
              },
            ]
          : []),
        ...(inactive.length
          ? [
              {
                key: 'inactive',
                title: `Review ${plural(inactive.length, 'inactive account')}`,
                meta: inactive.map((u) => u.fullName).join(' · '),
                action: { label: 'Users', to: '/users' },
              },
            ]
          : []),
        ...(notStarted.length
          ? [
              {
                key: 'notstarted',
                title: `${plural(notStarted.length, 'student')} not started`,
                meta: notStarted.map((s) => s.fullName).join(' · '),
                action: { label: 'Students', to: '/students' },
              },
            ]
          : []),
        ...setup.steps
          .filter((step) => step.done)
          .map((step) => ({ key: step.key, title: step.label, meta: 'Semester setup', done: true }))
          .slice(0, 2),
      ]
    : attention.slice(0, 5).map((student) => {
        const status = statusOf(student);
        return {
          key: student._id,
          title: student.fullName,
          meta: `${labelFor(status)} · ${formatRelative(updatedOf(student))}`,
          action:
            status === 'PENDING_APPROVAL'
              ? { label: 'Review', onClick: () => openSchedule(student), primary: true }
              : { label: 'Open', onClick: () => open(student) },
        };
      });

  return (
    <HomeFrame
      header={header}
      top={top}
      main={
        <StagesPanel
          title="Where students are"
          students={students}
          total={total}
          loading={loading}
          onOpen={open}
        />
      }
      todo={
        <TodoCard
          title={isAdmin ? 'To do' : 'Needs attention'}
          items={todo}
          loading={isAdmin ? setup.loading : loading}
          empty="Nothing needs attention right now."
        />
      }
      side={
        isAdmin ? (
          <AccountsCard users={usersList} loading={users.loading} />
        ) : (
          <AdvisorLoadCard students={students} loading={loading} />
        )
      }
      bottom={<KeyDatesStrip term={term} />}
    />
  );
}

const ROLE_ORDER = [ROLES.STUDENT, ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN];

/** The admin's accounts by role, with the share that is inactive */
function AccountsCard({ users, loading }) {
  const most = Math.max(
    1,
    ...ROLE_ORDER.map((role) => users.filter((u) => u.role === role).length),
  );
  return (
    <HomeCard delay={0.18} sx={{ flex: 1, gap: 1.25 }}>
      <CardTitle
        title="Accounts"
        right={
          <PillLink tone="ink" size={12} to="/users">
            Manage users
          </PillLink>
        }
      />
      {loading ? (
        <Skeleton variant="rounded" height={140} />
      ) : (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            flex: 1,
            justifyContent: 'space-around',
          }}
        >
          {ROLE_ORDER.map((role, index) => {
            const list = users.filter((u) => u.role === role);
            const off = list.filter((u) => u.isActive === false).length;
            return (
              <Box key={role}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{labelFor(role)}s</Typography>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                    {list.length}
                    {off ? ` · ${off} inactive` : ''}
                  </Typography>
                </Box>
                <Bar value={list.length / most} delay={0.35 + index * 0.08} />
              </Box>
            );
          })}
        </Box>
      )}
    </HomeCard>
  );
}

/* ─────────────── Advisor ─────────────── */

function AdvisorHome({ user, term, isMember, header }) {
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
  const waiting = students.filter((s) => ADVISOR_ACTION.includes(statusOf(s))).sort(oldestFirst);
  const done = students.filter((s) => DONE_STATUSES.includes(statusOf(s))).length;
  const first = waiting[0];
  const ordered = [...waiting, ...students.filter((s) => !waiting.includes(s))];
  const emailList = emails.data ?? [];
  const emailTotal = emails.meta?.total ?? emailList.length;
  const open = (student) => navigate(`/advising-students/${student._id}`);
  const deadline = term?.advisingDeadline;

  const emailRows = emailList.map((email) => ({
    key: email._id,
    title: email.subject,
    meta: formatRelative(email.createdAt),
    action: { label: 'Open', to: `/inbox/${email._id}` },
  }));

  const inboxCard = (
    <FigureCard
      delay={0.05}
      icon={MailOutlineRounded}
      label="Inbox"
      value={emails.loading ? <Skeleton width={80} /> : plural(emailTotal, 'email')}
      tag={emailList[0] ? `Latest ${formatRelative(emailList[0].createdAt)}` : undefined}
      to="/inbox"
    />
  );

  if (!isMember) {
    return (
      <HomeFrame
        header={header}
        top={
          <>
            <HeroCard
              badge={term?.name}
              line="No advising students are assigned to you"
              title="You're not in the advising system"
              actions={<PillLink to="/inbox">Open inbox</PillLink>}
            />
            {inboxCard}
            <NextDateCard term={term} delay={0.1} />
          </>
        }
        main={
          <HomeCard delay={0.12} sx={{ flex: 1, gap: 1 }}>
            <CardTitle
              title="Inbox"
              right={
                <PillLink tone="ink" size={12} to="/inbox">
                  All emails
                </PillLink>
              }
            />
            {emails.loading ? (
              <Skeleton variant="rounded" height={160} />
            ) : (
              <RowList items={emailRows} max={8} />
            )}
          </HomeCard>
        }
        todo={
          <TodoCard
            items={[
              {
                key: 'join',
                title: 'Ask a coordinator to add you',
                meta: 'Then your advising students appear here',
                action: { label: 'Profile', to: '/profile' },
              },
            ]}
          />
        }
        side={
          <HomeCard delay={0.18} sx={{ flex: 1, gap: 1.25 }}>
            <CardTitle title="What you can still do" />
            <NoteTile sx={{ flex: 1 }}>
              Read the emails Advisa sends you about the advising system, and keep your profile up
              to date for when a coordinator adds you.
            </NoteTile>
          </HomeCard>
        }
        bottom={<KeyDatesStrip term={term} />}
      />
    );
  }

  return (
    <HomeFrame
      header={header}
      top={
        <>
          <HeroCard
            loading={mine.loading}
            badge={deadline && `Due ${shortDay(deadline)}`}
            line={
              first
                ? `Next: ${first.fullName} · ${labelFor(statusOf(first)).toLowerCase()}`
                : 'Nothing is waiting on you'
            }
            title={
              waiting.length
                ? `${plural(waiting.length, 'student')} ${waiting.length === 1 ? 'is' : 'are'} waiting on you`
                : 'All caught up'
            }
            actions={[
              first && (
                <PillLink key="first" to={`/advising-schedules/${first._id}`}>
                  Open {first.fullName.split(' ')[0]}
                </PillLink>
              ),
              <PillLink key="all" to="/advising-students" tone="glass">
                My students
              </PillLink>,
            ].filter(Boolean)}
          />
          {inboxCard}
          <FigureCard
            delay={0.1}
            icon={EventRounded}
            label="Advising deadline"
            value={deadline ? shortDay(deadline) : 'Not set'}
            tag={deadline ? inDays(deadline) : undefined}
            tagTone="red"
          />
        </>
      }
      main={
        <HomeCard delay={0.12} sx={{ flex: 1, gap: 1.25 }}>
          <CardTitle
            title="Your advising students"
            right={
              !mine.loading && (
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                  {done} of {students.length} done · waiting on you first
                </Typography>
              )
            }
          />
          <PeopleTiles
            loading={mine.loading}
            items={ordered.slice(0, ordered.length > 9 ? 8 : 9).map((student) => {
              const status = statusOf(student);
              const step = Math.min(JOURNEYS.ADVISING.stepOf[status] ?? 0, 5);
              const urgent = ADVISOR_ACTION.includes(status);
              return {
                key: student._id,
                name: student.fullName,
                sub: `${student.studentProfile?.studentId ?? ''} · ${student.studentProfile?.major ?? ''} ${student.studentProfile?.currentSemester ?? ''}`,
                status,
                progress: step / 5,
                progressLabel: step >= 5 ? 'All 5 steps done' : `Step ${step + 1} of 5`,
                meta: formatRelative(updatedOf(student)),
                urgent,
                action: { label: urgent ? 'Open' : 'View', onClick: () => open(student) },
              };
            })}
            more={
              ordered.length % 3 !== 0 || ordered.length > 9
                ? {
                    title: 'All your students',
                    sub: 'Search, filter and open any record',
                    label: `Advising students${ordered.length > 9 ? ` (${ordered.length})` : ''}`,
                    to: '/advising-students',
                  }
                : undefined
            }
            empty={
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                Students appear here once the coordinator assigns them to you.
              </Typography>
            }
          />
        </HomeCard>
      }
      todo={
        <TodoCard
          items={waiting.slice(0, 5).map((student) => ({
            key: student._id,
            title: student.fullName,
            meta: `${labelFor(statusOf(student))} · ${formatRelative(updatedOf(student))}`,
            action: { label: 'Open', onClick: () => open(student), primary: true },
          }))}
          loading={mine.loading}
          empty="No student is waiting on you."
        />
      }
      side={
        <HomeCard delay={0.18} sx={{ flex: 1, gap: 0.5 }}>
          <CardTitle
            title="Latest emails"
            right={
              <PillLink tone="ink" size={12} to="/inbox">
                Inbox
              </PillLink>
            }
          />
          {emails.loading ? (
            <Skeleton variant="rounded" height={120} />
          ) : emailRows.length ? (
            <RowList items={emailRows} max={2} />
          ) : (
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>No emails yet.</Typography>
          )}
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1 }}>
            Who each student is waiting on
          </Typography>
          <DetailRows
            items={BALL.map(([label, statuses]) => {
              const count = students.filter((s) => statuses.includes(statusOf(s))).length;
              return {
                key: label,
                label,
                value: mine.loading ? '…' : plural(count, 'student'),
                tone: label === 'You' && count ? 'red' : undefined,
              };
            })}
          />
        </HomeCard>
      }
      bottom={<KeyDatesStrip term={term} />}
    />
  );
}

/** Role Home: the main action first, the week or the student pipeline, a to-do, key dates. */
export default function HomePage() {
  const { user } = useAuth();
  useDocumentTitle('Home');
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);
  const firstName = user.firstName ?? user.fullName?.split(' ')[0];
  const header = <HomeHeader firstName={firstName} />;

  if (user.role === ROLES.STUDENT) return <StudentHome user={user} term={term} header={header} />;
  if (user.role === ROLES.ADVISOR) {
    return (
      <AdvisorHome
        user={user}
        term={term}
        isMember={user.advisorProfile?.isInAdvisingSystem === true}
        header={header}
      />
    );
  }
  return <StaffHome user={user} term={term} header={header} />;
}
