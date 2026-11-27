import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import StatusChip from '../../../components/common/StatusChip';
import SearchPill from '../../../components/layout/SearchPill';
import { labelFor } from '../../../constants/labels';
import { MotionCard, dropIn } from '../../../motion';
import { displayFamily, gradient, monoFamily, palette, sessionTone } from '../../../theme/tokens';
import { greeting } from '../../../utils/format';
import { keyDateTiles } from '../../welcome/welcomeData';

// Building blocks of the role Home (docs/approved-designs/Main.dc.html): an "Overview" header,
// a 3-card top row led by a red hero with the main action, a big main panel, a black "To do"
// card sized to its content, a side card under it and a full-width key-dates strip. Flat 2D:
// colour and type carry the page, never shadows, gloss or tilt.

const RADIUS = '22px';
const GAP = 1.75; // 14px, the mockup's gap between every card
const WELL = '#E9E8EA'; // a free timetable slot
const MUTED = '#8A8A8A';

// Cards land like a drop of liquid; dropIn's per-value transitions need the delay too
const dropAt = (delay) => {
  const { transition } = dropIn.visible;
  return {
    ...dropIn,
    visible: {
      ...dropIn.visible,
      transition: {
        ...transition,
        delay,
        opacity: { ...transition.opacity, delay },
      },
    },
  };
};

/** A flat Home card (radius 22) that drops in */
export function HomeCard({ delay = 0, children, sx, ...props }) {
  return (
    <MotionCard
      component="section"
      variants={dropAt(delay)}
      initial="hidden"
      animate="visible"
      sx={{
        minWidth: 0,
        minHeight: 0,
        borderRadius: RADIUS,
        p: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        color: 'text.primary',
        background: 'rgba(255,255,255,.64)',
        ...sx,
      }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}

/** Card title (17px) with something on the right */
export function CardTitle({ title, right, sx }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        minHeight: 26,
        ...sx,
      }}
    >
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 500, color: 'inherit' }}>
        {title}
      </Typography>
      {right}
    </Box>
  );
}

// Pill buttons for the coloured cards (white on the red hero, gold on the black card)
const PILLS = {
  blue: { bgcolor: palette.accent[600], color: '#FFFFFF', hover: palette.accent[700] },
  blueSoft: {
    bgcolor: palette.accent[50],
    color: palette.accent[700],
    borderColor: palette.accent[100],
    hover: palette.accent[100],
  },
  white: { bgcolor: '#FFFFFF', color: palette.ink[900], hover: 'rgba(255,255,255,.86)' },
  glass: {
    bgcolor: 'rgba(255,255,255,.18)',
    color: '#FFFFFF',
    border: '1px solid rgba(255,255,255,.4)',
    hover: 'rgba(255,255,255,.28)',
  },
  gold: { bgcolor: palette.ember[500], color: palette.ink[900], hover: palette.ember[300] },
  dark: { bgcolor: 'rgba(255,255,255,.12)', color: '#FFFFFF', hover: 'rgba(255,255,255,.22)' },
  ink: { bgcolor: palette.ink[900], color: '#FFFFFF', hover: '#2A2A2A' },
  soft: { bgcolor: 'rgba(17,17,17,.06)', color: palette.ink[900], hover: 'rgba(17,17,17,.11)' },
};

/** A small pill link: `to` (in-app) or `href` (opens a new tab) */
export function PillLink({ to, href, onClick, tone = 'white', size = 13, children, sx }) {
  const { hover, ...look } = PILLS[tone] ?? PILLS.white;
  const target = to
    ? { component: RouterLink, to }
    : href
      ? { component: 'a', href, target: '_blank', rel: 'noopener noreferrer' }
      : { onClick };
  return (
    <ButtonBase
      {...target}
      sx={{
        flexShrink: 0,
        border: '1px solid transparent',
        ...look,
        fontFamily: 'inherit',
        fontWeight: 600,
        fontSize: size,
        lineHeight: 1.2,
        borderRadius: 999,
        px: size > 12 ? 1.75 : 1.5,
        py: size > 12 ? '7px' : '6px',
        whiteSpace: 'nowrap',
        textDecoration: 'none',
        transition: 'background-color 200ms',
        '&:hover': { bgcolor: hover, textDecoration: 'none', color: look.color },
        '&:active': { transform: 'scale(.98)' },
        '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}`, outlineOffset: 2 },
        ...sx,
      }}
    >
      {children}
    </ButtonBase>
  );
}

// Small rounded pills ("Due 29 Oct", "+1,000 refund"): [background, text]
const TAGS = {
  grey: ['#F1F1F2', '#5E5E5E'],
  green: ['rgba(52,199,89,.14)', '#1F7A3A'],
  red: ['rgba(10,132,255,.1)', palette.accent[700]],
  gold: ['rgba(125,92,246,.2)', '#5B2FB8'],
  onRed: ['rgba(255,255,255,.2)', '#FFFFFF'],
  onInk: ['#5B2FB8', palette.ember[500]],
};

export function Tag({ tone = 'grey', children, sx }) {
  const [bg, fg] = TAGS[tone] ?? TAGS.grey;
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.4,
        borderRadius: 999,
        px: 1.25,
        py: '3px',
        bgcolor: bg,
        color: fg,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/** The page header: "Overview", today's date as a pill, the greeting and the search pill */
export function HomeHeader({ firstName }) {
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Cairo',
  });
  const hello = greeting();
  return (
    // The greeting is the page's headline, centred; the date sits under it and the search stays
    // at the right edge
    <Box
      component="header"
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        py: 0.5,
      }}
    >
      <Typography
        component="h1"
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: { xs: 28, md: 38 },
          letterSpacing: '-0.035em',
          lineHeight: 1.15,
          textAlign: 'center',
        }}
      >
        {hello}
        {firstName ? `, ${firstName}` : ''}
      </Typography>
      <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{today}</Typography>
      <SearchPill
        sx={{
          display: { xs: 'none', md: 'flex' },
          position: 'absolute',
          right: 0,
          top: '50%',
          transform: 'translateY(-50%)',
        }}
      />
    </Box>
  );
}

/**
 * The page grid. Laptops: one screen, no scroll: [top row of 3 | to do] over [main | side],
 * then the bottom strip across. Phones and narrow windows: everything stacks.
 */
export function HomeFrame({ header, top, main, todo, side, bottom }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: GAP,
        // One screen at 1440×900; taller screens keep the same proportions (space goes below)
        height: { lg: 'clamp(760px, calc(100vh / var(--ui-zoom, 1) - 88px), 900px)' },
      }}
    >
      {header}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 380px' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
          alignItems: 'stretch',
          gap: GAP,
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: GAP, minHeight: 0 }}>
          {top && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
                gap: GAP,
              }}
            >
              {top}
            </Box>
          )}
          {main}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: GAP, minHeight: 0 }}>
          {todo}
          {side}
        </Box>
      </Box>
      {bottom}
    </Box>
  );
}

/** The red → dark hero: the one thing to do now, with its buttons */
export function HeroCard({ badge, line, title, actions, loading }) {
  return (
    <HomeCard
      sx={{
        position: 'relative',
        overflow: 'hidden',
        p: '18px',
        minHeight: 124,
        color: '#FFFFFF',
        border: 'none',
        background: `radial-gradient(160px 120px at 30% 20%, ${palette.ember[500]}, transparent 70%), radial-gradient(200px 160px at 90% 10%, #FF5A00, transparent 70%), linear-gradient(160deg, ${palette.accent[600]}, #5B2FB8 85%)`,
        backdropFilter: 'none',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box
          component="span"
          aria-hidden
          sx={{
            width: 30,
            height: 30,
            borderRadius: '9px',
            bgcolor: '#FFFFFF',
            color: palette.ink[900],
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: 14,
          }}
        >
          !
        </Box>
        {badge && <Tag tone="onRed">{badge}</Tag>}
      </Box>
      <Typography sx={{ mt: 'auto', pt: 1.5, fontSize: 13, opacity: 0.85 }}>{line}</Typography>
      <Typography
        component="h2"
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 21,
          letterSpacing: '-0.03em',
          lineHeight: 1.25,
        }}
      >
        {loading ? <Skeleton width="70%" sx={{ bgcolor: 'rgba(255,255,255,.2)' }} /> : title}
      </Typography>
      {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.25 }}>{actions}</Box>}
    </HomeCard>
  );
}

/** A white top-row card: an ink icon tile, a pill, then a label and a big value */
export function FigureCard({ icon: Icon, tag, tagTone = 'grey', label, value, mono, to, delay }) {
  const body = (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box
          component="span"
          aria-hidden
          sx={{
            width: 30,
            height: 30,
            borderRadius: '9px',
            bgcolor: palette.ink[900],
            color: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {Icon && <Icon sx={{ fontSize: 17 }} />}
        </Box>
        {tag && <Tag tone={tagTone}>{tag}</Tag>}
      </Box>
      <Typography sx={{ mt: 'auto', pt: 1.5, fontSize: 15, fontWeight: 500 }}>{label}</Typography>
      <Typography
        noWrap
        sx={{
          fontFamily: mono ? monoFamily : displayFamily,
          fontWeight: 600,
          fontSize: 22,
          letterSpacing: mono ? 0 : '-0.03em',
          lineHeight: 1.3,
        }}
      >
        {value}
      </Typography>
    </>
  );
  return (
    <HomeCard delay={delay} sx={{ p: '18px', minHeight: 124 }}>
      {to ? (
        <ButtonBase
          component={RouterLink}
          to={to}
          sx={{
            flex: 1,
            m: '-18px',
            p: '18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            textAlign: 'left',
            borderRadius: RADIUS,
            color: 'inherit',
            transition: 'background-color 200ms',
            '&:hover': { bgcolor: 'rgba(255,255,255,.5)', textDecoration: 'none' },
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.accent[600]}`,
              outlineOffset: -2,
            },
          }}
        >
          {body}
        </ButtonBase>
      ) : (
        body
      )}
    </HomeCard>
  );
}

/**
 * The student task list, sized to its rows.
 * `items`: [{ key, title, meta, action: { label, to?, href?, onClick?, primary? }, done? }]
 */
export function TodoCard({ title = 'To do', items, loading, empty, delay = 0.1 }) {
  const open = items.filter((item) => !item.done).length;
  return (
    <HomeCard
      delay={delay}
      sx={{ flexShrink: 0, background: palette.ember[50], p: '16px 20px 6px' }}
    >
      <CardTitle
        title={title}
        right={!loading && <Tag tone="red">{open ? `${open} open` : 'All done'}</Tag>}
        sx={{ mb: 0.5 }}
      />
      {loading &&
        [0, 1].map((i) => (
          <Skeleton
            key={i}
            variant="rounded"
            height={44}
            sx={{ my: 1.5, bgcolor: 'action.hover' }}
          />
        ))}
      {!loading && items.length === 0 && (
        <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1.5 }}>{empty}</Typography>
      )}
      {!loading &&
        items.map((item, index) => (
          <Box
            key={item.key}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.25,
              py: 1.5,
              borderBottom: index < items.length - 1 ? '1px solid' : undefined,
              borderColor: 'divider',
              color: item.done ? 'text.secondary' : 'text.primary',
              flexWrap: { xs: 'wrap', sm: 'nowrap' },
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography
                title={item.title}
                sx={{ fontSize: 13, fontWeight: item.done ? 400 : 600 }}
              >
                {item.title}
              </Typography>
              {item.meta && (
                <Typography title={item.meta} sx={{ fontSize: 12, color: 'text.secondary' }}>
                  {item.meta}
                </Typography>
              )}
            </Box>
            {item.done ? (
              <Box
                component="span"
                aria-label="Done"
                sx={{
                  flexShrink: 0,
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  bgcolor: 'accent.100',
                  color: 'accent.700',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                ✓
              </Box>
            ) : (
              item.action && (
                <PillLink
                  tone={item.action.primary ? 'blue' : 'blueSoft'}
                  size={12}
                  to={item.action.to}
                  href={item.action.href}
                  onClick={item.action.onClick}
                >
                  {item.action.label}
                </PillLink>
              )
            )}
          </Box>
        ))}
    </HomeCard>
  );
}

/** A grey tile inside a white card (a note, a quote) */
export function NoteTile({ children, sx }) {
  return (
    <Box
      sx={{
        borderRadius: '14px',
        bgcolor: '#F4F3F4',
        p: '12px 14px',
        fontSize: 13,
        lineHeight: 1.45,
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * Rows in a white card: a title, a grey line and a pill button or a value on the right.
 * `items`: [{ key, title, meta, right?, action?: { label, to, onClick } }]
 */
export function RowList({ items, max = 6, fill }) {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        ...(fill && {
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }),
      }}
    >
      {items.slice(0, max).map((item, index) => (
        <Box
          component="li"
          key={item.key}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.25,
            py: 1.125,
            borderTop: index ? '1px solid rgba(17,17,17,.06)' : undefined,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap title={item.title} sx={{ fontSize: 14, fontWeight: 500 }}>
              {item.title}
            </Typography>
            {item.meta && (
              <Typography noWrap sx={{ fontSize: 12, color: 'text.secondary' }}>
                {item.meta}
              </Typography>
            )}
          </Box>
          {item.right}
          {item.action && (
            <PillLink tone="soft" size={12} to={item.action.to} onClick={item.action.onClick}>
              {item.action.label}
            </PillLink>
          )}
        </Box>
      ))}
    </Box>
  );
}

/** A thin flat bar (red → gold) on a groove: `value` 0–1 */
export function Bar({ value, delay = 0.3, height = 8 }) {
  return (
    <Box sx={{ height, borderRadius: 999, bgcolor: WELL, overflow: 'hidden' }}>
      <Box
        component={motion.div}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.8, delay, ease: [0.2, 0.8, 0.2, 1] }}
        sx={{
          height: '100%',
          width: `${Math.min(1, Math.max(0, value)) * 100}%`,
          borderRadius: 999,
          background: gradient.progress,
          transformOrigin: 'left',
        }}
      />
    </Box>
  );
}

/** Colour squares for the timetable: lecture, tutorial, lab */
const studentSessionTone = (type) =>
  type === 'LECTURE' ? { ...sessionTone(type), bg: palette.accent[700] } : sessionTone(type);

export function SessionLegend() {
  return (
    <Box
      sx={{
        display: { xs: 'none', sm: 'flex' },
        gap: 1.5,
        fontSize: 12,
        color: 'text.secondary',
      }}
    >
      {['LECTURE', 'TUTORIAL', 'LAB'].map((type) => (
        <Box key={type} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box
            component="span"
            aria-hidden
            sx={{ width: 9, height: 9, borderRadius: '2px', bgcolor: studentSessionTone(type).bg }}
          />
          {labelFor(type)}
        </Box>
      ))}
    </Box>
  );
}

/**
 * The week: full day names down the left, the five GUC slots across. Each class is a solid block
 * of its session colour (name, "CODE · room", "Type · G#"); the next class is marked; today's day
 * is red; free slots are grey wells; a day with no classes is one dashed cell.
 * `rows`: [{ key, label, today, cells: [null | { name, code, room, type, group, next, title }] }]
 */
export function WeekBoard({ cols, rows, overlay }) {
  return (
    <Box sx={{ position: 'relative', flex: 1, minHeight: { xs: 380, lg: 0 }, display: 'flex' }}>
      <Box
        role="table"
        aria-label="This week's classes"
        sx={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: `96px repeat(${cols.length}, minmax(0, 1fr))`,
          gridTemplateRows: `20px repeat(${rows.length}, minmax(36px, 1fr))`,
          gap: '5px',
          ...(overlay && { opacity: 0.55 }),
        }}
      >
        <Box role="row" sx={{ display: 'contents' }}>
          <span />
          {cols.map((col) => (
            <Typography
              key={col}
              role="columnheader"
              sx={{
                fontSize: 12,
                color: 'text.secondary',
                textAlign: 'center',
                fontFamily: monoFamily,
              }}
            >
              {col}
            </Typography>
          ))}
        </Box>
        {rows.map((row, r) => {
          const free = row.cells.every((cell) => !cell);
          return (
            <Box key={row.key} role="row" sx={{ display: 'contents' }}>
              <Typography
                role="rowheader"
                sx={{
                  alignSelf: 'center',
                  fontSize: 13,
                  fontWeight: row.today ? 700 : 500,
                  color: row.today ? 'accent.700' : free && !overlay ? MUTED : 'text.primary',
                }}
              >
                {row.label}
                {row.today ? ' ●' : ''}
              </Typography>
              {free && !overlay ? (
                <Box
                  role="cell"
                  sx={{
                    gridColumn: `2 / span ${cols.length}`,
                    borderRadius: '10px',
                    border: '1px dashed rgba(17,17,17,.15)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    color: MUTED,
                  }}
                >
                  Day off
                </Box>
              ) : (
                row.cells.map((cell, c) => (
                  <Box
                    key={c}
                    role="cell"
                    component={motion.div}
                    title={cell?.title}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: 0.2 + r * 0.04 + c * 0.02 }}
                    sx={{ minWidth: 0, minHeight: 0, borderRadius: '10px', bgcolor: WELL }}
                  >
                    {cell && <ClassBlock {...cell} />}
                  </Box>
                ))
              )}
            </Box>
          );
        })}
      </Box>
      {overlay && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          {overlay}
        </Box>
      )}
    </Box>
  );
}

function ClassBlock({ name, code, room, type, next }) {
  const tone = studentSessionTone(type);
  return (
    <Box
      sx={{
        position: 'relative',
        height: '100%',
        borderRadius: '10px',
        bgcolor: tone.bg,
        color: tone.fg,
        ...(next && { boxShadow: 'inset 0 0 0 1px currentColor' }),
        px: '10px',
        py: '4px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '2px',
      }}
    >
      {next && (
        <Box
          component="span"
          aria-label="Next class"
          sx={{
            position: 'absolute',
            top: 6,
            right: 6,
            width: 7,
            height: 7,
            borderRadius: '50%',
            bgcolor: palette.ember[500],
          }}
        />
      )}
      <Typography
        component="b"
        sx={{
          fontSize: 12.5,
          fontWeight: 600,
          lineHeight: 1.2,
          color: 'inherit',
          // one line: the week's rows are short, and a second line would be cut in half
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          pr: next ? 1 : 0,
        }}
        title={name ?? code}
      >
        {name ?? code}
      </Typography>
      <Box
        component="span"
        sx={{
          fontSize: 11,
          opacity: 0.85,
          fontFamily: monoFamily,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '100%',
        }}
      >
        {code}
        {room ? ` · ${room}` : ''}
      </Box>
    </Box>
  );
}

/**
 * The term's key dates as one timeline across the page: every date evenly spaced on a line,
 * past ones grey, the next one red, the rest black.
 */
export function KeyDatesStrip({ term, delay = 0.25 }) {
  const dates = keyDateTiles(term);
  const next = dates.find((item) => item.highlight);
  return (
    <HomeCard delay={delay} sx={{ p: '12px 20px', flexShrink: 0, background: palette.ember[50] }}>
      <CardTitle
        title="Key dates"
        right={
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            {term?.name}
            {next ? ` · next: ${next.label.toLowerCase()} ${next.when.toLowerCase()}` : ''}
          </Typography>
        }
      />
      {!dates.length ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1 }}>
          No key dates yet. They appear once the current term is set.
        </Typography>
      ) : (
        <Box
          component="ol"
          sx={{
            listStyle: 'none',
            m: 0,
            mt: 1,
            p: 0,
            position: 'relative',
            display: 'grid',
            rowGap: 1.25,
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: `repeat(${dates.length}, minmax(0, 1fr))`,
            },
            '&::before': {
              content: '""',
              display: { xs: 'none', sm: 'block' },
              position: 'absolute',
              left: `${50 / dates.length}%`,
              right: `${50 / dates.length}%`,
              top: 35,
              height: 2,
              bgcolor: '#D1D1D6',
            },
          }}
        >
          {dates.map((item) => {
            const bg = item.highlight
              ? palette.accent[700]
              : item.past
                ? palette.ink[100]
                : palette.accent[100];
            return (
              <Box
                component="li"
                key={item.label}
                sx={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  textAlign: 'center',
                }}
              >
                <Typography
                  sx={{
                    fontSize: 12,
                    fontFamily: monoFamily,
                    fontWeight: item.highlight ? 700 : 500,
                    color: item.past
                      ? 'text.secondary'
                      : item.highlight
                        ? 'accent.700'
                        : 'text.primary',
                  }}
                >
                  {item.date}
                </Typography>
                <Box
                  component="span"
                  sx={{
                    bgcolor: bg,
                    color: item.highlight
                      ? 'common.white'
                      : item.past
                        ? 'text.secondary'
                        : 'accent.700',
                    fontSize: 12,
                    fontWeight: 600,
                    borderRadius: 999,
                    px: 1.5,
                    py: '5px',
                    whiteSpace: 'nowrap',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.label}
                </Box>
                <Typography
                  sx={{ fontSize: 12, color: item.highlight ? 'accent.700' : 'text.secondary' }}
                >
                  {item.when}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </HomeCard>
  );
}

/**
 * Students by workflow stage as columns: the stage, a big count, a bar of its share and the
 * first few students as buttons. `stages`: [{ label, students: [{ key, name, meta, onClick }] }]
 */
export function StageBoard({ stages, total, loading, max = 6 }) {
  if (loading) return <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 300 }} />;
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: `repeat(${stages.length}, minmax(0, 1fr))`,
        },
        gap: '6px',
      }}
    >
      {stages.map((stage, index) => (
        <Box
          key={stage.label}
          sx={{
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            borderRadius: '14px',
            bgcolor: stage.students.length ? '#F4F3F4' : 'transparent',
            border: stage.students.length ? 'none' : '1px dashed rgba(17,17,17,.15)',
            p: 1.25,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
          }}
        >
          <Typography noWrap sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 500 }}>
            {stage.label}
          </Typography>
          <Typography
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 26,
              lineHeight: 1,
              letterSpacing: '-0.03em',
              color: stage.tone === 'red' && stage.students.length ? 'accent.700' : 'text.primary',
            }}
          >
            {stage.students.length}
          </Typography>
          <Bar
            value={total ? stage.students.length / total : 0}
            delay={0.3 + index * 0.05}
            height={6}
          />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px', mt: 0.5, minHeight: 0 }}>
            {stage.students.slice(0, max).map((student) => (
              <ButtonBase
                key={student.key}
                onClick={student.onClick}
                sx={{
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  bgcolor: '#FFFFFF',
                  borderRadius: '9px',
                  px: 1,
                  py: '6px',
                  fontSize: 12.5,
                  fontWeight: 500,
                  fontFamily: 'inherit',
                  transition: 'background-color 200ms',
                  '&:hover': { bgcolor: palette.ember[50] },
                  '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}` },
                }}
              >
                <Box component="span" sx={{ minWidth: 0, width: '100%' }}>
                  <Box
                    component="span"
                    sx={{
                      display: 'block',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {student.name}
                  </Box>
                  {student.meta && (
                    <Box
                      component="span"
                      sx={{
                        display: 'block',
                        fontSize: 11.5,
                        fontWeight: 400,
                        color: 'text.secondary',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {student.meta}
                    </Box>
                  )}
                </Box>
              </ButtonBase>
            ))}
            {stage.students.length > max && (
              <Typography sx={{ fontSize: 12, color: 'text.secondary', px: 0.5 }}>
                +{stage.students.length - max} more
              </Typography>
            )}
            {!stage.students.length && (
              <Typography sx={{ fontSize: 12, color: MUTED }}>Nobody here</Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Label → value rows that share the card's height evenly (no empty stretch at the bottom).
 * `items`: [{ key, label, value, tone?: 'red' }]
 */
export function DetailRows({ items }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
      }}
    >
      {items.map((item, index) => (
        <Box
          key={item.key ?? item.label}
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 1.5,
            py: 1,
            borderTop: index ? '1px solid rgba(17,17,17,.06)' : undefined,
          }}
        >
          <Typography component="dt" sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}>
            {item.label}
          </Typography>
          <Typography
            component="dd"
            noWrap
            title={typeof item.value === 'string' ? item.value : undefined}
            sx={{
              m: 0,
              minWidth: 0,
              fontSize: 14,
              fontWeight: 600,
              textAlign: 'right',
              fontFamily: item.mono ? monoFamily : undefined,
              color: item.tone === 'red' ? 'accent.700' : 'text.primary',
            }}
          >
            {item.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * People as tiles that share the panel's height (rows of `columns`): name, a mono line, their
 * status, how far along they are and one button. `items`: [{ key, name, sub, status, progress
 * (0–1), progressLabel, meta, action: { label, onClick }, urgent }]
 */
export function PeopleTiles({ items, columns = 3, loading, empty, more }) {
  if (loading) return <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 300 }} />;
  if (!items.length) return empty;
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: `repeat(${columns}, minmax(0, 1fr))`,
        },
        gridAutoRows: { sm: 'minmax(0, 1fr)' },
        gap: '8px',
      }}
    >
      {items.map((item, index) => (
        <Box
          key={item.key}
          component={motion.div}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 + index * 0.04 }}
          sx={{
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            borderRadius: '14px',
            // an urgent tile is tinted and outlined all round (not a stripe down one side)
            bgcolor: item.urgent ? palette.accent[50] : '#F4F3F4',
            boxShadow: item.urgent ? `inset 0 0 0 1.5px ${palette.accent[200]}` : 'none',
            p: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 16,
                letterSpacing: '-0.02em',
              }}
            >
              {item.name}
            </Typography>
            <Typography
              noWrap
              sx={{ fontSize: 12, color: 'text.secondary', fontFamily: monoFamily }}
            >
              {item.sub}
            </Typography>
          </Box>
          <Box>
            <StatusChip status={item.status} size="small" />
          </Box>
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {item.progressLabel}
              </Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{item.meta}</Typography>
            </Box>
            <Bar value={item.progress} delay={0.3 + index * 0.05} height={6} />
          </Box>
          {item.action && (
            <PillLink
              tone={item.urgent ? 'ink' : 'soft'}
              size={12}
              onClick={item.action.onClick}
              sx={{ alignSelf: 'flex-start' }}
            >
              {item.action.label}
            </PillLink>
          )}
        </Box>
      ))}
      {more && (
        <Box
          sx={{
            minWidth: 0,
            minHeight: 0,
            borderRadius: '14px',
            border: '1px dashed rgba(17,17,17,.15)',
            p: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
            gap: 1,
          }}
        >
          <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 16 }}>
            {more.title}
          </Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{more.sub}</Typography>
          <PillLink tone="ink" size={12} to={more.to}>
            {more.label}
          </PillLink>
        </Box>
      )}
    </Box>
  );
}

/**
 * As many rows as fit in the space left in a card: rows that don't fit wrap into a hidden second
 * column, so no row is ever cut in half. `items`: [{ key, title, meta, to }]
 */
export function FillList({ title, items }) {
  if (!items.length) return null;
  return (
    <Box sx={{ flex: '1 1 0', minHeight: 84, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>{title}</Typography>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          flex: '1 1 0',
          minHeight: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          flexWrap: 'wrap',
          alignContent: 'flex-start',
        }}
      >
        {items.map((item) => (
          <Box
            component="li"
            key={item.key}
            sx={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              py: 1,
              borderTop: '1px solid rgba(17,17,17,.06)',
            }}
          >
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography noWrap title={item.title} sx={{ fontSize: 13.5, fontWeight: 500 }}>
                {item.title}
              </Typography>
              {item.meta && (
                <Typography noWrap sx={{ fontSize: 12, color: 'text.secondary' }}>
                  {item.meta}
                </Typography>
              )}
            </Box>
            {item.to && (
              <PillLink tone="soft" size={12} to={item.to}>
                Open
              </PillLink>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
