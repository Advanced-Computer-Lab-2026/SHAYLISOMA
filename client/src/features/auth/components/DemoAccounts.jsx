import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { wordIn } from '../../../motion';
import { liquid } from '../../../theme/tokens';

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

/**
 * Glass tiles at the foot of the login card: one click fills a seeded account's email + password.
 */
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
              ...liquid.tile,
              background:
                'linear-gradient(160deg, #FFFFFF, rgba(255,255,255,.72) 60%, rgba(255,255,255,.88))',
              border: '1px solid rgba(255,255,255,.9)',
              boxShadow:
                'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(120,70,40,.14), 0 0 0 1px rgba(17,17,17,.05), 0 2px 6px rgba(120,70,40,.06)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              transition: 'box-shadow 200ms, transform 200ms',
              '&:hover': {
                boxShadow:
                  'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(120,70,40,.14), 0 0 0 1px rgba(226,0,26,.16), 0 8px 16px -6px rgba(120,70,40,.18)',
                transform: 'translateY(-1px)',
              },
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
