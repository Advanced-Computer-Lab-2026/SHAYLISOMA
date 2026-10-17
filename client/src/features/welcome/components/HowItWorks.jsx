import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useRef, useState } from 'react';
import { displayFamily, glass, glassInset, monoFamily, subjectFor } from '../../../theme/tokens';
import { DAYS, FLOW, ICON, PREVIEW_BLOCKS, QUIZ, TONE } from '../welcomeData';
import { MOVE, OVERSHOOT, pop, pulse, rise, spotlight, word } from '../welcomeMotion';
import { CourseCode, Eyebrow, Headline, Icon } from './landingParts';

const clamp = (v) => Math.max(0, Math.min(1, v));
const GLOW = { gray: 'rgba(17,17,17,.08)', blue: 'rgba(226,0,26,.25)', amber: 'rgba(255,194,14,.3)', green: 'rgba(31,191,117,.25)' };

/** A two-option pill switch whose white highlight slides to the chosen option */
function Segmented({ options, value, onPick, width, height = 30, pad = 3, label }) {
  const index = options.findIndex(([v]) => v === value);
  return (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{ position: 'relative', display: 'flex', p: `${pad}px`, borderRadius: 999, bgcolor: 'rgba(17,17,17,.06)', width, maxWidth: '100%', boxSizing: 'border-box' }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          top: pad,
          bottom: pad,
          left: index === 1 ? `calc(${pad}px + (100% - ${pad * 2}px) / 2)` : `${pad}px`,
          width: `calc((100% - ${pad * 2}px) / 2)`,
          borderRadius: 999,
          bgcolor: '#FFFFFF',
          boxShadow: '0 1px 4px rgba(20,20,20,.15)',
          opacity: index < 0 ? 0 : 1,
          transition: `left .4s ${MOVE}, opacity .2s`,
        }}
      />
      {options.map(([v, text]) => (
        <ButtonBase
          key={String(v)}
          role="radio"
          aria-checked={value === v}
          onClick={() => onPick(v)}
          sx={{ position: 'relative', flex: 1, height, borderRadius: 999, fontSize: 'inherit', color: '#111111', fontWeight: value === v ? 600 : 400 }}
        >
          {text}
        </ButtonBase>
      ))}
    </Box>
  );
}

/** The current step's preview: a mini schedule card that changes with the step */
function StepPreview({ pv, index, narrow }) {
  const tone = TONE[pv.tone];
  return (
    <Box
      data-spot
      sx={{
        position: 'relative',
        overflow: 'hidden',
        ...glass.card,
        boxShadow: `${glassInset}, 0 30px 70px rgba(20,20,20,.14)`,
        borderRadius: '30px',
        p: 3,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        minHeight: narrow ? 0 : 460,
      }}
    >
      <Box sx={spotlight('rgba(226,0,26,.12)', 380)} />
      <Box sx={{ position: 'absolute', right: -90, top: -90, width: 260, height: 260, borderRadius: '50%', background: `radial-gradient(circle, ${GLOW[pv.tone]}, transparent 65%)`, pointerEvents: 'none' }} />
      <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.25 }}>
        <Box component="span" sx={{ fontSize: 12, fontWeight: 500, color: '#8A8A8A' }}>
          {pv.eyebrow}
        </Box>
        <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 11, color: '#A6A6A6' }}>
          {String(index + 1).padStart(2, '0')} / 04
        </Box>
      </Box>
      <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', animation: `${word} .6s cubic-bezier(.2,.8,.2,1) both` }}>
        <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 28, fontWeight: 600, letterSpacing: '-0.045em' }}>
          {pv.title}
        </Box>
        <Box component="span" sx={{ fontSize: 12, fontWeight: 500, p: '3px 10px', borderRadius: 999, bgcolor: tone[0], color: tone[1] }}>
          {pv.chip}
        </Box>
      </Box>
      {pv.grid > 0 && (
        <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)' }}>
            {DAYS.map((d) => (
              <Box key={d} component="span" sx={{ textAlign: 'center', fontSize: 10, fontWeight: 600, letterSpacing: '.08em', color: '#A6A6A6' }}>
                {d}
              </Box>
            ))}
          </Box>
          <Box
            sx={{
              position: 'relative',
              height: 200,
              borderRadius: '14px',
              background:
                'repeating-linear-gradient(90deg, rgba(17,17,17,.04) 0 1px, transparent 1px calc(100% / 6)), repeating-linear-gradient(180deg, rgba(17,17,17,.035) 0 1px, transparent 1px 25%)',
            }}
          >
            {PREVIEW_BLOCKS.slice(0, pv.grid).map(([code, kind, day, slot], i) => {
              const tint = subjectFor(code);
              const moved = pv.swap && i === 3;
              return (
                <Box
                  key={`${code}-${kind}`}
                  sx={{
                    position: 'absolute',
                    left: `calc(${moved ? 4 : day} * 100% / 6 + 3px)`,
                    top: `calc(${slot} * 25% + 3px)`,
                    width: 'calc(100% / 6 - 6px)',
                    height: 'calc(25% - 6px)',
                    boxSizing: 'border-box',
                    p: '4px 6px',
                    borderRadius: '9px',
                    bgcolor: pv.solid ? tint.solid : tint.bg,
                    color: pv.solid ? '#FFFFFF' : tint.fg,
                    border: moved ? '2px dashed #FFC20E' : '1px solid #FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    overflow: 'hidden',
                    animation: `${pop} .5s ${OVERSHOOT} ${120 + i * 70}ms both`,
                  }}
                >
                  <CourseCode code={code} />
                  <Box component="span" sx={{ fontSize: 9, opacity: 0.75 }}>
                    {kind}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
      <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
        {pv.rows.map(([label, meta, dot], i) => (
          <Box
            key={label}
            sx={{
              display: 'grid',
              gridTemplateColumns: '8px minmax(0,1fr) auto',
              gap: 1.5,
              alignItems: 'center',
              p: '10px 2px',
              borderTop: '1px solid rgba(17,17,17,.06)',
              animation: `${rise} .5s ease ${250 + i * 90}ms both`,
            }}
          >
            <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: dot }} />
            <Box component="span" sx={{ fontSize: 13, fontWeight: 500 }}>
              {label}
            </Box>
            <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12, color: '#8A8A8A' }}>
              {meta}
            </Box>
          </Box>
        ))}
      </Box>
      <Box sx={{ flex: 1 }} />
      <Box sx={{ position: 'relative', display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {pv.actions.map(([label, primary], i) => (
          <Box
            key={label}
            component="span"
            sx={{
              height: 38,
              px: 2,
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 500,
              bgcolor: primary ? '#E2001A' : '#FFFFFF',
              color: primary ? '#FFFFFF' : '#111111',
              border: primary ? 'none' : '1px solid rgba(17,17,17,.08)',
              animation: `${pop} .5s ${OVERSHOOT} ${400 + i * 80}ms both`,
            }}
          >
            {label}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/**
 * How it works: a two-question quiz (or a switch) picks the student type, then a pinned track
 * walks through that type's four steps as the page scrolls, with a preview card per step.
 */
export default function HowItWorks() {
  const narrow = useMediaQuery('(max-width: 899.95px)');
  const [answers, setAnswers] = useState({ q1: null, q2: null });
  const [type, setType] = useState('advising');
  const [pin, setPin] = useState(0);
  const pinRef = useRef(null);

  const flow = FLOW[type];
  const step = Math.min(3, Math.floor(pin * 4 * 0.999));

  useEffect(() => {
    const el = pinRef.current;
    if (!el) return undefined;
    const update = () => {
      const box = el.getBoundingClientRect();
      setPin(clamp(-box.top / Math.max(1, box.height - window.innerHeight + 100)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const answer = (key, value) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    if (next.q1 !== null && next.q2 !== null) setType(next.q1 || next.q2 ? 'advising' : 'normal');
  };
  const quizDone = answers.q1 !== null && answers.q2 !== null;

  // Scroll the pinned track to the middle of step i
  const goStep = (i) => {
    const el = pinRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight + 100;
    window.scrollTo({ top: top + span * ((i + 0.5) / 4), behavior: 'smooth' });
  };

  return (
    <>
      <Box
        component="section"
        id="how"
        sx={{ maxWidth: 1200, mx: 'auto', p: '0 16px 40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.75, textAlign: 'center', scrollMarginTop: '90px' }}
      >
        <Eyebrow>How it works</Eyebrow>
        <Headline size="clamp(34px, 4.6vw, 58px)" sx={{ letterSpacing: '-0.05em', lineHeight: 1 }}>
          Four steps to a
          <br />
          confirmed schedule
        </Headline>
        <Box component="p" sx={{ m: 0, color: '#5E5E5E', fontSize: 16, maxWidth: 520 }}>
          Not sure which student type you are? Answer two questions, or pick a type below.
        </Box>
        <Box
          sx={{
            width: '100%',
            maxWidth: 640,
            boxSizing: 'border-box',
            textAlign: 'left',
            ...glass.card,
            borderRadius: '24px',
            p: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          {QUIZ.map(({ key, text }) => (
            <Box key={key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
              <Box component="span" sx={{ fontSize: 14, fontWeight: 500, flex: '1 1 240px' }}>
                {text}
              </Box>
              <Box sx={{ fontSize: 13 }}>
                <Segmented
                  label={text}
                  width={132}
                  options={[
                    [true, 'Yes'],
                    [false, 'No'],
                  ]}
                  value={answers[key]}
                  onPick={(v) => answer(key, v)}
                />
              </Box>
            </Box>
          ))}
          {quizDone && (
            <Box
              role="status"
              sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: '10px 12px', borderRadius: '14px', bgcolor: 'rgba(226,0,26,.08)', animation: `${pop} .45s ${OVERSHOOT} both` }}
            >
              <Icon d={ICON.check} color="#B8001A" width={2.4} />
              <Box component="span" sx={{ fontSize: 13, color: '#B8001A' }}>
                {answers.q1 || answers.q2
                  ? 'You are most likely an Advising student. Scroll to see your steps.'
                  : 'You are most likely a Normal student. Scroll to see your steps.'}
              </Box>
            </Box>
          )}
        </Box>
        <Box sx={{ mt: 0.75, fontSize: 14, width: 340, maxWidth: '100%' }}>
          <Segmented
            label="Student type"
            width="100%"
            height={40}
            pad={4}
            options={[
              ['advising', 'Advising student'],
              ['normal', 'Normal student'],
            ]}
            value={type}
            onPick={setType}
          />
        </Box>
      </Box>

      <Box ref={pinRef} component="section" aria-label={`Steps for ${type} students`} sx={{ position: 'relative', height: narrow ? '240vh' : '250vh', maxWidth: 1200, mx: 'auto', px: 2 }}>
        <Box
          sx={{
            position: 'sticky',
            top: 90,
            boxSizing: 'border-box',
            pt: 3.5,
            display: 'grid',
            gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1.1fr)',
            gap: 3.5,
            alignItems: 'start',
          }}
        >
          <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: narrow ? 0.75 : 2.25, pl: '34px' }}>
            <Box sx={{ position: 'absolute', left: 11, top: 14, bottom: 14, width: 2, borderRadius: 2, bgcolor: 'rgba(17,17,17,.08)' }} />
            <Box
              sx={{
                position: 'absolute',
                left: 11,
                top: 14,
                width: 2,
                height: `calc((100% - 28px) * ${pin.toFixed(4)})`,
                borderRadius: 2,
                background: 'linear-gradient(180deg, #E2001A, #FFB000, #FFD76A)',
                boxShadow: '0 0 12px rgba(226,0,26,.6)',
              }}
            />
            {flow.map((s, i) => {
              const active = i === step;
              const done = i < step;
              return (
                <ButtonBase
                  key={s.title}
                  onClick={() => goStep(i)}
                  aria-current={active ? 'step' : undefined}
                  sx={{
                    position: 'relative',
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    p: '6px 0',
                    color: '#111111',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 0.5,
                    opacity: active ? 1 : done ? 0.55 : 0.35,
                    transform: active ? 'translateX(6px)' : 'none',
                    transition: 'opacity .4s, transform .4s cubic-bezier(.2,.8,.2,1)',
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      position: 'absolute',
                      left: -34,
                      top: 8,
                      width: 24,
                      height: 24,
                      boxSizing: 'border-box',
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      fontFamily: monoFamily,
                      fontSize: 10,
                      fontWeight: 600,
                      background: active || done ? 'linear-gradient(140deg, #E2001A, #B8001A)' : '#FFFFFF',
                      color: active || done ? '#FFFFFF' : '#8A8A8A',
                      border: active || done ? 'none' : '2px solid rgba(17,17,17,.12)',
                      animation: active ? `${pulse} 2s ease-out infinite` : 'none',
                      transition: 'background .3s',
                    }}
                  >
                    {done ? '✓' : i + 1}
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      fontFamily: displayFamily,
                      fontSize: active ? (narrow ? 22 : 34) : narrow ? 16 : 22,
                      fontWeight: 600,
                      letterSpacing: '-0.04em',
                      lineHeight: 1.1,
                      transition: 'font-size .4s',
                    }}
                  >
                    {s.title}
                  </Box>
                  {active && !narrow && (
                    <Box component="span" sx={{ fontSize: 15, color: '#5E5E5E', maxWidth: 420, animation: `${rise} .4s ease both` }}>
                      {s.body}
                    </Box>
                  )}
                </ButtonBase>
              );
            })}
          </Box>
          <StepPreview key={type + step} pv={flow[step].pv} index={step} narrow={narrow} />
        </Box>
      </Box>
    </>
  );
}
