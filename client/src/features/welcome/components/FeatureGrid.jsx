import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, palette } from '../../../theme/tokens';
import { FEATURES } from '../welcomeData';

/** "What you can do": six cards with a soft corner glow (cool or warm) that lift on hover. */
export default function FeatureGrid() {
  return (
    <Box
      component="section"
      id="can"
      sx={{
        // Sits inside a Welcome band, which gives it the heading and the page margins
        p: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: '28px',
        scrollMarginTop: '80px',
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 2,
        }}
      >
        {FEATURES.map(({ title, body, who, Icon, iconBg, iconFg }) => (
          <Box
            key={title}
            sx={{
              ...glass.card,
              borderRadius: '24px',
              p: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              transition: 'transform .3s cubic-bezier(.3,1.4,.5,1)',
              '&:hover': { transform: 'translateY(-4px)' },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: '13px',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: iconBg,
                  color: iconFg,
                }}
              >
                <Icon sx={{ fontSize: 21 }} />
              </Box>
              <Box
                component="span"
                sx={{
                  fontSize: 11,
                  fontWeight: 500,
                  px: 1.25,
                  py: '3px',
                  borderRadius: 999,
                  bgcolor: palette.ink[100],
                  color: palette.ink[700],
                }}
              >
                {who}
              </Box>
            </Box>
            <Typography
              component="h3"
              sx={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}
            >
              {title}
            </Typography>
            <Typography sx={{ fontSize: 13, color: palette.ink[600], textWrap: 'pretty' }}>
              {body}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
