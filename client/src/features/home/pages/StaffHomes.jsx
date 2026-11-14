import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, monoFamily, palette, sessionTone } from '../../../theme/tokens';
import {
  formatDate,
  formatMoney,
  formatRelative,
  formatShortDateTime,
} from '../../../utils/format';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { academicTermsApi } from '../../academicTerms/api';
import { advisorEmailsApi } from '../../advisorEmails/api';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { coursesApi } from '../../courses/api';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { graduationApi } from '../../graduationPlans/api';
import { offeringsApi } from '../../offerings/api';
import { getStudentSchedulingPreferences } from '../../preferences/api';
import { templatesApi } from '../../scheduleTemplates/api';
import { schedulesApi } from '../../schedules/api';
import { slotChangeRequestsApi } from '../../slotChangeRequests/api';
import { studentsApi } from '../../students/api';
import { usersApi } from '../../users/api';
import { PillLink, Tag } from '../components/Overview';
import {
  DateRows,
  HeroButton,
  HomeTable,
  InkStatus,
  KeyDatesCard,
  MiniTabs,
  OutlinePill,
  TextLink,
  NameWithId,
  RedHero,
  SideCard,
  StaffFrame,
  StaffHeader,
  TaskList,
  TopRow,
  WaitTag,
} from '../components/StaffKit';
import { SEGMENT, daysSince, plural, shortDay } from '../staffData';

// The three staff homes, laid out as docs/approved-designs/AdvisorHome, CoordinatorHome and
// AdminHome: the red hero names the one thing to do next, the black card counts students (or
// accounts), the table is the work itself and the side cards hold the rest.

const statusOf = (student) => student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
const updatedOf = (student) => student.studentProfile?.workflowUpdatedAt;
const oldestFirst = (a, b) => new Date(updatedOf(a) ?? 0) - new Date(updatedOf(b) ?? 0);
const count = (students, statuses) => students.filter((s) => statuses.includes(statusOf(s))).length;
const daysLeft = (value) => Math.ceil((new Date(value) - new Date()) / 86_400_000);
/** "6 days left" until a date, or nothing once it passed */
function leftLabel(value) {
  if (!value || new Date(value) < new Date()) return undefined;
  const days = Math.max(0, daysLeft(value));
  return days === 0 ? 'Closes today' : `${plural(days, 'day')} left`;
}
/** The line over the greeting: the term and when advising closes */
function termLine(term) {
  if (!term) return 'No current term set yet';
  return term.advisingDeadline
    ? `${term.name} · advising closes ${formatShortDateTime(term.advisingDeadline)}`
    : term.name;
}
const idLine = (student) =>
  [
    student.studentProfile?.studentId,
    student.studentProfile?.major,
    student.studentProfile?.currentSemester && `sem ${student.studentProfile.currentSemester}`,
  ]
    .filter(Boolean)
    .join(' · ');

// Status groups of an advising schedule
const NOT_STARTED = ['NOT_STARTED'];
const DRAFTING = ['DRAFT', 'REOPENED', 'CHANGE_REQUEST_PENDING'];
const WITH_STUDENT = ['READY_FOR_STUDENT_REVIEW', 'AWAITING_PAYMENT_CHOICE'];
const APPROVAL = ['PENDING_APPROVAL', 'DEFERRED_TO_NEXT_INSTALLMENT', 'READY_TO_PROCESS'];
const PROCESSED = ['PROCESSED'];

function advisingSegments(students) {
  return [
    { key: 'idle', value: count(students, NOT_STARTED), color: SEGMENT.idle },
    { key: 'draft', value: count(students, DRAFTING), color: SEGMENT.draft },
    { key: 'student', value: count(students, WITH_STUDENT), color: SEGMENT.student },
    { key: 'review', value: count(students, APPROVAL), color: SEGMENT.review },
    { key: 'done', value: count(students, PROCESSED), color: SEGMENT.done },
  ];
}

/* ─────────────── Advisor ─────────────── */

// The advisor acts on these (REQ-62/71-82): build, continue, fix, answer a change, process
const NEEDS_YOU = [
  'NOT_STARTED',
  'REOPENED',
  'CHANGE_REQUEST_PENDING',
  'DRAFT',
  'READY_TO_PROCESS',
  'DEFERRED_TO_NEXT_INSTALLMENT',
];
const WITH_OTHERS = ['READY_FOR_STUDENT_REVIEW', 'AWAITING_PAYMENT_CHOICE', 'PENDING_APPROVAL'];
const TO_BUILD = ['REOPENED', 'CHANGE_REQUEST_PENDING', 'NOT_STARTED', 'DRAFT'];
// [row button, button tone, hero button]
const ACTION = {
  NOT_STARTED: ['Build', 'ink', 'Start building'],
  DRAFT: ['Continue', 'ink', 'Continue building'],
  CHANGE_REQUEST_PENDING: ['Continue', 'ink', 'Answer the change request'],
  REOPENED: ['Fix', 'ink', 'Fix the schedule'],
  READY_TO_PROCESS: ['Process', 'gold', 'Process'],
  DEFERRED_TO_NEXT_INSTALLMENT: ['Process', 'gold', 'Process'],
};
const HERO_VERB = {
  NOT_STARTED: 'Build',
  DRAFT: 'Finish',
  CHANGE_REQUEST_PENDING: 'Update',
  REOPENED: 'Fix',
};
const PREF_LABEL = {
  PREFERRED_DAY: (v) => `prefers ${labelFor(v)}`,
  AVOIDED_DAY: (v) => `wants ${labelFor(v)} off`,
  PREFERRED_TIME: (v) => `prefers ${v.replace('-', '–')}`,
  PREFERRED_GROUP: (v) => `asks for group ${v}`,
};
const SCHEDULE_TABS = [
  { value: 'mine', label: 'Needs you', statuses: NEEDS_YOU },
  { value: 'others', label: 'With others', statuses: WITH_OTHERS },
  { value: 'done', label: 'Processed', statuses: PROCESSED },
];
const scheduleUrl = (student) => `/advising-schedules/${student._id}`;

export function AdvisorHome({ user, term, isMember }) {
  const [tab, setTab] = useState('mine');
  const emails = useFetch(() => advisorEmailsApi.list(1), []);
  const none = () => Promise.resolve({ data: [], meta: { total: 0 } });
  const mine = useFetch(
    () => (isMember ? advisorStudentsApi.list({ advisor: user._id, limit: 100 }) : none()),
    [isMember, user._id],
  );
  // REQ-43: pending slot-change requests of this advisor's students (newest first)
  const slots = useFetch(
    () => (isMember ? slotChangeRequestsApi.staffList({ status: 'PENDING', limit: 100 }) : none()),
    [isMember],
  );
  // REQ-110: the advisor's own graduation plans; drafts have not reached the coordinator
  const plans = useFetch(
    () => (isMember ? graduationApi.list({ limit: 100 }) : none()),
    [isMember],
  );

  const students = mine.data ?? [];
  const toBuild = students
    .filter((s) => TO_BUILD.includes(statusOf(s)))
    .sort(
      (a, b) => TO_BUILD.indexOf(statusOf(a)) - TO_BUILD.indexOf(statusOf(b)) || oldestFirst(a, b),
    );
  const toProcess = students.filter((s) =>
    ['READY_TO_PROCESS', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(statusOf(s)),
  );
  const first = toBuild[0] ?? toProcess.sort(oldestFirst)[0];

  // REQ-59 / REQ-58: the first student's allowance and what they asked for
  const summary = useFetch(
    () => (first ? schedulesApi.advisingSummary(first._id) : Promise.resolve({ data: null })),
    [first?._id],
  );
  const prefs = useFetch(
    () => (first ? getStudentSchedulingPreferences(first._id) : Promise.resolve({ data: null })),
    [first?._id],
  );

  const emailList = emails.data ?? [];
  const emailTotal = emails.meta?.total ?? emailList.length;
  const deadline = term?.advisingDeadline;
  const header = (
    <StaffHeader firstName={user.firstName ?? user.fullName?.split(' ')[0]} line={termLine(term)} />
  );

  if (!isMember) {
    // REQ-11/12: outside the advising system an advisor only has the inbox and the term dates
    return (
      <StaffFrame
        header={header}
        fill={emailList.length >= 5}
        top={
          <TopRow>
            <RedHero
              eyebrow="No advising students are assigned to you"
              title="You're not in the advising system"
              detail="Ask a coordinator to add you. Your students then appear here."
              actions={[
                <HeroButton key="inbox" primary to="/inbox">
                  Open inbox
                </HeroButton>,
                <HeroButton key="profile" to="/profile">
                  Profile
                </HeroButton>,
              ]}
            />
            <InkStatus
              label="Inbox"
              loading={emails.loading}
              value={emailTotal}
              suffix={emailTotal === 1 ? 'email' : 'emails'}
              rows={[
                {
                  label: 'Latest',
                  value: emailList[0] ? formatRelative(emailList[0].createdAt) : 'None yet',
                },
                { label: 'Advising students', value: 0 },
              ]}
            />
          </TopRow>
        }
        main={<EmailTable emails={emailList} loading={emails.loading} />}
        aside={
          <>
            <SideCard title="What you can still do">
              <TaskList
                items={[
                  {
                    key: 'join',
                    title: 'Ask a coordinator to add you',
                    meta: 'Then your advising students appear here',
                    action: { label: 'Profile', to: '/profile' },
                  },
                  {
                    key: 'inbox',
                    title: 'Read the emails Advisa sends you',
                    meta: 'About the advising system',
                    action: { label: 'Inbox', to: '/inbox' },
                  },
                ]}
              />
            </SideCard>
            <KeyDatesCard term={term} sx={{ flex: 1 }} />
          </>
        }
      />
    );
  }

  if (mine.error) return <ErrorState error={mine.error} onRetry={mine.reload} />;

  // The hero
  const firstStatus = first && statusOf(first);
  const profile = summary.data?.student;
  const allowance = summary.data?.creditHourAllowance;
  const preference = prefs.data?.preference;
  const detail = first
    ? [
        first.studentProfile?.advisingReason && labelFor(first.studentProfile.advisingReason),
        profile?.academicStanding &&
          profile.academicStanding !== first.studentProfile?.advisingReason &&
          labelFor(profile.academicStanding),
        allowance?.allowed && `up to ${allowance.allowed} credit hours`,
        ...(preference?.items ?? [])
          .map((item) => PREF_LABEL[item.kind]?.(item.value))
          .filter(Boolean)
          .slice(0, 2),
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;
  const firstName = first?.fullName;
  const heroTitle = !first
    ? 'Nothing is waiting on you'
    : HERO_VERB[firstStatus]
      ? `${HERO_VERB[firstStatus]} ${firstName}'s schedule`
      : `Process ${firstName}'s schedule`;
  const eyebrow = toBuild.length
    ? `Next up · ${plural(toBuild.length, 'student')} still need${toBuild.length === 1 ? 's' : ''} a schedule`
    : toProcess.length
      ? `Next up · ${plural(toProcess.length, 'schedule')} ready to process`
      : `All ${plural(students.length, 'student')} are with the student, the coordinator or done`;

  const processed = count(students, PROCESSED);
  const rowsByTab = Object.fromEntries(
    SCHEDULE_TABS.map((t) => [
      t.value,
      students
        .filter((s) => t.statuses.includes(statusOf(s)))
        .sort((a, b) =>
          t.value === 'mine'
            ? NEEDS_YOU.indexOf(statusOf(a)) - NEEDS_YOU.indexOf(statusOf(b)) || oldestFirst(a, b)
            : oldestFirst(a, b),
        )
        .map((s) => ({ ...s, key: s._id })),
    ]),
  );
  const rows = rowsByTab[tab];

  // Also waiting on you
  const pendingSlots = slots.data ?? [];
  const oldestSlot = pendingSlots[pendingSlots.length - 1];
  const slotTotal = slots.meta?.total ?? pendingSlots.length;
  const drafts = (plans.data ?? []).filter((plan) => plan.status === 'DRAFT');
  const waiting = [
    slotTotal > 0 && {
      key: 'slots',
      title: plural(slotTotal, 'slot-change request'),
      meta: oldestSlot
        ? `Oldest from ${oldestSlot.student?.fullName ?? 'a student'}, ${formatRelative(oldestSlot.createdAt)}`
        : undefined,
      action: { label: 'Review', to: '/advising-slot-change-requests' },
    },
    drafts.length > 0 && {
      key: 'plans',
      title: `${plural(drafts.length, 'graduation plan draft')}`,
      meta: 'Not sent to the coordinator yet',
      action: { label: 'Open', to: '/graduation-plans' },
    },
    emailTotal > 0 && {
      key: 'emails',
      title: plural(emailTotal, 'email'),
      meta: emailList[0] ? `Latest: ${emailList[0].subject}` : undefined,
      action: { label: 'Inbox', to: '/inbox' },
    },
  ].filter(Boolean);

  return (
    <StaffFrame
      header={header}
      fill={rows.length >= 5}
      top={
        <TopRow>
          <RedHero
            loading={mine.loading}
            eyebrow={eyebrow}
            title={heroTitle}
            detail={detail}
            note={leftLabel(deadline)}
            actions={[
              first && (
                <HeroButton key="start" primary to={scheduleUrl(first)}>
                  {ACTION[firstStatus]?.[2] ?? 'Open'}
                </HeroButton>
              ),
              <HeroButton key="pick" to="/advising-students">
                {first ? 'Pick another student' : 'My students'}
              </HeroButton>,
            ].filter(Boolean)}
          />
          <InkStatus
            loading={mine.loading}
            label={`Your ${plural(students.length, 'student')}`}
            value={processed}
            suffix={`of ${students.length} processed`}
            segments={advisingSegments(students)}
            rows={[
              { label: 'Not started', value: count(students, NOT_STARTED) },
              { label: 'Draft, still building', value: count(students, DRAFTING) },
              { label: 'With the student', value: count(students, WITH_STUDENT) },
              { label: 'Approval and processing', value: count(students, APPROVAL) },
            ]}
          />
        </TopRow>
      }
      main={
        <HomeTable
          key={tab}
          title="Schedules"
          loading={mine.loading}
          end={
            <MiniTabs
              label="Schedules"
              value={tab}
              onChange={setTab}
              items={SCHEDULE_TABS.map((t) => ({
                value: t.value,
                label: t.label,
                count: rowsByTab[t.value].length,
              }))}
            />
          }
          rows={rows}
          empty={
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {students.length
                ? 'No schedule here right now.'
                : 'Students appear here once the coordinator assigns them to you.'}
            </Typography>
          }
          columns={[
            {
              key: 'student',
              header: 'Student',
              width: 'minmax(170px, 1.4fr)',
              render: (s) => (
                <>
                  <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>
                    {s.fullName}
                  </Typography>
                  <Typography
                    noWrap
                    sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}
                  >
                    {idLine(s)}
                  </Typography>
                </>
              ),
            },
            {
              key: 'reason',
              header: 'Why advising',
              width: 'minmax(110px, 1fr)',
              render: (s) => labelFor(s.studentProfile?.advisingReason),
            },
            {
              key: 'status',
              header: 'Schedule',
              width: 'minmax(150px, 1.1fr)',
              render: (s) => <StatusChip status={statusOf(s)} size="small" />,
            },
            {
              key: 'updated',
              header: 'Last change',
              width: 'minmax(90px, .8fr)',
              render: (s) => (
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                  {formatRelative(updatedOf(s))}
                </Typography>
              ),
            },
            {
              key: 'action',
              header: '',
              width: '96px',
              align: 'right',
              render: (s) => {
                const [label, tone] = ACTION[statusOf(s)] ?? ['View'];
                return tone ? (
                  <PillLink tone={tone} size={12} to={scheduleUrl(s)}>
                    {label}
                  </PillLink>
                ) : (
                  <OutlinePill to={scheduleUrl(s)}>{label}</OutlinePill>
                );
              },
            },
          ]}
        />
      }
      aside={
        <>
          <SideCard title="Also waiting on you">
            <TaskList
              items={waiting}
              loading={slots.loading || plans.loading || emails.loading}
              empty="Nothing else is waiting on you."
            />
          </SideCard>
          <KeyDatesCard term={term} sx={{ flex: 1 }} />
        </>
      }
    />
  );
}

/** The advisor's emails as the main table (advisors outside the advising system) */
function EmailTable({ emails, loading }) {
  return (
    <HomeTable
      title="Inbox"
      loading={loading}
      rows={emails.map((email) => ({ ...email, key: email._id }))}
      end={<TextLink to="/inbox">All emails</TextLink>}
      empty={<Typography sx={{ fontSize: 13, color: 'text.secondary' }}>No emails yet.</Typography>}
      columns={[
        {
          key: 'subject',
          header: 'Subject',
          width: 'minmax(0, 2fr)',
          render: (email) => (
            <Typography noWrap title={email.subject} sx={{ fontSize: 14, fontWeight: 600 }}>
              {email.subject}
            </Typography>
          ),
        },
        {
          key: 'when',
          header: 'Received',
          width: 'minmax(0, 1fr)',
          render: (email) => (
            <Typography sx={{ fontFamily: monoFamily, fontSize: 12 }}>
              {formatDate(email.createdAt)}
            </Typography>
          ),
        },
        {
          key: 'open',
          header: '',
          width: '80px',
          align: 'right',
          render: (email) => (
            <PillLink tone="ink" size={12} to={`/inbox/${email._id}`}>
              Open
            </PillLink>
          ),
        },
      ]}
    />
  );
}

/* ─────────────── Coordinator ─────────────── */

/** Every page of the exit-exam requests (the endpoint takes only a page), up to 5 pages */
async function allExitRequests() {
  const first = await graduationApi.exits(1);
  const pages = Math.min(5, Math.ceil((first.meta?.total ?? 0) / (first.meta?.limit || 20)));
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => graduationApi.exits(i + 2)),
  );
  return { data: [first, ...rest].flatMap((page) => page.data ?? []) };
}

const KIND_PLURAL = {
  'Extra hours': 'extra-hours request',
  'Graduation plan': 'graduation plan',
  'Exit exam': 'exit exam',
  'Slot change': 'slot change',
  'Schedule approval': 'schedule approval',
};

export function CoordinatorHome({ user, term }) {
  const students = useFetch(
    () => studentsApi.list({ studentType: STUDENT_TYPES.ADVISING, limit: 100 }),
    [],
  );
  // REQ-86: pending extra-hours requests · REQ-112: submitted graduation plans · REQ-115: exit
  // exams · REQ-43: pending slot changes · REQ-28: schedule groups
  const extra = useFetch(() => extraHoursReviewApi.list({ decision: 'PENDING', limit: 100 }), []);
  const plans = useFetch(() => graduationApi.list({ status: 'SUBMITTED', limit: 100 }), []);
  const exits = useFetch(allExitRequests, []);
  const slots = useFetch(
    () => slotChangeRequestsApi.staffList({ status: 'PENDING', limit: 100 }),
    [],
  );
  const groups = useFetch(() => templatesApi.list({ limit: 100 }), []);

  if (students.error) return <ErrorState error={students.error} onRetry={students.reload} />;

  const list = students.data ?? [];
  const total = students.meta?.total ?? list.length;
  const header = (
    <StaffHeader firstName={user.firstName ?? user.fullName?.split(' ')[0]} line={termLine(term)} />
  );

  const requests = [
    ...(extra.data ?? []).map((r) => ({
      key: `x${r._id}`,
      kind: 'Extra hours',
      detail: `${r.requestedHours} hrs · ${formatMoney(r.totalCost)}`,
      student: r.student,
      from: r.advisor?.fullName,
      since: r.createdAt,
      action: { label: 'Review', to: `/extra-hours-review/${r._id}` },
    })),
    ...(plans.data ?? []).map((p) => ({
      key: `g${p._id}`,
      kind: 'Graduation plan',
      detail: `version ${p.version}`,
      student: p.student,
      from: p.advisor?.fullName,
      since: p.submittedAt ?? p.updatedAt,
      action: { label: 'Review', to: `/graduation-plans/${p._id}` },
    })),
    ...(exits.data ?? [])
      .filter((e) => e.status === 'PENDING')
      .map((e) => ({
        key: `e${e._id}`,
        kind: 'Exit exam',
        detail: e.course?.code,
        student: e.student,
        from: e.advisor?.fullName,
        since: e.createdAt,
        action: { label: 'Decide', to: '/exit-exams' },
      })),
    ...(slots.data ?? []).map((r) => ({
      key: `s${r._id}`,
      kind: 'Slot change',
      detail: [
        r.originalSlot?.course?.code,
        r.originalSlot?.type && labelFor(r.originalSlot.type).toLowerCase(),
      ]
        .filter(Boolean)
        .join(' '),
      student: r.student,
      from: 'Student',
      since: r.createdAt,
      action: { label: 'Review', to: `/advising-slot-change-requests/${r._id}` },
    })),
    ...list
      .filter((s) => statusOf(s) === 'PENDING_APPROVAL')
      .map((s) => ({
        key: `a${s._id}`,
        kind: 'Schedule approval',
        detail: [
          s.studentProfile?.major,
          s.studentProfile?.currentSemester && `sem ${s.studentProfile.currentSemester}`,
        ]
          .filter(Boolean)
          .join(' '),
        student: s,
        from: s.studentProfile?.assignedAdvisor?.fullName,
        since: updatedOf(s),
        action: { label: 'Review', to: `/advising-schedules/${s._id}` },
      })),
  ].sort((a, b) => new Date(a.since ?? 0) - new Date(b.since ?? 0));
  const requestsLoading =
    extra.loading || plans.loading || exits.loading || slots.loading || students.loading;
  const oldest = requests[0];
  const oldestDays = oldest ? daysSince(oldest.since) : 0;
  const kinds = Object.keys(KIND_PLURAL)
    .map((kind) => [kind, requests.filter((r) => r.kind === kind).length])
    .filter(([, n]) => n)
    .map(([kind, n]) => plural(n, KIND_PLURAL[kind]))
    .join(' · ');

  // Needs attention
  const noAdvisor = list.filter((s) => !s.studentProfile?.assignedAdvisor);
  const idleByAdvisor = new Map();
  for (const s of list.filter((x) => statusOf(x) === 'NOT_STARTED')) {
    const advisor = s.studentProfile?.assignedAdvisor;
    if (!advisor?.email) continue;
    const entry = idleByAdvisor.get(advisor.email) ?? { ...advisor, students: 0 };
    entry.students += 1;
    idleByAdvisor.set(advisor.email, entry);
  }
  const idleAdvisors = [...idleByAdvisor.values()];
  const idleStudents = idleAdvisors.reduce((sum, a) => sum + a.students, 0);
  const stuck = list.filter((s) =>
    ['REOPENED', 'CHANGE_REQUEST_PENDING', 'AWAITING_PAYMENT_CHOICE'].includes(statusOf(s)),
  );
  const unpublished = (groups.data ?? []).filter((g) => !g.isPublished && g.term?.isCurrent);
  const groupName = (g) =>
    `${g.major} ${g.semester} group ${g.groupNumber}${g.tutorialNumber ? ` T${g.tutorialNumber}` : ''}`;
  const attention = [
    noAdvisor.length > 0 && {
      key: 'noadvisor',
      title: `${plural(noAdvisor.length, 'student')} ${noAdvisor.length === 1 ? 'has' : 'have'} no advisor`,
      meta: noAdvisor
        .slice(0, 2)
        .map((s) => s.fullName)
        .join(', '),
      action: { label: 'Assign', to: '/students' },
    },
    idleAdvisors.length > 0 && {
      key: 'idle',
      title: `${plural(idleAdvisors.length, 'advisor')} ${idleAdvisors.length === 1 ? 'has' : 'have'} not started`,
      meta: `${plural(idleStudents, 'student')} still at Not started`,
      action: {
        label: 'Email them',
        href: gucMailComposeUrl({
          to: idleAdvisors.map((a) => a.email).join(','),
          subject: 'Advising: students not started yet',
          body: [
            'Dear advisors,',
            '',
            `Some of your advising students have no schedule started yet${term?.advisingDeadline ? `, and advising closes on ${formatDate(term.advisingDeadline)}` : ''}.`,
            '',
            'Best regards,',
            user.fullName,
          ].join('\n'),
        }),
      },
    },
    stuck.length > 0 && {
      key: 'stuck',
      title: `${plural(stuck.length, 'student')} stuck`,
      meta: 'Reopened, change requested or payment choice',
      action: { label: 'Open', to: '/pending-work' },
    },
    unpublished.length > 0 && {
      key: 'groups',
      title:
        unpublished.length === 1
          ? `${groupName(unpublished[0])} is unpublished`
          : `${plural(unpublished.length, 'schedule group')} unpublished`,
      meta:
        unpublished.length === 1
          ? 'Its normal students have no schedule yet'
          : unpublished.slice(0, 2).map(groupName).join(', '),
      action: { label: 'Open', to: '/schedule-templates' },
    },
  ].filter(Boolean);

  return (
    <StaffFrame
      side={380}
      header={header}
      fill={requests.length >= 5}
      top={
        <TopRow side={380}>
          <RedHero
            loading={requestsLoading}
            eyebrow="Waiting for your decision"
            title={
              oldest
                ? `${plural(requests.length, 'request')}, the oldest is ${oldestDays === 0 ? 'from today' : oldestDays === 1 ? 'a day old' : `${oldestDays} days old`}`
                : 'Nothing is waiting for your decision'
            }
            detail={kinds || 'New requests appear here as advisors and students send them.'}
            actions={[
              oldest && (
                <HeroButton key="oldest" primary to={oldest.action.to}>
                  Start with the oldest
                </HeroButton>
              ),
              <HeroButton key="all" primary={!oldest} to="/pending-work">
                See all pending work
              </HeroButton>,
            ].filter(Boolean)}
          />
          <InkStatus
            loading={students.loading}
            label={`${plural(total, 'advising student')}`}
            value={count(list, PROCESSED)}
            suffix={`of ${total} processed`}
            segments={advisingSegments(list)}
            rows={[
              { label: 'Not started', value: count(list, NOT_STARTED) },
              {
                label: 'Draft or with the student',
                value: count(list, [...DRAFTING, ...WITH_STUDENT]),
              },
              { label: 'Approval and payment', value: count(list, APPROVAL) },
            ]}
          />
        </TopRow>
      }
      main={
        <HomeTable
          title="Decide next"
          end={
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>Oldest first</Typography>
          }
          loading={requestsLoading}
          rows={requests}
          footer={<TextLink to="/pending-work">All pending work</TextLink>}
          empty={
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              No request is waiting for your decision.
            </Typography>
          }
          columns={[
            {
              key: 'request',
              header: 'Request',
              width: 'minmax(180px, 1.5fr)',
              render: (r) => (
                <Typography noWrap sx={{ fontSize: 14 }}>
                  <b>{r.kind}</b>
                  {r.detail ? ` · ${r.detail}` : ''}
                </Typography>
              ),
            },
            {
              key: 'student',
              header: 'Student',
              width: 'minmax(150px, 1.2fr)',
              render: (r) => (
                <NameWithId name={r.student?.fullName} id={r.student?.studentProfile?.studentId} />
              ),
            },
            {
              key: 'from',
              header: 'From',
              width: 'minmax(100px, .9fr)',
              render: (r) => (
                <Typography noWrap sx={{ fontSize: 14 }}>
                  {r.from ?? '—'}
                </Typography>
              ),
            },
            {
              key: 'waiting',
              header: 'Waiting',
              width: '96px',
              render: (r) => <WaitTag since={r.since} />,
            },
            {
              key: 'action',
              header: '',
              width: '88px',
              align: 'right',
              render: (r) => (
                <PillLink tone="ink" size={12} to={r.action.to}>
                  {r.action.label}
                </PillLink>
              ),
            },
          ]}
        />
      }
      aside={
        <>
          <SideCard title="Needs attention">
            <TaskList
              items={attention}
              loading={students.loading || groups.loading}
              empty="Nothing needs attention right now."
            />
          </SideCard>
          <KeyDatesCard term={term} sx={{ flex: 1 }} />
        </>
      }
    />
  );
}

/* ─────────────── Admin ─────────────── */

const SESSION_TYPES = [
  ['LECTURE', 'lectureHours', 'lecture'],
  ['TUTORIAL', 'tutorialHours', 'tutorial'],
  ['LAB', 'labHours', 'lab'],
];
const DETAIL_LIMIT = 24;

/** Unpublished offerings with their groups and their course's hours (REQ-27's publish rule) */
async function offeringDetails(offerings) {
  const rows = await Promise.all(
    offerings.slice(0, DETAIL_LIMIT).map(async (offering) => {
      const [full, course] = await Promise.all([
        offeringsApi.getById(offering._id),
        coursesApi.getById(offering.course),
      ]);
      return { offering: full.data, course: course.data };
    }),
  );
  return { data: rows };
}

/** A small count of groups in a session's colour; "—" when the course has no such session */
function GroupCount({ type, needed, value }) {
  if (!needed) return <Typography sx={{ color: 'text.secondary' }}>—</Typography>;
  const tone = sessionTone(type);
  const empty = value === 0;
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block',
        minWidth: 22,
        textAlign: 'center',
        borderRadius: '7px',
        px: 0.875,
        py: '2px',
        fontSize: 12,
        fontWeight: 600,
        bgcolor: empty ? 'transparent' : tone.bg,
        color: empty ? 'text.secondary' : tone.fg,
        border: empty ? '1px solid rgba(17,17,17,.3)' : '1px solid transparent',
      }}
    >
      {value}
    </Box>
  );
}

/** A setup tile inside the red hero (white when it is the step to do now) */
function SetupTile({ label, value, sub, focus }) {
  return (
    <Box
      sx={{
        flex: '1 1 160px',
        minWidth: 0,
        borderRadius: '16px',
        p: '12px 14px',
        bgcolor: focus ? '#FFFFFF' : 'rgba(255,255,255,.14)',
        color: focus ? palette.ink[900] : '#FFFFFF',
      }}
    >
      <Typography sx={{ fontSize: 13 }}>{label}</Typography>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 20,
          letterSpacing: '-0.02em',
          lineHeight: 1.25,
          my: 0.25,
        }}
      >
        {value}
      </Typography>
      <Typography sx={{ fontSize: 13 }}>{sub}</Typography>
    </Box>
  );
}

export function AdminHome({ user, term }) {
  const toast = useToast();
  const [publishing, setPublishing] = useState(null);
  const terms = useFetch(() => academicTermsApi.list(1), []);
  const courses = useFetch(() => coursesApi.list(1, 1), []);
  const currentTerm = terms.data?.find((t) => t.isCurrent);
  const offerings = useFetch(
    () =>
      currentTerm
        ? offeringsApi.list({ term: currentTerm._id, limit: 100 })
        : Promise.resolve({ data: [], meta: { total: 0 } }),
    [currentTerm?._id],
  );
  const unpublished = (offerings.data ?? []).filter((o) => !o.isPublished);
  const unpublishedKey = unpublished.map((o) => o._id).join(',');
  const details = useFetch(() => offeringDetails(unpublished), [unpublishedKey]);
  // Students scheduled this term (meta totals only)
  const total = (query) => studentsApi.list({ ...query, limit: 1 });
  const normal = useFetch(() => total({ studentType: STUDENT_TYPES.NORMAL }), []);
  const normalIdle = useFetch(
    () => total({ studentType: STUDENT_TYPES.NORMAL, workflowStatus: 'NOT_STARTED' }),
    [],
  );
  const advising = useFetch(() => total({ studentType: STUDENT_TYPES.ADVISING }), []);
  const advisingDone = useFetch(
    () => total({ studentType: STUDENT_TYPES.ADVISING, workflowStatus: 'PROCESSED' }),
    [],
  );
  // Accounts (REQ-10), meta totals only
  const users = (query) => usersApi.list({ ...query, limit: 1 });
  const accounts = useFetch(() => users(), []);
  const active = useFetch(() => users({ accountStatus: 'ACTIVE' }), []);
  const studentAccounts = useFetch(() => users({ role: 'STUDENT' }), []);
  const advisorAccounts = useFetch(() => users({ role: 'ADVISOR' }), []);
  const inactive = useFetch(() => users({ accountStatus: 'INACTIVE' }), []);
  // The next term: the earliest one that starts after the current term
  const nextTerm = (terms.data ?? [])
    .filter(
      (t) =>
        !t.isCurrent && (!currentTerm || new Date(t.startDate) > new Date(currentTerm.startDate)),
    )
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
  const nextOfferings = useFetch(
    () =>
      nextTerm
        ? offeringsApi.list({ term: nextTerm._id, limit: 1 })
        : Promise.resolve({ data: [], meta: { total: 0 } }),
    [nextTerm?._id],
  );

  if (terms.error) return <ErrorState error={terms.error} onRetry={terms.reload} />;

  const totalOf = (fetch) => fetch.meta?.total ?? 0;
  const courseCount = totalOf(courses);
  const offeringCount = totalOf(offerings);
  const published = offeringCount - unpublished.length;
  const setupLoading = terms.loading || courses.loading || offerings.loading;

  // REQ-27: what each unpublished offering still needs before it can be published
  const rows = (details.data ?? []).map(({ offering, course }) => {
    const slots = offering?.slots ?? [];
    const sessions = SESSION_TYPES.map(([type, hours, name]) => ({
      type,
      name,
      needed: Number(course?.[hours]) > 0,
      value: slots.filter((slot) => slot.type === type).length,
    }));
    const missing = sessions.filter((s) => s.needed && s.value === 0).map((s) => s.name);
    return {
      key: offering._id,
      offering,
      course,
      sessions,
      missing:
        missing.length === 0
          ? null
          : slots.length === 0
            ? 'No groups yet'
            : `Add a ${missing.join(' and a ')} group`,
    };
  });

  async function publish(row) {
    setPublishing(row.key);
    try {
      await offeringsApi.update(row.key, { isPublished: true });
      toast.success(`${row.course?.code ?? 'Offering'} published`);
      offerings.reload();
    } catch (error) {
      toast.error(error);
    } finally {
      setPublishing(null);
    }
  }

  // The hero: the first setup step still open
  const steps = [
    !currentTerm && ['Set the current academic term', '/academic-terms', 'Open academic terms', 0],
    currentTerm &&
      !courseCount && ['Add courses to the catalogue', '/courses', 'Open the catalogue', 1],
    currentTerm &&
      courseCount > 0 &&
      !offeringCount && [
        'Offer courses for this term',
        '/course-offerings',
        'Open course offerings',
        2,
      ],
    unpublished.length > 0 && [
      `${plural(unpublished.length, 'offering')} ${unpublished.length === 1 ? 'is' : 'are'} still unpublished`,
      '/course-offerings',
      'Review and publish',
      2,
    ],
    currentTerm &&
      !currentTerm.advisingDeadline && [
        'Set the advising deadline',
        '/academic-terms',
        'Open academic terms',
        0,
      ],
  ].filter(Boolean);
  const [heroTitle, heroTo, heroLabel, focus] = steps[0] ?? [
    'The term is set up',
    '/academic-terms',
    'Academic terms',
    -1,
  ];
  const notReady = rows.filter((r) => r.missing).length;
  const deadline = currentTerm?.advisingDeadline;
  const tiles = [
    {
      label: 'Term dates',
      value: currentTerm ? 'Set' : 'Not set',
      sub: deadline ? `Advising closes ${shortDay(deadline)}` : 'No current term',
    },
    {
      label: 'Course catalogue',
      value: plural(courseCount, 'course'),
      sub: courseCount ? 'In the catalogue' : 'Add or import courses',
    },
    {
      label: 'Offerings',
      value: offeringCount ? `${published} of ${offeringCount} published` : 'None yet',
      sub: unpublished.length
        ? notReady
          ? `${notReady} ${notReady === 1 ? 'is' : 'are'} missing a group`
          : `${unpublished.length} ${unpublished.length === 1 ? 'is' : 'are'} ready to publish`
        : offeringCount
          ? 'All published'
          : 'Offer courses for this term',
    },
    {
      label: 'Advising window',
      value: !deadline
        ? 'Not set'
        : new Date(deadline) < new Date()
          ? 'Closed'
          : `Open until ${shortDay(deadline)}`,
      sub: `${totalOf(advisingDone)} of ${totalOf(advising)} advising processed`,
    },
    {
      label: 'Students scheduled',
      value: `${totalOf(normal) - totalOf(normalIdle)} of ${totalOf(normal)} normal`,
      sub: `${totalOf(normalIdle)} not started yet`,
    },
  ];

  const header = (
    <StaffHeader
      firstName={user.firstName ?? user.fullName?.split(' ')[0]}
      line={currentTerm ? `Current term · ${currentTerm.name}` : termLine(term)}
    />
  );

  return (
    <StaffFrame
      header={header}
      fill={rows.length >= 5}
      top={
        <RedHero
          loading={setupLoading}
          eyebrow="Term setup"
          title={heroTitle}
          end={
            <HeroButton primary to={heroTo}>
              {heroLabel}
            </HeroButton>
          }
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mt: 2 }}>
            {tiles.map((tile, index) => (
              <SetupTile key={tile.label} {...tile} focus={index === focus} />
            ))}
          </Box>
        </RedHero>
      }
      main={
        <HomeTable
          title="Offerings that can't be published yet"
          loading={offerings.loading || details.loading}
          rows={rows}
          end={<TextLink to="/course-offerings">All offerings</TextLink>}
          footer={
            unpublished.length > DETAIL_LIMIT ? (
              <Typography sx={{ fontSize: 13 }}>
                +{unpublished.length - DETAIL_LIMIT} more in Course offerings
              </Typography>
            ) : null
          }
          empty={
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {currentTerm
                ? offeringCount
                  ? 'Every offering this term is published.'
                  : 'No courses are offered this term yet.'
                : 'Set the current term first.'}
            </Typography>
          }
          columns={[
            {
              key: 'course',
              header: 'Course',
              width: 'minmax(180px, 2fr)',
              render: (r) => (
                <Typography noWrap sx={{ fontSize: 14 }}>
                  <b>{r.course?.name ?? 'Course'}</b>
                  <Box
                    component="span"
                    sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary', ml: 0.75 }}
                  >
                    {r.course?.code}
                  </Box>
                </Typography>
              ),
            },
            ...SESSION_TYPES.map(([type, , name]) => ({
              key: type,
              header: labelFor(type),
              width: '72px',
              render: (r) => {
                const session = r.sessions.find((s) => s.name === name);
                return <GroupCount type={type} needed={session.needed} value={session.value} />;
              },
            })),
            {
              key: 'missing',
              header: "What's missing",
              width: 'minmax(140px, 1.3fr)',
              render: (r) =>
                r.missing ? (
                  <Typography noWrap sx={{ fontSize: 14 }}>
                    {r.missing}
                  </Typography>
                ) : (
                  <Tag tone="green">Ready</Tag>
                ),
            },
            {
              key: 'action',
              header: '',
              width: '104px',
              align: 'right',
              render: (r) =>
                r.missing ? (
                  <PillLink tone="ink" size={12} to={`/course-offerings/${r.key}`}>
                    {r.offering?.slots?.length ? 'Add group' : 'Add groups'}
                  </PillLink>
                ) : (
                  <PillLink tone="gold" size={12} onClick={() => publishing || publish(r)}>
                    {publishing === r.key ? 'Publishing…' : 'Publish'}
                  </PillLink>
                ),
            },
          ]}
        />
      }
      aside={
        <>
          <InkStatus
            delay={0.1}
            loading={accounts.loading || active.loading}
            label="Accounts"
            value={totalOf(active)}
            suffix={`active of ${totalOf(accounts)}`}
            rows={[
              { label: 'Students', value: totalOf(studentAccounts) },
              { label: 'Advisors', value: totalOf(advisorAccounts) },
              {
                label: 'Deactivated',
                value: totalOf(inactive),
                end: totalOf(inactive) > 0 && (
                  <Box component={RouterLink} to="/users" sx={{ fontWeight: 600, fontSize: 14 }}>
                    Review
                  </Box>
                ),
              },
            ]}
          />
          <SideCard title="Next term" sx={{ flex: 1 }}>
            {nextTerm ? (
              <>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 1.25 }}>
                  {nextOfferings.loading
                    ? 'Checking its offerings…'
                    : totalOf(nextOfferings)
                      ? `${nextTerm.name} has ${plural(totalOf(nextOfferings), 'offering')}.`
                      : `${nextTerm.name} has dates but no offerings.`}
                </Typography>
                {!nextOfferings.loading && !totalOf(nextOfferings) && (
                  <PillLink
                    tone="ink"
                    to="/course-offering-duplication"
                    sx={{ display: 'flex', justifyContent: 'center', mb: 1.25 }}
                  >
                    Copy this term's offerings
                  </PillLink>
                )}
                <DateRows
                  rows={[
                    { label: 'Term starts', value: formatDate(nextTerm.startDate) },
                    nextTerm.advisingDeadline && {
                      label: 'Advising closes',
                      value: formatDate(nextTerm.advisingDeadline),
                    },
                  ].filter(Boolean)}
                />
              </>
            ) : (
              <>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 1.25 }}>
                  No term after {currentTerm?.name ?? 'the current one'} yet.
                </Typography>
                <PillLink
                  tone="ink"
                  to="/academic-terms"
                  sx={{ display: 'flex', justifyContent: 'center' }}
                >
                  Add the next term
                </PillLink>
              </>
            )}
          </SideCard>
        </>
      }
    />
  );
}
