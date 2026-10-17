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

/** Buttons at the foot of the login card: one click fills a seeded account's email + password. */
export default function DemoAccounts({ onPick }) {
  return (
    <Box
      component={motion.div}
      variants={chipsIn}
      initial="hidden"
      animate="visible"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      {/* A dotted rule with the label in the middle, like "Or sign in with" */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box sx={{ flex: 1, borderTop: '1.5px dotted rgba(17,17,17,.14)' }} />
        <Typography sx={{ fontSize: 12, color: 'text.secondary', whiteSpace: 'nowrap' }}>
          Demo accounts{DEMO_PASSWORD ? ` · ${DEMO_PASSWORD}` : ' · SEED_PASSWORD'}
        </Typography>
        <Box sx={{ flex: 1, borderTop: '1.5px dotted rgba(17,17,17,.14)' }} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
        {ACCOUNTS.map((account) => (
          <ButtonBase
            key={account.email}
            onClick={() => onPick(account.email, DEMO_PASSWORD)}
            title={account.email}
            sx={{
              height: 36,
              px: 1,
              borderRadius: '10px',
              fontSize: 12,
              fontWeight: 500,
              color: 'text.primary',
              bgcolor: '#FFFFFF',
              border: '1px solid rgba(17,17,17,.07)',
              boxShadow: '0 1px 2px rgba(120,70,40,.06)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              transition: 'box-shadow 200ms, transform 200ms',
              '&:hover': { boxShadow: '0 6px 14px rgba(120,70,40,.12)', transform: 'translateY(-1px)' },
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
