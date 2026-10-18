import Box from '@mui/material/Box';
import { useRef } from 'react';
import { focusRing } from '../../../theme/tokens';

/**
 * 6-box one-time-code input (REQ-2). `value` is an array of single digits ('' = empty box).
 * Typing moves forward, Backspace moves back, pasting or autofilling a full code fills every box.
 */
export default function OtpInput({
  value,
  onChange,
  error = false,
  disabled = false,
  autoFocus = false,
}) {
  const refs = useRef([]);
  const length = value.length;

  const focusBox = (index) => refs.current[Math.max(0, Math.min(length - 1, index))]?.focus();

  const fillFrom = (start, digits) => {
    const next = [...value];
    digits.slice(0, length - start).forEach((digit, offset) => {
      next[start + offset] = digit;
    });
    onChange(next);
    focusBox(start + digits.length);
  };

  const handleChange = (index, event) => {
    const digits = event.target.value.replace(/\D/g, '').split('');
    if (digits.length === 0) {
      const next = [...value];
      next[index] = '';
      onChange(next);
      return;
    }
    // One digit typed, or several at once (autofill / typing over a filled box)
    const incoming = digits.length > 1 && value[index] ? digits.slice(1) : digits;
    fillFrom(index, incoming);
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault();
      const next = [...value];
      next[index - 1] = '';
      onChange(next);
      focusBox(index - 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index, event) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').split('');
    if (digits.length === 0) return;
    event.preventDefault();
    fillFrom(digits.length >= length ? 0 : index, digits);
  };

  return (
    <Box
      role="group"
      aria-label="6-digit code"
      sx={{ display: 'flex', gap: 1, justifyContent: 'space-between' }}
    >
      {value.map((digit, index) => (
        <Box
          key={index}
          component="input"
          ref={(el) => {
            refs.current[index] = el;
          }}
          value={digit}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.target.select()}
          disabled={disabled}
          autoFocus={autoFocus && index === 0}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit ${index + 1}`}
          aria-invalid={error || undefined}
          sx={{
            width: '100%',
            maxWidth: 56,
            height: 58,
            p: 0,
            textAlign: 'center',
            fontFamily: 'inherit',
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'text.primary',
            fontVariantNumeric: 'tabular-nums',
            // Like the auth card's other fields (authTheme): soft grey, no outline until focus
            borderRadius: '12px',
            border: '1px solid',
            borderColor: error ? 'error.main' : digit ? 'accent.200' : 'transparent',
            bgcolor: digit ? 'accent.50' : '#F2F0EF',
            outline: 'none',
            transition: 'border-color 150ms, background-color 150ms, box-shadow 150ms',
            '&:hover': { borderColor: error ? 'error.main' : 'rgba(17,17,17,.10)' },
            '&:focus': {
              bgcolor: '#FFFFFF',
              borderColor: error ? 'error.main' : 'rgba(226,0,26,.45)',
              boxShadow: error ? '0 0 0 4px rgba(255,59,48,.14)' : focusRing,
            },
            '&:disabled': { opacity: 0.6 },
          }}
        />
      ))}
    </Box>
  );
}
