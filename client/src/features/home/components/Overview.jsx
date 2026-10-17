import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import SlotBlock from '../../../components/common/SlotBlock';
import { HoverLift, MotionCard, dropIn } from '../../../motion';
import {
  displayFamily,
  liquid,
  liveGradient,
  monoFamily,
  palette,
  sessionTone,
  tones,
} from '../../../theme/tokens';
import { keyDateTiles } from '../../welcome/welcomeData';
import { GOLD, RED, ROSE } from '../homeData';

// Building blocks of the "Overview" Home (Claude Design canvas "Advisa Home redesign", option A):
// liquid-glass tiles with one glossy red/gold hero tile, a heat-grid, a key-date strip, a split
// progress bar, a stacked list and a small stat card.

const PALE = palette.ember[100];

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

// A glossy bead of colour (bars, pills, marks): gloss on top, depth below
const bead = (color, glow = 'rgba(20,20,30,.25)') => ({
  bgcolor: color,
  backgroundImage: liquid.gloss,
  border: '1px solid rgba(255,255,255,.4)',
  boxShadow: `${liquid.glossInset}, 0 6px 14px -8px ${glow}`,
});

/**
 * A liquid-glass Overview card that drops in. `to` makes the whole card a link that lifts, tilts
 * and lights its rim on hover.
 */
export function OverviewCard({ delay = 0, to, children, sx, ...props }) {
  const shared = {
    variants: dropAt(delay),
    initial: 'hidden',
    animate: 'visible',
    sx: {
      minWidth: 0,
      isolation: 'isolate',
      p: '20px 22px',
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

/** Card title (17px) with optional right-hand content */
export function CardTitle({ children, right }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        mb: 2,
      }}
    >
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}>
        {children}
      </Typography>
      {right}
    </Box>
  );
}

/** A small glass pill ("Weekly", "3 new"); `red` / `gold` are glossy beads */
export function Tag({ children, tone = 'light', sx }) {
  const looks = {
    light: {
      ...liquid.tile,
      color: 'text.secondary',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.95), 0 3px 8px -5px rgba(20,20,30,.3)',
    },
    red: { ...bead(RED, tones.blue.glow), color: '#FFFFFF' },
    gold: { ...bead(GOLD, tones.orange.glow), color: sessionTone('LAB').fg },
    glass: {
      bgcolor: 'rgba(255,255,255,.18)',
      backdropFilter: 'blur(10px)',
      WebkitBackdropFilter: 'blur(10px)',
      border: '1px solid rgba(255,255,255,.35)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35)',
      color: '#FFFFFF',
    },
  };
  return (
    <Box
      component="span"
      sx={{
        ...looks[tone],
        display: 'inline-block',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.4,
        px: 1.25,
        py: 0.375,
        borderRadius: 999,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

function Dashes({ hero }) {
  return (
    <Box component="span" aria-hidden sx={{ display: 'flex', gap: '3px', pb: '6px' }}>
      {[RED, '#FFB000', hero ? '#FFFFFF' : PALE].map((color) => (
        <Box
          key={color}
          component="span"
          sx={{ width: 12, height: 5, borderRadius: 2, ...bead(color) }}
        />
      ))}
    </Box>
  );
}

const HERO_FILL =
  'radial-gradient(90% 120% at 100% 0%, #FFC20E 0%, #FF6A00 22%, #E2001A 42%, #3A0008 72%, #120405 100%)';

/**
 * One stat tile. `hero`: the glossy red/gold tile with a dark glass panel (first tile of the row).
 * `to` makes the whole tile a link.
 */
export function StatTile({
  hero = false,
  icon: Icon,
  label,
  value,
  badge,
  to,
  loading,
  delay = 0,
}) {
  return (
    <OverviewCard
      delay={delay}
      to={to}
      sx={{
        p: 0,
        overflow: 'hidden',
        minHeight: 158,
        display: 'flex',
        flexDirection: 'column',
        ...(hero && { color: '#FFFFFF', background: `${liquid.gloss}, ${HERO_FILL}` }),
      }}
    >
      {hero ? (
        // A glass ring catching the light in the corner
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            right: -30,
            top: -40,
            width: 180,
            height: 180,
            borderRadius: '50%',
            border: '18px solid rgba(255,255,255,.1)',
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,.18)',
          }}
        />
      ) : (
        // Warm light under the glass, top right
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            zIndex: -1,
            right: -70,
            top: -90,
            width: 220,
            height: 220,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(255,176,0,.16), rgba(226,0,26,.06) 45%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
      )}
      <Box
        sx={{
          position: 'relative',
          flex: 1,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          p: '18px 20px',
          ...(hero && {
            flex: 'none',
            mt: 'auto',
            minHeight: 118,
            borderRadius: '18px 18px 24px 24px',
            bgcolor: 'rgba(24,10,10,.42)',
            backdropFilter: 'blur(16px) saturate(160%)',
            WebkitBackdropFilter: 'blur(16px) saturate(160%)',
            borderTop: '1px solid rgba(255,255,255,.22)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.16)',
          }),
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
        >
          <Box
            component="span"
            sx={{
              width: 32,
              height: 32,
              flex: 'none',
              borderRadius: '10px',
              display: 'grid',
              placeItems: 'center',
              color: hero ? palette.ink[900] : '#FFFFFF',
              backgroundImage: hero
                ? `${liquid.gloss}, linear-gradient(180deg, #FFFFFF, #E9E9EC)`
                : `${liquid.gloss}, linear-gradient(180deg, #3A3A40, #0B0B0D)`,
              boxShadow: `${liquid.glossInset}, 0 0 0 3px rgba(255,255,255,${hero ? 0.2 : 0.6}), 0 8px 16px -6px rgba(17,17,17,.25)`,
            }}
          >
            {Icon && <Icon sx={{ fontSize: 17 }} />}
          </Box>
          {badge && <Tag tone={hero ? 'glass' : 'light'}>{badge}</Tag>}
        </Box>
        <Box component="span" sx={{ mt: 'auto', fontSize: 15, fontWeight: 500 }}>
          {label}
        </Box>
        <Box
          sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}
        >
          <Box
            component="span"
            sx={{
              fontFamily: displayFamily,
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: '-0.045em',
              lineHeight: 1.05,
              minWidth: 0,
            }}
          >
            {loading ? (
              <Skeleton width={90} sx={{ bgcolor: hero ? 'rgba(255,255,255,.15)' : undefined }} />
            ) : (
              value
            )}
          </Box>
          <Dashes hero={hero} />
        </Box>
      </Box>
    </OverviewCard>
  );
}

// Same height as a cell, so a row of SlotBlocks lines up with the grid
const compactSlot = {
  height: '100%',
  minHeight: 0,
  py: 0.5,
  px: 1,
  gap: '1px',
  borderRadius: '11px',
  '& > span:first-of-type': { WebkitLineClamp: 1 }, // the course name: one line
};

/**
 * A heat-grid: `cols` header labels, `rows` = [{ key, label, highlight?, onClick?, cells: [{ bg,
 * fg, text, title } | { slot: SlotBlock props }] }]. Used for the student's week (days down the
 * left, slots across) and staff's students × steps. Empty cells are glass wells.
 */
export function HeatGrid({ cols, rows, labelWidth = 96, mono = false, cellHeight = 30 }) {
  const columns = `repeat(${cols.length}, minmax(0, 1fr))`;
  return (
    <Box
      role="table"
      sx={{
        display: 'grid',
        gridTemplateColumns: `${labelWidth}px minmax(0, 1fr)`,
        rowGap: '6px',
        columnGap: 1.25,
        alignItems: 'center',
      }}
    >
      <span />
      <Box role="row" sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
        {cols.map((col) => (
          <Box
            key={col}
            role="columnheader"
            component="span"
            sx={{
              fontSize: 12,
              fontWeight: 600,
              color: 'text.secondary',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              ...(mono && { fontFamily: monoFamily, fontWeight: 500 }),
            }}
          >
            {col}
          </Box>
        ))}
      </Box>
      {rows.map((row, index) => {
        const label = (
          <Box
            component="span"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              minWidth: 0,
              textAlign: 'left',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              fontSize: 13,
              fontWeight: 500,
              ...(row.highlight && {
                ...liquid.tile,
                alignSelf: 'stretch',
                px: 1,
                borderRadius: '11px',
                fontWeight: 700,
                color: 'accent.700',
              }),
            }}
          >
            {row.highlight && (
              <Box
                component="span"
                aria-hidden
                sx={{
                  width: 7,
                  height: 7,
                  flex: 'none',
                  borderRadius: '50%',
                  background: liveGradient,
                }}
              />
            )}
            <Box
              component="span"
              sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {row.label}
            </Box>
          </Box>
        );
        return (
          <Box key={row.key} sx={{ display: 'contents' }} role="row">
            {row.onClick ? (
              <ButtonBase
                onClick={row.onClick}
                sx={{
                  justifyContent: 'flex-start',
                  minWidth: 0,
                  borderRadius: 1,
                  '&:hover': { color: 'accent.700' },
                }}
              >
                {label}
              </ButtonBase>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', height: cellHeight, minWidth: 0 }}>
                {label}
              </Box>
            )}
            <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
              {row.cells.map((cell, i) => (
                <Box
                  key={i}
                  component={motion.div}
                  role="cell"
                  title={cell.title}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, delay: 0.3 + index * 0.05 + i * 0.03 }}
                  sx={{
                    height: cellHeight,
                    minWidth: 0,
                    borderRadius: '9px',
                    display: 'grid',
                    placeItems: cell.slot ? 'stretch' : 'center',
                    // SlotBlocks set their own type; plain cells are mono
                    fontFamily: cell.slot ? 'inherit' : monoFamily,
                    fontSize: 11,
                    fontWeight: 600,
                    overflow: cell.slot ? 'visible' : 'hidden',
                    whiteSpace: 'nowrap',
                    color: cell.fg ?? palette.ink[900],
                    ...(cell.slot
                      ? {}
                      : cell.bg
                        ? bead(cell.bg)
                        : { ...liquid.groove, opacity: 0.6 }),
                  }}
                >
                  {cell.slot ? <SlotBlock {...cell.slot} sx={compactSlot} /> : cell.text}
                </Box>
              ))}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Colour swatches for a heat-grid legend: [[label, colour], …] */
export function Legend({ items }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.75,
        fontSize: 13,
        color: 'text.secondary',
        flexWrap: 'wrap',
      }}
    >
      {items.map(([label, color]) => (
        <Box key={label} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            component="span"
            sx={{ width: 12, height: 12, borderRadius: '4px', ...bead(color) }}
          />
          {label}
        </Box>
      ))}
    </Box>
  );
}

const SPAN = 15; // days shown in the key-date strip
const PILL = { 0: palette.ink[900] };

/** The next two weeks with the term's key dates as pills (from GET /public/key-dates). */
export function DateStrip({ term }) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: SPAN }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
  const colors = [RED, '#FF6A00', '#FFB000', palette.accent[700]];
  const tiles = keyDateTiles(term).filter((tile) => tile.days >= 0 && tile.days < SPAN);
  // Dates close together go on alternate rows so their pills don't overlap
  const events = [];
  for (const [i, tile] of tiles.entries()) {
    const previous = events[i - 1];
    const row = previous && tile.days - previous.days < 4 ? 1 - previous.row : 0;
    events.push({ ...tile, row, color: PILL[tile.days] ?? colors[i % colors.length] });
  }

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${SPAN}, minmax(0, 1fr))`,
          fontSize: 12,
          color: 'text.secondary',
        }}
      >
        {days.map((day, i) => (
          <Box
            key={i}
            component="span"
            sx={{
              textAlign: 'center',
              whiteSpace: 'nowrap',
              ...(i === 0 && { color: 'text.primary', fontWeight: 700 }),
            }}
          >
            {day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </Box>
        ))}
      </Box>
      <Box sx={{ position: 'relative', height: 80 }}>
        {/* The glass tube the dates sit on */}
        <Box
          sx={{
            ...liquid.groove,
            position: 'absolute',
            left: 0,
            right: 0,
            top: 20,
            height: 6,
            borderRadius: 999,
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            left: `${(0.5 / SPAN) * 100}%`,
            top: 17,
            width: 12,
            height: 12,
            ml: '-6px',
            borderRadius: '50%',
            backgroundImage: `${liquid.gloss}, ${liveGradient}`,
            boxShadow: `0 0 0 2px #FFFFFF, 0 0 10px ${tones.blue.glow}`,
          }}
        />
        {events.length === 0 && (
          <Typography
            sx={{ position: 'absolute', left: 0, top: 38, fontSize: 13, color: 'text.secondary' }}
          >
            No key dates in the next two weeks.
          </Typography>
        )}
        {events.map((event, i) => (
          <Box
            key={event.label}
            component={motion.span}
            title={`${event.label} · ${event.date}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5 + i * 0.08 }}
            sx={{
              position: 'absolute',
              // Centred on its day; the first and last days align to the edge instead of overflowing
              left: `${((event.days + 0.5) / SPAN) * 100}%`,
              top: event.row ? 42 : 8,
              translate:
                event.days < 2
                  ? '-12px 0'
                  : event.days > SPAN - 3
                    ? 'calc(-100% + 12px) 0'
                    : '-50% 0',
              whiteSpace: 'nowrap',
              fontSize: 12,
              fontWeight: 600,
              px: 1.5,
              py: 0.625,
              borderRadius: 999,
              color: '#FFFFFF',
              ...bead(event.color, 'rgba(120,20,0,.45)'),
            }}
          >
            {event.label}
          </Box>
        ))}
      </Box>
    </>
  );
}

/** Three proportional bars with a percentage over each: [{ label, value }] (values sum ~100) */
export function SplitBars({ parts }) {
  const colors = [RED, ROSE, PALE];
  return (
    <Box sx={{ display: 'flex', gap: 0.75 }}>
      {parts.map(
        (part, i) =>
          part.value > 0 && (
            <Box
              key={part.label}
              sx={{
                flex: `${Math.max(part.value, 6)} 1 0`,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75,
              }}
            >
              <Box component="span" sx={{ fontSize: 14, fontWeight: 600 }}>
                {Math.round(part.value)}%
              </Box>
              <Box
                component={motion.span}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.8, delay: 0.3 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
                sx={{
                  height: 46,
                  borderRadius: '12px',
                  transformOrigin: 'left',
                  ...bead(colors[i], i === 0 ? tones.blue.glow : undefined),
                }}
              />
              <Box
                component="span"
                sx={{
                  fontSize: 12,
                  color: 'text.secondary',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {part.label}
              </Box>
            </Box>
          ),
      )}
    </Box>
  );
}

// [bead colour, glyph colour, glyph]; `todo` is an empty glass well
const MARKS = {
  done: [GOLD, sessionTone('LAB').fg, '✓'],
  todo: [null, palette.ink[500], ''],
  now: [RED, '#FFFFFF', '•'],
  warn: [GOLD, sessionTone('LAB').fg, '!'],
  red: [RED, '#FFFFFF', '!'],
};

/**
 * A liquid-glass list card with two glass sheets peeking out behind it. `items`: [{ key, title,
 * meta, mark: done|todo|now|warn|red, onClick? }]
 */
export function StackedList({ title, badge, items, loading, empty, delay = 0, footer }) {
  const sheet = (inset, top, opacity) => ({
    ...liquid.tile,
    position: 'absolute',
    left: inset,
    right: inset,
    top,
    height: 60,
    borderRadius: '22px',
    boxShadow: `${liquid.tile.boxShadow}, 0 12px 24px -16px rgba(20,20,30,.35)`,
    opacity,
  });

  return (
    <Box sx={{ position: 'relative', pt: '26px' }}>
      <Box aria-hidden sx={sheet(34, 0, 0.55)} />
      <Box aria-hidden sx={sheet(18, 12, 0.85)} />
      <OverviewCard delay={delay} sx={{ pb: 1.5 }}>
        <CardTitle right={badge !== null && badge !== undefined && <Tag tone="gold">{badge}</Tag>}>
          {title}
        </CardTitle>
        {loading &&
          [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={44} sx={{ mb: 1 }} />)}
        {!loading && items.length === 0 && <EmptyState title={empty} sx={{ py: 1 }} />}
        {items.map((item) => {
          const [bg, fg, glyph] = MARKS[item.mark] ?? MARKS.todo;
          const row = (
            <>
              <Box
                component="span"
                sx={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  textAlign: 'left',
                }}
              >
                <Box
                  component="span"
                  sx={{
                    fontSize: 15,
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.title}
                </Box>
                <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
                  {item.meta}
                </Box>
              </Box>
              <Box
                component="span"
                aria-hidden
                sx={{
                  flex: 'none',
                  width: 22,
                  height: 22,
                  boxSizing: 'border-box',
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  color: fg,
                  ...(bg ? bead(bg) : liquid.groove),
                }}
              >
                {glyph}
              </Box>
            </>
          );
          const rowSx = {
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            py: 1.25,
            px: 1,
            mx: -1,
            borderRadius: '12px',
            borderTop: '1px solid rgba(17,17,17,.06)',
          };
          return item.onClick ? (
            <ButtonBase
              key={item.key}
              onClick={item.onClick}
              sx={{
                ...rowSx,
                width: 'calc(100% + 16px)',
                color: 'inherit',
                transition: 'background-color 200ms',
                '&:hover': { bgcolor: 'rgba(255,255,255,.55)' },
              }}
            >
              {row}
            </ButtonBase>
          ) : (
            <Box key={item.key} sx={rowSx}>
              {row}
            </Box>
          );
        })}
        {footer}
      </OverviewCard>
    </Box>
  );
}

/** Small stat card: title + tag, a hairline, a big value and a note */
export function SideStat({ title, badge, value, note, to, loading, delay = 0, children }) {
  return (
    <OverviewCard
      delay={delay}
      to={to}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography
          component="h2"
          sx={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em', color: 'text.primary' }}
        >
          {title}
        </Typography>
        {badge && <Tag tone="red">{badge}</Tag>}
      </Box>
      <Box sx={{ height: '1px', bgcolor: 'rgba(17,17,17,.07)' }} />
      {value !== null && value !== undefined && (
        <Box
          component="span"
          sx={{
            fontFamily: displayFamily,
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: '-0.045em',
            color: 'text.primary',
          }}
        >
          {loading ? <Skeleton width={140} /> : value}
        </Box>
      )}
      {note && (
        <Typography component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          {note}
        </Typography>
      )}
      {children}
    </OverviewCard>
  );
}
