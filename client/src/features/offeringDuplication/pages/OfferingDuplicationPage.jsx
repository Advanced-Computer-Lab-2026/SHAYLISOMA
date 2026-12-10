import { useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import LayersRounded from '@mui/icons-material/LayersRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, glass, palette, tones } from '../../../theme/tokens';
import { SessionPill } from '../../courses/components/SessionPills';
import { offeringsApi } from '../../offerings/api';
import { SESSION_TYPES } from '../../offerings/components/offeringReadiness';
import { offeringDuplicationApi } from '../api';

const termName = (term) => `${labelFor(term.season)} ${term.academicYear}`;
const time = (value) => new Date(value).getTime();
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const meetsBefore = (source, target) => time(source.endDate) < time(target.startDate);

const statuses = {
  ready: { label: 'Ready to Copy', tone: 'green' },
  clashing: { label: 'Clashing Courses', tone: 'orange' },
  existing: { label: 'Already Existing', tone: 'gray' },
};
const rowStatus = (row) => (row.skipped ? 'existing' : row.conflicts.length ? 'clashing' : 'ready');
const majorFilters = [
  { name: 'major', label: 'Major', options: optionsFor(MAJORS), minWidth: 110 },
];

function defaultTerms(terms) {
  const target = terms.find((term) => term.isCurrent) ?? terms[0];
  const earlier = terms
    .filter((term) => target && meetsBefore(term, target))
    .sort((a, b) => time(b.startDate) - time(a.startDate));
  const source = earlier.find((term) => term.season === target?.season) ?? earlier[0];
  return { source: source?._id ?? '', target: target?._id ?? '' };
}

function TermSelect({ label, value, terms, onChange, disabled, disabledReason, count }) {
  return (
    <>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        displayEmpty
        variant="standard"
        disableUnderline
        SelectDisplayProps={{ 'aria-label': label }}
        renderValue={(id) => {
          const term = terms.find((item) => item._id === id);
          return term ? termName(term) : 'Choose a term';
        }}
        sx={{
          mt: 0.5,
          maxWidth: '100%',
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: { xs: 19, sm: 26 },
          letterSpacing: '-0.03em',
          color: 'inherit',
          '& .MuiSelect-select': { py: 0 },
          '& .MuiSelect-icon': { color: 'inherit' },
          '& .MuiSelect-select:focus': { bgcolor: 'transparent' },
        }}
      >
        {terms.map((term) => (
          <MenuItem key={term._id} value={term._id} disabled={Boolean(disabledReason(term))}>
            {termName(term)}
            {term.isCurrent ? ' · current' : ''}
            {disabledReason(term) ? ` — ${disabledReason(term)}` : ''}
          </MenuItem>
        ))}
      </Select>
      {value && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{count}</Typography>}
    </>
  );
}

const summaryVisuals = {
  source: { Icon: LayersRounded, color: palette.ember[700], tint: 'rgba(167,139,250,.16)' },
  green: { Icon: CheckCircleRounded, color: tones.green.fg, tint: tones.green.bg },
  orange: { Icon: WarningAmberRounded, color: tones.orange.fg, tint: tones.orange.bg },
  gray: { Icon: ContentCopyRounded, color: tones.gray.fg, tint: tones.gray.bg },
};

function DuplicationSummary({ items }) {
  return (
    <Box
      component="dl"
      aria-label="Duplication preview summary"
      sx={{
        ...glass.card,
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
        overflow: 'hidden',
        borderRadius: 3,
      }}
    >
      {items.map(({ key, label, count, tone }, index) => {
        const visual = summaryVisuals[tone];
        const Icon = visual.Icon;
        return (
          <Box
            key={key}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              minWidth: 0,
              p: { xs: 1.5, sm: 2 },
              borderLeft: { xs: index % 2 ? rowRule : 'none', sm: index ? rowRule : 'none' },
              borderTop: { xs: index > 1 ? rowRule : 'none', sm: 'none' },
            }}
          >
            <Box
              aria-hidden
              sx={{
                display: 'grid',
                placeItems: 'center',
                width: 34,
                height: 34,
                flex: '0 0 auto',
                borderRadius: 2,
                bgcolor: visual.tint,
                color: visual.color,
              }}
            >
              <Icon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="dt"
                sx={{ fontSize: 12, fontWeight: 600, color: 'text.secondary' }}
              >
                {label}
              </Typography>
              <Typography
                component="dd"
                sx={{
                  m: 0,
                  color: visual.color,
                  fontSize: 23,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {count}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

function Totals({ items, label }) {
  return (
    <Box
      component="dl"
      aria-label={label}
      sx={{
        m: 0,
        p: 2,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: `repeat(${items.length}, minmax(0, 1fr))`,
        },
        rowGap: 1.5,
        borderBottom: rowRule,
      }}
    >
      {items.map(({ label: name, count, tone }, index) => (
        <Box
          key={name}
          sx={{
            px: 1.5,
            borderLeft: { xs: index % 2 ? rowRule : 'none', sm: index ? rowRule : 'none' },
          }}
        >
          <Typography component="dt" sx={{ fontSize: 13, color: 'text.secondary' }}>
            {name}
          </Typography>
          <Typography
            component="dd"
            sx={{ m: 0, fontSize: 23, fontWeight: 600, color: tones[tone]?.fg ?? 'text.primary' }}
          >
            {count}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function groupConflicts(conflicts) {
  const groups = new Map();
  for (const conflict of conflicts) {
    const { type, offeringId, slot, meeting, instructor, clashesWith } = conflict;
    const key = JSON.stringify([
      offeringId,
      slot,
      meeting.day,
      meeting.startTime,
      meeting.endTime,
      meeting.room,
      clashesWith.offeringId,
      clashesWith.slot,
      clashesWith.meeting.startTime,
      clashesWith.meeting.endTime,
      clashesWith.meeting.room,
    ]);
    if (!groups.has(key)) groups.set(key, { ...conflict, key, reasons: new Set() });
    groups
      .get(key)
      .reasons.add(type === 'ROOM' ? `Room ${meeting.room}` : `Instructor ${instructor}`);
  }
  return [...groups.values()];
}

function ConflictDetails({ conflicts }) {
  return (
    <Box component="ul" sx={{ pl: 2.5, m: 0, display: 'grid', gap: 0.75 }}>
      {conflicts.map(({ key, course, slot, meeting, clashesWith, reasons }) => {
        const start =
          meeting.startTime > clashesWith.meeting.startTime
            ? meeting.startTime
            : clashesWith.meeting.startTime;
        const end =
          meeting.endTime < clashesWith.meeting.endTime
            ? meeting.endTime
            : clashesWith.meeting.endTime;
        return (
          <Typography component="li" variant="body2" key={key}>
            <Box component="strong" sx={{ color: tones.orange.fg }}>
              {[...reasons].join(' + ')}
            </Box>
            {' · '}
            {course} {slot} overlaps with {clashesWith.course} {clashesWith.slot}
            {' · '}
            {labelFor(meeting.day)} {start}–{end}
          </Typography>
        );
      })}
    </Box>
  );
}

function GroupCountBadge({ groups, type, label }) {
  const count = groups.filter((group) => group === type).length;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
      <SessionPill type={type} title={`${count} ${label.toLowerCase()} groups`}>
        {count}
      </SessionPill>
    </Box>
  );
}

// Conflict details retain the compact combined display; the preview table uses separate columns.
function GroupCounts({ groups }) {
  return (
    <Stack direction="row" spacing={0.5}>
      {SESSION_TYPES.map(([type, label]) => {
        const count = groups.filter((group) => group === type).length;
        return (
          <SessionPill key={type} type={type} title={`${count} ${label.toLowerCase()} groups`}>
            {count}
          </SessionPill>
        );
      })}
    </Stack>
  );
}

const groupColumns = SESSION_TYPES.map(([type, label]) => ({
  field: type.toLowerCase(),
  headerName: label + 's',
  width: 80,
  minWidth: 72,
  align: 'center',
  numeric: true,
  render: ({ groups }) => <GroupCountBadge groups={groups} type={type} label={label} />,
}));

const columns = [
  {
    field: 'course',
    headerName: 'Course',
    wrap: true,
    minWidth: 230,
    render: ({ course }) => <NameCode name={course.name} code={course.code} />,
  },
  ...groupColumns,
  {
    field: 'instructors',
    headerName: 'Instructors',
    wrap: true,
    minWidth: 170,
    render: ({ instructors }) => instructors?.join(', ') || '—',
  },
  {
    field: 'status',
    headerName: 'Duplication status',
    minWidth: 180,
    render: (row) => {
      const status = rowStatus(row);
      const tone = tones[statuses[status].tone];
      return (
        <Box
          component="span"
          sx={{
            px: 1.25,
            py: 0.25,
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            bgcolor: tone.bg,
            color: tone.fg,
            whiteSpace: 'nowrap',
          }}
        >
          {status === 'existing'
            ? 'Already existing — skipped'
            : status === 'clashing'
              ? 'Clashing course'
              : 'Ready to copy'}
        </Box>
      );
    },
  },
];

// Keep the shared pill controls while adding arrow navigation for this tab list.
function handleTabKeys(event) {
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
  const index = tabs.indexOf(event.target);
  const offsets = { ArrowLeft: -1, ArrowRight: 1 };
  if (index < 0 || !Object.hasOwn(offsets, event.key)) return;
  event.preventDefault();
  const next = tabs[(index + offsets[event.key] + tabs.length) % tabs.length];
  next.focus();
  next.click();
}

// REQ-24
export default function OfferingDuplicationPage({ embedded = false, open = true, onClose }) {
  const [chosen, setChosen] = useState({ source: null, target: null });
  const [result, setResult] = useState(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [filters, setFilters] = useState({ search: '', major: '' });
  const [view, setView] = useState('all');
  const [version, setVersion] = useState(0);
  const resultConflicts = groupConflicts(result?.conflicts ?? []);
  const {
    data: terms,
    loading,
    error,
    reload,
  } = useFetch(() => offeringDuplicationApi.terms(), []);
  const toast = useToast();

  const termList = terms ?? [];
  const defaults = defaultTerms(termList);
  const sourceTermId = chosen.source ?? defaults.source;
  const targetTermId = chosen.target ?? defaults.target;
  const sourceTerm = termList.find((term) => term._id === sourceTermId);
  const targetTerm = termList.find((term) => term._id === targetTermId);
  const hasValidPair = Boolean(sourceTerm && targetTerm && meetsBefore(sourceTerm, targetTerm));
  const {
    data,
    loading: previewLoading,
    error: previewError,
    reload: reloadPreview,
  } = useFetch(async () => {
    if (hasValidPair) {
      const response = await offeringDuplicationApi.preview({ sourceTermId, targetTermId });
      return { data: { ...response.data, version } };
    }
    const term = sourceTerm?._id ?? targetTerm?._id;
    const response = term ? await offeringsApi.list({ term, limit: 1 }) : null;
    const count = response?.meta?.total ?? 0;
    return {
      data: {
        sourceTermId,
        targetTermId,
        sourceCount: sourceTerm ? count : 0,
        targetCount: targetTerm ? count : 0,
        version,
      },
    };
  }, [sourceTermId, targetTermId, hasValidPair, version]);
  const current =
    data?.sourceTermId === sourceTermId &&
    data?.targetTermId === targetTermId &&
    data?.version === version &&
    !previewLoading &&
    !previewError
      ? data
      : null;
  const rows = current?.rows ?? [];
  const counts = { ready: 0, clashing: 0, existing: 0 };
  for (const row of rows) counts[rowStatus(row)]++;
  const copyCount = counts.ready + counts.clashing;
  const statusItems = Object.entries(statuses).map(([value, status]) => ({
    value,
    ...status,
    count: counts[value],
  }));
  const tabs = [{ value: 'all', label: 'All', count: rows.length }, ...statusItems];
  const search = filters.search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (view === 'all' || rowStatus(row) === view) &&
      (!search || `${row.course.code} ${row.course.name}`.toLowerCase().includes(search)) &&
      (!filters.major || row.eligibleGroups.some(({ major }) => major === filters.major)),
  );
  const visibleClashes = visible.filter((row) => row.conflicts.length > 0);
  const isLoadingCounts = previewLoading || (!current && !previewError);
  const describeCount = (count) =>
    previewError
      ? 'Offering count unavailable'
      : isLoadingCounts
        ? 'Loading offerings…'
        : plural(count, 'offering');

  function pick(field, id) {
    setChosen((previous) => ({ ...previous, [field]: id }));
    setView('all');
    setResult(null);
  }

  async function submit() {
    if (!hasValidPair || !copyCount || isDuplicating) return;
    setIsDuplicating(true);
    try {
      const response = await offeringDuplicationApi.duplicate({ sourceTermId, targetTermId });
      setResult(response.data);
      toast.success(response.message);
      setView('all');
      setVersion((previous) => previous + 1);
    } catch (requestError) {
      toast.error(requestError);
      reloadPreview();
    } finally {
      setIsDuplicating(false);
    }
  }

  const content = loading ? (
    <LoadingState variant="details" rows={3} />
  ) : error ? (
    <ErrorState error={error} onRetry={reload} />
  ) : !termList.length ? (
    <EmptyState
      title="No academic terms yet"
      description="Create academic terms before duplicating course offerings."
    />
  ) : (
    <Stack spacing={2}>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'center',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'minmax(0, 1fr) auto minmax(0, 1fr)',
          },
        }}
      >
        <Panel
          sx={{
            borderColor: 'rgba(167,139,250,.42)',
          }}
        >
          <TermSelect
            label="Source term"
            value={sourceTermId}
            terms={termList}
            onChange={(id) => pick('source', id)}
            disabled={isDuplicating}
            disabledReason={(term) =>
              targetTerm && !meetsBefore(term, targetTerm) && 'Must be before the target term'
            }
            count={describeCount(current?.rows?.length ?? current?.sourceCount)}
          />
        </Panel>
        <Box
          aria-hidden
          sx={{
            display: { xs: 'none', sm: 'grid' },
            placeItems: 'center',
            width: 32,
            height: 32,
            borderRadius: '50%',
            bgcolor: 'rgba(243,238,255,.72)',
            color: palette.ember[700],
            border: '1px solid rgba(167,139,250,.35)',
          }}
        >
          <ArrowForwardRounded />
        </Box>
        <Panel
          sx={{
            borderColor: 'rgba(48,209,88,.32)',
          }}
        >
          <TermSelect
            label="Target term"
            value={targetTermId}
            terms={termList}
            onChange={(id) => pick('target', id)}
            disabled={isDuplicating}
            disabledReason={(term) =>
              sourceTerm && !meetsBefore(sourceTerm, term) && 'Must be after the source term'
            }
            count={describeCount(current?.targetCount)}
          />
        </Panel>
      </Box>

      <Alert severity="info" sx={{ alignItems: 'flex-start' }}>
        <Typography variant="body2">
          Copies course details and groups into unpublished drafts. Assessment dates shift to the
          target term and are marked tentative. Dates outside the target term are omitted.
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          <b>Will not copy:</b> enrolled students, assigned-student counts, remaining-capacity
          values, schedule assignments, swap or change requests, publication state, or activity
          history. New groups begin with no assigned students, so remaining capacity is calculated
          from their copied maximum capacity.
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          This preview does not change any data. Copied offerings remain unpublished drafts and must
          be reviewed and published before scheduling can use them.
        </Typography>
      </Alert>

      {result && (
        <Panel flush>
          <PanelBar
            end={
              <Button
                component={Link}
                to={`/course-offerings?term=${targetTermId}`}
                onClick={onClose}
              >
                Review copied offerings
              </Button>
            }
          >
            <Typography component="h2" variant="h6">
              Duplication result
            </Typography>
          </PanelBar>
          <Totals
            label="Duplication result"
            items={[
              { label: 'Offerings created', count: result.summary.copied },
              {
                label: 'Created with warnings',
                count: result.copiedWithConflicts,
                tone: 'orange',
              },
              {
                label: 'Existing offerings skipped',
                count: result.summary.skipped,
                tone: 'gray',
              },
            ]}
          />
          <Box sx={{ p: 2 }}>
            <Typography role="status" variant="body2">
              {result.summary.copied
                ? 'Copied offerings are unpublished drafts. Review and publish them before scheduling can use them.'
                : 'No new offerings were created. Existing target offerings were left unchanged.'}
            </Typography>
            {Boolean(result.dropped?.length) && (
              <Box component="details" open sx={{ mt: 1 }}>
                <Typography
                  component="summary"
                  variant="body2"
                  sx={{ cursor: 'pointer', fontWeight: 600 }}
                >
                  Review omitted assessments in {plural(result.dropped.length, 'offering')}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  Add replacement dates for required assessments before publishing these drafts.
                </Typography>
                <Box component="ul" sx={{ pl: 3, maxHeight: 192, overflowY: 'auto' }}>
                  {result.dropped.map(({ course, reason }) => (
                    <Typography key={course} component="li" variant="body2">
                      {course} · {reason}
                    </Typography>
                  ))}
                </Box>
              </Box>
            )}
            {resultConflicts.length > 0 && (
              <Box component="details" sx={{ mt: 1 }}>
                <Typography
                  component="summary"
                  variant="body2"
                  sx={{ cursor: 'pointer', fontWeight: 600 }}
                >
                  Review {plural(resultConflicts.length, 'conflict warning')}
                </Typography>
                <ConflictDetails conflicts={resultConflicts} />
              </Box>
            )}
          </Box>
        </Panel>
      )}

      {previewError ? (
        <ErrorState error={previewError} onRetry={reloadPreview} />
      ) : !hasValidPair ? (
        <EmptyState title="Choose an earlier source term and a later target term" />
      ) : isLoadingCounts ? (
        <LoadingState variant="details" rows={3} />
      ) : (
        <Panel flush>
          <PanelBar
            end={
              <Button
                variant="contained"
                loading={isDuplicating}
                disabled={!copyCount}
                onClick={submit}
              >
                {copyCount ? `Copy ${plural(copyCount, 'offering')}` : 'Copy 0 offerings'}
              </Button>
            }
          >
            <Box>
              <Typography component="h2" variant="h6">
                Review offerings to copy
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                New offerings are copied as unpublished drafts. Clash warnings are shown for review
                but do not prevent copying.
              </Typography>
            </Box>
          </PanelBar>
          <DuplicationSummary
            items={[
              {
                key: 'source',
                label: 'Total Source Offerings',
                count: rows.length,
                tone: 'source',
              },
              ...statusItems.map(({ value, label, count, tone }) => ({
                key: value,
                label,
                count,
                tone,
              })),
            ]}
          />
          <Box onKeyDown={handleTabKeys} sx={{ px: 2, pt: 1.5 }}>
            <PillTabs label="Duplication status" value={view} onChange={setView} items={tabs} />
          </Box>
          <Box role="tabpanel" aria-label={tabs.find((tab) => tab.value === view)?.label}>
            <FilterBar
              values={filters}
              onChange={setFilters}
              searchPlaceholder="Search courses"
              filters={majorFilters}
              sx={{ px: 2, py: 1.5 }}
            />
            {visible.length > 0 && (
              <Typography variant="body2" sx={{ px: 2, pb: 1, color: 'text.secondary' }}>
                Group counts in order: Lecture, Tutorial, Lab
              </Typography>
            )}
            {visibleClashes.length > 0 && (
              <Box component="details" sx={{ px: 2, pb: 1.5 }}>
                <Typography
                  component="summary"
                  variant="body2"
                  sx={{ cursor: 'pointer', fontWeight: 600 }}
                >
                  Review clash details ({visibleClashes.length})
                </Typography>
                <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
                  {visibleClashes.map((row) => (
                    <Box component="li" key={row._id} sx={{ borderTop: rowRule, p: 2 }}>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                        <NameCode name={row.course.name} code={row.course.code} />
                        <GroupCounts groups={row.groups} />
                      </Box>
                      {row.instructors.length > 0 && (
                        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                          Instructors: {row.instructors.join(', ')}
                        </Typography>
                      )}
                      <Box sx={{ mt: 0.75 }}>
                        <ConflictDetails conflicts={groupConflicts(row.conflicts)} />
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}
            <DenseTable
              key={`${sourceTermId}|${targetTermId}|${search}|${filters.major}|${view}`}
              columns={columns}
              rows={visible}
              emptyTitle={
                view === 'all' && !rows.length
                  ? 'No offerings in this source term'
                  : 'No offerings match this view'
              }
            />
          </Box>
        </Panel>
      )}
    </Stack>
  );

  if (embedded)
    return (
      <Dialog open={open} onClose={isDuplicating ? undefined : onClose} fullWidth maxWidth="lg">
        <DialogTitle
          sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          Duplicate offerings
          <IconButton
            aria-label="Close duplicate offerings"
            onClick={onClose}
            disabled={isDuplicating}
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>{content}</DialogContent>
      </Dialog>
    );

  return (
    <PageLayout
      title="Copy offerings to another term"
      subtitle="Copy a previous term’s offerings into a target term as unpublished drafts."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Duplicate offerings' }]}
    >
      {content}
    </PageLayout>
  );
}
