import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { ROLES, STUDENT_TYPES, WALLET_TX_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily } from '../../../theme/tokens';
import { formatDate, formatMoney, formatRelative } from '../../../utils/format';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { notificationsApi } from '../../notifications/api';
import { getMySchedulingPreferences } from '../../preferences/api';
import { profileApi } from '../../profile/api';
import { registrationApi } from '../../registration/api';
import { schedulesApi } from '../../schedules/api';
import { currentCairoDay, scheduleDays, weeklyMeetings } from '../../schedules/scheduleCalendar';
import { walletApi } from '../../wallet/api';
import { welcomeApi } from '../../welcome/api';
import { keyDateTiles } from '../../welcome/welcomeData';
import {
  CardTitle,
  DetailRows,
  FigureCard,
  FillList,
  HomeCard,
  HomeFrame,
  HomeHeader,
  KeyDatesStrip,
  NoteTile,
  PillLink,
  SessionLegend,
  Tag,
  TodoCard,
  WeekBoard,
} from '../components/Overview';
import { STEP_HINTS, STUDENT_HERO, studentJourney } from '../homeData';
import { AdminHome, AdvisorHome, CoordinatorHome } from './StaffHomes';

const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];

const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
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

/** The next step for a student's status, as buttons on the week card's status line */
function studentActions(type, status, swapOpen) {
  const link = (label, to, tone = 'ink') => (
    <PillLink key={label} to={to} tone={tone}>
      {label}
    </PillLink>
  );
  if (type === 'ADVISING') {
    if (status === 'READY_FOR_STUDENT_REVIEW') {
      // REQ-80: the student reviews the shared schedule; there is no accept step to take
      return [
        link('Review schedule', '/my-schedule'),
        link('Request a change', '/my-schedule', 'soft'),
      ];
    }
    if (status === 'AWAITING_PAYMENT_CHOICE') return link('Choose how to pay', '/my-schedule');
    if (['NOT_STARTED', 'DRAFT', 'REOPENED'].includes(status)) {
      return link('Scheduling preferences', '/preferences');
    }
    return link('My schedule', '/my-schedule');
  }
  if (status === 'NOT_STARTED') return link('Notifications', '/notifications');
  if (status === 'SWAP_REQUEST_OPEN') {
    return [link('View my swap request', '/swaps'), link('My schedule', '/my-schedule', 'soft')];
  }
  if (swapOpen && status !== 'SWAP_COMPLETED') {
    return [link('Find a student', '/swaps'), link('My schedule', '/my-schedule', 'soft')];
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
        title: 'Review your schedule',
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
        action: { label: 'View', to: '/swaps', primary: true },
      });
    } else if (swapOpen && status !== 'SWAP_COMPLETED') {
      todo.push({
        key: 'swap',
        title: 'Find a student to swap with',
        meta: `Trade whole tutorial schedules · until ${shortDay(term.swapDeadline)}`,
        action: { label: 'Find', to: '/swaps', primary: true },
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
      {/* What the three cards above the week used to say, on one quiet line */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 3,
          rowGap: 0.5,
          fontSize: 13.5,
          color: 'text.secondary',
        }}
      >
        <span>
          <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>
            {title}
          </Box>
          {stepLine ? ` · ${stepLine}` : ''}
          {deadline ? ` · ${deadline}` : ''}
        </span>
        {[nextCard, thirdCard].map((card) => (
          <Box key={card.props.label} component="span" sx={{ display: 'inline-flex', gap: 0.75 }}>
            {card.props.label}
            <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>
              {card.props.value}
            </Box>
          </Box>
        ))}
        <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
          {studentActions(type, status, swapOpen)}
        </Box>
      </Box>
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
function AdvisorCard({ user, student, status, advisor, preference }) {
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
          // the programme is on the profile; leaving it out keeps the preferences below in view
        ].filter(Boolean)}
      />
      {/* recent notifications are in To do; a second list here did not fit the card */}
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
          <PillLink tone="ink" to="/swaps">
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
            to: '/swaps',
          }))}
        />
      )}
      {!(open && status !== 'SWAP_COMPLETED' && groups.length > 0) && (
        <FillList
          title="Recent notifications"
          items={notes.map((note) => ({
            key: note._id,
            title: note.title,
            meta: `${note.isRead ? '' : 'New · '}${formatRelative(note.createdAt)}`,
            to: note.link || '/notifications',
          }))}
        />
      )}
    </HomeCard>
  );
}

/** Role Home: students see their week; advisors, coordinators and admins their own boards. */
export default function HomePage() {
  const { user } = useAuth();
  useDocumentTitle('Home');
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);
  const firstName = user.firstName ?? user.fullName?.split(' ')[0];

  if (user.role === ROLES.STUDENT) {
    return <StudentHome user={user} term={term} header={<HomeHeader firstName={firstName} />} />;
  }
  if (user.role === ROLES.ADVISOR) {
    return (
      <AdvisorHome
        user={user}
        term={term}
        isMember={user.advisorProfile?.isInAdvisingSystem === true}
      />
    );
  }
  if (user.role === ROLES.COORDINATOR) return <CoordinatorHome user={user} term={term} />;
  return <AdminHome user={user} term={term} />;
}
