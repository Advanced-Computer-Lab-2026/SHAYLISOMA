import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, palette } from '../../../theme/tokens';
import { welcomeApi } from '../api';
import FeatureGrid from '../components/FeatureGrid';
import HelpSection from '../components/HelpSection';
import HowItWorks from '../components/HowItWorks';
import KeyDates from '../components/KeyDates';
import WelcomeHero from '../components/WelcomeHero';
import WelcomeTopBar from '../components/WelcomeTopBar';

/** One band of the page: a display heading, a lead and the section's content. */
function Band({ id, eyebrow, title, lead, tone = 'white', children }) {
  return (
    <Box
      component="section"
      id={`band-${id}`}
      sx={{
        bgcolor: tone === 'white' ? '#FFFFFF' : 'transparent',
        borderTop: tone === 'white' ? `1px solid ${palette.ink[200]}` : 'none',
        borderBottom: tone === 'white' ? `1px solid ${palette.ink[200]}` : 'none',
        py: { xs: 8, md: 12 },
        scrollMarginTop: 64, // the sticky top bar
      }}
    >
      <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2.5, md: 4 } }}>
        <Typography
          sx={{
            fontSize: 13,
            fontWeight: 600,
            color: 'accent.700',
            letterSpacing: '0.02em',
            mb: 1.5,
          }}
        >
          {eyebrow}
        </Typography>
        <Typography
          component="h2"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: { xs: 34, md: 48 },
            lineHeight: 1,
            letterSpacing: '-0.045em',
            maxWidth: 720,
            m: 0,
          }}
        >
          {title}
        </Typography>
        {lead && (
          <Typography sx={{ mt: 2, maxWidth: 600, fontSize: 16, color: 'text.secondary' }}>
            {lead}
          </Typography>
        )}
        <Box sx={{ mt: { xs: 4, md: 6 } }}>{children}</Box>
      </Box>
    </Box>
  );
}

/**
 * The public page at "/" for visitors who aren't logged in: a Huly-style landing page. Hero with
 * the aurora and a preview of the app, then bands for how it works, what you can do, the current
 * term's key dates and help. Every "Log in" goes to /login.
 */
export default function WelcomePage() {
  const narrow = !useMediaQuery('(min-width:820px)');
  // The current term's real dates; the key-dates band and the status pill hide if they can't load
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);

  const jump = (id) =>
    document.getElementById(`band-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const advisingOpen = term && new Date() <= new Date(term.advisingDeadline);
  const status = term && {
    open: advisingOpen,
    label: advisingOpen ? `${term.name} advising is open` : `${term.name} is under way`,
  };

  return (
    <Box sx={{ position: 'relative', fontSize: 14, lineHeight: 1.5, letterSpacing: '-0.01em' }}>
      <WelcomeTopBar narrow={narrow} onJump={jump} />
      <Box component="main">
        <WelcomeHero status={status} onJump={jump} />
        <Band
          id="how"
          eyebrow="How it works"
          title="Two paths to a confirmed schedule."
          lead="Normal students get a ready-made schedule group; advising students build theirs with an advisor. Follow every step from here."
        >
          <HowItWorks narrow={narrow} />
        </Band>
        <Band
          id="can"
          tone="linen"
          eyebrow="What you can do"
          title="Everything about your semester, without the paperwork."
        >
          <FeatureGrid />
        </Band>
        {term && (
          <Band id="dates" eyebrow="Key dates" title="The term at a glance.">
            <KeyDates term={term} />
          </Band>
        )}
        <Box id="band-help" sx={{ py: { xs: 8, md: 12 }, scrollMarginTop: 64 }}>
          <HelpSection />
        </Box>
      </Box>
      <Box
        component="footer"
        sx={{
          borderTop: `1px solid ${palette.ink[200]}`,
          bgcolor: '#FFFFFF',
          py: 3,
          px: 2,
          textAlign: 'center',
        }}
      >
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Advisa · German University in Cairo
        </Typography>
      </Box>
    </Box>
  );
}
