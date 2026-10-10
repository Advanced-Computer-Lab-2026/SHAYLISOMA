import CheckRounded from '@mui/icons-material/CheckRounded';
import MarkEmailReadRounded from '@mui/icons-material/MarkEmailReadRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useCountdown } from '../../../hooks/useCountdown';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { FadeIn, useShake } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
import { authApi } from '../api';
import BackToLogin from '../components/BackToLogin';
import OtpInput from '../components/OtpInput';
import PasswordChecklist from '../components/PasswordChecklist';
import PasswordField from '../components/PasswordField';
import { isStrongPassword } from '../passwordRules';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_MS = 60_000;
const emptyCode = () => Array(OTP_LENGTH).fill('');

// REQ-2 (step 2): enter the emailed code and choose a new password
export default function ResetPasswordPage() {
  useDocumentTitle('Choose a new password');
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [scope, shake] = useShake();

  const emailFromPreviousStep = location.state?.email ?? '';
  const [email, setEmail] = useState(emailFromPreviousStep);
  const [code, setCode] = useState(emptyCode);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | submitting | success
  const [sentAt, setSentAt] = useState(location.state?.sentAt ?? 0);
  const [resending, setResending] = useState(false);
  const resendIn = useCountdown(sentAt + RESEND_COOLDOWN_MS);

  const otp = code.join('');
  const busy = phase !== 'idle';

  const clearError = (field) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (formError) setFormError('');
  };

  const validate = () => {
    const next = {};
    if (!isGucEmail(email)) next.email = 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)';
    if (otp.length !== OTP_LENGTH) next.otp = 'Enter all 6 digits from the email';
    if (!isStrongPassword(password))
      next.newPassword = 'Your new password doesn’t meet the rules below';
    if (confirm !== password) next.confirm = 'The passwords don’t match';
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      shake();
      return;
    }

    setPhase('submitting');
    try {
      await authApi.resetPassword({ email: email.trim(), otp, newPassword: password });
      setPhase('success');
      toast.success('Password updated. Log in with your new password.');
      setTimeout(() => navigate('/login', { replace: true, state: { email: email.trim() } }), 500);
    } catch (apiError) {
      setPhase('idle');
      const fieldErrors = apiError.fieldErrors ?? {};
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(apiError.message);
      if (fieldErrors.otp) setCode(emptyCode());
      shake();
    }
  };

  const handleResend = async () => {
    if (!isGucEmail(email)) {
      setErrors((prev) => ({ ...prev, email: 'Enter your GUC email first' }));
      return;
    }
    setResending(true);
    try {
      const response = await authApi.forgotPassword(email.trim());
      setSentAt(Date.now());
      setCode(emptyCode());
      toast.success(response.message);
    } catch (apiError) {
      toast.error(apiError);
    } finally {
      setResending(false);
    }
  };

  return (
    // The longest auth form: no logo in the card so it fits a laptop screen at 100% zoom
    <AuthLayout showMark={false}>
      <FadeIn>
        <BackToLogin email={email.trim()} />
        <Typography variant="h4" component="h1">
          Choose a new password
        </Typography>
        {emailFromPreviousStep ? (
          <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', mt: 1.25, mb: 2.5 }}>
            <MarkEmailReadRounded sx={{ color: 'secondary.main', mt: '2px' }} />
            {/* minWidth + overflowWrap: a long email breaks inside the card instead of overflowing */}
            <Typography sx={{ color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere' }}>
              We sent a 6-digit code to{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {/* Prefer breaking a long email after the "@" */}
                {emailFromPreviousStep.split('@')[0]}
                <wbr />@{emailFromPreviousStep.split('@').slice(1).join('@')}
              </Box>
              . It expires in 10 minutes.{' '}
              <Link
                component={RouterLink}
                to="/forgot-password"
                state={{ email: emailFromPreviousStep }}
              >
                Change email
              </Link>
            </Typography>
          </Box>
        ) : (
          <Typography sx={{ color: 'text.secondary', mt: 1, mb: 3 }}>
            Enter your GUC email, the 6-digit code we emailed you, and a new password.
          </Typography>
        )}
      </FadeIn>

      <FadeIn delay={0.08}>
        <Box ref={scope} component="form" onSubmit={handleSubmit} noValidate>
          <Collapse in={Boolean(formError)} unmountOnExit>
            <Alert severity="error" role="alert" sx={{ mb: 2.5 }}>
              {formError}
            </Alert>
          </Collapse>

          {!emailFromPreviousStep && (
            <TextField
              {...labelAbove}
              label="GUC email"
              type="email"
              autoComplete="username"
              fullWidth
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError('email');
              }}
              error={Boolean(errors.email)}
              helperText={errors.email}
              disabled={busy}
              sx={{ mb: 2.25 }}
            />
          )}

          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 0.5,
            }}
          >
            <Typography variant="subtitle2" component="label" sx={{ fontSize: '0.8125rem' }}>
              6-digit code
            </Typography>
            <Button
              size="small"
              onClick={handleResend}
              disabled={resendIn > 0 || resending || busy}
              sx={{ flexShrink: 0, minHeight: 28, px: 1, mr: -1 }}
            >
              {resending
                ? 'Sending…'
                : resendIn > 0
                  ? `Resend code in ${resendIn}s`
                  : 'Resend code'}
            </Button>
          </Box>
          <OtpInput
            value={code}
            onChange={(next) => {
              setCode(next);
              clearError('otp');
            }}
            error={Boolean(errors.otp)}
            disabled={busy}
            autoFocus={Boolean(emailFromPreviousStep)}
          />
          <Collapse in={Boolean(errors.otp)}>
            <FormHelperText error sx={{ mx: 0.5, mt: 0.75 }}>
              {errors.otp}
            </FormHelperText>
          </Collapse>

          <PasswordField
            {...labelAbove}
            label="New password"
            autoComplete="new-password"
            fullWidth
            sx={{ mt: 2.25 }}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearError('newPassword');
            }}
            error={Boolean(errors.newPassword)}
            helperText={errors.newPassword}
            disabled={busy}
          />
          <Box sx={{ mt: 1.25, mb: 2.25 }}>
            <PasswordChecklist password={password} />
          </Box>

          <PasswordField
            {...labelAbove}
            label="Confirm new password"
            autoComplete="new-password"
            fullWidth
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              clearError('confirm');
            }}
            error={Boolean(errors.confirm)}
            helperText={
              errors.confirm ?? (confirm && confirm === password ? 'Passwords match' : undefined)
            }
            disabled={busy}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={phase === 'submitting'}
            color={phase === 'success' ? 'success' : 'primary'}
            startIcon={
              phase === 'submitting' ? (
                <CircularProgress size={18} color="inherit" />
              ) : phase === 'success' ? (
                <CheckRounded />
              ) : null
            }
            sx={{ mt: 2, pointerEvents: busy ? 'none' : 'auto' }}
          >
            {phase === 'submitting'
              ? 'Saving…'
              : phase === 'success'
                ? 'Password updated'
                : 'Reset password'}
          </Button>
        </Box>
      </FadeIn>
    </AuthLayout>
  );
}
