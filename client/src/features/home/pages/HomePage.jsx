import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber, duration, ease } from '../../../motion';
import { gradient } from '../../../theme/tokens';
import { formatShortDateTime, greeting, initials } from '../../../utils/format';
import { academicTermsApi } from '../../academicTerms/api';
import { advisorEmailsApi } from '../../advisorEmails/api';
import { coursesApi } from '../../courses/api';
import { offeringsApi } from '../../offerings/api';
import { profileApi } from '../../profile/api';
import { studentsApi } from '../../students/api';
import { Eyebrow, HomeCard, HomeCardHeader } from '../components/HomeCard';
import JourneyStepper from '../components/JourneyStepper';
import Pipeline from '../components/Pipeline';
import UpdatesCard from '../components/UpdatesCard';
import WalletCard from '../components/WalletCard';
import SchedulePreview from '../../schedules/components/SchedulePreview';
import {
  ATTENTION_STATUSES,
  DONE_STATUSES,
  ROLE_LINE,
  STUDENT_HERO,
  studentJourney,
} from '../homeData';
import { welcomeApi } from '../../welcome/api';

const rise = (delay) => ({
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: duration.slow, ease: ease.standard, delay },
});

// Hero: full width, a soft coloured glow in the corner
function Hero({ eyebrow, title, description, actions, glow = 'rgba(10,132,255,.18)', children }) {
  return (
    <HomeCard
      delay={0.05}
      sx={{
        gridColumn: '1 / -1',
        p: { xs: 2.5, md: '26px 28px' },
        display: 'flex',
        flexDirection: 'column',
        gap: 2.75,
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          width: 380,
          height: 380,
          right: -120,
          top: -180,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${glow}, transparent 70%)`,
          pointerEvents: 'none',
        }}
      />
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0 }}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <Typography variant="h3" component="h2">
            {title}
          </Typography>
          {description && (
            <Typography sx={{ color: 'text.secondary', maxWidth: 520 }}>{description}</Typography>
          )}
        </Box>
        {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>}
      </Box>
      {children && <Box sx={{ position: 'relative', mt: 'auto' }}>{children}</Box>}
    </HomeCard>
  );
}

const grid = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.7fr) minmax(260px, 1fr)' },
  gridAutoRows: 'auto',
  gap: 2,
  alignItems: 'stretch',
};

/* ─────────────── Students (Normal + Advising) ─────────────── */

function StudentHome({ user }) {
  const { data: profile } = useFetch(() => profileApi.getMine(), []);
  const student = profile?.studentProfile ?? user.studentProfile ?? {};
  const type = student.studentType === STUDENT_TYPES.ADVISING ? 'ADVISING' : 'NORMAL';
  const status = student.workflowStatus ?? 'NOT_STARTED';
  // The term's key dates place the journey (e.g. "Swap window · Until 29 Oct")
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);
  const journey = studentJourney(type, status, term);
  const heroCopy = STUDENT_HERO[status];
  const advisor = student.assignedAdvisor;
  const [title, copy] = Array.isArray(heroCopy) ? heroCopy : (heroCopy?.[type] ?? []);
  // An advising student waits for the Coordinator to assign an advisor before anything else
  const description =
    type === 'ADVISING' && !advisor
      ? 'No advisor is assigned to you yet. The Coordinator will assign one, and they will build your schedule.'
      : copy;

  return (
    <Box sx={grid}>
      <Hero
        eyebrow={`Schedule · updated ${formatShortDateTime(student.workflowUpdatedAt)}`}
        title={title ?? labelFor(status)}
        description={description}
        actions={<StatusChip status={status} />}
      >
        <JourneyStepper steps={journey.steps} current={journey.current} notes={journey.notes} />
      </Hero>

      <HomeCard
        delay={0.25}
        sx={{
          gridColumn: { md: 1 },
          gridRow: { md: 'span 2' },
          p: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.75,
          minHeight: 340,
        }}
      >
        <Typography variant="h6" component="h2">
          This week
        </Typography>
        <SchedulePreview />
      </HomeCard>

      {type === 'ADVISING' ? (
        <WalletCard delay={0.15} />
      ) : (
        <HomeCard delay={0.15} sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Eyebrow>At a glance</Eyebrow>
          {[
            ['Major', labelFor(student.major)],
            ['Current semester', student.currentSemester ?? '—'],
            [
              'Academic standing',
              <StatusChip key="s" status={student.academicStanding} size="small" />,
            ],
          ].map(([label, value], index) => (
            <Box
              key={label}
              component={motion.div}
              {...rise(0.4 + index * 0.06)}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 14,
              }}
            >
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {label}
              </Box>
              <Box component="span" sx={{ fontWeight: 500 }}>
                {value}
              </Box>
            </Box>
          ))}
          <Button
            component={RouterLink}
            to="/profile"
            variant="outlined"
            sx={{ alignSelf: 'flex-start', mt: 'auto' }}
          >
            My profile
          </Button>
        </HomeCard>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <UpdatesCard delay={0.32} sx={{ flex: 1 }} />
        {type === 'ADVISING' && advisor && (
          <HomeCard delay={0.4} sx={{ p: 2.25, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                flex: 'none',
                borderRadius: '50%',
                background: 'linear-gradient(140deg, #DBE9FF, #E8DEFE)',
                display: 'grid',
                placeItems: 'center',
                fontSize: 14,
                fontWeight: 600,
                color: '#2C2C30',
              }}
            >
              {initials(advisor.fullName)}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Eyebrow>Your advisor</Eyebrow>
              <Typography sx={{ fontWeight: 600 }}>{advisor.fullName}</Typography>
              {/* REQ-15: the email as text too, so it can be read and copied */}
              <Typography sx={{ fontSize: 13, color: 'text.secondary', overflowWrap: 'anywhere' }}>
                {advisor.email}
              </Typography>
            </Box>
            {/* Opens a drafted message to the advisor in GUC webmail */}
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
            >
              Email
            </Button>
          </HomeCard>
        )}
      </Box>
    </Box>
  );
}

/* ─────────────── Coordinator + Admin ─────────────── */

function AttentionList({ students, loading, delay }) {
  const navigate = useNavigate();
  const rows = students
    .filter((student) => ATTENTION_STATUSES.includes(student.studentProfile?.workflowStatus))
    .slice(0, 8);

  return (
    <HomeCard
      delay={delay}
      sx={{
        gridColumn: { md: 1 },
        gridRow: { md: 'span 2' },
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <HomeCardHeader title="Needs attention" linkTo="/students" linkLabel="All students →" />
      {loading && (
        <Box sx={{ px: 2.5, pb: 2 }}>
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} height={52} />
          ))}
        </Box>
      )}
      {!loading && rows.length === 0 && (
        <Typography sx={{ px: 2.25, pb: 2.5, color: 'text.secondary', fontSize: 13 }}>
          Nothing needs attention right now.
        </Typography>
      )}
      {rows.map((student, index) => (
        <ButtonBase
          key={student._id}
          component={motion.button}
          nativeButton
          {...rise(0.35 + index * 0.06)}
          onClick={() => navigate(`/students?selected=${student._id}`)}
          sx={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: '36px minmax(0, 1fr) auto',
            alignItems: 'center',
            gap: 1.75,
            px: 2.5,
            py: 1.5,
            borderTop: '1px solid rgba(0,0,0,.05)',
            textAlign: 'left',
            transition: 'background-color 200ms',
            '&:hover': { bgcolor: 'rgba(255,255,255,.65)' },
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'linear-gradient(140deg, #E8ECF4, #DDE1EA)',
              display: 'grid',
              placeItems: 'center',
              fontSize: 12,
              fontWeight: 600,
              color: '#3A3A3C',
            }}
          >
            {initials(student.fullName)}
          </Box>
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <Typography
              component="span"
              sx={{
                fontWeight: 500,
                fontSize: 14,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {student.fullName}
            </Typography>
            <Typography
              component="span"
              sx={{
                fontSize: 12,
                color: 'text.disabled',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {[
                student.studentProfile?.blockingStep &&
                  labelFor(student.studentProfile.blockingStep),
                formatShortDateTime(student.studentProfile?.workflowUpdatedAt),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
          <StatusChip status={student.studentProfile?.workflowStatus} size="small" />
        </ButtonBase>
      ))}
      <Box sx={{ flex: 1 }} />
    </HomeCard>
  );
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
  const advisors = [...byAdvisor.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  const most = Math.max(1, ...advisors.map((advisor) => advisor.count));

  return (
    <HomeCard delay={delay} sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      <Typography variant="h6" component="h2">
        Advisor load
      </Typography>
      {loading && <Skeleton height={40} />}
      {!loading && advisors.length === 0 && (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          No advising students are assigned to an Advisor yet.
        </Typography>
      )}
      {advisors.map((advisor, index) => (
        <Box key={advisor.name} sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, fontSize: 13 }}>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {advisor.name}
            </Box>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {advisor.count} {advisor.count === 1 ? 'student' : 'students'} · {advisor.open} open
            </Box>
          </Box>
          <Box
            sx={{ height: 8, borderRadius: '4px', bgcolor: 'rgba(0,0,0,.06)', overflow: 'hidden' }}
          >
            <Box
              component={motion.div}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1, ease: ease.grow, delay: 0.45 + index * 0.12 }}
              sx={{
                height: '100%',
                width: `${(advisor.count / most) * 100}%`,
                borderRadius: '4px',
                background: gradient.progress,
                transformOrigin: 'left',
              }}
            />
          </Box>
        </Box>
      ))}
    </HomeCard>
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
      meta: currentTerm?.advisingDeadline
        ? `Until ${formatShortDateTime(currentTerm.advisingDeadline)}`
        : '',
    },
  ];
  const doneCount = steps.filter((step) => step.state === 'done').length;

  return (
    <HomeCard delay={delay} sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Box
        sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}
      >
        <Typography variant="h6" component="h2">
          Semester setup
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          {doneCount} of {steps.length} done
        </Typography>
      </Box>
      {steps.map((step, index) => (
        <Box
          key={step.label}
          component={motion.div}
          {...rise(0.4 + index * 0.07)}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.85 }}
        >
          <Box
            sx={{
              width: 20,
              height: 20,
              flex: 'none',
              boxSizing: 'border-box',
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: step.state === 'done' ? gradient.progress : '#FFFFFF',
              border:
                step.state === 'current'
                  ? '2px solid #0A84FF'
                  : step.state === 'done'
                    ? 'none'
                    : '2px solid rgba(0,0,0,.12)',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {step.state === 'done' ? '✓' : ''}
          </Box>
          <Typography
            component="span"
            sx={{
              flex: 1,
              fontSize: 13,
              fontWeight: step.state === 'current' ? 600 : 400,
              color: step.state === 'todo' ? 'text.disabled' : 'text.primary',
            }}
          >
            {step.label}
          </Typography>
          <Typography component="span" sx={{ fontSize: 11, color: 'text.disabled' }}>
            {step.meta}
          </Typography>
        </Box>
      ))}
    </HomeCard>
  );
}

function StaffHome({ user }) {
  // Up to 100 students is plenty for the course data; a summary endpoint can replace this later
  const { data, meta, loading, error, reload } = useFetch(
    () => studentsApi.list({ limit: 100 }),
    [],
  );
  const students = data ?? [];
  const attention = students.filter((student) =>
    ATTENTION_STATUSES.includes(student.studentProfile?.workflowStatus),
  ).length;
  const done = students.filter((student) =>
    DONE_STATUSES.includes(student.studentProfile?.workflowStatus),
  ).length;
  const total = meta?.total ?? students.length;
  const isAdmin = user.role === ROLES.ADMIN;
  const percent = total ? Math.round((done / total) * 100) : 0;

  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <Box sx={grid}>
      <Hero
        glow="rgba(125,92,246,.16)"
        eyebrow={isAdmin ? 'Semester readiness' : 'Advising overview'}
        title={
          loading ? (
            <Skeleton width={320} />
          ) : isAdmin ? (
            <>
              <AnimatedNumber value={percent} />% of students scheduled
            </>
          ) : (
            <>
              <AnimatedNumber value={attention} />{' '}
              {attention === 1 ? 'student needs' : 'students need'} attention
            </>
          )
        }
        description={
          isAdmin
            ? 'Finish the semester setup so advisors can open advising for every student.'
            : 'Approvals waiting on you, reopened schedules and students not started yet.'
        }
        actions={
          <Button variant="contained" component={RouterLink} to="/students">
            {isAdmin ? 'Manage students' : 'Review students'}
          </Button>
        }
      >
        {!loading && <Pipeline students={students} />}
      </Hero>

      <AttentionList students={students} loading={loading} delay={0.2} />
      {isAdmin ? (
        <SemesterSetup delay={0.3} />
      ) : (
        <AdvisorLoad students={students} loading={loading} delay={0.3} />
      )}
      <UpdatesCard delay={0.4} />
    </Box>
  );
}

/* ─────────────── Advisor ─────────────── */

function AdvisorHome({ isMember }) {
  const navigate = useNavigate();
  const { data, meta, loading } = useFetch(() => advisorEmailsApi.list(1), []);
  const emails = (data ?? []).slice(0, 6);
  const total = meta?.total ?? 0;

  return (
    <Box sx={grid}>
      <Hero
        eyebrow={isMember ? 'Your advising inbox' : 'Your inbox'}
        title={
          loading ? (
            <Skeleton width={300} />
          ) : (
            <>
              <AnimatedNumber value={total} /> {total === 1 ? 'email' : 'emails'} in your inbox
            </>
          )
        }
        description={
          isMember
            ? 'Messages the system sent you about your advising students. Open Advising students to see every advising student and build their drafts.'
            : 'You are not in the advising system, so no advising students are assigned to you. A coordinator can add you. Your inbox and its emails stay available.'
        }
        actions={
          <Button variant="contained" component={RouterLink} to="/inbox">
            Open inbox
          </Button>
        }
      />

      <HomeCard
        delay={0.2}
        sx={{
          gridColumn: { md: 1 },
          gridRow: { md: 'span 2' },
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <HomeCardHeader title="Latest emails" linkTo="/inbox" />
        {!loading && emails.length === 0 && (
          <Typography sx={{ px: 2.25, pb: 2.5, color: 'text.secondary', fontSize: 13 }}>
            No emails yet.
          </Typography>
        )}
        {emails.map((email, index) => (
          <ButtonBase
            key={email._id}
            component={motion.button}
            nativeButton
            {...rise(0.35 + index * 0.06)}
            onClick={() => navigate(`/inbox/${email._id}`)}
            sx={{
              width: '100%',
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto',
              gap: 2,
              px: 2.5,
              py: 1.5,
              borderTop: '1px solid rgba(0,0,0,.05)',
              textAlign: 'left',
              transition: 'background-color 200ms',
              '&:hover': { bgcolor: 'rgba(255,255,255,.65)' },
            }}
          >
            <Typography
              component="span"
              sx={{
                fontSize: 14,
                fontWeight: 500,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {email.subject}
            </Typography>
            <Typography variant="mono" component="span" sx={{ color: 'text.disabled' }}>
              {formatShortDateTime(email.createdAt)}
            </Typography>
          </ButtonBase>
        ))}
        <Box sx={{ flex: 1 }} />
      </HomeCard>

      <UpdatesCard delay={0.3} />
    </Box>
  );
}

/** Role home: greeting, then a different dashboard per role (REQ-1 landing page). */
export default function HomePage() {
  const { user } = useAuth();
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

  return (
    // Home is denser than other pages, so it is a little smaller on large screens; laptops are
    // already scaled down by the app-wide zoom (theme/uiZoom.js), so never go below that
    <Box sx={{ zoom: { xs: 1, md: homeZoom() } }}>
      <PageLayout title="Home" subtitle={`${greeting()}, ${firstName}. ${ROLE_LINE[roleKey] ?? ''}`}>
        {isStudent && <StudentHome user={user} />}
        {(user.role === ROLES.COORDINATOR || user.role === ROLES.ADMIN) && <StaffHome user={user} />}
        {user.role === ROLES.ADVISOR && <AdvisorHome isMember={isAdvisingMember} />}
      </PageLayout>
    </Box>
  );
}

function homeZoom() {
  const appZoom =
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;
  return Math.min(appZoom, 0.85) / appZoom;
}
