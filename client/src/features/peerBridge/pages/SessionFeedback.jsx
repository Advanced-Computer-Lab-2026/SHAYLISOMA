import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { peerBridgeApi } from '../api';

export default function SessionFeedback({ session, onSubmitted, showComment = true }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  useEffect(() => {
    const updateSessionEnd = () => {
      const endTime = new Date(session.endsAt).getTime();
      setSessionEnded(Number.isFinite(endTime) && endTime <= Date.now());
    };
    updateSessionEnd();
    const timer = window.setInterval(updateSessionEnd, 30_000);
    return () => window.clearInterval(timer);
  }, [session.endsAt]);
  if (session.status !== 'COMPLETED') return null;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await peerBridgeApi.submitTutoringFeedback(session._id, { rating: Number(rating), comment });
      setSuccess(true);
      await onSubmitted?.();
    } catch (failure) {
      setError(failure.message || 'Feedback could not be submitted.');
    } finally {
      setBusy(false);
    }
  };

  if (!sessionEnded)
    return (
      <Alert severity="info">
        Feedback becomes available after the scheduled session end time.
      </Alert>
    );

  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {session.myFeedbackSubmitted || success ? (
        <Alert severity="success" role="status">
          Feedback submitted · {session.myFeedback?.rating ?? rating}/5
          {showComment && (session.myFeedback?.comment ?? comment) &&
            ` · ${session.myFeedback?.comment ?? comment}`}
          <Typography component="span" display="block" variant="caption">
            Feedback cannot be edited after submission.
          </Typography>
        </Alert>
      ) : (
        <>
          <Alert severity="info">Feedback pending — please rate this completed session.</Alert>
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          <TextField
            select
            label="Rating"
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            sx={{ maxWidth: 220 }}
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <MenuItem key={value} value={value}>
                {value} / 5
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Optional comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            multiline
            minRows={2}
          />
          <Button
            variant="outlined"
            onClick={submit}
            disabled={busy}
            sx={{ alignSelf: 'flex-start' }}
          >
            {busy ? 'Submitting…' : 'Submit feedback'}
          </Button>
        </>
      )}
    </Stack>
  );
}
