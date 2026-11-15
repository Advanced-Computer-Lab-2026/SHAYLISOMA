import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { SHORT } from '../../../components/layout/AuthLayout';
import { displayFamily } from '../../../theme/tokens';

/**
 * The one heading every auth card uses (log in, forgot, reset): a display title and a
 * one-sentence description under it, left-aligned as on the Login board, so the three cards read
 * the same.
 */
export default function AuthHeading({ title, children }) {
  return (
    <Box>
      <Typography
        component="h1"
        sx={{
          fontFamily: displayFamily,
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: '-0.035em',
          lineHeight: 1.2,
          textWrap: 'balance',
          [SHORT]: { fontSize: 22 },
        }}
      >
        {title}
      </Typography>
      {children && (
        <Typography
          component="div"
          sx={{
            color: 'text.secondary',
            mt: 0.75,
            fontSize: 13,
            textWrap: 'pretty',
            overflowWrap: 'anywhere',
          }}
        >
          {children}
        </Typography>
      )}
    </Box>
  );
}
