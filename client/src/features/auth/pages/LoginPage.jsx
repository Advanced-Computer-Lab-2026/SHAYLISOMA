import CheckRounded from '@mui/icons-material/CheckRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { duration, ease, useShake } from '../../../motion';
import { palette } from '../../../theme/tokens';
import { homeApi } from '../../home/api';
import { waitForDevApi } from '../api';
import DemoAccounts from '../components/DemoAccounts';
import LoginShowcase from '../components/LoginShowcase';
import PasswordField from '../components/PasswordField';

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your GUC email';
  else if (!isGucEmail(email))
    errors.email = 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)';
  if (!password) errors.password = 'Enter your password';
  return errors;
}

const word = (delay) => ({
  initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  transition: { duration: 0.8, ease: ease.standard, delay },
});

// "Advising," then "simplified." rising out of a blur, one after the other
const headline = (
  <Typography
    component="h1"
    sx={{
      fontSize: 28,
      fontWeight: 600,
      letterSpacing: '-0.03em',
      lineHeight: 1.1,
      display: 'flex',
      gap: 1,
      justifyContent: 'center',
    }}
  >
    <Box component={motion.span} {...word(0.2)} sx={{ display: 'inline-block' }}>
      Advising,
    </Box>
    <Box
      component={motion.span}
      {...word(0.35)}
      sx={{ display: 'inline-block', color: palette.text.muted }}
    >
      simplified.
    </Box>
  </Typography>
);

// REQ-1: log in with GUC email and password (no sign-up; inactive accounts are refused)
export default function LoginPage() {
  useDocumentTitle('Log in');
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [scope, shake] = useShake();
  const submitRef = useRef(null);
  const readinessRef = useRef(null);

  // After a password reset we come back with the email already known
  const [values, setValues] = useState({ email: location.state?.email ?? '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [phase, setPhase] = useState('idle');
  const [exiting, setExiting] = useState(false);
  const [firstName, setFirstName] = useState('');

  const redirectTo = location.state?.from?.pathname ?? '/';

  useEffect(() => () => readinessRef.current?.abort(), []);

  // Already logged in (e.g. opened /login in a new tab)
  if (status === 'authenticated' && phase === 'idle') return <Navigate to={redirectTo} replace />;

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    if (formError) setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (phase !== 'idle') return;
    const errors = validate(values);
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length) {
      shake();
      return;
    }

    try {
      if (import.meta.env.DEV) {
        const readiness = new AbortController();
        readinessRef.current = readiness;
        setPhase('waiting');
        await waitForDevApi(readiness.signal);
        if (readiness.signal.aborted) return;
      }
      setPhase('submitting');
      const user = await login(values.email.trim(), values.password);
      setFirstName(user.firstName ?? user.fullName?.split(' ')[0] ?? '');
      setPhase('success');
      toast.success(`Welcome back, ${user.firstName ?? user.fullName}`);
      // Prefetch Home chunk and data during the success animation so navigation is instant
      void import('../../home/pages/HomePage');
      void homeApi.get().catch(() => {});
      // Let the ✓, the logo and the timetable land, then fade the page out and go
      setTimeout(() => setExiting(true), 550);
      setTimeout(() => navigate(redirectTo, { replace: true }), 850);
    } catch (error) {
      setPhase('idle');
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      shake();
    }
  };

  const busy = phase !== 'idle';
  const typed = values.email.length + values.password.length;
  const pending = phase === 'waiting' || phase === 'submitting';
  const labels = {
    idle: 'Log in',
    waiting: 'Waiting for the server…',
    submitting: 'Logging in…',
    success: `Welcome, ${firstName}`,
  };

  return (
    <AuthLayout
      headline={headline}
      exiting={exiting}
      // The logo reacts: a cell lights per keystroke, it turns while logging in and fills on success
      mark={{
        pulse: typed,
        state: phase === 'success' ? 'done' : phase === 'submitting' ? 'busy' : 'idle',
      }}
      aside={<LoginShowcase typed={typed} solved={busy} />}
      below={
        import.meta.env.DEV && (
          <DemoAccounts
            onPick={(email, password) => {
              setValues({ email, password });
              setFieldErrors({});
              setFormError('');
              submitRef.current?.focus();
            }}
          />
        )
      }
    >
      <Box
        ref={scope}
        component="form"
        onSubmit={handleSubmit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}
      >
        <Box sx={{ mb: 0.75 }}>
          <Typography sx={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>
            Log in
          </Typography>
          <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>
            Use your GUC email. Accounts come from the university.
          </Typography>
        </Box>

        <TextField
          label="GUC email"
          type="email"
          name="email"
          autoComplete="username"
          autoFocus={!values.email}
          fullWidth
          value={values.email}
          onChange={handleChange('email')}
          error={Boolean(fieldErrors.email)}
          helperText={fieldErrors.email}
          disabled={busy}
          placeholder="name@student.guc.edu.eg"
          slotProps={{ formHelperText: { sx: { minHeight: 0 } } }}
        />

        <Box>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              mb: 0.75,
            }}
          >
            <Typography
              component="label"
              htmlFor="login-password"
              sx={{
                fontSize: 12,
                fontWeight: 500,
                color: fieldErrors.password ? 'error.main' : 'text.secondary',
              }}
            >
              Password
            </Typography>
            {/* REQ-2 */}
            <Link
              component={RouterLink}
              to="/forgot-password"
              state={{ email: values.email.trim() }}
              sx={{ fontSize: 12 }}
            >
              Forgot?
            </Link>
          </Box>
          <PasswordField
            id="login-password"
            name="password"
            autoComplete="current-password"
            autoFocus={Boolean(values.email)}
            fullWidth
            value={values.password}
            onChange={handleChange('password')}
            error={Boolean(fieldErrors.password)}
            helperText={fieldErrors.password}
            disabled={busy}
            slotProps={{ formHelperText: { sx: { minHeight: 0 } } }}
          />
        </Box>

        <AnimatePresence initial={false}>
          {formError && (
            <Typography
              component={motion.p}
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: duration.fast }}
              sx={{ m: 0, fontSize: 13, color: 'error.main' }}
            >
              {formError}
            </Typography>
          )}
        </AnimatePresence>

        <Button
          ref={submitRef}
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          color={phase === 'success' ? 'success' : 'primary'}
          aria-busy={pending}
          sx={{
            mt: 0.5,
            minHeight: 46,
            fontSize: 15,
            pointerEvents: busy ? 'none' : 'auto',
            transition: 'transform .15s, background-color .35s, box-shadow .35s',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <Box
              key={phase}
              component={motion.span}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: duration.fast }}
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}
            >
              {pending && <CircularProgress size={16} color="inherit" />}
              {phase === 'success' && (
                <Box
                  component={motion.span}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.4, ease: ease.overshoot }}
                  sx={{ display: 'inline-flex' }}
                >
                  <CheckRounded sx={{ fontSize: 18 }} />
                </Box>
              )}
              {labels[phase]}
            </Box>
          </AnimatePresence>
        </Button>
      </Box>
    </AuthLayout>
  );
}
