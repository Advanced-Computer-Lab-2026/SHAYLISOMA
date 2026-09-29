import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';

// Seeded accounts (server/src/seed/data/users.js). Shown in development builds ONLY.
const ACCOUNTS = [
  { label: 'Administrator', email: 'admin.demo@guc.edu.eg' },
  { label: 'Coordinator', email: 'coordinator.demo@guc.edu.eg' },
  { label: 'Advisor', email: 'advisor1.demo@guc.edu.eg' },
  { label: 'Normal Student', email: 'normal.student.demo@student.guc.edu.eg' },
  { label: 'Advising Student', email: 'advising.student.demo@student.guc.edu.eg' },
  { label: 'Deactivated', email: 'inactive.student.demo@student.guc.edu.eg' },
];

export default function DemoAccounts({ onPick }) {
  return (
    <Box sx={{ mt: 4 }}>
      <Divider>
        <Typography sx={{ color: 'text.disabled' }} variant="caption">
          Demo accounts · dev only · password = SEED_PASSWORD
        </Typography>
      </Divider>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center', mt: 2 }}>
        {ACCOUNTS.map((account) => (
          <Chip
            key={account.email}
            label={account.label}
            size="small"
            variant="outlined"
            onClick={() => onPick(account.email)}
          />
        ))}
      </Box>
    </Box>
  );
}
