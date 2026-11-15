import { useMemo, useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import {
  BarSlot,
  InkNumber,
  InkPanel,
  InkRow,
  Panel,
  PanelTitle,
  PillTabs,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { palette } from '../../../theme/tokens';
import { minutesFromTime, weeklyMeetings } from '../../schedules/scheduleCalendar';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import TemplateForm from '../components/TemplateForm';
import { templatesApi } from '../api';

// Enough to hold a whole term's groups on one list page (the API's maximum)
const LIST_LIMIT = 100;

// REQ-30: the tightest slot limits how many more students the group can take.
const seatsLabel = ({ remainingSeats }) =>
  remainingSeats === null || remainingSeats === undefined
    ? 'No slots yet'
    : remainingSeats > 0
      ? `${remainingSeats} free seats`
      : 'Full';

// Each schedule template is one tutorial; tutorials of the same group sit together (GUC structure)
function groupTemplates(templates) {
  const groups = new Map();
  for (const template of templates ?? []) {
    const key = [template.term?._id, template.major, template.semester, template.groupNumber].join(
      ':',
    );
    const group = groups.get(key) ?? {
      key,
      term: template.term,
      major: template.major,
      semester: template.semester,
      groupNumber: template.groupNumber,
      tutorials: [],
    };
    group.tutorials.push(template);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    group.tutorials.sort((a, b) => (a.tutorialNumber ?? 1) - (b.tutorialNumber ?? 1));
  }
  return [...groups.values()];
}

function publishedChip(group) {
  const published = group.tutorials.filter((t) => t.isPublished).length;
  if (published === group.tutorials.length) return <StatusChip status="PUBLISHED" size="small" />;
  if (!published) return <StatusChip status="DRAFT" size="small" label="Unpublished" />;
  return (
    <StatusChip
      status="PENDING"
      size="small"
      label={`${published} of ${group.tutorials.length} published`}
    />
  );
}

// Two meetings on the same day whose times overlap
function countClashes(meetings) {
  let clashes = 0;
  meetings.forEach((a, i) => {
    meetings.slice(i + 1).forEach((b) => {
      if (
        a.day === b.day &&
        minutesFromTime(a.startTime) < minutesFromTime(b.endTime) &&
        minutesFromTime(b.startTime) < minutesFromTime(a.endTime)
      )
        clashes += 1;
    });
  });
  return clashes;
}

// REQ-28, REQ-29
export default function ScheduleTemplatesPage() {
  const [filters, setFilters] = useState({ term: '', semester: '' });
  const [major, setMajor] = useState('');
  const [page, setPage] = useState(1);
  const [selectedKey, setSelectedKey] = useState(null);
  const [selectedTutorial, setSelectedTutorial] = useState(null);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(null);
  const toast = useToast();
  const options = useFetch(() => templatesApi.options(), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => templatesApi.list({ ...filters, major, page, limit: LIST_LIMIT }),
    [filters, major, page],
  );
  const groups = useMemo(() => groupTemplates(data), [data]);
  const group = groups.find((g) => g.key === selectedKey) ?? groups[0] ?? null;
  const tutorial =
    group?.tutorials.find((t) => t._id === selectedTutorial) ?? group?.tutorials[0] ?? null;
  const details = useFetch(
    () => (tutorial ? templatesApi.get(tutorial._id) : Promise.resolve({ data: null })),
    [tutorial?._id, data],
  );

  async function edit(template) {
    setBusy(template._id);
    try {
      setEditing((await templatesApi.get(template._id)).data);
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(null);
    }
  }
  async function publish() {
    setBusy(confirm._id);
    try {
      const result = confirm.isPublished
        ? await templatesApi.unpublish(confirm._id)
        : await templatesApi.publish(confirm._id);
      toast.success(result.message);
      setConfirm(null);
      reload();
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(null);
    }
  }

  const changeFilters = (next) => {
    setFilters(next);
    setPage(1);
  };

  const shownTotal = meta?.total ?? 0;
  const publishedCount = (data ?? []).filter((t) => t.isPublished).length;

  return (
    <PageLayout
      title="Schedule groups"
      subtitle="Standard schedules for Normal Students, grouped by term, major and semester."
      showSearch={false}
      actions={
        <>
          <BarSlot>
            <FilterBar
              showSearch={false}
              values={filters}
              onChange={changeFilters}
              filters={[
                {
                  name: 'term',
                  label: 'Academic term',
                  options: (options.data?.terms ?? []).map((t) => ({
                    value: t._id,
                    label: t.name,
                  })),
                },
                {
                  name: 'semester',
                  label: 'Semester',
                  minWidth: 130,
                  options: Array.from({ length: 10 }, (_, i) => ({
                    value: i + 1,
                    label: `Semester ${i + 1}`,
                  })),
                },
              ]}
            />
          </BarSlot>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            disabled={options.loading || Boolean(options.error)}
            onClick={() => setCreating(true)}
          >
            Create template
          </Button>
        </>
      }
    >
      {options.error && <ErrorState error={options.error} onRetry={options.reload} />}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: {
            xs: '1fr',
            md: '320px minmax(0, 1fr)',
            lg: '320px minmax(0, 1fr) 260px',
          },
        }}
      >
        {/* The groups, one row each; the selected one is outlined in ink */}
        <Panel
          aria-label="Schedule groups"
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, pb: 1.5 }}
        >
          <PillTabs
            label="Major"
            value={major}
            onChange={(next) => {
              setMajor(next);
              setPage(1);
            }}
            items={[{ value: '', label: 'All' }, ...optionsFor(MAJORS)]}
            sx={{ mb: 1 }}
          />
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', mx: -1, px: 1 }}>
            {error ? (
              <ErrorState error={error} onRetry={reload} />
            ) : loading && !data ? (
              [0, 1, 2, 3].map((row) => <Skeleton key={row} height={64} />)
            ) : !groups.length ? (
              <EmptyState
                title="No schedule templates yet"
                description="Create a template, then publish it before assigning students."
                sx={{ py: 3 }}
              />
            ) : (
              groups.map((g, index) => {
                const selected = g.key === group?.key;
                const free = g.tutorials.reduce((sum, t) => sum + (t.remainingSeats ?? 0), 0);
                const showSemester =
                  index === 0 ||
                  groups[index - 1].semester !== g.semester ||
                  groups[index - 1].major !== g.major;
                return (
                  <Box key={g.key}>
                    {showSemester && (
                      <Typography
                        sx={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: 'text.secondary',
                          mt: index ? 1.5 : 0.5,
                          mb: 0.5,
                        }}
                      >
                        {labelFor(g.major)} · semester {g.semester}
                      </Typography>
                    )}
                    <ButtonBase
                      onClick={() => {
                        setSelectedKey(g.key);
                        setSelectedTutorial(null);
                      }}
                      aria-pressed={selected}
                      sx={{
                        width: '100%',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        px: 1.5,
                        py: 1.25,
                        borderRadius: '14px',
                        fontFamily: 'inherit',
                        borderTop: selected ? 0 : rowRule,
                        ...(selected
                          ? {
                              bgcolor: '#FFFFFF',
                              boxShadow: `inset 0 0 0 1.5px ${palette.ink[900]}`,
                            }
                          : { '&:hover': { bgcolor: 'rgba(255,255,255,.55)' } }),
                      }}
                    >
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        {/* the heading above already says the major and semester */}
                        <Typography noWrap sx={{ fontSize: 15, fontWeight: 600 }}>
                          Group {g.groupNumber}
                        </Typography>
                        <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>
                          {g.tutorials.length} {g.tutorials.length === 1 ? 'tutorial' : 'tutorials'}{' '}
                          · {free} free seats
                          {!filters.term && g.term?.name ? ` · ${g.term.name}` : ''}
                        </Typography>
                      </Box>
                      {publishedChip(g)}
                    </ButtonBase>
                  </Box>
                );
              })
            )}
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              pt: 1.25,
              mt: 1,
              borderTop: rowRule,
              fontSize: 14,
              color: 'text.secondary',
            }}
          >
            <span>
              {groups.length} {groups.length === 1 ? 'group' : 'groups'} · {publishedCount} of{' '}
              {data?.length ?? 0} tutorials published
            </span>
            {shownTotal > LIST_LIMIT && (
              <Pagination
                size="small"
                count={Math.ceil(shownTotal / LIST_LIMIT)}
                page={page}
                onChange={(_event, next) => setPage(next)}
              />
            )}
          </Box>
        </Panel>

        {/* The selected tutorial's week */}
        <Panel
          aria-label="Selected group's week"
          sx={{
            alignSelf: 'start',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            minWidth: 0,
          }}
        >
          {!group ? (
            <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>
              Pick a group on the left to see its week.
            </Typography>
          ) : (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                <Typography sx={{ flex: '1 1 auto', fontWeight: 600, fontSize: 16 }} noWrap>
                  {labelFor(group.major)} {group.semester} · group {group.groupNumber}
                </Typography>
                <PillTabs
                  label="Tutorials"
                  value={tutorial?._id}
                  onChange={setSelectedTutorial}
                  items={group.tutorials.map((t) => ({
                    value: t._id,
                    label: `Tutorial ${t.tutorialNumber ?? 1}`,
                  }))}
                />
                {tutorial && (
                  <>
                    <Button
                      variant="outlined"
                      size="small"
                      loading={busy === tutorial._id && !confirm}
                      disabled={Boolean(busy)}
                      onClick={() => edit(tutorial)}
                    >
                      Edit sessions
                    </Button>
                  </>
                )}
              </Box>
              {details.error ? (
                <ErrorState error={details.error} onRetry={details.reload} />
              ) : details.loading && !details.data ? (
                <Skeleton variant="rounded" height={420} sx={{ borderRadius: '16px' }} />
              ) : (
                <WeeklySchedule
                  framed={false}
                  items={itemsFrom(details.data)}
                  laneHeight={80}
                  minWidth={0}
                />
              )}
            </>
          )}
        </Panel>

        {/* Seats and checks */}
        <Box
          sx={{
            gridColumn: { md: '1 / -1', lg: 'auto' },
            display: 'grid',
            gap: 2,
            alignContent: 'start',
            gridTemplateColumns: { md: '1fr 1fr', lg: '1fr' },
          }}
        >
          <SeatsCard group={group} />
          <ChecksCard
            tutorial={tutorial}
            details={details.data}
            action={
              tutorial && (
                <Button
                  fullWidth
                  size="small"
                  variant={tutorial.isPublished ? 'outlined' : 'contained'}
                  disabled={Boolean(busy)}
                  onClick={() => setConfirm(tutorial)}
                  sx={{ mt: 1.5 }}
                >
                  {tutorial.isPublished ? 'Unpublish tutorial' : 'Publish tutorial'}
                </Button>
              )
            }
          />
        </Box>
      </Box>

      {(creating || editing) && (
        <TemplateForm
          key={editing?._id ?? 'new'}
          template={editing}
          terms={options.data?.terms ?? []}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.isPublished ? 'Unpublish this template?' : 'Publish this template?'}
        message={
          confirm?.isPublished
            ? 'New assignments will be blocked. Existing processed student schedules are preserved.'
            : 'The system will check that every selected course has its required meetings and that there are no clashes.'
        }
        confirmLabel={confirm?.isPublished ? 'Unpublish' : 'Publish'}
        loading={Boolean(busy)}
        onConfirm={publish}
        onClose={() => setConfirm(null)}
      />
    </PageLayout>
  );
}

// The template's slots as timetable items: one item per course with its lecture/tutorial/lab groups
function itemsFrom(template) {
  const byCourse = new Map();
  for (const slot of template?.slots ?? []) {
    const key = slot.course?._id ?? String(slot.course);
    const item = byCourse.get(key) ?? { course: slot.course, slots: [] };
    item.slots.push(slot);
    byCourse.set(key, item);
  }
  return [...byCourse.values()];
}

// REQ-30: free seats per tutorial (the tightest slot decides)
function SeatsCard({ group }) {
  if (!group) return null;
  const known = group.tutorials.filter((t) => typeof t.remainingSeats === 'number');
  const free = known.reduce((sum, t) => sum + t.remainingSeats, 0);
  return (
    <InkPanel>
      <InkNumber
        label={`Free seats in group ${group.groupNumber}`}
        value={known.length ? free : '—'}
      />
      <Box sx={{ mt: 1.5 }}>
        {group.tutorials.map((t) => (
          <InkRow
            key={t._id}
            label={`Tutorial ${t.tutorialNumber ?? 1}`}
            value={seatsLabel(t)}
            tone={t.remainingSeats === 0 ? 'red' : t.remainingSeats ? 'green' : undefined}
          />
        ))}
      </Box>
      <Typography sx={{ mt: 1.25, fontSize: 12.5, color: 'rgba(255,255,255,.6)' }}>
        {group.term?.name ?? ''}
      </Typography>
    </InkPanel>
  );
}

// What to check before changing or publishing the selected tutorial
function ChecksCard({ tutorial, details, action }) {
  if (!tutorial) return null;
  const slots = details?.slots ?? [];
  const meetings = weeklyMeetings(itemsFrom(details));
  const clashes = countClashes(meetings);
  const unpublished = slots.filter((slot) => slot.offering && !slot.offering.isPublished).length;
  const tightest = slots.reduce(
    (low, slot) =>
      !low || (slot.remainingCapacity ?? Infinity) < (low.remainingCapacity ?? Infinity)
        ? slot
        : low,
    null,
  );
  const courses = new Set(slots.map((slot) => slot.course?._id ?? String(slot.course))).size;
  const row = (label, value) => (
    <Box
      key={label}
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 1.5,
        py: 1,
        borderTop: rowRule,
        fontSize: 14,
      }}
    >
      <span>{label}</span>
      {value}
    </Box>
  );
  return (
    <Panel>
      <PanelTitle color="gold">Before you change it</PanelTitle>
      {!details ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Loading the checks…</Typography>
      ) : (
        <>
          {row(
            'Status',
            <StatusChip
              status={tutorial.isPublished ? 'PUBLISHED' : 'DRAFT'}
              label={tutorial.isPublished ? undefined : 'Unpublished'}
              size="small"
            />,
          )}
          {row(
            'Courses · sessions',
            <b>
              {courses} · {meetings.length}
            </b>,
          )}
          {row(
            'Clashes',
            <StatusChip
              status={clashes ? 'REJECTED' : 'ACTIVE'}
              label={clashes ? String(clashes) : 'None'}
              size="small"
            />,
          )}
          {row(
            'All offerings published',
            <StatusChip
              status={unpublished ? 'REJECTED' : 'ACTIVE'}
              label={unpublished ? `${unpublished} not` : 'Yes'}
              size="small"
            />,
          )}
          {tightest &&
            row(
              'Tightest slot',
              <b>
                {tightest.course?.code} {labelFor(tightest.type)} · {tightest.assignedCount ?? 0}/
                {tightest.capacity ?? 0}
              </b>,
            )}
        </>
      )}
      {action}
    </Panel>
  );
}
