import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LockResetRounded from '@mui/icons-material/LockResetRounded';
import MailRounded from '@mui/icons-material/MailRounded';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { FadeIn, useShake } from '../../../motion';
import { authApi } from '../api';
import AuthHeading from '../components/AuthHeading';

// REQ-2 (step 1): ask for a one-time code by email
export default function ForgotPasswordPage() {
  useDocumentTitle('Reset password');
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [scope, shake] = useShake();

  const [email, setEmail] = useState(location.state?.email ?? '');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    const problem = !trimmed
      ? 'Enter your GUC email'
      : !isGucEmail(trimmed)
        ? 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)'
        : '';
    setError(problem);
    if (problem) {
      shake();
      return;
    }

    setSending(true);
    try {
      const response = await authApi.forgotPassword(trimmed);
      toast.success(response.message);
      navigate('/reset-password', { state: { email: trimmed.toLowerCase(), sentAt: Date.now() } });
    } catch (apiError) {
      setError(apiError.fieldErrors?.email ?? apiError.message);
      shake();
      setSending(false);
    }
  };

  return (
    <AuthLayout
      icon={LockResetRounded}
      backTo="/login"
      backLabel="Back to log in"
      backState={email.trim() ? { email: email.trim() } : undefined}
    >
      <FadeIn>
        <AuthHeading title="Reset your password">
          Enter your GUC email and we’ll send you a 6‑digit code.
        </AuthHeading>
      </FadeIn>

      <FadeIn delay={0.08}>
        <Box
          ref={scope}
          component="form"
          onSubmit={handleSubmit}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
        >
          <TextField
            type="email"
            name="email"
            autoComplete="username"
            autoFocus
            fullWidth
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError('');
            }}
            error={Boolean(error)}
            helperText={error}
            disabled={sending}
            placeholder="GUC email"
            spellCheck={false}
            slotProps={{
              htmlInput: { 'aria-label': 'GUC email' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <MailRounded />
                  </InputAdornment>
                ),
              },
              formHelperText: { sx: { minHeight: 0 } },
            }}
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={sending}
            startIcon={sending ? <CircularProgress size={18} color="inherit" /> : null}
            sx={{ mt: 0.5 }}
          >
            {sending ? 'Sending code…' : 'Send code'}
          </Button>
        </Box>
      </FadeIn>
    </AuthLayout>
  );
}
