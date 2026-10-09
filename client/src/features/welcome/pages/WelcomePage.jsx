import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState } from 'react';
import GlassBackdrop from '../../../components/layout/GlassBackdrop';
import { useFetch } from '../../../hooks/useFetch';
import { layout } from '../../../theme/tokens';
import { welcomeApi } from '../api';
import FeatureGrid from '../components/FeatureGrid';
import HelpSection from '../components/HelpSection';
import HowItWorks from '../components/HowItWorks';
import KeyDates from '../components/KeyDates';
import WelcomeHero from '../components/WelcomeHero';
import WelcomeTopBar from '../components/WelcomeTopBar';

/**
 * The public page at "/" for visitors who aren't logged in: how scheduling works for each student
 * type, what students can do, the current term's key dates and help. Every "Log in" goes to /login.
 */
export default function WelcomePage() {
  const [section, setSection] = useState(null);
  const narrow = !useMediaQuery('(min-width:820px)');
  const wide = useMediaQuery('(min-width:1100px)');
  // The current term's real dates; the strip and the status pill simply hide if they can't load
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);

  const jump = (id) => setSection(id);
  const sectionTitles = {
    how: 'How it works',
    can: 'What you can do',
    help: 'Help',
    dates: 'Key dates',
  };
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
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          minHeight: layout.screenHeight, // zoom-aware full height (theme/uiZoom.js)
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <WelcomeTopBar narrow={narrow} onJump={jump} current={section} />
        <Box component="main" sx={{ flex: 1, display: 'flex' }}>
          <WelcomeHero wide={wide} status={status} onJump={jump} />
        </Box>
        <Box
          component="footer"
          sx={{
            px: 2,
            pb: 2,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Advisa · German University in Cairo
          </Typography>
          {narrow &&
            ['how', 'can', 'help'].map((id) => (
              <Button key={id} size="small" onClick={() => jump(id)}>
                {sectionTitles[id]}
              </Button>
            ))}
          {term && (
            <Button size="small" onClick={() => jump('dates')}>
              Key dates
            </Button>
          )}
        </Box>
      </Box>
      <Dialog
        open={Boolean(section)}
        onClose={() => setSection(null)}
        maxWidth="lg"
        fullWidth
        scroll="paper"
        aria-labelledby="welcome-section-title"
      >
        <DialogTitle id="welcome-section-title">{sectionTitles[section]}</DialogTitle>
        <DialogContent>
          {section === 'how' && <HowItWorks narrow={narrow} />}
          {section === 'can' && <FeatureGrid />}
          {section === 'help' && <HelpSection />}
          {section === 'dates' && <KeyDates term={term} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSection(null)}>Back to welcome</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
