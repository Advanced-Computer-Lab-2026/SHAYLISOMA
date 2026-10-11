import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import { useState } from 'react';
import { glass, palette } from '../../../theme/tokens';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { FAQS, SUPPORT_EMAIL } from '../welcomeData';

/** "Good to know before you log in": contact pill and a one-open-at-a-time accordion. */
export default function HelpSection() {
  const [open, setOpen] = useState(0);

  return (
    <Box
      component="section"
      id="help"
      sx={{
        maxWidth: 1120,
        mx: 'auto',
        px: 2,
        py: 5,
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
        gap: 2.5,
        scrollMarginTop: '80px',
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: '8px 4px' }}>
        {/* No "Help" eyebrow: the Welcome dialog's title already says it */}
        <Typography
          component="h2"
          sx={{
            m: 0,
            fontSize: 'clamp(28px, 3.5vw, 40px)',
            fontWeight: 600,
            letterSpacing: '-0.04em',
            lineHeight: 1.05,
          }}
        >
          Good to know before you log in
        </Typography>
        <Typography sx={{ m: 0, color: palette.ink[600] }}>
          Still stuck? The administrator can fix account details.
        </Typography>
        <Box
          component="a"
          href={gucMailComposeUrl({ to: SUPPORT_EMAIL, subject: 'Advisa: help with my account' })}
          target="_blank"
          rel="noopener noreferrer"
          sx={{
            alignSelf: 'flex-start',
            mt: 0.75,
            height: 40,
            px: '18px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
            borderRadius: 999,
            bgcolor: 'rgba(255,255,255,.65)',
            border: '1px solid rgba(255,255,255,.95)',
            color: palette.ink[900],
            fontSize: 13,
            fontWeight: 500,
            textDecoration: 'none',
            transition: 'background .2s',
            '&:hover': { bgcolor: '#fff' },
          }}
        >
          <MailOutlineRounded sx={{ fontSize: 16 }} />
          Email the administrator
        </Box>
      </Box>

      <Box sx={{ ...glass.card, borderRadius: '24px', p: 1 }}>
        {FAQS.map(([question, answerText], i) => {
          const isOpen = open === i;
          const panelId = `faq-${i}`;
          return (
            <Box
              key={question}
              sx={{
                borderRadius: '16px',
                bgcolor: isOpen ? 'rgba(255,255,255,.6)' : 'transparent',
                transition: 'background .25s',
              }}
            >
              <ButtonBase
                onClick={() => setOpen(isOpen ? -1 : i)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                sx={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2,
                  p: '16px 18px',
                  borderRadius: '16px',
                  textAlign: 'left',
                  color: palette.ink[900],
                  fontSize: 15,
                  fontWeight: 500,
                }}
              >
                <span>{question}</span>
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    width: 26,
                    height: 26,
                    flex: 'none',
                    borderRadius: '50%',
                    bgcolor: 'rgba(118,118,128,.12)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 16,
                    transform: isOpen ? 'rotate(45deg)' : 'none',
                    transition: 'transform .3s cubic-bezier(.3,1.4,.5,1)',
                  }}
                >
                  +
                </Box>
              </ButtonBase>
              <Box
                id={panelId}
                sx={{
                  display: 'grid',
                  gridTemplateRows: isOpen ? '1fr' : '0fr',
                  transition: 'grid-template-rows .35s cubic-bezier(.2,.8,.2,1)',
                }}
              >
                <Box sx={{ overflow: 'hidden' }}>
                  <Typography
                    sx={{
                      m: 0,
                      px: '18px',
                      pb: 2,
                      color: palette.ink[600],
                      fontSize: 14,
                      textWrap: 'pretty',
                    }}
                  >
                    {answerText}
                  </Typography>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
