import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { wordIn } from '../../../motion';

// Seeded accounts (server/src/seed/data/users.js). Shown in development builds ONLY.
const ACCOUNTS = [
  { label: 'Normal Student', email: 'normal.student.demo@student.guc.edu.eg' },
  { label: 'Advising Student', email: 'advising.student.demo@student.guc.edu.eg' },
  { label: 'Advisor', email: 'advisor1.demo@guc.edu.eg' },
  { label: 'Coordinator', email: 'coordinator.demo@guc.edu.eg' },
  { label: 'Administrator', email: 'admin.demo@guc.edu.eg' },
  { label: 'Deactivated', email: 'inactive.student.demo@student.guc.edu.eg' },
];

// SEED_PASSWORD from server/.env, injected by vite.config.js on the dev server only
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? '';

const chipsIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.8 } },
};

/** Chips at the foot of the login panel: one click fills a seeded account's email + password. */
export default function DemoAccounts({ onPick }) {
  return (
    <Box
      component={motion.div}
      variants={chipsIn}
      initial="hidden"
      animate="visible"
      sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}
    >
      <Typography sx={{ fontSize: 12, color: 'text.disabled' }}>
        Demo accounts
        {DEMO_PASSWORD ? ` · password ${DEMO_PASSWORD}` : ' · password = SEED_PASSWORD'}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, justifyContent: 'center' }}>
        {ACCOUNTS.map((account) => (
          <ButtonBase
            key={account.email}
            onClick={() => onPick(account.email, DEMO_PASSWORD)}
            title={account.email}
            sx={{
              height: 32,
              px: 1.5,
              borderRadius: 999,
              fontSize: 12,
              color: 'text.primary',
              bgcolor: 'rgba(255,255,255,.06)',
              border: '1px solid rgba(255,255,255,.10)',
              transition: 'background 200ms, transform 200ms',
              '&:hover': { bgcolor: 'rgba(255,255,255,.14)', transform: 'translateY(-1px)' },
              '&:active': { transform: 'scale(.97)' },
            }}
          >
            {account.label}
          </ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
