import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { useEffect, useState } from 'react';
import { glass, liveGradient, monoFamily, palette } from '../../../theme/tokens';
import { FLOW, QUIZ, TYPE_NOTES } from '../welcomeData';
import { enter, grow, loop, pulse } from '../welcomeMotion';
import StepPreview from './StepPreview';

const STEP_MS = 5000;

/** iOS-style segmented control */
function Segmented({ options, value, onChange, height = 30, label }) {
  return (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{
        display: 'flex',
        p: height > 32 ? '4px' : '3px',
        borderRadius: 999,
        bgcolor: 'rgba(118,118,128,.12)',
      }}
    >
      {options.map(([optionValue, text]) => {
        const on = value === optionValue;
        return (
          <ButtonBase
            key={String(optionValue)}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(optionValue)}
            sx={{
              height,
              minWidth: 56,
              px: height > 32 ? 2.5 : '14px',
              borderRadius: 999,
              fontSize: height > 32 ? 14 : 13,
              color: palette.ink[900],
              fontWeight: on ? 600 : 400,
              bgcolor: on ? '#fff' : 'transparent',
              boxShadow: on ? '0 1px 4px rgba(0,0,0,.1)' : 'none',
              transition: 'all .25s',
            }}
          >
            {text}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

function StepButton({ step, index, active, done, order, cycle, onPick }) {
  return (
    <ButtonBase
      onClick={onPick}
      aria-current={active ? 'step' : undefined}
      sx={{
        order,
        position: 'relative',
        overflow: 'hidden',
        display: 'grid',
        gridTemplateColumns: '40px minmax(0, 1fr)',
        gap: '14px',
        alignItems: 'start',
        justifyItems: 'start',
        p: '18px 20px',
        borderRadius: '22px',
        textAlign: 'left',
        color: palette.ink[900],
        border: `1px solid ${active ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.6)'}`,
        bgcolor: active ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.32)',
        boxShadow: active ? 'inset 0 1.5px 1px #fff, 0 12px 30px rgba(30,40,80,.10)' : 'none',
        transition: 'background .3s, box-shadow .3s, border-color .3s, transform .25s',
        '&:hover': { transform: 'translateX(3px)' },
      }}
    >
      <Box
        component="span"
        sx={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontFamily: monoFamily,
          fontSize: 13,
          fontWeight: 600,
          background:
            active || done ? 'linear-gradient(140deg, #0a84ff, #7d5cf6)' : 'rgba(118,118,128,.12)',
          color: active || done ? '#fff' : palette.ink[600],
          transition: 'background .3s, color .3s',
          ...(active && loop(`${pulse} 2s ease-out infinite`)),
        }}
      >
        {done ? <CheckRounded sx={{ fontSize: 18 }} /> : String(index + 1).padStart(2, '0')}
      </Box>
      <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <Box component="span" sx={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.015em' }}>
          {step.title}
        </Box>
        <Box component="span" sx={{ fontSize: 13, color: palette.ink[600] }}>
          {step.body}
        </Box>
      </Box>
      {active && (
        <Box
          key={cycle}
          component="span"
          aria-hidden
          sx={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            height: 2,
            width: '100%',
            background: liveGradient,
            transformOrigin: 'left',
            ...loop(`${grow} ${STEP_MS}ms linear both`),
          }}
        />
      )}
    </ButtonBase>
  );
}

/** Quiz → student type → four steps that advance every 5s, with a live preview of each. */
export default function HowItWorks({ narrow }) {
  const [type, setType] = useState('advising');
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0); // bumps on every step change: restarts the timer and the preview
  const [answers, setAnswers] = useState({ q1: null, q2: null });

  useEffect(() => {
    const timer = setTimeout(() => {
      setStep((s) => (s + 1) % 4);
      setCycle((c) => c + 1);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [cycle]);

  const pick = (index) => {
    setStep(index);
    setCycle((c) => c + 1);
  };
  const chooseType = (nextType) => {
    setType(nextType);
    pick(0);
  };
  const answer = (key, value) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    if (next.q1 !== null && next.q2 !== null)
      chooseType(next.q1 || next.q2 ? 'advising' : 'normal');
  };

  const flow = FLOW[type];
  const quizDone = answers.q1 !== null && answers.q2 !== null;
  const advisingResult = answers.q1 || answers.q2;

  return (
    <Box
      component="section"
      id="how"
      sx={{
        maxWidth: 1120,
        mx: 'auto',
        px: 2,
        pt: 1, // shown in the Welcome dialog, under its title
        pb: 4,
        display: 'flex',
        flexDirection: 'column',
        gap: '28px',
        scrollMarginTop: '80px',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 1.5,
          textAlign: 'center',
        }}
      >
        {/* No "How it works" eyebrow: the Welcome dialog's title already says it */}
        <Typography
          component="h2"
          sx={{
            m: 0,
            fontSize: 'clamp(32px, 4.5vw, 48px)',
            fontWeight: 600,
            letterSpacing: '-0.04em',
            lineHeight: 1.05,
          }}
        >
          Four steps to a confirmed schedule
        </Typography>
        <Typography sx={{ m: 0, color: palette.ink[600], fontSize: 15, maxWidth: 560 }}>
          How it works depends on your student type. Not sure which you are? Answer two questions.
        </Typography>

        <Box
          sx={{
            ...glass.card,
            borderRadius: '22px',
            p: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
            width: '100%',
            maxWidth: 620,
            boxSizing: 'border-box',
            textAlign: 'left',
            mt: 0.5,
          }}
        >
          {QUIZ.map((q) => (
            <Box
              key={q.key}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                flexWrap: 'wrap',
              }}
            >
              <Typography sx={{ fontSize: 14, fontWeight: 500, flex: '1 1 260px' }}>
                {q.text}
              </Typography>
              <Segmented
                label={q.text}
                options={[
                  [true, 'Yes'],
                  [false, 'No'],
                ]}
                value={answers[q.key]}
                onChange={(value) => answer(q.key, value)}
              />
            </Box>
          ))}
          {quizDone && (
            <Box
              role="status"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                p: '10px 12px',
                borderRadius: '14px',
                bgcolor: 'rgba(10,132,255,.08)',
                ...enter('pop', 0),
              }}
            >
              <CheckRounded sx={{ fontSize: 16, color: '#0a6fd8' }} />
              <Typography sx={{ fontSize: 13, color: '#0058b8' }}>
                You are most likely {advisingResult ? 'an Advising' : 'a Normal'} student. Showing
                your steps below.
              </Typography>
            </Box>
          )}
        </Box>

        <Box sx={{ mt: 0.75 }}>
          <Segmented
            label="Student type"
            height={38}
            options={[
              ['advising', 'Advising student'],
              ['normal', 'Normal student'],
            ]}
            value={type}
            onChange={chooseType}
          />
        </Box>
        <Typography sx={{ fontSize: 13, color: palette.ink[600], maxWidth: 520 }}>
          {TYPE_NOTES[type]}
        </Typography>
      </Box>

      <Box
        sx={
          narrow
            ? { display: 'flex', flexDirection: 'column', gap: 1.25 }
            : {
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)',
                gap: 2.5,
                alignItems: 'stretch',
              }
        }
      >
        {/* On phones the steps wrapper disappears (display: contents) so the preview can sit under the active step */}
        <Box sx={{ display: narrow ? 'contents' : 'flex', flexDirection: 'column', gap: 1.25 }}>
          {flow.map((s, i) => (
            <StepButton
              key={s.title}
              step={s}
              index={i}
              active={i === step}
              done={i < step}
              order={narrow ? i * 2 : 0}
              cycle={cycle}
              onPick={() => pick(i)}
            />
          ))}
        </Box>
        <StepPreview
          key={`${type}-${step}-${cycle}`}
          pv={flow[step].pv}
          minHeight={narrow ? 0 : 440}
          order={narrow ? step * 2 + 1 : 0}
        />
      </Box>
    </Box>
  );
}
