import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { UserAvatar } from '../../../components/layout/UserMenu';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor, roleLabelOf } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn, duration, ease } from '../../../motion';
import { glass } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { profileApi } from '../api';

const mono = (value) => (value ? <Typography variant="mono">{value}</Typography> : '—');

function studentItems(student) {
  const items = [
    { label: 'Student ID', value: mono(student.studentId) },
    { label: 'Student type', value: labelFor(student.studentType) },
    { label: 'Major', value: labelFor(student.major) },
    { label: 'Faculty', value: student.faculty },
    { label: 'Current semester', value: student.currentSemester },
    {
      label: 'Academic standing',
      value: <StatusChip status={student.academicStanding} size="small" />,
    },
  ];

  // Req 4: "assigned Advisor when applicable" — only Advising Students have one
  if (student.studentType === STUDENT_TYPES.ADVISING) {
    const advisor = student.assignedAdvisor;
    items.push({
      label: 'Assigned Advisor',
      value: advisor ? (
        <Box component="span" sx={{ display: 'block' }}>
          {advisor.fullName}
          <Typography
            variant="mono"
            component="span"
            sx={{ display: 'block', fontSize: 11, color: 'text.disabled', fontWeight: 400 }}
          >
            {advisor.email}
          </Typography>
        </Box>
      ) : (
        'Not assigned yet'
      ),
    });
  }

  items.push({
    label: 'Schedule status',
    value: (
      <Box component="span" sx={{ display: 'block' }}>
        <StatusChip status={student.workflowStatus} size="small" />
        <Typography
          component="span"
          sx={{ display: 'block', fontSize: 11, color: 'text.disabled', fontWeight: 400, mt: 0.5 }}
        >
          Updated {formatDateTime(student.workflowUpdatedAt)}
        </Typography>
      </Box>
    ),
  });

  return items;
}

/** Card of label / value rows that tint white and nudge right on hover. */
function RowsCard({ title, items, delay }) {
  return (
    <FadeIn variant="word" delay={delay} sx={{ display: 'flex' }}>
      <Card sx={{ p: 1, flex: 1 }}>
        <Typography variant="h6" component="h2" sx={{ px: 1.75, pt: 1.5, pb: 1 }}>
          {title}
        </Typography>
        {items.map((item, index) => (
          <Box
            key={item.label}
            component={motion.div}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: duration.slow,
              ease: ease.standard,
              delay: delay + 0.12 + index * 0.045,
            }}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
              px: 1.75,
              py: 1.5,
              borderRadius: '14px',
              transition: 'background-color .2s, transform .2s',
              '&:hover': { bgcolor: 'rgba(255,255,255,.75)', transform: 'translateX(2px)' },
            }}
          >
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {item.label}
            </Box>
            <Box component="span" sx={{ fontWeight: 500, textAlign: 'right' }}>
              {item.value ?? '—'}
            </Box>
          </Box>
        ))}
      </Card>
    </FadeIn>
  );
}

// REQ-4, REQ-15: everyone sees their name, GUC email and role; students also see their student
// details, and Advising Students their assigned Advisor's name and GUC email.
export default function ProfilePage() {
  const { data: profile, loading, error, reload } = useFetch(() => profileApi.getMine(), []);

  const student = profile?.role === ROLES.STUDENT ? profile.studentProfile : null;
  const roleLabel = roleLabelOf(profile);
  const facts = student
    ? [
        ['Student ID', student.studentId],
        ['Major', labelFor(student.major)],
        ['Semester', student.currentSemester],
      ]
    : [
        ['Role', roleLabel],
        ['Faculty', 'MET'],
      ];
  const advisor = student?.studentType === STUDENT_TYPES.ADVISING ? student.assignedAdvisor : null;

  return (
    <PageLayout
      title="My profile"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My profile' }]}
    >
      {loading && <LoadingState variant="details" rows={6} />}

      {!loading && error && (
        <Card>
          <ErrorState title="We couldn't load your profile" error={error} onRetry={reload} />
        </Card>
      )}

      {!loading && !error && profile && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <FadeIn variant="word">
            <Card
              sx={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: '28px',
                p: { xs: 2.75, md: '28px 32px' },
                display: 'flex',
                alignItems: 'center',
                gap: 3.5,
                flexWrap: 'wrap',
              }}
            >
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  width: 420,
                  height: 420,
                  right: -120,
                  top: -200,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, rgba(10,132,255,.20), transparent 70%)',
                  pointerEvents: 'none',
                }}
              />
              <Box
                component={motion.div}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, ease: ease.overshoot, delay: 0.1 }}
              >
                <UserAvatar name={profile.fullName} size={96} ring />
              </Box>
              <Box sx={{ position: 'relative', flex: '1 1 260px', minWidth: 0 }}>
                <Typography
                  component="p"
                  sx={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 1.1 }}
                >
                  {profile.fullName}
                </Typography>
                <Typography
                  variant="mono"
                  component="p"
                  sx={{ fontSize: 13, color: 'text.secondary', mt: 0.75 }}
                >
                  {profile.email}
                </Typography>
                <Box
                  component="span"
                  sx={{
                    display: 'inline-block',
                    mt: 1.25,
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 500,
                    bgcolor: 'rgba(10,132,255,.12)',
                    color: 'accent.700',
                  }}
                >
                  {roleLabel}
                </Box>
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                {facts.map(([label, value], index) => (
                  <Box
                    key={label}
                    component={motion.div}
                    initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      filter: 'blur(0px)',
                      transitionEnd: { filter: 'none' },
                    }}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.7, ease: ease.standard, delay: 0.3 + index * 0.08 }}
                    sx={{
                      ...glass.tile,
                      minWidth: 120,
                      p: '14px 18px',
                      borderRadius: '18px',
                    }}
                  >
                    <Typography sx={{ fontSize: 11, fontWeight: 500, color: 'text.disabled' }}>
                      {label}
                    </Typography>
                    <Typography sx={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>
                      {value ?? '—'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Card>
          </FadeIn>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
              gap: 2.5,
              alignItems: 'stretch',
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0 }}>
              <RowsCard
                title="Account"
                delay={0.2}
                items={[
                  { label: 'Full name', value: profile.fullName },
                  { label: 'GUC email', value: mono(profile.email) },
                  { label: 'Role', value: labelFor(profile.role) },
                ]}
              />
              <FadeIn variant="word" delay={0.35} sx={{ display: 'flex', flex: 1 }}>
                <Card
                  sx={{
                    flex: 1,
                    p: 2.75,
                    display: 'flex',
                    // Centred in the card even when it stretches to match Student details
                    alignItems: 'center',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.75 }}>
                    <Box
                      sx={{
                        width: 40,
                        height: 40,
                        flex: 'none',
                        borderRadius: '12px',
                        display: 'grid',
                        placeItems: 'center',
                        color: 'accent.600',
                        background:
                          'linear-gradient(140deg, rgba(10,132,255,.18), rgba(125,92,246,.14))',
                      }}
                    >
                      <MailOutlineRounded sx={{ fontSize: 20 }} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h6" component="h2">
                        Something not right?
                      </Typography>
                      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
                        Your details come from university records. The administrator can correct
                        them.
                      </Typography>
                      {advisor?.email && (
                        <Button
                          variant="outlined"
                          href={`mailto:${advisor.email}`}
                          startIcon={<MailOutlineRounded sx={{ fontSize: 16 }} />}
                          sx={{ mt: 2 }}
                        >
                          Email my advisor
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Card>
              </FadeIn>
            </Box>
            {student && (
              <RowsCard title="Student details" delay={0.32} items={studentItems(student)} />
            )}
          </Box>
        </Box>
      )}
    </PageLayout>
  );
}
