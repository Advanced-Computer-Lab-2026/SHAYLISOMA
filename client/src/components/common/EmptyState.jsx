import InboxRounded from '@mui/icons-material/InboxRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { FadeIn } from '../../motion';

/**
 * Says what's missing and offers the action that fixes it (AGENTS.md §7.2).
 * <EmptyState title="No offerings yet" description="…" action={<Button>Add offering</Button>} />
 */
export default function EmptyState({ icon: Icon = InboxRounded, title, description, action, sx }) {
  return (
    <FadeIn sx={{ textAlign: 'center', py: 6, px: 2, ...sx }}>
      <Box
        component={motion.div}
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        sx={{
          width: 56,
          height: 56,
          mx: 'auto',
          mb: 2,
          borderRadius: '16px',
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'grey.50',
          border: 1,
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Icon />
      </Box>
      <Typography variant="h6">{title}</Typography>
      {description && (
        <Typography
          variant="body2"
          sx={{ color: 'text.secondary', mt: 0.5, maxWidth: 420, mx: 'auto' }}
        >
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
    </FadeIn>
  );
}
