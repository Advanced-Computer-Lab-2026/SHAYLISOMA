import InboxRounded from '@mui/icons-material/InboxRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { FadeIn } from '../../motion';
import StateOrb from './StateOrb';

/**
 * Says what's missing and offers the action that fixes it (AGENTS.md §7.2).
 * <EmptyState title="No offerings yet" description="…" action={<Button>Add offering</Button>} />
 * Headed by a floating glass orb with beads orbiting it.
 */
export default function EmptyState({ icon = InboxRounded, title, description, action, sx }) {
  return (
    <FadeIn variant="word" sx={{ textAlign: 'center', py: 5, px: 2, ...sx }}>
      <StateOrb icon={icon} />
      <Typography variant="h5" component="p">
        {title}
      </Typography>
      {description && (
        <Typography sx={{ color: 'text.secondary', mt: 0.75, maxWidth: 440, mx: 'auto' }}>
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2.75 }}>{action}</Box>}
    </FadeIn>
  );
}
