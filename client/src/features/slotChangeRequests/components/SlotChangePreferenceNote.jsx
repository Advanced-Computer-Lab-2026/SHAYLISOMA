import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, radius } from '../../../theme/tokens';

export default function SlotChangePreferenceNote({ title, note }) {
  return (
    <Box
      component="details"
      sx={{
        ...glass.tile,
        borderRadius: `${radius.tile}px`,
        '&[open] .MuiSvgIcon-root:last-child': { transform: 'rotate(180deg)' },
      }}
    >
      <Box
        component="summary"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          cursor: 'pointer',
          px: 1.5,
          py: 1,
          borderRadius: 'inherit',
          '&::-webkit-details-marker': { display: 'none' },
        }}
      >
        <DescriptionOutlined fontSize="small" />
        <Typography component="span" variant="body2" sx={{ flex: 1, fontWeight: 600 }}>
          {title}
        </Typography>
        <ExpandMoreRounded fontSize="small" />
      </Box>
      <Typography
        variant="body2"
        sx={{ px: 1.5, pb: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
      >
        {note || 'No preference note provided.'}
      </Typography>
    </Box>
  );
}
