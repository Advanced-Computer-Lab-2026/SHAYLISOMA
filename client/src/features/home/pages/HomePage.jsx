import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import RocketLaunchRounded from '@mui/icons-material/RocketLaunchRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import PageLayout from '../../../components/layout/PageLayout';
import { ROLES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { getNavigation } from '../../../constants/navigation';
import { useAuth } from '../../../hooks/useAuth';
import { HoverLift, Stagger, StaggerItem } from '../../../motion';
import { formatDate, greeting } from '../../../utils/format';

/** Role home: greeting + a card for every page this role can open. */
export default function HomePage() {
  const { user } = useAuth();
  const destinations = getNavigation(user).filter((item) => item.path !== '/');
  const roleLabel =
    user.role === ROLES.STUDENT ? labelFor(user.studentProfile?.studentType) : labelFor(user.role);

  return (
    <PageLayout
      title={`${greeting()}, ${user.firstName ?? user.fullName}`}
      subtitle={`${roleLabel} · ${formatDate(new Date())}`}
    >
      {destinations.length > 0 ? (
        <Stagger
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          }}
        >
          {destinations.map((item, index) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.path} index={index}>
                <HoverLift
                  component={RouterLink}
                  to={item.path}
                  sx={{ display: 'block', textDecoration: 'none' }}
                >
                  <CardContent>
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: '12px',
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: 'primary.50',
                        color: 'primary.main',
                        mb: 2,
                      }}
                    >
                      <Icon />
                    </Box>
                    <Typography variant="h6">{item.label}</Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        mt: 1,
                        color: 'primary.500',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        fontWeight: 600,
                      }}
                    >
                      Open <ArrowForwardRounded sx={{ fontSize: 16 }} />
                    </Typography>
                  </CardContent>
                </HoverLift>
              </StaggerItem>
            );
          })}
        </Stagger>
      ) : (
        <Card>
          <EmptyState
            icon={RocketLaunchRounded}
            title="Your workspace is on its way"
            description="Pages for your role will appear here as the team ships Sprint 1 features."
          />
        </Card>
      )}
    </PageLayout>
  );
}
