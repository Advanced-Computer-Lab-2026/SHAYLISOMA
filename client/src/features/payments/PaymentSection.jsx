import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../components/common/DetailsCard';
import { Facts } from '../../components/layout/surfaces';

/**
 * The frame of one settlement step (REQ-90–94). By default a DetailsCard; `bare` drops the card
 * so the step sits inside the black payment panel's white tile
 * (docs/approved-designs/ApprovedExtraHours).
 */
export default function PaymentSection({ bare = false, title, items, children, factColumns = 1 }) {
  if (!bare)
    return (
      <DetailsCard title={title} items={items}>
        {children}
      </DetailsCard>
    );
  return (
    <Box component="section" aria-label={title}>
      <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, mb: 1 }}>
        {title}
      </Typography>
      {items?.length > 0 && <Facts items={items} columns={factColumns} sx={{ rowGap: 1, mb: 1 }} />}
      {children}
    </Box>
  );
}
