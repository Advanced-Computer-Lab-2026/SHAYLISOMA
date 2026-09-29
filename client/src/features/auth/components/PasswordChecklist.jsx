import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { spring } from '../../../motion';
import { PASSWORD_RULES } from '../passwordRules';

/** Live one-line checklist under a new-password field. Each rule ticks green as soon as it's met. */
export default function PasswordChecklist({ password }) {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: 2,
        rowGap: 0.5,
      }}
      aria-live="polite"
    >
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <Box
            component="li"
            key={rule.label}
            sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
          >
            <Box sx={{ width: 18, height: 18, position: 'relative', display: 'inline-flex' }}>
              <AnimatePresence initial={false} mode="popLayout">
                {met ? (
                  <motion.span
                    key="met"
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={spring.snappy}
                    style={{ display: 'inline-flex' }}
                  >
                    <CheckCircleRounded sx={{ fontSize: 18, color: 'success.main' }} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="unmet"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{ display: 'inline-flex' }}
                  >
                    <RadioButtonUncheckedRounded sx={{ fontSize: 18, color: 'text.disabled' }} />
                  </motion.span>
                )}
              </AnimatePresence>
            </Box>
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.8125rem',
                color: met ? 'text.primary' : 'text.secondary',
                transition: 'color 150ms',
              }}
            >
              {rule.label}
              <Box component="span" sx={{ position: 'absolute', left: -9999 }}>
                {met ? ' (done)' : ' (not yet)'}
              </Box>
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
