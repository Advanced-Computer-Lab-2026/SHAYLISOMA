import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Link from '@mui/material/Link';
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import SearchPill from '../../../components/layout/SearchPill';
import { InkPanel, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { AnimatedNumber } from '../../../motion';
import { displayFamily, monoFamily, palette, tones } from '../../../theme/tokens';
import { formatShortDateTime, greeting } from '../../../utils/format';
import { keyDateTiles } from '../../welcome/welcomeData';
import { HOME_PAGE_SIZE, ageLabel, daysSince, dropAt } from '../staffData';
import { PillLink, Tag } from './Overview';

// Building blocks of the three staff homes (docs/approved-designs/AdvisorHome, CoordinatorHome,
// AdminHome): a greeting header, a red hero with the one main action, a black status card, a
// table whose rows share the height, and short side cards. Flat 2D: tint and type only.

const GAP = 1.75; // 14px, the boards' gap between cards
const SIDE = 360;
const ON_DARK = 'rgba(255,255,255,.72)';
// Secondary text on a solid hero colour: brighter than ON_DARK so small text stays ≥ 4.5:1
const ON_SOLID = 'rgba(255,255,255,.86)';
// The light status card (`InkStatus light`): one flat lavender, charcoal text, no gradient
const LIGHT_CARD = {
  bg: '#F1EEFA',
  border: '1px solid rgba(91,47,184,.12)',
  text: '#2B2B30',
  muted: '#5E5E66',
  rule: '1px solid rgba(17,17,17,.08)',
  track: 'rgba(17,17,17,.08)',
  idle: 'rgba(17,17,17,.2)', // the "not started" segment, visible on the light card
};

const drop = (delay) => ({
  component: motion.section,
  variants: dropAt(delay),
  initial: 'hidden',
  animate: 'visible',
});

/** How long something has waited, as a small pill: grey, then gold, then red from 3 days */
export function WaitTag({ since }) {
  const days = daysSince(since);
  // The boards' tones: grey up to a day, orange at two, red from three
  const orange = days === 2 ? { bgcolor: tones.orange.bg, color: tones.orange.fg } : undefined;
  return (
    <Tag tone={days >= 3 ? 'red' : 'grey'} sx={orange}>
      {ageLabel(days)}
    </Tag>
  );
}

/** The term line over "Good morning, Mona", with the search pill on the right */
export function StaffHeader({ firstName, line }) {
  return (
    <Box
      component="header"
      sx={{ display: 'flex', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.5, minHeight: 44 }}
    >
      <Box sx={{ minWidth: 0 }}>
        {line && <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{line}</Typography>}
        <Typography
          component="h1"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: 30,
            letterSpacing: '-0.04em',
            lineHeight: 1.2,
          }}
        >
          {greeting()}
          {firstName ? `, ${firstName}` : ''}
        </Typography>
      </Box>
      <SearchPill sx={{ ml: 'auto', display: { xs: 'none', md: 'flex' } }} />
    </Box>
  );
}

/**
 * The page: header, the top row, then [main | side column]. With `fill` the page is exactly one
 * screen on laptops and the main card takes the leftover height; without it (a short list) every
 * card keeps its own height, so no card is stretched around blank space.
 */
export function StaffFrame({ header, top, main, aside, fill = false, side = SIDE }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: GAP,
        // One screen: a long table fills it; a short one keeps its height and the page still never
        // grows past the screen (the side column scrolls inside instead)
        [fill ? 'height' : 'maxHeight']: {
          lg: 'clamp(700px, calc(100vh / var(--ui-zoom, 1) - 56px), 900px)',
        },
      }}
    >
      {header}
      {top}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: `minmax(0, 1fr) ${side}px` },
          gridTemplateRows: { lg: fill ? 'minmax(0, 1fr)' : 'minmax(0, auto)' },
          alignItems: fill ? 'stretch' : 'start',
          gap: GAP,
        }}
      >
        {main}
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: GAP,
            minHeight: 0,
            maxHeight: '100%',
            overflowY: 'auto',
          }}
        >
          {aside}
        </Box>
      </Box>
    </Box>
  );
}

/** The top row: the red hero beside the black card */
export function TopRow({ children, side = SIDE }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: `minmax(0, 1fr) ${side}px` },
        gap: GAP,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * The hero defaults to deep blue. Pass a custom solid colour to use brighter secondary text.
 */
export function RedHero({ eyebrow, title, detail, actions, note, end, loading, children, solid }) {
  const muted = solid ? ON_SOLID : ON_DARK;
  return (
    <Box
      {...drop(0)}
      sx={{
        minWidth: 0,
        borderRadius: '24px',
        p: solid ? { xs: '20px', md: '22px 26px' } : '24px 26px',
        color: '#FFFFFF',
        ...(solid
          ? { backgroundColor: solid, boxShadow: '0 10px 28px rgba(30,40,110,.16)' }
          : {
              background: palette.accent[700],
            }),
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.75 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 12.5, color: muted }}>{eyebrow}</Typography>
          <Typography
            component="h2"
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: { xs: 26, md: 34 },
              lineHeight: 1.1,
              letterSpacing: '-0.04em',
              mt: 1,
              mb: detail ? 0.75 : 0,
            }}
          >
            {loading ? <Skeleton width="60%" sx={{ bgcolor: 'rgba(255,255,255,.2)' }} /> : title}
          </Typography>
          {detail && !loading && (
            <Typography sx={{ fontSize: 13.5, color: muted }}>{detail}</Typography>
          )}
        </Box>
        {end}
      </Box>
      {(actions || note) && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.25,
            mt: solid ? 2 : 2.5,
          }}
        >
          {actions}
          {note && (
            <Typography sx={{ ml: 'auto', fontSize: 12.5, color: muted }}>{note}</Typography>
          )}
        </Box>
      )}
      {children}
    </Box>
  );
}

/** The hero's buttons: one white main action, the rest clear */
export function HeroButton({ primary = false, children, ...props }) {
  return (
    <PillLink
      tone={primary ? 'white' : 'glass'}
      size={primary ? 14 : 13}
      sx={{
        px: primary ? 3 : 2.5,
        py: '12px',
        ...(primary ? null : { borderColor: 'transparent' }),
      }}
      {...props}
    >
      {children}
    </PillLink>
  );
}

/**
 * The black card: a small label, "3 of 12 processed", a bar split by status and one row per
 * status. `segments`: [{ key, value, color }] · `rows`: [{ label, value, end? }]
 */
export function InkStatus({ label, value, suffix, segments, rows, loading, delay = 0.06, light }) {
  const shown = (segments ?? []).filter((segment) => segment.value > 0);
  // `light`: the same card as one flat lavender with charcoal text (no black, no gradient)
  const Card = light ? Box : InkPanel;
  const cardSx = light
    ? {
        borderRadius: '24px',
        p: '20px 22px',
        bgcolor: LIGHT_CARD.bg,
        color: LIGHT_CARD.text,
        border: LIGHT_CARD.border,
        boxShadow: '0 6px 18px rgba(30,40,80,.05)',
      }
    : {};
  const muted = light ? LIGHT_CARD.muted : 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))';
  const rule = light
    ? LIGHT_CARD.rule
    : '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.1))';
  // a segment made for the dark card (translucent white) needs a visible tone on the light one
  const segmentColor = (segment) =>
    String(segment.color).startsWith('rgba(255,255,255')
      ? light
        ? LIGHT_CARD.idle
        : 'var(--advisa-ink-card-tint, ' + segment.color + ')'
      : segment.color;
  return (
    <Card {...drop(delay)} sx={{ display: 'flex', flexDirection: 'column', ...cardSx }}>
      <Typography sx={{ fontSize: 12.5, color: muted }}>{label}</Typography>
      <Box
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 34,
          lineHeight: 1.15,
          letterSpacing: '-0.04em',
        }}
      >
        {loading ? (
          <Skeleton
            width={90}
            sx={
              light ? undefined : { bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.14))' }
            }
          />
        ) : (
          <>
            <AnimatedNumber value={value} />
            <Box
              component="span"
              sx={{
                fontFamily: 'body1.fontFamily',
                fontWeight: 500,
                fontSize: 15,
                letterSpacing: 0,
                color: light
                  ? LIGHT_CARD.muted
                  : 'var(--advisa-ink-card-muted, rgba(255,255,255,.6))',
                ml: 0.75,
              }}
            >
              {suffix}
            </Box>
          </>
        )}
      </Box>
      {segments && (
        <Box
          aria-hidden
          sx={{ display: 'flex', gap: '3px', height: 10, mt: 1.5, mb: 0.75, flexShrink: 0 }}
        >
          {shown.length ? (
            shown.map((segment) => (
              <Box
                key={segment.key}
                sx={{ flex: segment.value, borderRadius: 99, bgcolor: segmentColor(segment) }}
              />
            ))
          ) : (
            <Box
              sx={{
                flex: 1,
                borderRadius: 99,
                bgcolor: light
                  ? LIGHT_CARD.track
                  : 'var(--advisa-ink-card-tint, rgba(255,255,255,.14))',
              }}
            />
          )}
        </Box>
      )}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', mt: segments ? 0 : 1 }}>
        {rows.map((row) => (
          <Box
            key={row.label}
            sx={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.25,
              py: '9px',
              fontSize: 14,
              borderTop: rule,
            }}
          >
            <span>{row.label}</span>
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <b>{loading ? '…' : row.value}</b>
              {row.end}
            </Box>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

/** A glass side card with a title */
export function SideCard({ title, end, children, delay = 0.12, sx }) {
  return (
    <Panel
      {...drop(delay)}
      sx={{ display: 'flex', flexDirection: 'column', p: '18px 20px', ...sx }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
          {title}
        </Typography>
        {end && <Box sx={{ ml: 'auto' }}>{end}</Box>}
      </Box>
      {children}
    </Panel>
  );
}

/** A side-card row: a bold line, a grey line under it and one button */
export function TaskRow({ title, meta, action }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.25,
        py: '9px',
        borderTop: rowRule,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap title={title} sx={{ fontSize: 14, fontWeight: 600 }}>
          {title}
        </Typography>
        {meta && (
          <Typography noWrap title={meta} sx={{ fontSize: 12.5, color: 'text.secondary' }}>
            {meta}
          </Typography>
        )}
      </Box>
      {action && (
        <OutlinePill to={action.to} href={action.href} onClick={action.onClick}>
          {action.label}
        </OutlinePill>
      )}
    </Box>
  );
}

/** Rows of TaskRow, or one grey line when there is nothing */
export function TaskList({ items, loading, empty }) {
  if (loading) return <Skeleton variant="rounded" height={96} />;
  if (!items.length) {
    return (
      <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1, borderTop: rowRule }}>
        {empty}
      </Typography>
    );
  }
  return items.map(({ key, ...item }) => <TaskRow key={key} {...item} />);
}

/** Label → mono value rows that share the card's height. `rows`: [{ label, value, tag?, tone? }] */
export function DateRows({ rows }) {
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {rows.map((row) => (
        <Box
          key={row.label}
          sx={{
            flex: '1 1 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.25,
            py: '9px',
            borderTop: rowRule,
            fontSize: 14,
            color: row.muted ? 'text.secondary' : 'text.primary',
          }}
        >
          <span>{row.label}</span>
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="b" sx={{ fontFamily: monoFamily, fontSize: 12, fontWeight: 600 }}>
              {row.value}
            </Box>
            {row.tag && <Tag tone={row.tone ?? 'grey'}>{row.tag}</Tag>}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The term's dates still ahead (the next one tagged red), or all of them once the term is over */
export function KeyDatesCard({ term, delay = 0.18, max = 5, sx }) {
  const all = keyDateTiles(term);
  const ahead = all.filter((item) => !item.past);
  const dates = (ahead.length ? ahead : all).slice(0, max);
  return (
    <SideCard title="Key dates" delay={delay} sx={sx}>
      {dates.length ? (
        <DateRows
          rows={dates.map((item) => ({
            label: DATE_LABEL[item.label] ?? item.label,
            value: /deadline/i.test(item.label) ? formatShortDateTime(item.value) : item.date,
            muted: item.past,
            tag: item.highlight ? item.when : undefined,
            tone: 'red',
          }))}
        />
      ) : (
        <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1, borderTop: rowRule }}>
          No key dates yet. They appear once the current term is set.
        </Typography>
      )}
    </SideCard>
  );
}

/** A name with its ID in mono beside it ("Farida Samir 55-2001") */
export function NameWithId({ name, id }) {
  return (
    <Box
      component="span"
      sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
    >
      {name ?? '—'}
      {id && (
        <Box
          component="span"
          sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary', ml: 0.75 }}
        >
          {id}
        </Box>
      )}
    </Box>
  );
}

/**
 * The home's main table card. Rows share the card's height (never taller than 84px) and page at
 * six, so a full page fills one screen and a short list stays compact.
 * `columns`: [{ key, header, width, align?, render(row) }] · `rows` need a `key`.
 */
export function HomeTable({ title, end, columns, rows, loading, empty, footer, label, delay }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / HOME_PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * HOME_PAGE_SIZE;
  const visible = rows.slice(start, start + HOME_PAGE_SIZE);
  const template = columns.map((column) => column.width ?? 'minmax(0, 1fr)').join(' ');
  const rowSx = {
    display: 'grid',
    gridTemplateColumns: template,
    alignItems: 'center',
    columnGap: 1.5,
    px: 1.25,
  };

  return (
    <Panel
      {...drop(delay ?? 0.1)}
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, p: '18px 20px 12px' }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
          {title}
        </Typography>
        {end && <Box sx={{ ml: 'auto', minWidth: 0 }}>{end}</Box>}
      </Box>
      {loading ? (
        <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 280 }} />
      ) : !rows.length ? (
        <Box sx={{ borderTop: rowRule, py: 2 }}>{empty}</Box>
      ) : (
        <Box
          role="table"
          aria-label={label ?? title}
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowX: 'auto',
            overflowY: 'hidden',
          }}
        >
          <Box role="row" sx={{ ...rowSx, py: 1, minWidth: 620 }}>
            {columns.map((column) => (
              <Typography
                key={column.key}
                role="columnheader"
                sx={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'text.secondary',
                  textAlign: column.align,
                }}
              >
                {column.header}
              </Typography>
            ))}
          </Box>
          {visible.map((row) => (
            <Box
              key={row.key}
              role="row"
              sx={{
                ...rowSx,
                flex: '1 1 54px',
                minHeight: 54,
                maxHeight: 84,
                minWidth: 620,
                borderTop: rowRule,
                fontSize: 14,
              }}
            >
              {columns.map((column) => (
                <Box
                  key={column.key}
                  role="cell"
                  sx={{ minWidth: 0, textAlign: column.align, py: 0.5 }}
                >
                  {column.render(row)}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      )}
      {!loading && rows.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            pt: 1,
            minHeight: 40,
            fontSize: 13,
            color: 'text.secondary',
          }}
        >
          <span>
            {pages > 1
              ? `Showing ${start + 1}–${start + visible.length} of ${rows.length}`
              : `Showing ${rows.length} of ${rows.length}`}
          </span>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {pages > 1 && (
              <Pagination
                size="small"
                count={pages}
                page={current}
                onChange={(_event, next) => setPage(next)}
              />
            )}
            {footer}
          </Box>
        </Box>
      )}
    </Panel>
  );
}

// The term's dates in the boards' words
const DATE_LABEL = {
  'Advising deadline': 'Advising closes',
  'Lectures start': 'Teaching starts',
};

/** The boards' secondary pill: white, hairline edge, ink text (`.b.o.sm`) */
export function OutlinePill({ to, href, onClick, children, sx }) {
  return (
    <PillLink
      tone="white"
      size={12}
      to={to}
      href={href}
      onClick={onClick}
      sx={{ borderColor: 'rgba(17,17,17,.14)', px: 1.75, ...sx }}
    >
      {children}
    </PillLink>
  );
}

/** A red text link (the boards' "All offerings", "All pending work") */
export function TextLink({ to, children }) {
  return (
    <Link component={RouterLink} to={to} sx={{ fontSize: 13, fontWeight: 600 }}>
      {children}
    </Link>
  );
}

/** The boards' small table tabs: 13px, the picked one a solid ink pill. `items`: [{ value, label, count }] */
export function MiniTabs({ value, onChange, items, label }) {
  return (
    <Box role="tablist" aria-label={label} sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
      {items.map((item) => {
        const on = item.value === value;
        return (
          <ButtonBase
            key={item.value}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(item.value)}
            sx={{
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: on ? 600 : 400,
              px: 1.75,
              py: '7px',
              borderRadius: 999,
              bgcolor: on ? palette.ink[900] : 'transparent',
              color: on ? '#FFFFFF' : 'text.primary',
              transition: 'background-color 150ms',
              '&:hover': { bgcolor: on ? palette.ink[900] : 'rgba(17,17,17,.05)' },
              '&.Mui-focusVisible': {
                outline: `2px solid ${palette.accent[600]}`,
                outlineOffset: 2,
              },
            }}
          >
            {item.label} {item.count}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
