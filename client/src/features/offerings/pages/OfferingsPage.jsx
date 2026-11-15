import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import {
  BarSlot,
  InkPanel,
  InkRow,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
  Progress,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { MAJORS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { pillFieldSx } from '../../../theme/fieldProps';
import { displayFamily, monoFamily, palette, tones } from '../../../theme/tokens';
import { offeringsApi } from '../api';
import { academicTermsApi } from '../../academicTerms/api';
import { coursesApi } from '../../courses/api';
import { SessionPill } from '../../courses/components/SessionPills';
import OfferingForm from '../components/OfferingForm';
import {
  SESSION_TYPES,
  missingTypes,
  needsText,
  readinessOf,
  seatsOf,
  useOfferingSlots,
} from '../components/offeringReadiness';

const semesterOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `Semester ${i + 1}`,
}));
const TYPE_PLURAL = { LECTURE: 'lectures', TUTORIAL: 'tutorials', LAB: 'labs' };

// REQ-22
// REQ-23
// REQ-27
// The term's offerings with their groups and seats; the black card counts what is published and
// what still blocks publishing; the groups close to full are listed under it.
export default function OfferingsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [filters, setFilters] = useState({
    search: '',
    term: null,
    status: '',
    major: '',
    semester: '',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState('');
  const [version, setVersion] = useState(0);

  // useFetch unwraps the API response: it returns { data: result.data, meta: result.meta }
  const { data: terms } = useFetch(() => academicTermsApi.list(), []);
  const { data: courses } = useFetch(() => coursesApi.listAll(), []);
  const currentTerm = (terms ?? []).find((term) => term.isCurrent);
  // The current term until another (or "All terms") is chosen
  const termId = filters.term ?? currentTerm?._id ?? '';
  const termsReady = Boolean(terms);

  const { data, loading, error, reload } = useFetch(
    () =>
      termsReady ? offeringsApi.listAll({ term: termId, search: filters.search }) : { data: [] },
    [termsReady, termId, filters.search],
  );
  const ids = useMemo(() => (data ?? []).map((offering) => offering._id), [data]);
  const { slotsById, loading: slotsLoading } = useOfferingSlots(ids, version);

  const refresh = () => {
    reload();
    setVersion((v) => v + 1);
  };

  const rows = useMemo(() => {
    const coursesById = Object.fromEntries((courses ?? []).map((c) => [c._id, c]));
    const termNames = Object.fromEntries((terms ?? []).map((t) => [t._id, t.name]));
    return (data ?? []).map((offering) => {
      const course = coursesById[offering.course];
      const slots = slotsById[offering._id];
      return {
        ...offering,
        courseInfo: course,
        courseCode: course?.code || '',
        courseName: course?.name || '',
        termName: termNames[offering.term] || '',
        slots,
        readiness: readinessOf(offering, course, slots),
      };
    });
  }, [data, courses, terms, slotsById]);

  const byGroup = rows.filter(
    (offering) =>
      (!filters.major || offering.eligibleGroups?.some((g) => g.major === filters.major)) &&
      (!filters.semester ||
        offering.eligibleGroups?.some((g) => String(g.semester) === filters.semester)),
  );
  const statusMatch = (offering, status) =>
    !status ||
    (status === 'PUBLISHED' && offering.isPublished) ||
    (status === 'UNPUBLISHED' && !offering.isPublished) ||
    (status === 'MISSING' && offering.readiness === 'MISSING');
  const visible = byGroup.filter((offering) => statusMatch(offering, filters.status));

  const published = rows.filter((offering) => offering.isPublished).length;
  const ready = rows.filter((offering) => offering.readiness === 'READY');
  const missing = rows.filter((offering) => offering.readiness === 'MISSING').length;

  // Groups with few seats left, fullest first
  const nearlyFull = rows
    .flatMap((offering) =>
      SESSION_TYPES.map(([type]) => {
        const ofType = (offering.slots ?? []).filter((slot) => slot.type === type);
        const capacity = ofType.reduce((sum, slot) => sum + (slot.capacity ?? 0), 0);
        const left = ofType.reduce(
          (sum, slot) => sum + Math.max(0, (slot.capacity ?? 0) - (slot.assignedCount ?? 0)),
          0,
        );
        return { offering, type, capacity, left };
      }),
    )
    .filter(({ capacity, left }) => capacity > 0 && left <= Math.max(10, capacity * 0.1))
    .sort((a, b) => a.left - b.left)
    .slice(0, 5);

  async function publish(list) {
    setPublishing(list.length > 1 ? 'all' : list[0]._id);
    let done = 0;
    for (const offering of list) {
      try {
        await offeringsApi.update(offering._id, { isPublished: true });
        done += 1;
      } catch (e) {
        toast.error(e);
      }
    }
    if (done) toast.success(done === 1 ? 'Offering published' : `${done} offerings published`);
    setPublishing('');
    refresh();
  }

  const handleCreate = async (payload) => {
    setSaving(true);
    try {
      await offeringsApi.create(payload);
      toast.success('Offering created');
      refresh();
    } catch (e) {
      toast.error(e);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      field: 'course',
      headerName: 'Course',
      wrap: true, // long course names wrap instead of widening the table
      minWidth: 180,
      // The course name leads; its code sits under it, smaller (as in the timetable blocks)
      render: (offering) => (
        <NameCode
          name={offering.courseName || offering.courseCode || '—'}
          code={[offering.courseName ? offering.courseCode : '', termId ? '' : offering.termName]
            .filter(Boolean)
            .join(' · ')}
        />
      ),
    },
    {
      field: 'instructors',
      headerName: 'Instructor',
      wrap: true,
      render: (offering) => offering.instructors?.join(', ') || '—',
    },
    {
      field: 'eligibleGroups',
      headerName: 'For',
      wrap: true,
      render: (offering) =>
        offering.eligibleGroups?.map((g) => `${g.major} ${g.semester}`).join(', ') || '—',
    },
    {
      field: 'groups',
      headerName: 'Groups',
      render: (offering) => {
        if (!offering.slots) return <Muted>{offering.slots === null ? '—' : '…'}</Muted>;
        const absent = missingTypes(offering.courseInfo, offering.slots);
        return (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, maxWidth: 110 }}>
            {SESSION_TYPES.map(([type, label]) => {
              const count = offering.slots.filter((slot) => slot.type === type).length;
              if (count)
                return (
                  <SessionPill key={type} type={type} title={`${label} groups`}>
                    {count}
                  </SessionPill>
                );
              if (absent.includes(type))
                return (
                  <Box
                    key={type}
                    component="span"
                    sx={{
                      borderRadius: '7px',
                      px: 0.75,
                      fontSize: 12,
                      lineHeight: '20px',
                      color: 'text.secondary',
                      border: '1px solid rgba(17,17,17,.3)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label.slice(0, 3)} 0
                  </Box>
                );
              return null;
            })}
          </Box>
        );
      },
    },
    {
      field: 'seats',
      headerName: 'Seats taken',
      render: (offering) => {
        const { capacity, taken } = seatsOf(offering.slots ?? []);
        if (!capacity) return <Muted>—</Muted>;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Progress value={taken / capacity} sx={{ width: 64, flexShrink: 0 }} />
            <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
              {taken} / {capacity}
            </Box>
          </Box>
        );
      },
    },
    {
      field: 'isPublished',
      headerName: 'Status',
      // The same chip as the offering's details page
      render: (offering) =>
        offering.readiness === 'MISSING' ? (
          <StatusChip
            size="small"
            status="PENDING"
            label={needsText(missingTypes(offering.courseInfo, offering.slots))}
          />
        ) : (
          <StatusChip
            size="small"
            status={offering.isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}
            label={offering.isPublished ? 'Published' : 'Unpublished'}
          />
        ),
    },
    {
      field: 'actions',
      headerName: '',
      align: 'right',
      render: (offering) => {
        const stop = (event) => event.stopPropagation();
        if (offering.readiness === 'MISSING')
          return (
            <Button
              size="small"
              variant="contained"
              onClick={(event) => {
                stop(event);
                navigate(`/course-offerings/${offering._id}`);
              }}
              onKeyDown={stop}
            >
              Add group
            </Button>
          );
        if (offering.readiness === 'READY')
          return (
            <Button
              size="small"
              variant="contained"
              sx={{
                bgcolor: palette.ember[500],
                color: palette.ink[900],
                '&:hover': { bgcolor: palette.ember[300] },
              }}
              loading={publishing === offering._id}
              disabled={Boolean(publishing)}
              onClick={(event) => {
                stop(event);
                publish([offering]);
              }}
              onKeyDown={stop}
            >
              Publish
            </Button>
          );
        return (
          <Button
            size="small"
            variant="outlined"
            onClick={(event) => {
              stop(event);
              navigate(`/course-offerings/${offering._id}`);
            }}
            onKeyDown={stop}
          >
            Open
          </Button>
        );
      },
    },
  ];

  const termLabel = termId ? (terms ?? []).find((t) => t._id === termId)?.name : 'All terms';
  const tabs = [
    { value: '', label: 'All' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'UNPUBLISHED', label: 'Unpublished' },
    { value: 'MISSING', label: "Can't publish yet" },
  ].map((tab) => ({
    ...tab,
    count: byGroup.filter((offering) => statusMatch(offering, tab.value)).length,
  }));

  return (
    <PageLayout
      title="Course offerings"
      subtitle="Manage course delivery for academic terms."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings' }]}
      showSearch={false}
      actions={
        <>
          <BarSlot sx={{ minWidth: { md: 260 } }}>
            <FilterBar
              values={{ search: filters.search }}
              onChange={(next) => setFilters({ ...filters, search: next.search })}
              searchPlaceholder="Search by course code or name"
            />
          </BarSlot>
          <TextField
            select
            size="small"
            value={termId}
            onChange={(event) => setFilters({ ...filters, term: event.target.value })}
            sx={{ ...pillFieldSx, minWidth: 180 }}
            slotProps={{
              select: {
                displayEmpty: true,
                inputProps: { 'aria-label': 'Academic term' },
              },
            }}
          >
            <MenuItem value="">All terms</MenuItem>
            {(terms ?? []).map((term) => (
              <MenuItem key={term._id} value={term._id}>
                {term.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setIsCreating(true)}
          >
            Create offering
          </Button>
        </>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
        }}
      >
        <Panel flush aria-label="Course offerings">
          <PanelBar
            end={
              <BarSlot>
                <FilterBar
                  values={filters}
                  onChange={(next) =>
                    setFilters({
                      ...filters,
                      major: next.major,
                      semester: next.semester,
                      status: next.status,
                    })
                  }
                  showSearch={false}
                  actionFilterNames={['status']}
                  filters={[
                    { name: 'major', label: 'Major', options: optionsFor(MAJORS), minWidth: 110 },
                    {
                      name: 'semester',
                      label: 'Semester',
                      options: semesterOptions,
                      minWidth: 130,
                    },
                  ]}
                />
              </BarSlot>
            }
          >
            <PillTabs
              label="Publication"
              value={filters.status}
              onChange={(status) => setFilters({ ...filters, status })}
              items={tabs}
            />
          </PanelBar>
          <DenseTable
            key={`${termId}|${filters.search}|${filters.status}|${filters.major}|${filters.semester}`}
            columns={columns}
            rows={visible}
            loading={loading || !courses || !terms}
            error={error}
            onRetry={reload}
            onRowClick={(offering) => navigate(`/course-offerings/${offering._id}`)}
            emptyIcon={EventNoteRounded}
            emptyTitle="No offerings found"
            emptyDescription={
              filters.search || filters.status || filters.major || filters.semester
                ? 'Try a different search, or clear the filters.'
                : 'No course offerings for this term yet. Create one, or duplicate a past term.'
            }
          />
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <InkPanel aria-label="Publication">
            <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
              {termId && termId === currentTerm?._id
                ? 'Published this term'
                : `Published · ${termLabel || '—'}`}
            </Typography>
            <Box
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 34,
                letterSpacing: '-0.04em',
                lineHeight: 1.15,
              }}
            >
              {published}
              <Box
                component="span"
                sx={{ fontSize: 15, fontWeight: 500, color: 'rgba(255,255,255,.6)', ml: 0.75 }}
              >
                of {rows.length}
              </Box>
            </Box>
            <Box
              aria-hidden
              sx={{ display: 'flex', gap: '3px', height: 10, my: 1.5, borderRadius: 99 }}
            >
              {[
                [published, palette.successSolid],
                [ready.length, palette.ember[500]],
                [missing, palette.accent[600]],
                [
                  Math.max(0, rows.length - published - ready.length - missing),
                  'rgba(255,255,255,.16)',
                ],
              ]
                .filter(([count]) => count > 0)
                .map(([count, color]) => (
                  <Box key={color} sx={{ flex: count, bgcolor: color, borderRadius: 99 }} />
                ))}
              {!rows.length && (
                <Box sx={{ flex: 1, bgcolor: 'rgba(255,255,255,.16)', borderRadius: 99 }} />
              )}
            </Box>
            <InkRow
              label="Ready to publish"
              tone="gold"
              value={
                <Box component="span" sx={{ display: 'inline-flex', gap: 1, alignItems: 'center' }}>
                  {slotsLoading && !ready.length ? '…' : ready.length}
                  {ready.length > 0 && (
                    <Link
                      component="button"
                      type="button"
                      disabled={Boolean(publishing)}
                      onClick={() => publish(ready)}
                      sx={{ color: palette.ember[500], fontWeight: 600, fontSize: 13 }}
                    >
                      {publishing === 'all'
                        ? 'Publishing…'
                        : ready.length === 1
                          ? 'Publish it'
                          : ready.length === 2
                            ? 'Publish both'
                            : `Publish all ${ready.length}`}
                    </Link>
                  )}
                </Box>
              }
            />
            <InkRow
              label="Missing a group"
              value={slotsLoading && !missing ? '…' : missing}
              tone={missing ? 'red' : undefined}
            />
          </InkPanel>
          <Panel aria-label="Nearly full">
            <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
              Nearly full
            </Typography>
            {nearlyFull.length ? (
              nearlyFull.map(({ offering, type, left }) => {
                const tone = left === 0 ? tones.red : tones.orange;
                return (
                  <Box
                    key={`${offering._id}-${type}`}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      py: 1,
                      borderTop: rowRule,
                      fontSize: 14,
                    }}
                  >
                    <Link
                      component="button"
                      type="button"
                      onClick={() => navigate(`/course-offerings/${offering._id}`)}
                      sx={{ color: 'text.primary', textAlign: 'left' }}
                    >
                      {offering.courseCode || 'Offering'} · {TYPE_PLURAL[type]}
                    </Link>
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
                      {left} left
                    </Box>
                  </Box>
                );
              })
            ) : (
              <Typography sx={{ fontSize: 14, py: 1, borderTop: rowRule }}>
                {slotsLoading ? 'Checking the groups…' : 'No group is close to full.'}
              </Typography>
            )}
            <Typography sx={{ fontSize: 13, color: 'text.secondary', pt: 1, borderTop: rowRule }}>
              Advisors can&apos;t place students in a full group. Add a group or raise its capacity.
            </Typography>
          </Panel>
        </Box>
      </Box>
      {isCreating && (
        <OfferingForm
          open={isCreating}
          onClose={() => setIsCreating(false)}
          onSubmit={handleCreate}
          loading={saving}
          courses={courses ?? []}
          terms={terms ?? []}
        />
      )}
    </PageLayout>
  );
}

function Muted({ children }) {
  return (
    <Box component="span" sx={{ color: 'text.secondary' }}>
      {children}
    </Box>
  );
}
