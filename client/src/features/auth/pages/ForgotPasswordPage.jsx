import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LockResetRounded from '@mui/icons-material/LockResetRounded';
import AuthLayout from '../../../components/layout/AuthLayout';
import { isGucEmail } from '../../../constants/app';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useToast } from '../../../hooks/useToast';
import { FadeIn, useShake } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
import { authApi } from '../api';
import BackToLogin from '../components/BackToLogin';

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
    <AuthLayout icon={LockResetRounded}>
      <FadeIn>
        <BackToLogin email={email.trim()} />
        <Typography variant="h4" component="h1">
          Reset your password
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1, mb: 3 }}>
          Enter your GUC email and we'll send you a 6-digit code.
        </Typography>
      </FadeIn>

      <FadeIn delay={0.08}>
        <Box ref={scope} component="form" onSubmit={handleSubmit} noValidate>
          <TextField
            {...labelAbove}
            label="GUC email"
            type="email"
            autoComplete="username"
            autoFocus
            fullWidth
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError('');
            }}
            error={Boolean(error)}
            helperText={error || ' '}
            disabled={sending}
            placeholder="name@student.guc.edu.eg"
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={sending}
            startIcon={sending ? <CircularProgress size={18} color="inherit" /> : null}
            sx={{ mt: 2 }}
          >
            {sending ? 'Sending code…' : 'Send code'}
          </Button>
        </Box>
      </FadeIn>
    </AuthLayout>
  );
}
