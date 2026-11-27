import { STAGGER, duration, ease } from './tokens';

// "rise": rows and list items — fade up 6px
export const fadeUp = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.slow, ease: ease.standard } },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.exit } },
};

// "word": cards and headlines arriving — rise 18px out of a soft blur
export const wordIn = {
  hidden: { opacity: 0, y: 18, filter: 'blur(8px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    // A leftover filter would stop glass inside from blurring what's behind it
    transitionEnd: { filter: 'none' },
    transition: { duration: duration.word, ease: ease.standard },
  },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.exit } },
};

// "drop": cards landing like a drop of liquid — squashed, then spring round
export const dropIn = {
  hidden: { opacity: 0, y: 20, scaleX: 1.02, scaleY: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    transition: {
      type: 'spring',
      stiffness: 260,
      damping: 22,
      mass: 0.85,
      opacity: { duration: 0.28 },
    },
  },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.exit } },
};

// "pop": avatars, tiles, timetable blocks — overshoot into place
export const popIn = {
  hidden: { opacity: 0, scale: 0.4 },
  visible: { opacity: 1, scale: 1, transition: { duration: duration.pop, ease: ease.overshoot } },
  exit: { opacity: 0, scale: 0.9, transition: { duration: duration.fast, ease: ease.exit } },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.base, ease: ease.standard } },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.exit } },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: { duration: duration.base, ease: ease.standard } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: duration.fast, ease: ease.exit } },
};

export const staggerContainer = (stagger = STAGGER, delayChildren = 0) => ({
  hidden: {},
  visible: { transition: { staggerChildren: stagger, delayChildren } },
});

// Rejected form (wrong password, invalid OTP). Use through useShake().
export const shakeKeyframes = { x: [0, -8, 8, -4, 4, 0] };
export const shakeTransition = { duration: 0.35, ease: 'easeInOut' };

// Route changes (PageTransition): immediate visibility with a crisp 140ms settle
export const pageVariants = {
  hidden: { opacity: 0.75, y: 3 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.14, ease: ease.standard } },
};
