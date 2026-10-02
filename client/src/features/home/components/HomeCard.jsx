import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { MotionCard, wordIn } from '../../../motion';

const withDelay = (delay) => ({
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay } },
});

/** A glass card that rises out of a soft blur ("word" entrance), `delay` in seconds. */
export function HomeCard({ delay = 0, children, sx, ...props }) {
  return (
    <MotionCard
      component="section"
      variants={withDelay(delay)}
      initial="hidden"
      animate="visible"
      sx={{ position: 'relative', overflow: 'hidden', minWidth: 0, ...sx }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}

/** Card title on the left, an "All →" style link on the right. */
export function HomeCardHeader({ title, linkTo, linkLabel = 'All →', sx }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 1.5,
        px: 2.25,
        pt: 2,
        pb: 1,
        ...sx,
      }}
    >
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {linkTo && (
        <Link component={RouterLink} to={linkTo} sx={{ fontSize: 13 }}>
          {linkLabel}
        </Link>
      )}
    </Box>
  );
}

/** Small grey label above a big value ("Wallet balance", "Swap window" …). */
export function Eyebrow({ children, sx }) {
  return (
    <Typography variant="overline" component="p" sx={{ color: 'text.disabled', ...sx }}>
      {children}
    </Typography>
  );
}
