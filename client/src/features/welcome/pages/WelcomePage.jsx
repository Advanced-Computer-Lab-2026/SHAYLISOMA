import Box from '@mui/material/Box';
import useMediaQuery from '@mui/material/useMediaQuery';
import GlassBackdrop from '../../../components/layout/GlassBackdrop';
import { useFetch } from '../../../hooks/useFetch';
import { layout } from '../../../theme/tokens';
import { welcomeApi } from '../api';
import FeatureGrid from '../components/FeatureGrid';
import HelpSection from '../components/HelpSection';
import HowItWorks from '../components/HowItWorks';
import KeyDates from '../components/KeyDates';
import WelcomeFooter from '../components/WelcomeFooter';
import WelcomeHero from '../components/WelcomeHero';
import WelcomeTopBar from '../components/WelcomeTopBar';

/**
 * The public page at "/" for visitors who aren't logged in: how scheduling works for each student
 * type, what students can do, the current term's key dates and help. Every "Log in" goes to /login.
 */
export default function WelcomePage() {
  const narrow = !useMediaQuery('(min-width:820px)');
  const wide = useMediaQuery('(min-width:1100px)');
  // The current term's real dates; the strip and the status pill simply hide if they can't load
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);

  const jump = (id) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const advisingOpen = term && new Date() <= new Date(term.advisingDeadline);
  const status = term && {
    open: advisingOpen,
    label: advisingOpen ? `${term.name} advising is open` : `${term.name} is under way`,
  };

  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: layout.screenHeight,
        fontSize: 14,
        lineHeight: 1.45,
        letterSpacing: '-0.01em',
      }}
    >
      <GlassBackdrop variant="login" />
      <Box sx={{ position: 'relative', zIndex: 1 }}>
        <WelcomeTopBar narrow={narrow} onJump={jump} />
        <Box component="main">
          <WelcomeHero wide={wide} status={status} onJump={jump} />
          <KeyDates term={term} />
          <HowItWorks narrow={narrow} />
          <FeatureGrid />
          <HelpSection />
        </Box>
        <WelcomeFooter />
      </Box>
    </Box>
  );
}
