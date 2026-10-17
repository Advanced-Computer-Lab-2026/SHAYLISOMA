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

// "drop": cards landing like a drop of liquid — fall out of a blur, squashed, then spring round
export const dropIn = {
  hidden: { opacity: 0, y: 28, scaleX: 1.04, scaleY: 0.9, filter: 'blur(10px)' },
  visible: {
    opacity: 1,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    filter: 'blur(0px)',
    transitionEnd: { filter: 'none' },
    transition: {
      type: 'spring',
      stiffness: 220,
      damping: 18,
      mass: 0.9,
      opacity: { duration: 0.35 },
      filter: { duration: 0.45 },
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

// Route changes (PageTransition)
export const pageVariants = fadeUp;
