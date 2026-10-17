import Box from '@mui/material/Box';
import GlobalStyles from '@mui/material/GlobalStyles';
import { useRef } from 'react';
import { useFetch } from '../../../hooks/useFetch';
import { welcomeApi } from '../api';
import CampusTour from '../components/CampusTour';
import ConnectsBento from '../components/ConnectsBento';
import FeatureMosaic from '../components/FeatureMosaic';
import HelpSection from '../components/HelpSection';
import HeroBeam from '../components/HeroBeam';
import HowItWorks from '../components/HowItWorks';
import KeyDatesBand from '../components/KeyDatesBand';
import LandingFooter from '../components/LandingFooter';
import LandingHeader from '../components/LandingHeader';
import LandingHero from '../components/LandingHero';
import ScrollStatement from '../components/ScrollStatement';
import StaffBand from '../components/StaffBand';
import { useLandingFx } from '../useLandingFx';
import { keyDateTiles } from '../welcomeData';
import { drift } from '../welcomeMotion';

// Slow colour glows fixed behind the light sections
const BLOBS = [
  [{ left: '-10%', top: '40%' }, 620, 'rgba(226,0,26,.24)', `${drift} 22s ease-in-out infinite`],
  [{ right: '-8%', top: '10%' }, 700, 'rgba(255,194,14,.28)', `${drift} 28s ease-in-out -8s infinite reverse`],
  [{ left: '35%', bottom: '-20%' }, 640, 'rgba(17,17,17,.12)', `${drift} 32s ease-in-out -4s infinite`],
];

/** The next key date for the round date tile, or today when the term is unknown */
function nextKeyDate(term) {
  const next = keyDateTiles(term).find((tile) => tile.highlight);
  const date = next ? new Date(next.value) : new Date();
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleDateString('en-GB', { month: 'long' }),
    label: next ? next.label : 'Today',
  };
}

/**
 * The public page at "/" for visitors who aren't logged in (Claude Design handoff "Advisa
 * Welcome v7"): a dark hero lit by a WebGL beam that lands on a preview of the app, the term's
 * key dates, live feature scenes, how it works per student type, a section for staff, help and a
 * closing call to action. Every "Log in" goes to /login.
 */
export default function WelcomePage() {
  const rootRef = useRef(null);
  const frameRef = useRef(null);
  const pointer = useLandingFx(rootRef);
  // The current term's real dates; the dates band and the status pill hide if they can't load
  const { data: term } = useFetch(() => welcomeApi.keyDates(), []);

  const advisingOpen = term && new Date() <= new Date(term.advisingDeadline);
  const status = term && {
    open: advisingOpen,
    label: advisingOpen ? `${term.name} advising is open` : `${term.name} is under way`,
  };

  return (
    <Box
      ref={rootRef}
      sx={{ position: 'relative', display: 'flow-root', overflowX: 'clip', fontSize: 14, lineHeight: 1.5, letterSpacing: '-0.01em', bgcolor: '#F6F6F6' }}
    >
      <GlobalStyles
        styles={{
          '@keyframes landing-ripple': {
            from: { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.55 },
            to: { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
          },
        }}
      />
      <Box aria-hidden sx={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {BLOBS.map(([position, size, color, animation]) => (
          <Box
            key={color}
            sx={{
              position: 'absolute',
              ...position,
              width: size,
              height: size,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${color}, transparent 65%)`,
              animation,
            }}
          />
        ))}
      </Box>
      <HeroBeam frameRef={frameRef} pointer={pointer} />
      <LandingHeader />
      <Box component="main" sx={{ position: 'relative', zIndex: 1 }}>
        <LandingHero status={status} frameRef={frameRef} />
        {term && <KeyDatesBand term={term} />}
        <FeatureMosaic />
        <ScrollStatement />
        <ConnectsBento nextDate={nextKeyDate(term)} />
        <HowItWorks />
        <CampusTour />
        <StaffBand />
        <HelpSection />
      </Box>
      <Box sx={{ position: 'relative', zIndex: 1 }}>
        <LandingFooter />
      </Box>
    </Box>
  );
}
