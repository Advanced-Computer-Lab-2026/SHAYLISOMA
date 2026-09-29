import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import GradientText from '../../../components/common/GradientText';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { getNavigation } from '../../../constants/navigation';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { FadeIn, HoverLift, RevealText, Stagger, StaggerItem } from '../../../motion';
import { greeting } from '../../../utils/format';

const ROLE_LINE = {
  [ROLES.ADMIN]: "Let's get the semester ready.",
  [ROLES.COORDINATOR]: "Here's where advising stands.",
  [ROLES.ADVISOR]: 'Your advising students are waiting.',
  [STUDENT_TYPES.ADVISING]: "Let's plan your semester.",
  [STUDENT_TYPES.NORMAL]: "Here's your week at a glance.",
};

/** Role home: greeting + a card for every page this role can open. */
export default function HomePage() {
  useDocumentTitle('Home');
  const { user } = useAuth();
  const destinations = getNavigation(user).filter((item) => item.path !== '/');
  const isStudent = user.role === ROLES.STUDENT;
  const roleKey = isStudent ? user.studentProfile?.studentType : user.role;
  const roleLabel = labelFor(roleKey);

  return (
    <Box>
      <FadeIn sx={{ mb: 5, mt: 1 }}>
        <Typography variant="overline" component="p" sx={{ color: 'text.secondary', mb: 1.5 }}>
          {roleLabel} · Workspace
        </Typography>
        <Typography variant="h3" component="h1">
          <RevealText>
            {`${greeting()}, ${user.firstName ?? user.fullName}.`}
            <br />
            <GradientText>{ROLE_LINE[roleKey] ?? 'Welcome back.'}</GradientText>
          </RevealText>
        </Typography>
      </FadeIn>

      {destinations.length > 0 ? (
        <>
          <Typography variant="overline" component="h2" sx={{ color: 'text.secondary', mb: 1.5 }}>
            Jump back in
          </Typography>
          <Stagger
            delay={0.12}
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            }}
          >
            {destinations.map((item, index) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.path} index={index}>
                  <HoverLift
                    component={RouterLink}
                    to={item.path}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      p: 2.75,
                      minHeight: 168,
                      textDecoration: 'none',
                      color: 'text.primary',
                      '& .tile': { transition: 'background-color 200ms, color 200ms' },
                      '&:hover .tile': { bgcolor: 'primary.main', color: '#fff' },
                      '& .arrow': { transition: 'transform 220ms cubic-bezier(0.2, 0, 0, 1)' },
                      '&:hover .arrow': { transform: 'translateX(4px)' },
                    }}
                  >
                    <Box
                      className="tile"
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: '13px',
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: 'grey.50',
                        border: 1,
                        borderColor: 'divider',
                      }}
                    >
                      <Icon sx={{ fontSize: 21 }} />
                    </Box>
                    <Box sx={{ mt: 'auto' }}>
                      <Typography variant="h6">{item.label}</Typography>
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          mt: 0.5,
                        }}
                      >
                        <Typography variant="mono" sx={{ fontSize: 11, color: 'text.secondary' }}>
                          {item.path}
                        </Typography>
                        <ArrowForwardRounded className="arrow" sx={{ fontSize: 18 }} />
                      </Box>
                    </Box>
                  </HoverLift>
                </StaggerItem>
              );
            })}
          </Stagger>
        </>
      ) : (
        <Card>
          <EmptyState
            icon={RocketLaunchRounded}
            title="Your workspace is on its way"
            description="Pages for your role will appear here as the team ships Sprint 1 features."
          />
        </Card>
      )}
    </Box>
  );
}
