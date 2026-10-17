import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import { MotionCard, wordIn } from '../../../motion';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { keyDateTiles } from '../../welcome/welcomeData';

// Building blocks of the "Overview" Home (Claude Design canvas "Advisa Home redesign", option A):
// light tiles with one dark hero tile, a heat-grid, a key-date strip, a split progress bar, a
// dark stacked list and a small stat card.

export const RED = '#E2001A';
export const ROSE = '#F5A3AD';
export const GOLD = '#FFC20E';
const PALE = '#FFE7B3';
const EMPTY = '#E4E2E2';

const withDelay = (delay) => ({
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay } },
});

/** A light Overview card that rises in; `dark` for the black list card */
export function OverviewCard({ delay = 0, dark = false, children, sx, ...props }) {
  return (
    <MotionCard
      component="section"
      variants={withDelay(delay)}
      initial="hidden"
      animate="visible"
      sx={{
        position: 'relative',
        minWidth: 0,
        borderRadius: '22px',
        background: dark ? '#121010' : '#F7F6F6',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        border: dark ? 'none' : '1px solid rgba(255,255,255,.9)',
        boxShadow: dark ? '0 20px 40px rgba(17,17,17,.18)' : '0 1px 2px rgba(20,20,20,.03)',
        color: dark ? '#FFFFFF' : 'text.primary',
        p: '18px 20px',
        ...sx,
      }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}

/** Card title (17px, medium) with optional right-hand content */
export function CardTitle({ children, right }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.75 }}>
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 500, letterSpacing: '-0.02em' }}>
        {children}
      </Typography>
      {right}
    </Box>
  );
}

/** A small rounded tag ("Weekly", "3 new") */
export function Tag({ children, tone = 'light', sx }) {
  const tones = {
    light: { bgcolor: '#E8E6E6', color: '#5E5E5E' },
    red: { bgcolor: RED, color: '#FFFFFF' },
    gold: { bgcolor: GOLD, color: '#111111' },
    glass: { bgcolor: 'rgba(255,255,255,.16)', color: '#FFFFFF' },
  };
  return (
    <Box
      component="span"
      sx={{ fontSize: 11, fontWeight: 500, px: 1.1, py: 0.4, borderRadius: 999, whiteSpace: 'nowrap', ...tones[tone], ...sx }}
    >
      {children}
    </Box>
  );
}

function Dashes({ hero }) {
  return (
    <Box component="span" aria-hidden sx={{ display: 'flex', gap: '3px', pb: '4px' }}>
      {[RED, '#FFB000', hero ? '#FFFFFF' : PALE].map((color) => (
        <Box key={color} component="span" sx={{ width: 12, height: 4, borderRadius: 2, bgcolor: color }} />
      ))}
    </Box>
  );
}

/**
 * One stat tile. `hero`: the dark red/gold tile with a frosted panel (first tile of the row).
 * `to` makes the whole tile a link.
 */
export function StatTile({ hero = false, icon: Icon, label, value, badge, to, loading, delay = 0 }) {
  const panel = (
    <Box
      sx={{
        position: 'relative',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        p: '16px 18px',
        minHeight: hero ? 116 : 150,
        ...(hero && {
          mt: '34px',
          borderRadius: '18px 18px 22px 22px',
          bgcolor: 'rgba(24,10,10,.55)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderTop: '1px solid rgba(255,255,255,.18)',
        }),
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box
          component="span"
          sx={{
            width: 28,
            height: 28,
            borderRadius: '8px',
            display: 'grid',
            placeItems: 'center',
            bgcolor: hero ? '#FFFFFF' : '#111111',
            color: hero ? '#111111' : '#FFFFFF',
          }}
        >
          {Icon && <Icon sx={{ fontSize: 16 }} />}
        </Box>
        {badge && <Tag tone={hero ? 'glass' : 'light'}>{badge}</Tag>}
      </Box>
      <Box component="span" sx={{ mt: 'auto', fontSize: 15, fontWeight: 500 }}>
        {label}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
        <Box
          component="span"
          sx={{ fontFamily: displayFamily, fontSize: 26, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.05, minWidth: 0 }}
        >
          {loading ? <Skeleton width={90} sx={{ bgcolor: hero ? 'rgba(255,255,255,.15)' : undefined }} /> : value}
        </Box>
        <Dashes hero={hero} />
      </Box>
    </Box>
  );

  return (
    <OverviewCard
      delay={delay}
      {...(to && { component: RouterLink, to })}
      sx={{
        p: 0,
        overflow: 'hidden',
        minHeight: 150,
        textDecoration: 'none',
        color: hero ? '#FFFFFF' : 'text.primary',
        background: hero ? '#1A0A0B' : '#F7F6F6',
        border: hero ? 'none' : undefined,
        transition: 'transform .25s cubic-bezier(.3,1.4,.5,1)',
        ...(to && { '&:hover': { transform: 'translateY(-3px)', textDecoration: 'none' } }),
      }}
    >
      {hero && (
        <>
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(90% 120% at 100% 0%, #FFC20E 0%, #FF6A00 22%, #E2001A 42%, #3A0008 72%, #120405 100%)',
            }}
          />
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              right: -30,
              top: -40,
              width: 180,
              height: 180,
              borderRadius: '50%',
              border: '18px solid rgba(255,255,255,.08)',
            }}
          />
        </>
      )}
      {panel}
    </OverviewCard>
  );
}

/**
 * A heat-grid: `cols` header labels, `rows` = [{ key, label, onClick?, cells: [{ bg, fg, text,
 * title }] }]. Used for the student's week (time × day) and staff's students × steps.
 */
export function HeatGrid({ cols, rows, labelWidth = 96, mono = false }) {
  const columns = `repeat(${cols.length}, minmax(0, 1fr))`;
  return (
    <Box
      role="table"
      sx={{ display: 'grid', gridTemplateColumns: `${labelWidth}px minmax(0, 1fr)`, rowGap: '6px', columnGap: 1.25, alignItems: 'center' }}
    >
      <span />
      <Box role="row" sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
        {cols.map((col) => (
          <Box key={col} role="columnheader" component="span" sx={{ fontSize: 11, fontWeight: 500, color: 'grey.500', textAlign: 'center' }}>
            {col}
          </Box>
        ))}
      </Box>
      {rows.map((row, index) => {
        const label = (
          <Box
            component="span"
            sx={{
              display: 'block',
              textAlign: 'left',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              ...(mono
                ? { fontFamily: monoFamily, fontSize: 11, color: 'grey.500' }
                : { fontSize: 12, fontWeight: 500 }),
            }}
          >
            {row.label}
          </Box>
        );
        return (
          <Box key={row.key} sx={{ display: 'contents' }} role="row">
            {row.onClick ? (
              <ButtonBase onClick={row.onClick} sx={{ justifyContent: 'flex-start', minWidth: 0, borderRadius: 1, '&:hover': { color: RED } }}>
                {label}
              </ButtonBase>
            ) : (
              label
            )}
            <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
              {row.cells.map((cell, i) => (
                <Box
                  key={i}
                  component={motion.span}
                  role="cell"
                  title={cell.title}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, delay: 0.3 + index * 0.05 + i * 0.03 }}
                  sx={{
                    height: 30,
                    borderRadius: '7px',
                    display: 'grid',
                    placeItems: 'center',
                    fontFamily: monoFamily,
                    fontSize: 10,
                    fontWeight: 600,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    bgcolor: cell.bg ?? EMPTY,
                    color: cell.fg ?? '#111111',
                  }}
                >
                  {cell.text}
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
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, fontSize: 12, color: 'text.secondary', flexWrap: 'wrap' }}>
      {items.map(([label, color]) => (
        <Box key={label} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: color }} />
          {label}
        </Box>
      ))}
    </Box>
  );
}

const SPAN = 15; // days shown in the key-date strip
const PILL = { 0: '#111111' };

/** The next two weeks with the term's key dates as pills (from GET /public/key-dates). */
export function DateStrip({ term }) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: SPAN }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
  const colors = [RED, '#FF6A00', '#FFB000', '#B8001A'];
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
      <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${SPAN}, minmax(0, 1fr))`, fontSize: 11, color: 'grey.500' }}>
        {days.map((day, i) => (
          <Box
            key={i}
            component="span"
            sx={{ textAlign: 'center', whiteSpace: 'nowrap', ...(i === 0 && { color: 'text.primary', fontWeight: 600 }) }}
          >
            {day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </Box>
        ))}
      </Box>
      <Box sx={{ position: 'relative', height: 74 }}>
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 22, height: '1px', bgcolor: '#CFCBCB' }} />
        <Box
          sx={{ position: 'absolute', left: `${(0.5 / SPAN) * 100}%`, top: 18, width: 9, height: 9, ml: '-4.5px', borderRadius: '50%', bgcolor: '#111111' }}
        />
        {events.length === 0 && (
          <Typography sx={{ position: 'absolute', left: 0, top: 36, fontSize: 12, color: 'text.secondary' }}>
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
              top: event.row ? 38 : 9,
              translate: event.days < 2 ? '-12px 0' : event.days > SPAN - 3 ? 'calc(-100% + 12px) 0' : '-50% 0',
              whiteSpace: 'nowrap',
              fontSize: 11,
              fontWeight: 500,
              px: 1.4,
              py: 0.6,
              borderRadius: 999,
              color: '#FFFFFF',
              bgcolor: event.color,
              boxShadow: '0 6px 14px rgba(0,0,0,.12)',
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
      {parts.map((part, i) => part.value > 0 && (
        <Box
          key={part.label}
          sx={{ flex: `${Math.max(part.value, 6)} 1 0`, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.75 }}
        >
          <Box component="span" sx={{ fontSize: 13, fontWeight: 500 }}>
            {Math.round(part.value)}%
          </Box>
          <Box
            component={motion.span}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.8, delay: 0.3 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
            sx={{ height: 46, borderRadius: '10px', bgcolor: colors[i], transformOrigin: 'left' }}
          />
          <Box component="span" sx={{ fontSize: 11, color: 'text.secondary', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {part.label}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

const MARKS = {
  done: [GOLD, '#111111', '✓'],
  todo: ['rgba(255,255,255,.12)', '#8A8A8A', ''],
  now: [RED, '#FFFFFF', '•'],
  warn: [GOLD, '#111111', '!'],
  red: [RED, '#FFFFFF', '!'],
};

/**
 * The dark list card with two cards peeking out behind it. `items`: [{ key, title, meta, mark:
 * done|todo|now|warn|red, onClick? }]
 */
export function DarkList({ title, badge, items, loading, empty, delay = 0, footer }) {
  return (
    <Box sx={{ position: 'relative', pt: '26px' }}>
      <Box aria-hidden sx={{ position: 'absolute', left: 34, right: 34, top: 0, height: 60, borderRadius: '22px', bgcolor: '#8F8B8B' }} />
      <Box aria-hidden sx={{ position: 'absolute', left: 18, right: 18, top: 12, height: 60, borderRadius: '22px', bgcolor: '#4A4646' }} />
      <OverviewCard dark delay={delay} sx={{ pb: 1.5 }}>
        <CardTitle right={badge !== null && badge !== undefined && <Tag tone="gold">{badge}</Tag>}>{title}</CardTitle>
        {loading && [0, 1, 2].map((i) => <Skeleton key={i} height={40} sx={{ bgcolor: 'rgba(255,255,255,.08)' }} />)}
        {!loading && items.length === 0 && (
          <Typography sx={{ fontSize: 13, color: '#A6A6A6', pb: 1 }}>{empty}</Typography>
        )}
        {items.map((item) => {
          const [bg, fg, glyph] = MARKS[item.mark] ?? MARKS.todo;
          const row = (
            <>
              <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                <Box component="span" sx={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.title}
                </Box>
                <Box component="span" sx={{ fontSize: 11, color: '#8A8A8A' }}>
                  {item.meta}
                </Box>
              </Box>
              <Box
                component="span"
                aria-hidden
                sx={{ flex: 'none', width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, bgcolor: bg, color: fg }}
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
            py: 1.1,
            borderTop: '1px solid rgba(255,255,255,.07)',
          };
          return item.onClick ? (
            <ButtonBase
              key={item.key}
              onClick={item.onClick}
              sx={{ ...rowSx, color: 'inherit', borderRadius: 0, '&:hover': { bgcolor: 'rgba(255,255,255,.04)' } }}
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
      {...(to && { component: RouterLink, to })}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        textDecoration: 'none',
        ...(to && { '&:hover': { textDecoration: 'none', boxShadow: '0 10px 30px rgba(20,20,20,.08)' } }),
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="h2" sx={{ fontSize: 17, fontWeight: 500, letterSpacing: '-0.02em', color: 'text.primary' }}>
          {title}
        </Typography>
        {badge && <Tag tone="red">{badge}</Tag>}
      </Box>
      <Box sx={{ height: '1px', bgcolor: '#E2DFDF' }} />
      {value !== null && value !== undefined && (
        <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 26, fontWeight: 600, letterSpacing: '-0.04em', color: 'text.primary' }}>
          {loading ? <Skeleton width={140} /> : value}
        </Box>
      )}
      {note && (
        <Typography component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
          {note}
        </Typography>
      )}
      {children}
    </OverviewCard>
  );
}
