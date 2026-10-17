import CheckRounded from '@mui/icons-material/CheckRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { Navigate, Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout, { SHORT } from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { duration, ease, useShake } from '../../../motion';
import { displayFamily } from '../../../theme/tokens';
import DemoAccounts from '../components/DemoAccounts';
import PasswordField from '../components/PasswordField';

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your GUC email';
  else if (!isGucEmail(email))
    errors.email = 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)';
  if (!password) errors.password = 'Enter your password';
  return errors;
}

// Dark glass fields on the smoked panel: 50px tall, rounded
const glassInput = {
  '& .MuiOutlinedInput-root': { height: 50, borderRadius: '12px', fontSize: 15, [SHORT]: { height: 46 } },
};

const word = (delay) => ({
  initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  transition: { duration: 0.8, ease: ease.standard, delay },
});

// The caption at the foot of the card's clear half: "Advising," then "simplified." rising in
const caption = (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, color: '#FFFFFF' }}>
    <Typography
      component="p"
      sx={{
        fontFamily: displayFamily,
        fontSize: 52,
        fontWeight: 600,
        letterSpacing: '-0.05em',
        lineHeight: 0.95,
        textShadow: '0 4px 30px rgba(0,0,0,.35)',
        [SHORT]: { fontSize: 42 },
      }}
    >
      <Box component={motion.span} {...word(0.4)} sx={{ display: 'block' }}>
        Advising,
      </Box>
      <Box component={motion.span} {...word(0.55)} sx={{ display: 'block', color: '#FFD76A' }}>
        simplified.
      </Box>
    </Typography>
    <Box component={motion.span} {...word(0.7)} sx={{ fontSize: 15, color: 'rgba(255,255,255,.8)', maxWidth: 360 }}>
      Your schedule, your advisor and every step until the semester is confirmed.
    </Box>
  </Box>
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

  // After a password reset we come back with the email already known
  const [values, setValues] = useState({ email: location.state?.email ?? '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | submitting | success
  const [exiting, setExiting] = useState(false);
  const [firstName, setFirstName] = useState('');

  const redirectTo = location.state?.from?.pathname ?? '/';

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

    setPhase('submitting');
    try {
      const user = await login(values.email.trim(), values.password);
      setFirstName(user.firstName ?? user.fullName?.split(' ')[0] ?? '');
      setPhase('success');
      toast.success(`Welcome back, ${user.firstName ?? user.fullName}`);
      // Let the ✓, the logo and the timetable land, then fade the page out and go
      setTimeout(() => setExiting(true), 1300);
      setTimeout(() => navigate(redirectTo, { replace: true }), 1900);
    } catch (error) {
      setPhase('idle');
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      shake();
    }
  };

  const busy = phase !== 'idle';
  const typed = values.email.length + values.password.length;
  const label =
    phase === 'submitting'
      ? 'Logging in…'
      : phase === 'success'
        ? `Welcome, ${firstName}`
        : 'Log in';

  return (
    <AuthLayout
      split
      caption={caption}
      exiting={exiting}
      // The logo reacts: a cell lights per keystroke, it turns while logging in and fills on success
      mark={{
        pulse: typed,
        state: phase === 'success' ? 'done' : phase === 'submitting' ? 'busy' : 'idle',
      }}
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
        sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, [SHORT]: { gap: 1.75 } }}
      >
        <Box sx={{ mb: 0.75 }}>
          <Typography
            component="h1"
            sx={{
              fontFamily: displayFamily,
              fontSize: 30,
              fontWeight: 600,
              letterSpacing: '-0.035em',
              lineHeight: 1.15,
              [SHORT]: { fontSize: 26 },
            }}
          >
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
          sx={glassInput}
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
            sx={glassInput}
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
          aria-busy={phase === 'submitting'}
          sx={{
            mt: 0.75,
            minHeight: 50,
            fontSize: 15,
            fontWeight: 600,
            ...(phase === 'success' && { bgcolor: '#1FBF75', color: '#FFFFFF', '&:hover': { bgcolor: '#1FBF75' } }),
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
              {phase === 'submitting' && <CircularProgress size={16} color="inherit" />}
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
              {label}
            </Box>
          </AnimatePresence>
        </Button>
      </Box>
    </AuthLayout>
  );
}
