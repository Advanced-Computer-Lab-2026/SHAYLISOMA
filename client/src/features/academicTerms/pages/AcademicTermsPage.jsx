import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import { Pager } from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { BarSlot, Chip, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, liquid, monoFamily, palette } from '../../../theme/tokens';
import { formatDate, formatDateTime, formatRelative } from '../../../utils/format';
import { offeringsApi } from '../../offerings/api';
import { academicTermsApi } from '../api';
import AcademicTermForm from '../components/AcademicTermForm';

const time = (value) => new Date(value).getTime();

// Where a term sits against today
function phaseOf(term, now) {
  if (term.isCurrent) return 'Current term';
  if (time(term.startDate) > now) return 'Upcoming';
  if (time(term.endDate) < now) return 'Past';
  return 'In progress';
}

// The three cards: the current term, then the nearest upcoming terms, then the latest past ones
function leadTerms(terms, now) {
  const rank = (term) => {
    if (term.isCurrent) return [0, 0];
    const start = time(term.startDate);
    return start > now ? [1, start] : [2, -start];
  };
  return [...terms]
    .sort((a, b) => {
      const [groupA, orderA] = rank(a);
      const [groupB, orderB] = rank(b);
      return groupA - groupB || orderA - orderB;
    })
    .slice(0, 3);
}

// How many offerings a term has (the offerings list's own total)
function useOfferingCount(termId, isPublished) {
  const { data, meta, loading, error } = useFetch(
    () =>
      termId
        ? offeringsApi.list({
            term: termId,
            page: 1,
            limit: 1,
            ...(isPublished ? { isPublished } : {}),
          })
        : { data: [] },
    [termId, isPublished],
  );
  if (!termId || loading || error || !data) return null;
  return meta?.total ?? null;
}

const offeringsText = (count) =>
  count === null
    ? ''
    : ` · ${count === 0 ? 'no offerings yet' : `${count} ${count === 1 ? 'offering' : 'offerings'}`}`;

// REQ-16
// REQ-17
// Three term cards on top (the current one black); under them the selected term at a glance
// (timeline and dates) with what depends on it beside it.
export default function AcademicTermsPage() {
  const [page, setPage] = useState(1);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTerm, setEditingTerm] = useState(null);
  const [switchingId, setSwitchingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [now] = useState(() => Date.now());
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => academicTermsApi.list(page, filters.search),
    [page, filters.search],
  );

  const terms = data ?? [];
  const lead = leadTerms(terms, now);
  const selected = terms.find((term) => term._id === selectedId) ?? lead[0];
  const pages = Math.max(1, Math.ceil((meta?.total ?? 0) / (meta?.limit ?? 20)));

  async function makeCurrent(term) {
    setSwitchingId(term._id);
    try {
      const { message } = await academicTermsApi.makeCurrent(term._id);
      toast.success(message);
      reload();
    } catch (err) {
      toast.error(err);
    } finally {
      setSwitchingId(null);
    }
  }

  return (
    <PageLayout
      title="Academic terms"
      subtitle="Term dates and deadlines, shown in Cairo time."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Academic terms' }]}
      showSearch={false}
      actions={
        <>
          <BarSlot sx={{ minWidth: { md: 280 } }}>
            <FilterBar
              values={filters}
              onChange={(next) => {
                setFilters(next);
                setPage(1);
              }}
              searchPlaceholder="Search terms by season or year"
            />
          </BarSlot>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setIsCreating(true)}
          >
            Create term
          </Button>
        </>
      }
    >
      {error ? (
        <Panel>
          <ErrorState error={error} onRetry={reload} />
        </Panel>
      ) : loading && !terms.length ? (
        <LoadingState variant="cards" count={3} />
      ) : !terms.length ? (
        <Panel>
          <EmptyState
            icon={CalendarMonthRounded}
            title={filters.search ? 'No terms match that search' : 'No academic terms yet'}
            description={
              filters.search
                ? 'Try a season or a year, like Winter or 2026.'
                : 'Create a term to define its dates and deadlines.'
            }
            action={
              !filters.search && (
                <Button variant="contained" onClick={() => setIsCreating(true)}>
                  Create term
                </Button>
              )
            }
          />
        </Panel>
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              mb: 2,
              gridTemplateColumns: { xs: '1fr', md: `repeat(${lead.length}, minmax(0, 1fr))` },
              opacity: loading ? 0.6 : 1,
              transition: 'opacity 150ms',
            }}
          >
            {lead.map((term) => (
              <TermCard
                key={term._id}
                term={term}
                now={now}
                selected={selected?._id === term._id}
                onSelect={() => setSelectedId(term._id)}
                onMakeCurrent={() => makeCurrent(term)}
                switching={Boolean(switchingId)}
              />
            ))}
          </Box>
          {/* Every other term on this page of results, and the pager when there are more pages */}
          {(terms.length > lead.length || pages > 1) && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, minWidth: 0 }}>
              <Box
                role="group"
                aria-label="All terms"
                sx={{ display: 'flex', gap: 1, overflowX: 'auto', flex: 1, minWidth: 0, py: 0.25 }}
              >
                {terms.map((term) => (
                  <Chip
                    key={term._id}
                    active={selected?._id === term._id}
                    onClick={() => setSelectedId(term._id)}
                  >
                    {term.name}
                  </Chip>
                ))}
              </Box>
              {pages > 1 && <Pager page={page} pages={pages} onChange={setPage} />}
            </Box>
          )}
          {selected && (
            <Box
              className="page-fill"
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
                gridTemplateRows: { lg: 'minmax(0, 1fr)' },
              }}
            >
              <TermGlance
                term={selected}
                now={now}
                switching={Boolean(switchingId)}
                onEdit={() => setEditingTerm(selected)}
                onMakeCurrent={() => makeCurrent(selected)}
              />
              <TermImpact key={selected._id} term={selected} now={now} />
            </Box>
          )}
        </>
      )}
      {(isCreating || editingTerm) && (
        <AcademicTermForm
          key={editingTerm?._id ?? 'create'}
          term={editingTerm}
          onClose={() => {
            setIsCreating(false);
            setEditingTerm(null);
          }}
          onSaved={() => {
            setIsCreating(false);
            setEditingTerm(null);
            if (isCreating) setPage(1);
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}

// One of the three cards on top. The current term is the page's black card.
function TermCard({ term, now, selected, onSelect, onMakeCurrent, switching }) {
  const count = useOfferingCount(term._id);
  const dark = term.isCurrent;
  const muted = dark ? 'rgba(255,255,255,.72)' : 'text.secondary';
  return (
    <Box
      component="section"
      aria-label={term.name}
      sx={{
        position: 'relative',
        borderRadius: '24px',
        p: '18px 22px',
        minWidth: 0,
        ...(dark
          ? { bgcolor: palette.ink[900], color: '#FFFFFF', border: '1px solid transparent' }
          : liquid.card),
        ...(selected && !dark ? { borderColor: 'rgba(10,132,255,.35)' } : null),
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontSize: 13, color: muted }}>{phaseOf(term, now)}</Typography>
        {dark ? (
          <Box
            component="span"
            sx={{
              position: 'relative',
              zIndex: 1,
              px: 1.25,
              py: 0.25,
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              bgcolor: palette.ember[500],
              color: palette.ink[900],
            }}
          >
            Current
          </Box>
        ) : time(term.endDate) < now ? (
          <Link
            component="button"
            type="button"
            onClick={onSelect}
            aria-label={`Open ${term.name}`}
            sx={{ position: 'relative', zIndex: 1, fontWeight: 600, fontSize: 14 }}
          >
            Open
          </Link>
        ) : (
          <Link
            component="button"
            type="button"
            onClick={onMakeCurrent}
            disabled={switching}
            aria-label={`Make ${term.name} the current term`}
            sx={{ position: 'relative', zIndex: 1, fontWeight: 600, fontSize: 14 }}
          >
            Make current
          </Link>
        )}
      </Box>
      {/* The whole card selects the term (the link above sits over it) */}
      <ButtonBase
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Show ${term.name}`}
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '24px',
          '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}`, outlineOffset: 2 },
        }}
      />
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 26,
          letterSpacing: '-0.03em',
          lineHeight: 1.25,
          mt: 0.75,
        }}
        noWrap
      >
        {term.name}
      </Typography>
      <Typography sx={{ fontSize: 13, color: muted }} noWrap>
        {formatDate(term.startDate)} – {formatDate(term.endDate)}
        {offeringsText(count)}
      </Typography>
    </Box>
  );
}

// A date's place along the term, 0–100
function placeOf(term, value) {
  const start = time(term.startDate);
  const end = time(term.endDate);
  if (!(end > start)) return 0;
  return Math.max(0, Math.min(100, ((time(value) - start) / (end - start)) * 100));
}

function Pin({ left, label, color, above = false }) {
  const flip = left > 62;
  return (
    <Box
      sx={{
        position: 'absolute',
        left: `${left}%`,
        top: above ? -24 : -6,
        bottom: above ? -6 : -24,
        width: '2px',
        bgcolor: color,
      }}
    >
      <Box
        component="span"
        sx={{
          position: 'absolute',
          [above ? 'top' : 'bottom']: 0,
          [flip ? 'right' : 'left']: 6,
          fontSize: 12,
          lineHeight: '14px',
          fontWeight: 600,
          color,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Box>
    </Box>
  );
}

function Field({ label, value, mono = false, accent = false }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 0.625 }}>{label}</Typography>
      <Box
        sx={{
          borderRadius: '12px',
          px: 1.75,
          py: 1.25,
          fontSize: 14,
          ...(accent
            ? { bgcolor: '#FFFFFF', border: `1px solid ${palette.accent[600]}` }
            : liquid.groove),
          ...(mono ? { fontFamily: monoFamily, fontSize: 13 } : null),
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </Box>
    </Box>
  );
}

// The selected term: its timeline (teaching inside the term, the two deadlines, today) and dates
function TermGlance({ term, now, switching, onEdit, onMakeCurrent }) {
  const teachFrom = placeOf(term, term.teachingStartDate);
  const teachTo = placeOf(term, term.teachingEndDate);
  const inTerm = now >= time(term.startDate) && now <= time(term.endDate);
  // The next deadline still ahead is the one to watch
  const nextDeadline = ['advisingDeadline', 'swapDeadline']
    .filter((field) => time(term[field]) > now)
    .sort((a, b) => time(term[a]) - time(term[b]))[0];
  const fields = [
    { label: 'Season', value: labelFor(term.season) },
    { label: 'Academic year', value: term.academicYear, mono: true },
    { label: 'Status', value: phaseOf(term, now) },
    { label: 'Term start', field: 'startDate' },
    { label: 'Teaching start', field: 'teachingStartDate' },
    { label: 'Advising deadline', field: 'advisingDeadline' },
    { label: 'Term end', field: 'endDate' },
    { label: 'Teaching end', field: 'teachingEndDate' },
    { label: 'Whole-schedule-swap deadline', field: 'swapDeadline' },
  ];
  return (
    <Panel
      aria-label={`${term.name} at a glance`}
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
          {term.name} at a glance
        </Typography>
        <Typography sx={{ ml: 'auto', fontSize: 13, color: 'text.secondary' }}>
          All times are Cairo time
        </Typography>
      </Box>
      <Box
        role="img"
        aria-label={`Teaching ${formatDate(term.teachingStartDate)} to ${formatDate(term.teachingEndDate)}; advising closes ${formatDate(term.advisingDeadline)}; swap deadline ${formatDate(term.swapDeadline)}`}
        sx={{
          position: 'relative',
          height: 54,
          mt: '38px',
          mb: '38px',
          borderRadius: '14px',
          flexShrink: 0,
          ...liquid.groove,
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            top: 7,
            bottom: 7,
            left: `${teachFrom}%`,
            width: `${Math.max(0, teachTo - teachFrom)}%`,
            borderRadius: '10px',
            bgcolor: palette.ink[900],
            color: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
          }}
        >
          Teaching · {formatDate(term.teachingStartDate)} – {formatDate(term.teachingEndDate)}
        </Box>
        <Pin
          left={placeOf(term, term.advisingDeadline)}
          color={palette.accent[700]}
          label={`Advising closes · ${formatDate(term.advisingDeadline)}`}
        />
        <Pin
          above
          left={placeOf(term, term.swapDeadline)}
          color={palette.ember[700]}
          label={`Swap deadline · ${formatDate(term.swapDeadline)}`}
        />
        {inTerm && (
          <Box
            title="Today"
            sx={{
              position: 'absolute',
              left: `${placeOf(term, now)}%`,
              top: -6,
              bottom: -6,
              width: '2px',
              bgcolor: palette.ink[900],
            }}
          />
        )}
      </Box>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          columnGap: 1.75,
          rowGap: 1.5,
          alignContent: 'space-around',
        }}
      >
        {fields.map((item) => (
          <Field
            key={item.label}
            label={item.label}
            value={item.field ? formatDateTime(term[item.field]) : item.value}
            mono={item.mono || Boolean(item.field)}
            accent={Boolean(item.field) && item.field === nextDeadline}
          />
        ))}
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          pt: 1.5,
          mt: 1.5,
          borderTop: rowRule,
        }}
      >
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Changing a deadline takes effect at once for every student and advisor.
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {!term.isCurrent && (
            <Button
              variant="outlined"
              onClick={onMakeCurrent}
              disabled={switching}
              aria-label={`Make ${term.name} the current term`}
            >
              Make current
            </Button>
          )}
          <Button variant="contained" onClick={onEdit} aria-label={`Edit ${term.name}`}>
            Edit term
          </Button>
        </Box>
      </Box>
    </Panel>
  );
}

// What hangs on the selected term: its offerings and how close its deadlines are
function TermImpact({ term, now }) {
  const total = useOfferingCount(term._id);
  const published = useOfferingCount(term._id, 'true');
  const due = (value) => (time(value) > now ? `Closes ${formatRelative(value)}` : 'Closed');
  const start = time(term.startDate);
  const end = time(term.endDate);
  const through =
    end > start ? Math.round(Math.max(0, Math.min(1, (now - start) / (end - start))) * 100) : 0;
  const lines = [
    total !== null && { label: 'Offerings in this term', value: total },
    published !== null && { label: 'Published to students', value: published },
    total !== null &&
      published !== null && { label: 'Not published yet', value: Math.max(0, total - published) },
    { label: 'Advising', value: due(term.advisingDeadline) },
    { label: 'Whole-schedule swaps', value: due(term.swapDeadline) },
    { label: 'Through the term', value: `${through}%` },
  ].filter(Boolean);
  return (
    <Panel
      component="aside"
      aria-label="What depends on this term"
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflowY: 'auto' }}
    >
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
        What depends on this term
      </Typography>
      {lines.map((line) => (
        <Box
          key={line.label}
          sx={{
            flex: 1,
            minHeight: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            borderTop: rowRule,
            fontSize: 14,
          }}
        >
          <span>{line.label}</span>
          <Box component="b" sx={{ fontWeight: 600, textAlign: 'right' }}>
            {line.value}
          </Box>
        </Box>
      ))}
      <Typography sx={{ fontSize: 13, color: 'text.secondary', pt: 1, borderTop: rowRule }}>
        After the advising deadline, advisors can read drafts but not change them, and students
        can&apos;t ask for slot changes.
      </Typography>
    </Panel>
  );
}
