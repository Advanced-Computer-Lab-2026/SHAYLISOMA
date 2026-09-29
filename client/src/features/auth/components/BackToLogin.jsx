import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router-dom';

/** Reversible navigation on auth pages (AGENTS.md §7.3 rule 1). */
export default function BackToLogin({ email }) {
  return (
    <Link
      component={RouterLink}
      to="/login"
      state={email ? { email } : undefined}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 4, typography: 'body2' }}
    >
      <ArrowBackRounded sx={{ fontSize: 18 }} /> Back to log in
    </Link>
  );
}
