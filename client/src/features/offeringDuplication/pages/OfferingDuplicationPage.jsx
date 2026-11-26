import { useMemo, useState } from 'react';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  InkPanel,
  InkRow,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { MAJORS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, monoFamily, palette, tones } from '../../../theme/tokens';
import { coursesApi } from '../../courses/api';
import { SessionPill } from '../../courses/components/SessionPills';
import { offeringsApi } from '../../offerings/api';
import { SESSION_TYPES, useOfferingSlots } from '../../offerings/components/offeringReadiness';
import { offeringDuplicationApi } from '../api';

const termName = (term) =>
  `${term.season[0]}${term.season.slice(1).toLowerCase()} ${term.academicYear}`;
const meetingText = (meeting) =>
  `${meeting.day} ${meeting.startTime}–${meeting.endTime}${
    meeting.room ? ` · ${meeting.room}` : ''
  }`;
const time = (value) => new Date(value).getTime();
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// The usual pair: into the current term, from the latest earlier term of the same season
function defaultTerms(terms) {
  const target = terms.find((term) => term.isCurrent) ?? terms[0];
  const earlier = terms
    .filter((term) => target && time(term.endDate) < time(target.startDate))
    .sort((a, b) => time(b.startDate) - time(a.startDate));
  const source = earlier.find((term) => term.season === target?.season) ?? earlier[0];
  return { source: source?._id ?? '', target: target?._id ?? '' };
}

function Tag({ tone, children }) {
  const t = tones[tone];
  return (
    <Box
      component="span"
      sx={{
        px: 1.25,
        py: 0.25,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        bgcolor: t.bg,
        color: t.fg,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Box>
  );
}

// A term picker shown as the card's big title
function TermSelect({ label, value, terms, onChange, dark, disabledReason }) {
  return (
    <Select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      displayEmpty
      variant="standard"
      disableUnderline
      inputProps={{ 'aria-label': label }}
      renderValue={(id) => {
        const term = terms.find((t) => t._id === id);
        return term ? termName(term) : 'Choose a term';
      }}
      sx={{
        mt: 0.5,
        fontFamily: displayFamily,
        fontWeight: 600,
        fontSize: 26,
        letterSpacing: '-0.03em',
        color: 'inherit',
        '& .MuiSelect-select': { py: 0, pr: '36px !important' },
        '& .MuiSelect-icon': { color: 'inherit' },
        ...(dark && { '& .MuiSelect-select:focus': { bgcolor: 'transparent' } }),
      }}
    >
      {terms.map((term) => (
        <MenuItem
          key={term._id}
          value={term._id}
          disabled={Boolean(disabledReason?.(term))}
        >
          {termName(term)}
          {term.isCurrent ? ' · current' : ''}
          {disabledReason?.(term) ? ` — ${disabledReason(term)}` : ''}
        </MenuItem>
      ))}
    </Select>
  );
}

// REQ-24
// From-term and into-term cards on top; the source term's offerings with what happens to each;
// the black card says what the copy will create and runs it.
export default function OfferingDuplicationPage() {
  const [chosen, setChosen] = useState({ source: null, target: null });
  const [result, setResult] = useState(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [filters, setFilters] = useState({ search: '', major: '' });
  const [view, setView] = useState('preview');
  const [skippedOnly, setSkippedOnly] = useState(false);
  const [selectionNotice, setSelectionNotice] = useState('');
  const [version, setVersion] = useState(0);
  const {
    data: terms,
    loading,
    error,
    reload,
  } = useFetch(() => offeringDuplicationApi.terms(), []);
  const { data: courses } = useFetch(() => coursesApi.listAll(), []);
  const toast = useToast();

  const termList = useMemo(() => terms ?? [], [terms]);
  const defaults = useMemo(() => defaultTerms(termList), [termList]);
  const sourceTermId = chosen.source ?? defaults.source;
  const targetTermId = chosen.target ?? defaults.target;
  const sourceTerm = termList.find((term) => term._id === sourceTermId);
  const targetTerm = termList.find((term) => term._id === targetTermId);
  const orderProblem =
    sourceTerm && targetTerm
      ? sourceTermId === targetTermId
        ? 'Choose a different target term from the source term.'
        : time(sourceTerm.endDate) >= time(targetTerm.startDate)
          ? 'The source term must be earlier than the target term.'
          : ''
      : '';

  const {
    data: sourceOfferings,
    loading: sourceLoading,
    error: sourceError,
    reload: reloadSource,
  } = useFetch(
    () => (sourceTermId ? offeringsApi.listAll({ term: sourceTermId }) : { data: [] }),
    [sourceTermId, version],
  );
  const {
    data: targetOfferings,
    loading: targetLoading,
    error: targetError,
    reload: reloadTarget,
  } = useFetch(
    () => (targetTermId ? offeringsApi.listAll({ term: targetTermId }) : { data: [] }),
    [targetTermId, version],
  );
  const sourceIds = useMemo(() => (sourceOfferings ?? []).map((o) => o._id), [sourceOfferings]);
  const { slotsById } = useOfferingSlots(sourceIds, version);

  const rows = useMemo(() => {
    const coursesById = Object.fromEntries((courses ?? []).map((c) => [c._id, c]));
    const inTarget = new Set((targetOfferings ?? []).map((o) => o.course));
    return (sourceOfferings ?? []).map((offering) => ({
      ...offering,
      courseInfo: coursesById[offering.course],
      slots: slotsById[offering._id],
      skipped: inTarget.has(offering.course),
    }));
  }, [sourceOfferings, targetOfferings, courses, slotsById]);
  const visible = rows.filter((row) => {
    const text = `${row.courseInfo?.code ?? ''} ${row.courseInfo?.name ?? ''}`.toLowerCase();
    return (
      (!filters.search || text.includes(filters.search.toLowerCase())) &&
      (!filters.major || row.eligibleGroups?.some((g) => g.major === filters.major)) &&
      (!skippedOnly || row.skipped)
    );
  });
  const toCopy = rows.filter((row) => !row.skipped);
  const skipped = rows.length - toCopy.length;
  const hasValidPair = Boolean(sourceTerm && targetTerm && !orderProblem);
  const canShowCopySummary =
    hasValidPair && !sourceLoading && !targetLoading && !sourceError && !targetError;
  const sourceOptionDisabledReason = (term) =>
    targetTerm && time(term.endDate) >= time(targetTerm.startDate)
      ? 'Must be before the target term'
      : '';
  const targetOptionDisabledReason = (term) =>
    sourceTerm && time(sourceTerm.endDate) >= time(term.startDate)
      ? 'Must be after the source term'
      : '';
  const groupCounts = SESSION_TYPES.map(([type, label]) => [
    label.toLowerCase(),
    toCopy.reduce((sum, row) => sum + (row.slots ?? []).filter((s) => s.type === type).length, 0),
  ]).filter(([, count]) => count > 0);

  async function submit() {
    if (!canShowCopySummary || !toCopy.length || isDuplicating) return;
    setIsDuplicating(true);
    setResult(null);
    try {
      const response = await offeringDuplicationApi.duplicate({ sourceTermId, targetTermId });
      setResult(response.data);
      toast.success(response.message);
      if (response.data?.conflicts?.length) setView('conflicts');
      setVersion((v) => v + 1);
    } catch (requestError) {
      toast.error(requestError);
    } finally {
      setIsDuplicating(false);
    }
  }

  const pick = (field) => (id) => {
    const nextSource = field === 'source' ? termList.find((term) => term._id === id) : sourceTerm;
    const currentTarget = field === 'source' ? targetTerm : termList.find((term) => term._id === id);
    const clearTarget =
      field === 'source' &&
      nextSource &&
      currentTarget &&
      time(nextSource.endDate) >= time(currentTarget.startDate);
    setChosen((previous) => ({
      ...previous,
      [field]: id,
      ...(clearTarget ? { target: '' } : {}),
    }));
    setSelectionNotice(
      clearTarget
        ? 'The target was cleared because it must start after the source term ends.'
        : '',
    );
    setResult(null);
    setView('preview');
    setSkippedOnly(false);
  };

  const columns = [
    {
      field: 'course',
      headerName: 'Course',
      wrap: true,
      // The name bold with its code beside it in mono, as on the board
      render: (row) => (
        <Box component="span">
          <Box component="b" sx={{ fontWeight: 600 }}>
            {row.courseInfo?.name ?? '—'}
          </Box>{' '}
          <Box
            component="span"
            sx={{
              fontFamily: monoFamily,
              fontSize: 12,
              color: 'text.secondary',
              whiteSpace: 'nowrap',
            }}
          >
            {row.courseInfo?.code}
          </Box>
        </Box>
      ),
    },
    {
      field: 'groups',
      headerName: 'Groups copied',
      render: (row) =>
        row.slots ? (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {SESSION_TYPES.map(([type, label]) => {
              const count = row.slots.filter((slot) => slot.type === type).length;
              return count ? (
                <SessionPill key={type} type={type} title={`${label} groups`}>
                  {count}
                </SessionPill>
              ) : null;
            })}
            {!row.slots.length && '—'}
          </Box>
        ) : (
          '…'
        ),
    },
    {
      field: 'instructors',
      headerName: 'Instructor',
      wrap: true,
      render: (row) => row.instructors?.join(', ') || '—',
    },
    {
      field: 'skipped',
      headerName: 'In the target term',
      render: (row) =>
        row.skipped ? (
          <Tag tone="gray">Already offered · skipped</Tag>
        ) : (
          <Tag tone="green">Will be created</Tag>
        ),
    },
  ];

  const conflicts = result?.conflicts ?? [];

  return (
    <PageLayout
      title="Copy offerings to another term"
      subtitle="Copy a previous term’s offerings into a target term as unpublished drafts."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Duplicate offerings' }]}
    >
      {loading ? (
        <LoadingState variant="details" rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !termList.length ? (
        <EmptyState
          title="No academic terms yet"
          description="Create academic terms before duplicating course offerings."
        />
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              mb: 2,
              alignItems: 'center',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) auto minmax(0, 1fr)' },
            }}
          >
            <Panel aria-label="Copy from">
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Copy from</Typography>
              <TermSelect
                label="Source term"
                value={sourceTermId}
                terms={termList}
                onChange={pick('source')}
                disabledReason={sourceOptionDisabledReason}
              />
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                {sourceLoading
                  ? 'Loading offerings…'
                  : sourceError
                    ? 'Offerings could not be loaded'
                    : plural(rows.length, 'offering')}
                {sourceTerm && targetTerm && sourceTerm.season === targetTerm.season
                  ? ' · same season'
                  : ''}
              </Typography>
            </Panel>
            <ArrowForwardRounded
              aria-hidden
              sx={{ fontSize: 30, justifySelf: 'center', display: { xs: 'none', md: 'block' } }}
            />
            <InkPanel aria-label="Into">
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>Into</Typography>
              <TermSelect
                dark
                label="Target term"
                value={targetTermId}
                terms={termList}
                onChange={pick('target')}
                disabledReason={targetOptionDisabledReason}
              />
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                {targetLoading
                  ? 'Loading target offerings…'
                  : targetError
                    ? 'Target offerings could not be loaded'
                    : `${plural((targetOfferings ?? []).length, 'offering')} already there`}
              </Typography>
            </InkPanel>
          </Box>
          <Box sx={{ mb: 2 }}>
            <Typography role="status" aria-live="polite" sx={{ fontSize: 13, color: 'text.primary' }}>
              {selectionNotice ||
                (hasValidPair
                  ? 'Choose a source term that ends before the target term starts.'
                  : 'Choose an earlier source term and a later target term to preview offerings.')}
            </Typography>
            {(sourceError || targetError) && (
              <Alert
                severity="error"
                sx={{ mt: 1 }}
                action={
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {sourceError && (
                      <Button color="inherit" size="small" onClick={reloadSource}>
                        Retry source
                      </Button>
                    )}
                    {targetError && (
                      <Button color="inherit" size="small" onClick={reloadTarget}>
                        Retry target
                      </Button>
                    )}
                  </Box>
                }
              >
                {sourceError && targetError
                  ? 'Source and target offerings could not be loaded.'
                  : sourceError
                    ? 'Source offerings could not be loaded.'
                    : 'Target offerings could not be loaded.'}
              </Alert>
            )}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
            }}
          >
            <Panel flush aria-label="Offerings to copy">
              <PanelBar
                end={
                  view === 'preview' && (
                    <BarSlot>
                      <>
                        {result?.summary?.skipped > 0 && (
                          <Button
                            size="small"
                            variant={skippedOnly ? 'contained' : 'outlined'}
                            aria-pressed={skippedOnly}
                            onClick={() => setSkippedOnly((current) => !current)}
                          >
                            {skippedOnly
                              ? 'Show all offerings'
                              : `Review skipped (${result.summary.skipped})`}
                          </Button>
                        )}
                        <FilterBar
                          values={filters}
                          onChange={setFilters}
                          searchPlaceholder="Search courses"
                          filters={[
                            {
                              name: 'major',
                              label: 'Major',
                              options: optionsFor(MAJORS),
                              minWidth: 110,
                            },
                          ]}
                        />
                      </>
                    </BarSlot>
                  )
                }
              >
                {conflicts.length ? (
                  <PillTabs
                    label="View"
                    value={view}
                    onChange={setView}
                    items={[
                      { value: 'preview', label: 'Choose what to copy' },
                      {
                        value: 'conflicts',
                        label: 'Conflicts to review',
                        count: conflicts.length,
                        tone: 'gold',
                      },
                    ]}
                  />
                ) : (
                  <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                    Choose what to copy
                  </Typography>
                )}
              </PanelBar>
              {view === 'conflicts' && conflicts.length ? (
                <Box
                  className="page-fill"
                  sx={{ overflowY: 'auto', p: 2, display: 'grid', gap: 1, alignContent: 'start' }}
                >
                  {conflicts.map((conflict, index) => (
                    <Alert key={`${conflict.type}-${index}`} severity="warning">
                      <strong>{conflict.type.toLowerCase()} conflict:</strong> {conflict.course}{' '}
                      {conflict.slot} ({meetingText(conflict.meeting)}) clashes with{' '}
                      {conflict.clashesWith.course} {conflict.clashesWith.slot} (
                      {meetingText(conflict.clashesWith.meeting)})
                      {conflict.instructor ? ` · Instructor: ${conflict.instructor}` : ''}
                    </Alert>
                  ))}
                </Box>
              ) : sourceError || targetError ? (
                <Alert severity="info">
                  Offerings cannot be compared until both term lists load successfully.
                </Alert>
              ) : (
                <DenseTable
                  key={`${sourceTermId}|${filters.search}|${filters.major}|${skippedOnly}`}
                  columns={columns}
                  rows={visible}
                  loading={sourceLoading || targetLoading}
                  emptyTitle={
                    skippedOnly
                      ? 'No skipped offerings match these filters'
                      : filters.search || filters.major
                        ? 'No offerings match your filters'
                        : 'No offerings in this term'
                  }
                  emptyDescription={
                    skippedOnly || filters.search || filters.major
                      ? 'Try a different search, or clear the filters.'
                      : 'Choose a source term that has course offerings.'
                  }
                />
              )}
            </Panel>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <InkPanel aria-label="Copy summary">
                {result ? (
                  <>
                    <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                      {termName(result.sourceTerm)} → {termName(result.targetTerm)}
                    </Typography>
                    <BigText>{plural(result.summary.copied, 'offering')} copied</BigText>
                    <InkRow label="Skipped (already offered)" value={result.summary.skipped} />
                    <InkRow
                      label="Conflicts to review"
                      value={result.summary.conflicts}
                      tone={result.summary.conflicts ? 'gold' : 'green'}
                    />
                    <InkRow label="Status of the copies" value="Unpublished drafts" />
                    {result.copied.length > 0 && (
                      <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mt: 1 }}>
                        {result.copied
                          .map((item) => `${item.course} (${plural(item.slots, 'group')})`)
                          .join(', ')}
                      </Typography>
                    )}
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => setResult(null)}
                      sx={{ mt: 1.5, color: '#FFFFFF' }}
                    >
                      Done
                    </Button>
                  </>
                ) : canShowCopySummary ? (
                  <>
                    <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                      This will create
                    </Typography>
                    <BigText>{plural(toCopy.length, 'offering')}</BigText>
                    <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mb: 1 }}>
                      {groupCounts.length
                        ? `with ${groupCounts.map(([label, count]) => `${count} ${label}`).join(', ')} groups`
                        : toCopy.length
                          ? 'Counting their groups…'
                          : 'Nothing new to copy'}
                    </Typography>
                    <InkRow label="Days, times, rooms, capacity" value="Copied" />
                    <InkRow label="Assigned students" value="Not copied" />
                    <InkRow label="Status" value="Unpublished" tone="gold" />
                    <Button
                      fullWidth
                      variant={canShowCopySummary ? 'contained' : 'outlined'}
                      color="secondary"
                      loading={isDuplicating}
                      disabled={
                        !canShowCopySummary || !toCopy.length
                      }
                      onClick={submit}
                      sx={{
                        mt: 1.5,
                        bgcolor: palette.ember[500],
                        color: palette.ink[900],
                        '&:hover': { bgcolor: palette.ember[300] },
                        '&.Mui-disabled': {
                          bgcolor: 'rgba(255,255,255,.16)',
                          color: 'rgba(255,255,255,.55)',
                        },
                      }}
                    >
                      {`Copy ${plural(toCopy.length, 'offering')}`}
                    </Button>
                    {orderProblem && (
                      <Typography
                        role="alert"
                        sx={{
                          fontSize: 12.5,
                          color: palette.ember[500],
                          mt: 0.75,
                          textAlign: 'center',
                        }}
                      >
                        {orderProblem}
                      </Typography>
                    )}
                  </>
                ) : (
                  <>
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                      Copy preview unavailable
                    </Typography>
                    <Typography sx={{ fontSize: 14, mt: 0.75 }}>
                      {sourceError || targetError
                        ? 'Retry the offering lists before reviewing what will be copied.'
                        : 'Choose a valid source and target term, then wait for both offering lists to load.'}
                    </Typography>
                    <Button fullWidth variant="outlined" disabled sx={{ mt: 1.5 }}>
                      Copy offerings
                    </Button>
                  </>
                )}
              </InkPanel>
              <Panel aria-label="Left out">
                <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
                  Left out
                </Typography>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    py: 1,
                    borderTop: rowRule,
                    fontSize: 14,
                  }}
                >
                  <span>Already offered in the target</span>
                  <b>{skipped}</b>
                </Box>
                <Typography
                  sx={{ fontSize: 13, color: 'text.secondary', pt: 1, borderTop: rowRule }}
                >
                  The whole term is copied; nothing in the target term is overwritten. Check rooms
                  and publish each copy from Course offerings.
                </Typography>
              </Panel>
            </Box>
          </Box>
        </>
      )}
    </PageLayout>
  );
}

function BigText({ children }) {
  return (
    <Box
      sx={{
        fontFamily: displayFamily,
        fontWeight: 600,
        fontSize: 34,
        letterSpacing: '-0.04em',
        lineHeight: 1.15,
      }}
    >
      {children}
    </Box>
  );
}
