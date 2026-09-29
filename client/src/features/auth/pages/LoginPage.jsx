import CheckRounded from '@mui/icons-material/CheckRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { Navigate, Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import GradientText from '../../../components/common/GradientText';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { FadeIn, RevealText, duration, useShake } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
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

  const redirectTo = location.state?.from?.pathname ?? '/';

  // Already logged in (e.g. opened /login in a new tab)
  if (status === 'authenticated' && phase === 'idle') return <Navigate to={redirectTo} replace />;

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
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
      setPhase('success');
      toast.success(`Welcome back, ${user.firstName ?? user.fullName}`);
      setTimeout(() => navigate(redirectTo, { replace: true }), 650); // let the ✓ and the logo land
    } catch (error) {
      setPhase('idle');
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      shake();
    }
  };

  const busy = phase !== 'idle';

  return (
    <AuthLayout
      corner={
        import.meta.env.DEV && (
          <DemoAccounts
            onPick={(email, password) => {
              setValues({ email, password });
              setFieldErrors({});
              setFormError('');
              requestAnimationFrame(() => submitRef.current?.focus()); // after the menu closes
            }}
          />
        )
      }
      // The logo reacts: a cell flashes on every keystroke, all cells light up on success
      mark={{
        pulse: values.email.length + values.password.length,
        celebrate: phase === 'success',
      }}
    >
      <FadeIn>
        <Typography variant="h4" component="h1">
          <RevealText delay={0.2}>
            Advising, <GradientText>simplified.</GradientText>
          </RevealText>
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1, mb: 3 }}>
          Log in with your GUC email to see your schedule, requests and advising status.
        </Typography>
      </FadeIn>

      <FadeIn delay={0.08}>
        <Box ref={scope} component="form" onSubmit={handleSubmit} noValidate>
          <Collapse in={Boolean(formError)} unmountOnExit>
            <Alert severity="error" role="alert" sx={{ mb: 2.5 }}>
              {formError}
            </Alert>
          </Collapse>

          <TextField
            {...labelAbove}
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
            sx={{ mb: 2.25 }}
          />

          <PasswordField
            {...labelAbove}
            label="Password"
            name="password"
            autoComplete="current-password"
            autoFocus={Boolean(values.email)}
            fullWidth
            value={values.password}
            onChange={handleChange('password')}
            error={Boolean(fieldErrors.password)}
            helperText={fieldErrors.password}
            disabled={busy}
          />
          {/* REQ-2 */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.25 }}>
            <Link
              component={RouterLink}
              to="/forgot-password"
              state={{ email: values.email.trim() }}
              variant="body2"
            >
              Forgot password?
            </Link>
          </Box>

          <Button
            ref={submitRef}
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={phase === 'submitting'}
            color={phase === 'success' ? 'success' : 'primary'}
            sx={{ mt: 2.25, pointerEvents: busy ? 'none' : 'auto' }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <Box
                key={phase}
                component={motion.span}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: duration.fast }}
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}
              >
                {phase === 'submitting' && <CircularProgress size={18} color="inherit" />}
                {phase === 'success' && <CheckRounded fontSize="small" />}
                {phase === 'idle' && 'Log in'}
                {phase === 'submitting' && 'Logging in…'}
                {phase === 'success' && 'Welcome!'}
              </Box>
            </AnimatePresence>
          </Button>
        </Box>
      </FadeIn>

      <FadeIn delay={0.16}>
        <Typography
          variant="overline"
          component="p"
          sx={{ color: 'text.secondary', mt: 2.75, textAlign: 'center', lineHeight: 1.4 }}
        >
          No sign-up · Accounts come from the university
        </Typography>
      </FadeIn>
    </AuthLayout>
  );
}
