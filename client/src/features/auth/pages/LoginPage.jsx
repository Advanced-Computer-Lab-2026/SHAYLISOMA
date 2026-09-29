import CheckRounded from '@mui/icons-material/CheckRounded';
import VisibilityOffRounded from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { FadeIn, duration, useShake } from '../../../motion';
import DemoAccounts from '../components/DemoAccounts';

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

  const [values, setValues] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      setTimeout(() => navigate(redirectTo, { replace: true }), 450); // let the ✓ land first
    } catch (error) {
      setPhase('idle');
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      shake();
    }
  };

  const busy = phase !== 'idle';

  return (
    <AuthLayout>
      <FadeIn>
        <Typography variant="h4" component="h1">
          Welcome back
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1, mb: 4 }}>
          Log in with your GUC email and password.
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
            label="GUC email"
            type="email"
            name="email"
            autoComplete="username"
            autoFocus
            fullWidth
            value={values.email}
            onChange={handleChange('email')}
            error={Boolean(fieldErrors.email)}
            helperText={fieldErrors.email ?? ' '}
            disabled={busy}
            placeholder="name@student.guc.edu.eg"
            sx={{ mb: 1 }}
          />

          <TextField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            fullWidth
            value={values.password}
            onChange={handleChange('password')}
            error={Boolean(fieldErrors.password)}
            helperText={fieldErrors.password ?? ' '}
            disabled={busy}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((show) => !show)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      edge="end"
                      size="small"
                    >
                      {showPassword ? (
                        <VisibilityOffRounded fontSize="small" />
                      ) : (
                        <VisibilityRounded fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={phase === 'submitting'}
            color={phase === 'success' ? 'success' : 'primary'}
            sx={{ mt: 2, pointerEvents: busy ? 'none' : 'auto' }}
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
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 3, textAlign: 'center' }}>
          There's no sign-up. Accounts are created by the university.
        </Typography>
        {import.meta.env.DEV && (
          <DemoAccounts onPick={(email) => setValues((prev) => ({ ...prev, email }))} />
        )}
      </FadeIn>
    </AuthLayout>
  );
}
