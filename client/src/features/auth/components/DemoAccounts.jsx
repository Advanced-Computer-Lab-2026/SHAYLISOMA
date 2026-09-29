import ExpandLessRounded from '@mui/icons-material/ExpandLessRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

// Seeded accounts (server/src/seed/data/users.js). Shown in development builds ONLY.
const ACCOUNTS = [
  { label: 'Administrator', email: 'admin.demo@guc.edu.eg' },
  { label: 'Coordinator', email: 'coordinator.demo@guc.edu.eg' },
  { label: 'Advisor', email: 'advisor1.demo@guc.edu.eg' },
  { label: 'Normal Student', email: 'normal.student.demo@student.guc.edu.eg' },
  { label: 'Advising Student', email: 'advising.student.demo@student.guc.edu.eg' },
  { label: 'Deactivated', email: 'inactive.student.demo@student.guc.edu.eg' },
];

// SEED_PASSWORD from server/.env, injected by vite.config.js on the dev server only
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? '';

/** Small glass pill in the login page's corner: one click fills a seeded account's email + password. */
export default function DemoAccounts({ onPick }) {
  const [anchor, setAnchor] = useState(null);
  const open = Boolean(anchor);

  return (
    <>
      <ButtonBase
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={open}
        sx={{
          gap: 1,
          pl: 1,
          pr: 1.25,
          py: 0.75,
          borderRadius: 999,
          bgcolor: 'rgba(255,255,255,0.72)',
          border: '1px solid rgba(255,255,255,0.9)',
          backdropFilter: 'blur(16px)',
          boxShadow: '0 10px 30px -14px rgba(30,27,75,0.4)',
          transition: 'transform 120ms, background-color 160ms',
          '&:hover': { bgcolor: 'rgba(255,255,255,0.92)' },
          '&:active': { transform: 'scale(0.97)' },
        }}
      >
        <Box
          component="span"
          sx={{
            px: 0.75,
            borderRadius: 999,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            typography: 'overline',
            lineHeight: '18px',
          }}
        >
          Dev
        </Box>
        <Typography variant="overline" component="span" sx={{ color: 'grey.700' }}>
          Demo accounts
        </Typography>
        <ExpandLessRounded
          fontSize="small"
          sx={{
            color: 'grey.600',
            transition: 'transform 200ms',
            transform: open ? 'none' : 'rotate(180deg)',
          }}
        />
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        disableRestoreFocus // the login page moves focus to the password field instead
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: -1, minWidth: 300 } } }}
      >
        <Typography variant="overline" component="p" sx={{ px: 1.5, pt: 0.5, color: 'grey.600' }}>
          {DEMO_PASSWORD ? (
            <>
              Password ·{' '}
              <Box component="span" sx={{ color: 'text.primary', textTransform: 'none' }}>
                {DEMO_PASSWORD}
              </Box>
            </>
          ) : (
            'Password = SEED_PASSWORD in server/.env'
          )}
        </Typography>
        {ACCOUNTS.map((account) => (
          <MenuItem
            key={account.email}
            onClick={() => {
              onPick(account.email, DEMO_PASSWORD);
              setAnchor(null);
            }}
          >
            <ListItemText
              primary={account.label}
              secondary={account.email}
              slotProps={{
                primary: { sx: { fontSize: 14, fontWeight: 500 } },
                secondary: { sx: { typography: 'mono', fontSize: 11.5 } },
              }}
            />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
