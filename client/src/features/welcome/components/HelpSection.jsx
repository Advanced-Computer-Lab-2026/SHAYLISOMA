import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import { useState } from 'react';
import { glass } from '../../../theme/tokens';
import { CONTACT_URL } from '../landingNav';
import { FAQS } from '../welcomeData';
import { Eyebrow, Headline } from './landingParts';

/** "Good to know before you log in": a contact pill and a one-open-at-a-time accordion. */
export default function HelpSection() {
  const [open, setOpen] = useState(0);

  return (
    <Box
      component="section"
      id="help"
      sx={{
        maxWidth: 1200,
        mx: 'auto',
        p: '120px 16px 40px',
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
        gap: 3,
        scrollMarginTop: '90px',
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, p: '8px 4px' }}>
        <Eyebrow>Help</Eyebrow>
        <Headline size="clamp(30px, 3.6vw, 46px)" sx={{ letterSpacing: '-0.05em', lineHeight: 1.02 }}>
          Good to know before you log in
        </Headline>
        <Box component="p" sx={{ m: 0, color: '#5E5E5E', fontSize: 15 }}>
          Still stuck? Contact us and we will get back to you.
        </Box>
        <Box
          component="a"
          href={CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-ripple="dark"
          sx={{
            position: 'relative',
            overflow: 'hidden',
            alignSelf: 'flex-start',
            mt: 0.75,
            height: 44,
            px: 2.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
            borderRadius: 999,
            bgcolor: '#FFFFFF',
            border: '1px solid rgba(17,17,17,.08)',
            color: '#111111',
            fontSize: 14,
            fontWeight: 500,
            textDecoration: 'none',
            transition: 'transform .2s, box-shadow .2s',
            '&:hover': { textDecoration: 'none', color: '#111111', boxShadow: '0 0 0 4px rgba(226,0,26,.12)' },
            '&:active': { transform: 'scale(.96)' },
          }}
        >
          <MailOutlineRounded sx={{ fontSize: 16 }} />
          Contact us
        </Box>
      </Box>

      <Box sx={{ ...glass.card, borderRadius: '24px', p: 1, alignSelf: 'start' }}>
        {FAQS.map(([question, answer], i) => {
          const isOpen = open === i;
          const panelId = `faq-${i}`;
          return (
            <Box key={question} sx={{ borderRadius: '16px', bgcolor: isOpen ? 'rgba(255,255,255,.8)' : 'transparent', transition: 'background .25s' }}>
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
                  color: '#111111',
                  fontSize: 15,
                  fontWeight: 500,
                }}
              >
                <span>{question}</span>
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    width: 28,
                    height: 28,
                    flex: 'none',
                    borderRadius: '50%',
                    bgcolor: isOpen ? '#E2001A' : 'rgba(17,17,17,.06)',
                    color: isOpen ? '#FFFFFF' : '#111111',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 17,
                    transform: isOpen ? 'rotate(45deg)' : 'none',
                    transition: 'transform .35s cubic-bezier(.3,1.4,.5,1), background .25s, color .25s',
                  }}
                >
                  +
                </Box>
              </ButtonBase>
              <Box
                id={panelId}
                sx={{ display: 'grid', gridTemplateRows: isOpen ? '1fr' : '0fr', transition: 'grid-template-rows .4s cubic-bezier(.2,.8,.2,1)' }}
              >
                <Box sx={{ overflow: 'hidden' }}>
                  <Box component="p" sx={{ m: 0, p: '0 18px 16px', color: '#5E5E5E', fontSize: 14, textWrap: 'pretty' }}>
                    {answer}
                  </Box>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
