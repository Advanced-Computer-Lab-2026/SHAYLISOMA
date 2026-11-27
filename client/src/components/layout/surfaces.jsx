// The approved page language (docs/approved-designs/*.dc.html) as small building blocks:
// flat glass panels (radius 24), one black focal card, solid icon tiles, ink pill tabs,
// blue progress, and the dense "name bold, code in mono under it" cell.
// Flat 2D: tint and hairline only, no shadows, gloss or tilt.
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { AnimatedNumber } from '../../motion';
import { displayFamily, progressColor, monoFamily, palette, tones } from '../../theme/tokens';
import { TILE, rowRule } from './surfaceTokens';

const hairline = '1px solid rgba(17,17,17,.07)';

/** A flat glass card. `flush` drops the padding (tables and tab bars run edge to edge). */
export function Panel({ children, flush = false, sx, component = 'section', ...rest }) {
  return (
    <Box
      component={component}
      {...rest}
      sx={{
        position: 'relative',
        borderRadius: '24px',
        background: 'rgba(255,255,255,.65)',
        backdropFilter: 'blur(12px) saturate(160%)',
        WebkitBackdropFilter: 'blur(12px) saturate(160%)',
        border: hairline,
        minWidth: 0,
        ...(flush
          ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' }
          : { p: '18px 22px' }),
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/** The page's one black focal card. */
export function InkPanel({ children, sx, component = 'section', ...rest }) {
  return (
    <Box
      component={component}
      {...rest}
      sx={{
        position: 'relative',
        borderRadius: '24px',
        bgcolor: 'var(--advisa-ink-card-bg, ' + palette.ink[900] + ')',
        color: 'var(--advisa-ink-card-fg, #FFFFFF)',
        boxShadow: 'inset 0 0 0 1px var(--advisa-ink-card-rule, transparent)',
        p: '20px 22px',
        minWidth: 0,
        '& a:not(.MuiButtonBase-root)': { color: palette.ember[500] },
        // Status pills are tinted for light cards; on black they get a white backing so the
        // label stays readable
        '& .status-chip': { backgroundColor: '#FFFFFF !important' },
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/** A label/value row inside the ink card, separated by a faint white rule. */
export function InkRow({ label, value, tone }) {
  const color =
    tone === 'gold'
      ? palette.ember[500]
      : tone === 'green'
        ? '#30D158'
        : tone === 'red'
          ? '#FF6B72'
          : 'var(--advisa-ink-card-fg, #FFFFFF)';
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 2,
        fontSize: 13,
        py: 0.75,
        borderTop: '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.1))',
      }}
    >
      <Box component="span" sx={{ color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))' }}>
        {label}
      </Box>
      <Box component="b" sx={{ color, fontWeight: 600, textAlign: 'right', minWidth: 0 }}>
        {value}
      </Box>
    </Box>
  );
}

/** A small solid square in a card corner (optionally holding a white icon). */
export function Tile({ color = 'ink', icon: Icon, size = 30 }) {
  const bg = TILE[color] ?? color;
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '9px',
        bgcolor: bg,
        color: color === 'gold' || color === 'rose' ? palette.ink[900] : '#FFFFFF',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      {Icon && <Icon sx={{ fontSize: size * 0.56 }} />}
    </Box>
  );
}

/** Red → gold progress on a faint groove (`dark` for the ink card). */
export function Progress({ value = 0, dark = false, sx }) {
  const pct = Math.max(0, Math.min(1, Number(value) || 0)) * 100;
  return (
    <Box
      sx={{
        height: 8,
        borderRadius: 99,
        bgcolor: dark ? 'rgba(255,255,255,.12)' : 'rgba(17,17,17,.06)',
        overflow: 'hidden',
        ...sx,
      }}
    >
      <Box
        sx={{
          width: `${pct}%`,
          height: '100%',
          borderRadius: 99,
          background: progressColor,
          transition: 'width 700ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      />
    </Box>
  );
}

const numberSx = {
  fontFamily: displayFamily,
  fontWeight: 700,
  fontSize: 34,
  letterSpacing: '-0.04em',
  lineHeight: 1.15,
  fontVariantNumeric: 'tabular-nums',
};

/**
 * A glass stat card: label + solid tile on top, a big Sora number, then a sub line or a
 * progress bar. `value` may be a number (counts up) or any node.
 */
export function Metric({
  label,
  value,
  suffix,
  format,
  sub,
  progress,
  tile = 'ink',
  icon,
  valueColor,
  valueSize,
  sx,
}) {
  const isNumber = typeof value === 'number';
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, ...sx }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
        <Tile color={tile} icon={icon} />
      </Box>
      <Box sx={{ mt: 'auto', minWidth: 0 }}>
        <Box
          sx={{
            ...numberSx,
            ...(isNumber
              ? { whiteSpace: 'nowrap' }
              : {
                  fontSize: valueSize ?? 26,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.2,
                  mt: 0.5,
                  // Text values may take two lines, never more
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }),
            color: valueColor ?? 'text.primary',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {isNumber ? <AnimatedNumber value={value} format={format} /> : value}
          {suffix && (
            <Box
              component="span"
              sx={{ fontSize: 16, color: 'text.secondary', fontWeight: 500, ml: 0.75 }}
            >
              {suffix}
            </Box>
          )}
        </Box>
        {typeof progress === 'number' && <Progress value={progress} sx={{ mt: 0.5 }} />}
        {sub && (
          <Typography
            component="div"
            sx={{
              fontSize: 13,
              color: 'text.secondary',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {sub}
          </Typography>
        )}
      </Box>
    </Panel>
  );
}

/** A row of stat cards, optionally led by a wider focal card. */
export function MetricRow({ children, lead = false, count, sx }) {
  const n = count ?? (Array.isArray(children) ? children.filter(Boolean).length : 1);
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: {
          xs: '1fr',
          sm: '1fr 1fr',
          lg: lead ? `1.3fr repeat(${n - 1}, minmax(0, 1fr))` : `repeat(${n}, minmax(0, 1fr))`,
        },
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/** A big Sora number for the ink card. */
export function InkNumber({ value, suffix, format, label }) {
  return (
    <Box>
      {label && (
        <Typography sx={{ fontSize: 13, color: 'var(--advisa-ink-card-muted, #A6A6A6)' }}>
          {label}
        </Typography>
      )}
      <Box
        sx={{
          ...numberSx,
          fontSize: 40,
          color: 'var(--advisa-ink-card-fg, #FFFFFF)',
          lineHeight: 1.1,
        }}
      >
        {typeof value === 'number' ? <AnimatedNumber value={value} format={format} /> : value}
        {suffix && (
          <Box
            component="span"
            sx={{
              fontSize: 17,
              color: 'var(--advisa-ink-card-muted, #A6A6A6)',
              fontWeight: 500,
              ml: 0.75,
            }}
          >
            {suffix}
          </Box>
        )}
      </Box>
    </Box>
  );
}

/** The GPA progress ring with the number in its hole. */
export function Ring({ value, fraction = 0, size = 84, children }) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100;
  return (
    <Box
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        position: 'relative',
        border: '10px solid rgba(255,255,255,.12)',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <CircularProgress
        aria-hidden="true"
        variant="determinate"
        value={pct}
        size={size}
        thickness={(10 * 44) / size}
        sx={{ position: 'absolute', inset: -10, color: palette.ember[500] }}
      />
      <Box
        sx={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          bgcolor: palette.ink[900],
          display: 'grid',
          placeItems: 'center',
          fontFamily: displayFamily,
          fontWeight: 700,
          fontSize: 22,
          color: '#FFFFFF',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {children ?? value}
      </Box>
    </Box>
  );
}

/**
 * Ink pill tabs. items: [{ value, label, count?, tone?: 'gold' }]. The selected tab is a solid ink
 * pill; a `gold` tab is always a soft gold pill (attention, e.g. Mandatory).
 */
export function PillTabs({ value, onChange, items, label = 'Views', sx }) {
  return (
    <Box
      role="tablist"
      aria-label={label}
      sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', ...sx }}
    >
      {items.map((item) => {
        const selected = item.value === value;
        const gold = item.tone === 'gold';
        return (
          <ButtonBase
            key={item.value}
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            sx={{
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: selected || gold ? 600 : 400,
              px: 2,
              height: 36,
              borderRadius: 999,
              gap: 0.75,
              whiteSpace: 'nowrap',
              transition: 'background-color 150ms, color 150ms',
              ...(selected && gold
                ? { bgcolor: palette.ember[500], color: palette.ink[900] }
                : selected
                  ? { bgcolor: palette.ink[900], color: '#FFFFFF' }
                  : gold
                    ? {
                        bgcolor: '#FFF4D6',
                        color: palette.ember[700],
                        '&:hover': { bgcolor: '#FFEBB0' },
                      }
                    : { color: 'text.primary', '&:hover': { bgcolor: 'rgba(17,17,17,.05)' } }),
              '&.Mui-focusVisible': {
                outline: `2px solid ${palette.accent[600]}`,
                outlineOffset: 2,
              },
            }}
          >
            {item.label}
            {item.count !== undefined && item.count !== null && (
              <Box
                component="span"
                sx={{
                  color: gold ? 'inherit' : selected ? 'rgba(255,255,255,.6)' : palette.ink[500],
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {item.count}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** The bar on top of a flush panel: tabs/filters left, a hint or actions right. */
export function PanelBar({ children, end, sx }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        px: 2.25,
        py: 1.5,
        borderBottom: rowRule,
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, minWidth: 0 }}>
        {children}
      </Box>
      {end && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            fontSize: 13,
            color: 'text.secondary',
            ml: 'auto',
          }}
        >
          {end}
        </Box>
      )}
    </Box>
  );
}

/** A small section heading with a coloured bar (inside a padded panel). */
export function PanelTitle({ children, action, color = 'red', sx }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        mb: 1.5,
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ width: 4, height: 16, borderRadius: 4, bgcolor: TILE[color] ?? color }} />
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
          {children}
        </Typography>
      </Box>
      {action}
    </Box>
  );
}

/** The dense-table cell: the name bold, the code in mono under it. */
export function NameCode({ name, code, extra }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="span" sx={{ fontWeight: 600, display: 'inline' }}>
        {name ?? '—'}
      </Box>
      {extra}
      {code && (
        <Box
          sx={{
            fontFamily: monoFamily,
            fontSize: 12,
            color: 'text.secondary',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {code}
        </Box>
      )}
    </Box>
  );
}

/** A tinted chip (term chips, small facts). `active` turns it into the red selected chip. */
export function Chip({ children, active = false, onClick, tone, sx, ref }) {
  const t = tone ? tones[tone] : null;
  return (
    <ButtonBase
      ref={ref}
      component={onClick ? 'button' : 'span'}
      onClick={onClick}
      disabled={!onClick}
      sx={{
        fontFamily: 'inherit',
        px: 1.75,
        py: 0.875,
        borderRadius: '12px',
        fontSize: 13,
        whiteSpace: 'nowrap',
        flexShrink: 0,
        cursor: onClick ? 'pointer' : 'default',
        border: active ? '1px solid rgba(10,132,255,.2)' : hairline,
        bgcolor: active ? palette.accent[50] : t ? t.bg : 'rgba(255,255,255,.7)',
        color: active ? palette.accent[700] : t ? t.fg : 'text.primary',
        fontWeight: active ? 600 : 500,
        transition: 'background-color 150ms',
        '&:hover': onClick && !active ? { bgcolor: '#FFFFFF' } : undefined,
        '&.Mui-disabled': { color: active ? palette.accent[700] : t ? t.fg : 'text.primary' },
        ...sx,
      }}
    >
      {children}
    </ButtonBase>
  );
}

/** Label above a value: the compact facts grid used on details pages. */
export function Facts({ items, columns = 3, dark = false, sx }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${columns}, minmax(0, 1fr))` },
        columnGap: 2.5,
        rowGap: 1.75,
        ...sx,
      }}
    >
      {items.filter(Boolean).map((item) => (
        <Box
          key={item.label}
          sx={{ minWidth: 0, gridColumn: item.span ? `span ${item.span}` : undefined }}
        >
          <Typography sx={{ fontSize: 12.5, color: dark ? '#A6A6A6' : 'text.secondary' }}>
            {item.label}
          </Typography>
          <Box
            sx={{
              fontSize: 15,
              fontWeight: 600,
              mt: 0.25,
              overflowWrap: 'anywhere',
              ...(item.mono ? { fontFamily: monoFamily, fontWeight: 500, fontSize: 14 } : null),
            }}
          >
            {item.value ?? '—'}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** Hosts a common FilterBar inside a PanelBar (drops its bottom margin). */
export function BarSlot({ children, sx }) {
  return <Box sx={{ minWidth: 0, '& > *': { mb: '0 !important' }, ...sx }}>{children}</Box>;
}
