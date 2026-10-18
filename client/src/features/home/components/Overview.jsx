import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import SlotBlock from '../../../components/common/SlotBlock';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { HoverLift, MotionCard, dropIn } from '../../../motion';
import {
  gradient,
  liquid,
  liveGradient,
  monoFamily,
  palette,
  sessionTone,
} from '../../../theme/tokens';
import { formatRelative } from '../../../utils/format';
import { keyDateTiles } from '../../welcome/welcomeData';

// Building blocks of the role Home: flat liquid-glass cards (no gloss, glow or lift), one
// "next step" card that leads, then the main list or timetable beside a short side column.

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
        filter: { ...transition.filter, delay },
      },
    },
  };
};

const hairline = '1px solid rgba(17,17,17,.06)';
const rowHover = {
  transition: 'background-color 200ms',
  '&:hover': { bgcolor: 'rgba(255,255,255,.6)' },
  '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}`, outlineOffset: -2 },
};

/**
 * A Home card (flat liquid glass, 24px padding) that drops in. `to` makes the whole card a link
 * (HoverLift: the glass brightens, no lift). It fills its grid cell, so cards in a row line up.
 */
export function HomeCard({ delay = 0, to, children, sx, ...props }) {
  const shared = {
    variants: dropAt(delay),
    initial: 'hidden',
    animate: 'visible',
    sx: {
      minWidth: 0,
      p: 3,
      display: 'flex',
      flexDirection: 'column',
      color: 'text.primary',
      textDecoration: 'none',
      '&:hover': { textDecoration: 'none' },
      ...sx,
    },
    ...props,
  };
  return to ? (
    <HoverLift component={RouterLink} to={to} {...shared}>
      {children}
    </HoverLift>
  ) : (
    <MotionCard component="section" {...shared}>
      {children}
    </MotionCard>
  );
}

/** Card title (h6, 15px) with an optional line under it and content on the right */
export function CardHeader({ title, sub, right }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 1.5,
        mb: 2,
        minHeight: 24,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {sub && (
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>{sub}</Typography>
        )}
      </Box>
      {right}
    </Box>
  );
}

/** "View all →": the one footer link style on Home cards */
export function CardLink({ to, children }) {
  return (
    <Box sx={{ mt: 'auto', pt: 1.5 }}>
      <Link component={RouterLink} to={to} sx={{ fontSize: 14 }}>
        {children} →
      </Link>
    </Box>
  );
}

/** A small flat glass pill for a date or a count ("Due 29 Oct"). Statuses use StatusChip. */
export function Tag({ children, sx }) {
  return (
    <Box
      component="span"
      sx={{
        ...liquid.tile,
        display: 'inline-flex',
        alignItems: 'center',
        height: 24,
        px: 1.25,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        color: 'text.secondary',
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * The card every Home leads with: where the user stands and the one thing to do next.
 * `chips` (status / deadline) sit above the title, `actions` under the line, and `aside`
 * (a Rail or a few figures) on the right on laptops.
 */
export function NextStepCard({ chips, title, line, actions, aside, loading, delay = 0 }) {
  return (
    <HomeCard
      delay={delay}
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          lg: aside ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
        },
        alignItems: 'center',
        columnGap: 3,
        rowGap: 2.5,
      }}
    >
      <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {chips && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            {chips}
          </Box>
        )}
        <Typography variant="h5" component="h2">
          {loading ? <Skeleton width="60%" /> : title}
        </Typography>
        {line && (
          <Typography sx={{ fontSize: 15, color: 'text.secondary', maxWidth: 560 }}>
            {line}
          </Typography>
        )}
        {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>{actions}</Box>}
      </Box>
      {aside && <Box sx={{ minWidth: 0 }}>{aside}</Box>}
    </HomeCard>
  );
}

/** A small glass tile inside a card: label, value, a line under it. `to` makes it a link. */
export function InfoTile({ label, value, mono, note, to, children }) {
  const body = (
    <>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
      <Typography
        noWrap
        variant={mono ? 'mono' : undefined}
        sx={{ fontSize: 17, fontWeight: 600, mt: 0.25, display: 'block' }}
      >
        {value}
      </Typography>
      {note && (
        <Typography noWrap title={note} sx={{ fontSize: 13, color: 'text.secondary' }}>
          {note}
        </Typography>
      )}
      {children}
    </>
  );
  const sx = {
    ...liquid.tile,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    textAlign: 'left',
    px: 2,
    py: 1.5,
    borderRadius: '16px',
    color: 'text.primary',
  };
  return to ? (
    <ButtonBase
      component={RouterLink}
      to={to}
      sx={{
        ...sx,
        transition: 'background-color 200ms, border-color 200ms',
        '&:hover': { bgcolor: 'rgba(255,255,255,.85)', borderColor: 'rgba(226,0,26,.28)' },
        '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}`, outlineOffset: 2 },
      }}
    >
      {body}
    </ButtonBase>
  ) : (
    <Box sx={sx}>{body}</Box>
  );
}

/**
 * Students as rows: name (+ a secondary line), their status, when it last changed and a chevron.
 * `items`: [{ key, name, sub, status, updatedAt, onClick }]. Rows are buttons (keyboard + focus).
 */
export function PeopleList({ items, loading, empty, rows = 6 }) {
  if (loading) {
    return Array.from({ length: 4 }, (_, i) => (
      <Skeleton key={i} variant="rounded" height={44} sx={{ mb: 1 }} />
    ));
  }
  if (!items.length) return empty;
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, mx: -1.5 }}>
      {items.slice(0, rows).map((item) => (
        <Box component="li" key={item.key} sx={{ borderTop: hairline }}>
          <ButtonBase
            onClick={item.onClick}
            sx={{
              ...rowHover,
              width: '100%',
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr) auto 20px',
                sm: 'minmax(0, 1fr) 200px 104px 20px',
              },
              alignItems: 'center',
              columnGap: 1.5,
              px: 1.5,
              py: 1.125,
              borderRadius: '12px',
              textAlign: 'left',
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
                {item.name}
              </Typography>
              {item.sub && (
                <Typography
                  noWrap
                  sx={{ fontSize: 13, color: 'text.secondary', fontFamily: monoFamily }}
                >
                  {item.sub}
                </Typography>
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <StatusChip status={item.status} size="small" />
            </Box>
            <Typography
              sx={{
                display: { xs: 'none', sm: 'block' },
                fontSize: 13,
                color: 'text.secondary',
                textAlign: 'right',
                whiteSpace: 'nowrap',
              }}
            >
              {formatRelative(item.updatedAt)}
            </Typography>
            <ChevronRightRounded aria-hidden sx={{ fontSize: 20, color: 'text.disabled' }} />
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
}

// The dark list's marks: [fill, glyph colour, glyph, what it means for screen readers]
const MARKS = {
  done: [palette.ember[500], palette.ink[900], '✓', 'Done'],
  now: [palette.accent[600], '#FFFFFF', '•', 'Current step'],
  warn: [palette.ember[500], palette.ink[900], '!', 'Waiting'],
  red: [palette.accent[600], '#FFFFFF', '!', 'Needs rework'],
  todo: ['rgba(255,255,255,.14)', '#FFFFFF', '', 'To do'],
};

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

/**
 * The dark list card (ink glass, flat), with two sheets peeking out behind it: the student's
 * steps, staff's "Needs attention", the advisor's latest emails. White title, a gold count pill,
 * rows with a white label, a grey caption and a mark. `items`: [{ key, title, meta, mark:
 * done|now|warn|red|todo, onClick? }]
 */
export function DarkList({ title, badge, items, loading, empty, footer, delay = 0 }) {
  const sheet = (inset, top, bg) => ({
    position: 'absolute',
    left: inset,
    right: inset,
    top,
    height: 60,
    borderRadius: '22px',
    bgcolor: bg,
  });
  return (
    <Box sx={{ position: 'relative', pt: '22px', display: 'flex', flexDirection: 'column' }}>
      <Box aria-hidden sx={sheet(36, 0, 'rgba(17,17,17,.28)')} />
      <Box aria-hidden sx={sheet(18, 10, 'rgba(17,17,17,.6)')} />
      <HomeCard
        delay={delay}
        sx={{
          flex: 1,
          pb: 2,
          background: 'rgba(17,17,17,.9)',
          border: '1px solid rgba(255,255,255,.08)',
          color: '#FFFFFF',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mb: 1.5,
            minHeight: 24,
          }}
        >
          <Typography variant="h6" component="h2" sx={{ color: '#FFFFFF' }}>
            {title}
          </Typography>
          {badge !== null && badge !== undefined && (
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                height: 24,
                px: 1.25,
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                bgcolor: palette.ember[500],
                color: palette.ink[900],
              }}
            >
              {badge}
            </Box>
          )}
        </Box>
        {loading &&
          [0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              variant="rounded"
              height={44}
              sx={{ mb: 1, bgcolor: 'rgba(255,255,255,.08)' }}
            />
          ))}
        {!loading && items.length === 0 && (
          <Typography sx={{ fontSize: 15, color: 'rgba(255,255,255,.7)', py: 1 }}>
            {empty}
          </Typography>
        )}
        {!loading && items.length > 0 && (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, mx: -1.5 }}>
            {items.map((item) => {
              const mark = item.mark ? (MARKS[item.mark] ?? MARKS.todo) : null;
              const [fill, glyphColor, glyph, meaning] = mark ?? [];
              const content = (
                <>
                  <Box sx={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <Typography noWrap title={item.title} sx={{ fontSize: 15, fontWeight: 500 }}>
                      {item.title}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 13, color: 'rgba(255,255,255,.6)' }}>
                      {item.meta}
                    </Typography>
                  </Box>
                  {mark && (
                    <>
                      <Box component="span" sx={visuallyHidden}>
                        {meaning}
                      </Box>
                      <Box
                        component="span"
                        aria-hidden
                        sx={{
                          flex: 'none',
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          bgcolor: fill,
                          color: glyphColor,
                        }}
                      >
                        {glyph}
                      </Box>
                    </>
                  )}
                </>
              );
              const rowSx = {
                position: 'relative',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                px: 1.5,
                py: 1.125,
                borderRadius: '12px',
              };
              return (
                <Box
                  component="li"
                  key={item.key}
                  sx={{ borderTop: '1px solid rgba(255,255,255,.08)' }}
                >
                  {item.onClick ? (
                    <ButtonBase
                      onClick={item.onClick}
                      sx={{
                        ...rowSx,
                        color: 'inherit',
                        transition: 'background-color 200ms',
                        '&:hover': { bgcolor: 'rgba(255,255,255,.07)' },
                        '&.Mui-focusVisible': { outline: '2px solid #FFFFFF', outlineOffset: -2 },
                      }}
                    >
                      {content}
                    </ButtonBase>
                  ) : (
                    <Box sx={rowSx}>{content}</Box>
                  )}
                </Box>
              );
            })}
          </Box>
        )}
        {footer && (
          <Box
            sx={{
              mt: 'auto',
              pt: 1.5,
              '& a': { color: palette.ember[300], fontSize: 14 },
              '& a:hover': { color: '#FFFFFF' },
            }}
          >
            {footer}
          </Box>
        )}
      </HomeCard>
    </Box>
  );
}

/**
 * The term's key dates as a short list: date · what · when. Upcoming dates first (the next one
 * in red), topped up with the latest past ones so the card always shows `max` rows.
 */
export function KeyDatesList({ term, max = 5 }) {
  const all = keyDateTiles(term);
  const upcoming = all.filter((item) => !item.past);
  const past = all.filter((item) => item.past);
  const dates = [...past.slice(Math.max(0, past.length - (max - upcoming.length))), ...upcoming]
    .slice(0, max)
    .filter(Boolean);
  if (!term || !dates.length) {
    return (
      <EmptyState
        title="No key dates yet"
        description="They appear once the current term is set."
        sx={{ py: 1 }}
      />
    );
  }
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {dates.map((item) => (
        <Box
          component="li"
          key={item.label}
          sx={{
            display: 'grid',
            gridTemplateColumns: '56px minmax(0, 1fr) auto',
            alignItems: 'center',
            columnGap: 1.5,
            py: 1,
            borderTop: hairline,
            color: item.past ? 'text.disabled' : 'text.primary',
          }}
        >
          <Typography
            variant="mono"
            sx={{
              fontSize: 13,
              fontWeight: item.highlight ? 600 : 400,
              color: item.highlight ? 'accent.700' : 'inherit',
            }}
          >
            {item.date}
          </Typography>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: item.highlight ? 600 : 400 }}>
            {item.label}
          </Typography>
          <Typography
            sx={{
              fontSize: 13,
              whiteSpace: 'nowrap',
              color: item.highlight ? 'accent.700' : item.past ? 'inherit' : 'text.secondary',
              fontWeight: item.highlight ? 600 : 400,
            }}
          >
            {item.when}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/** A thin flat bar (red → gold) on a groove: `value` 0–1 */
export function Bar({ value, delay = 0.3 }) {
  return (
    <Box sx={{ height: 8, borderRadius: 999, ...liquid.groove, overflow: 'hidden' }}>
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

/** Colour swatches for the timetable: lecture, tutorial, lab */
export function SessionLegend() {
  return (
    <Box
      sx={{
        display: { xs: 'none', sm: 'flex' },
        alignItems: 'center',
        gap: 1.5,
        fontSize: 13,
        color: 'text.secondary',
      }}
    >
      {['LECTURE', 'TUTORIAL', 'LAB'].map((type) => (
        <Box key={type} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            component="span"
            aria-hidden
            sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: sessionTone(type).bg }}
          />
          {labelFor(type)}
        </Box>
      ))}
    </Box>
  );
}

// Same height as a cell, so a row of SlotBlocks lines up with the grid
const compactSlot = {
  height: '100%',
  minHeight: 0,
  py: 0.5,
  px: 1.25,
  gap: '2px',
  borderRadius: '12px',
  '& > span:first-of-type': { WebkitLineClamp: 1 }, // the course name: one line
};

/**
 * The week on laptops: days down the left, the five GUC slots across. `rows`: [{ key, label,
 * highlight, cells: [{ title, slot?: SlotBlock props }] }]. Empty slots are faint wells.
 */
export function WeekGrid({ cols, rows, cellHeight = 52 }) {
  const columns = `repeat(${cols.length}, minmax(0, 1fr))`;
  return (
    <Box
      role="table"
      aria-label="This week's classes"
      sx={{ display: 'grid', gridTemplateColumns: `56px ${columns}`, gap: '6px' }}
    >
      <Box role="row" sx={{ display: 'contents' }}>
        <span />
        {cols.map((col) => (
          <Typography
            key={col}
            role="columnheader"
            variant="mono"
            sx={{ fontSize: 12, color: 'text.secondary', textAlign: 'center' }}
          >
            {col}
          </Typography>
        ))}
      </Box>
      {rows.map((row, index) => (
        <Box key={row.key} role="row" sx={{ display: 'contents' }}>
          <Box
            role="rowheader"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              height: cellHeight,
              px: 1,
              borderRadius: '12px',
              fontSize: 13,
              fontWeight: row.highlight ? 600 : 500,
              color: row.highlight ? 'accent.700' : 'text.primary',
              ...(row.highlight && liquid.tile),
            }}
          >
            {row.highlight && (
              <Box
                component="span"
                aria-hidden
                sx={{ width: 6, height: 6, borderRadius: '50%', background: liveGradient }}
              />
            )}
            {row.label}
          </Box>
          {row.cells.map((cell, i) => (
            <Box
              key={i}
              role="cell"
              component={motion.div}
              title={cell.title}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.25 + index * 0.04 + i * 0.02 }}
              sx={{
                height: cellHeight,
                minWidth: 0,
                display: 'grid',
                borderRadius: '12px',
                ...(cell.slot ? {} : { ...liquid.groove, opacity: 0.6 }),
              }}
            >
              {cell.slot && <SlotBlock {...cell.slot} sx={compactSlot} />}
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}

/**
 * The week on phones: pick a day (segmented), see that day's classes as rows.
 * `days`: [{ key, label, meetings: [{ key, startTime, endTime, name, code, type, room, next }] }]
 */
export function DayList({ days, initial = 0 }) {
  const [day, setDay] = useState(initial);
  const selected = days[day];
  return (
    <>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={day}
        onChange={(_event, next) => next !== null && setDay(next)}
        aria-label="Day"
        sx={{ mb: 1.5, display: 'flex', '& .MuiToggleButton-root': { flex: 1, px: 0 } }}
      >
        {days.map((d, index) => (
          <ToggleButton key={d.key} value={index} aria-label={d.label}>
            {d.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {selected.meetings.length === 0 ? (
        <Typography sx={{ fontSize: 15, color: 'text.secondary', py: 2, textAlign: 'center' }}>
          No classes on {selected.label}.
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {selected.meetings.map((m) => {
            const tone = sessionTone(m.type);
            return (
              <Box
                component="li"
                key={m.key}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '52px 4px minmax(0, 1fr)',
                  columnGap: 1.5,
                  alignItems: 'center',
                  py: 1,
                  borderTop: hairline,
                }}
              >
                <Typography variant="mono" sx={{ fontSize: 13, fontWeight: m.next ? 600 : 400 }}>
                  {m.startTime}
                </Typography>
                <Box
                  aria-hidden
                  sx={{ alignSelf: 'stretch', borderRadius: 999, bgcolor: tone.bg }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
                    {m.name ?? m.code}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>
                    {m.code} · {labelFor(m.type)}
                    {m.room ? ` · ${m.room}` : ''}
                    {m.next ? ' · Next' : ''}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </>
  );
}
