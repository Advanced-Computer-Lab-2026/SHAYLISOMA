import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import { alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import Pagination from '@mui/material/Pagination';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { NameCode, Panel, PillTabs, Progress } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { MAJORS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { pillFieldSx } from '../../../theme/fieldProps';
import { monoFamily, tones } from '../../../theme/tokens';
import { offeringsApi } from '../api';
import { academicTermsApi } from '../../academicTerms/api';
import { coursesApi } from '../../courses/api';
import OfferingForm from '../components/OfferingForm';
import OfferingDuplicationPage from '../../offeringDuplication/pages/OfferingDuplicationPage';
import {
  SESSION_TYPES,
  missingTypes,
  needsText,
  readinessOf,
  seatsOf,
  useOfferingSlots,
  timelineNeedsText,
} from '../components/offeringReadiness';

const semesterOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `Semester ${i + 1}`,
}));
const GROUP_LABELS = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };
const TYPE_PLURAL = { LECTURE: 'lectures', TUTORIAL: 'tutorials', LAB: 'labs' };

// REQ-22
// REQ-23
// REQ-27
export default function OfferingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const [filters, setFilters] = useState({
    search: '',
    term: null,
    status: '',
    major: '',
    semester: '',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(() => searchParams.get('duplicate') === '1');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState('');
  const [version, setVersion] = useState(0);

  function closeDuplication() {
    setIsDuplicating(false);
    if (searchParams.has('duplicate')) {
      const next = new URLSearchParams(searchParams);
      next.delete('duplicate');
      setSearchParams(next, { replace: true });
    }
  }

  // useFetch unwraps the API response: it returns { data: result.data, meta: result.meta }
  const {
    data: terms,
    error: termsError,
    reload: reloadTerms,
  } = useFetch(() => academicTermsApi.list(), []);
  const {
    data: courses,
    error: coursesError,
    reload: reloadCourses,
  } = useFetch(() => coursesApi.listAll(), []);
  const currentTerm = (terms ?? []).find((term) => term.isCurrent);
  // The current term until another (or "All terms") is chosen
  const requestedTerm = (terms ?? []).find((term) => term._id === searchParams.get('term'));
  const termId = filters.term ?? requestedTerm?._id ?? currentTerm?._id ?? '';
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

  const ready = rows.filter((offering) => offering.readiness === 'READY');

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
          extra={
            <Typography variant="mono" component="div" sx={{ color: 'text.secondary' }}>
              {[offering.courseName ? offering.courseCode : '', offering.termName]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          }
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
    ...SESSION_TYPES.map(([type, label]) => ({
      field: type.toLowerCase(),
      headerName: label + 's',
      align: 'center',
      render: (offering) => {
        if (!offering.slots) return <Muted>{offering.slots === null ? '—' : '…'}</Muted>;
        if (offering.slots.length === 0) return <Muted>—</Muted>;
        const count = offering.slots.filter((slot) => slot.type === type).length;
        if (!count && !missingTypes(offering.courseInfo, offering.slots).includes(type)) {
          return <Muted>—</Muted>;
        }
        return (
          <Box
            component="span"
            title={label + ' groups'}
            sx={{
              px: 0.75,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: '999px',
              bgcolor: 'action.hover',
              color: count ? 'text.primary' : 'text.secondary',
              fontSize: 12,
              whiteSpace: 'nowrap',
            }}
          >
            {GROUP_LABELS[type]} {count}
          </Box>
        );
      },
    })),
    {
      field: 'seats',
      headerName: 'Seats taken',
      render: (offering) => {
        const { capacity, taken } = seatsOf(offering.slots ?? []);
        if (!capacity) return <Muted>—</Muted>;
        return (
          <Box sx={{ display: 'grid', gap: 0.5 }}>
            <Progress value={taken / capacity} sx={{ width: '100%', maxWidth: 72 }} />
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
          <Box>
            <StatusChip
              size="small"
              status="PENDING"
              label="Cannot publish"
              sx={{ whiteSpace: 'normal', height: 'auto', minHeight: 24 }}
            />
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.25, color: 'text.secondary' }}
            >
              {[
                needsText(missingTypes(offering.courseInfo, offering.slots)),
                timelineNeedsText(offering.assessments),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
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
      headerName: 'Actions',
      align: 'right',
      render: (offering) => (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 0.5,
            justifyContent: { lg: 'flex-end' },
          }}
        >
          {offering.readiness === 'READY' && (
            <Button
              size="small"
              variant="outlined"
              loading={publishing === offering._id}
              disabled={Boolean(publishing) || slotsLoading}
              onClick={() => publish([offering])}
            >
              Publish
            </Button>
          )}
          {offering.readiness === 'MISSING' && (
            <Typography variant="caption" sx={{ color: 'error.main', maxWidth: 220 }}>
              {[
                needsText(missingTypes(offering.courseInfo, offering.slots)),
                timelineNeedsText(offering.assessments),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          )}
          <Button
            size="small"
            variant="outlined"
            onClick={() => navigate('/course-offerings/' + offering._id)}
          >
            Open
          </Button>
        </Box>
      ),
    },
  ];

  const tabs = [
    { value: '', label: 'All' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'UNPUBLISHED', label: 'Unpublished' },
    { value: 'MISSING', label: "Can't publish yet" },
  ].map((tab) => ({
    ...tab,
    count: byGroup.filter((offering) => statusMatch(offering, tab.value)).length,
  }));

  const loadError = termsError || coursesError || error;

  return (
    <PageLayout
      title="Course offerings"
      subtitle="Manage course delivery for academic terms."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings' }]}
      showSearch={false}
      actions={
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Button
            variant="outlined"
            startIcon={<ContentCopyRounded />}
            onClick={() => setIsDuplicating(true)}
          >
            Duplicate offerings
          </Button>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setIsCreating(true)}
            disabled={!courses || !terms}
          >
            Create offering
          </Button>
        </Box>
      }
    >
      <OfferingDuplicationPage embedded open={isDuplicating} onClose={closeDuplication} />
      <Panel flush aria-label="Course offerings">
        <Box sx={{ px: { xs: 1.5, sm: 2.5 }, pt: 1.5, pb: 1, display: 'grid', gap: 1 }}>
          <FilterBar
            values={filters}
            onChange={setFilters}
            sx={{ mb: 0 }}
            clearValues={{ status: '' }}
            searchPlaceholder="Search by course code or name"
            filters={[
              { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
              { name: 'semester', label: 'Semester', options: semesterOptions },
            ]}
          />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <TextField
              select
              size="small"
              value={termId}
              onChange={(event) => setFilters({ ...filters, term: event.target.value })}
              sx={{ ...pillFieldSx, minWidth: 160, maxWidth: '100%' }}
              slotProps={{
                select: { displayEmpty: true, inputProps: { 'aria-label': 'Academic term' } },
              }}
            >
              <MenuItem value="">All terms</MenuItem>
              {(terms ?? []).map((term) => (
                <MenuItem key={term._id} value={term._id}>
                  {term.name}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              minWidth: 0,
            }}
          >
            <PillTabs
              label="Publication"
              value={filters.status}
              onChange={(status) => setFilters({ ...filters, status })}
              items={tabs}
              sx={{ maxWidth: '100%', flexWrap: 'wrap' }}
            />
            {ready.length > 0 && (
              <Button
                size="small"
                variant="outlined"
                disabled={!!publishing || slotsLoading}
                loading={publishing === 'all'}
                onClick={() => publish(ready)}
              >
                Publish ready ({ready.length})
              </Button>
            )}
          </Box>
          {!loading && !loadError && courses && terms && (
            <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>
              {visible.length} matching {visible.length === 1 ? 'offering' : 'offerings'}
            </Typography>
          )}
        </Box>
        {loadError ? (
          <Box sx={{ p: 2 }}>
            <ErrorState
              error={loadError}
              onRetry={termsError ? reloadTerms : coursesError ? reloadCourses : reload}
            />
          </Box>
        ) : loading || !courses || !terms ? (
          <LoadingState variant="table" />
        ) : (
          <OfferingRows
            key={[termId, filters.search, filters.status, filters.major, filters.semester].join(
              '|',
            )}
            columns={columns}
            rows={visible}
            filtered={Boolean(
              filters.search || filters.status || filters.major || filters.semester,
            )}
          />
        )}
      </Panel>
      {nearlyFull.length > 0 && (
        <Panel component="details" sx={{ mt: 2 }}>
          <Typography
            component="summary"
            variant="body2"
            sx={{ cursor: 'pointer', fontWeight: 600 }}
          >
            Nearly full groups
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
        </Panel>
      )}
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

const pageSize = 10;
const rowLayout = {
  display: 'grid',
  alignItems: 'center',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr) minmax(0, 1fr)',
    lg: 'minmax(0, 2.2fr) minmax(0, 1.45fr) minmax(0, 1fr) repeat(3, minmax(0, 0.85fr)) minmax(0, 0.85fr) minmax(0, 1.2fr) minmax(0, 1.55fr)',
  },
  gap: { xs: 1, lg: 1.25 },
  px: { xs: 1.5, sm: 2.5 },
  borderTop: rowRule,
};

function OfferingRows({ columns, rows, filtered }) {
  const [page, setPage] = useState(1);
  if (!rows.length)
    return (
      <EmptyState
        icon={EventNoteRounded}
        title="No offerings found"
        description={
          filtered
            ? 'Try a different search or clear the filters.'
            : 'Create an offering or duplicate a past term.'
        }
      />
    );
  const pages = Math.ceil(rows.length / pageSize);
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  return (
    <>
      <Box
        aria-hidden
        sx={{ ...rowLayout, display: { xs: 'none', lg: 'grid' }, py: 1, color: 'text.secondary' }}
      >
        {columns.map((column) => (
          <Typography
            key={column.field}
            variant="caption"
            sx={{ fontWeight: 600, textTransform: 'uppercase', textAlign: column.align }}
          >
            {column.headerName}
          </Typography>
        ))}
      </Box>
      <Box component="ul" aria-label="Offering results" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {rows.slice(start, start + pageSize).map((offering) => (
          <Box
            component="li"
            key={offering._id}
            sx={({ palette }) => ({
              ...rowLayout,
              py: 1.25,
              borderColor: alpha(palette.text.primary, 0.12),
              '&:nth-of-type(even)': { bgcolor: alpha(palette.text.primary, 0.025) },
              '&&:hover, &&:focus-within': { bgcolor: 'action.focus' },
            })}
          >
            {columns.map((column) => (
              <Box
                key={column.field}
                sx={{
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  fontSize: 13,
                  textAlign: column.align,
                  gridColumn: column.field === 'course' ? { xs: '1 / -1', lg: 'auto' } : undefined,
                }}
              >
                {column.field !== 'course' && column.field !== 'actions' && (
                  <Typography
                    variant="caption"
                    component="span"
                    sx={{ display: { xs: 'block', lg: 'none' }, color: 'text.secondary' }}
                  >
                    {column.headerName}
                  </Typography>
                )}
                {column.render(offering)}
              </Box>
            ))}
          </Box>
        ))}
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          px: { xs: 1.5, sm: 2.5 },
          py: 0.75,
          borderTop: rowRule,
        }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}
        </Typography>
        {pages > 1 && (
          <Pagination
            size="small"
            aria-label="Offering pages"
            count={pages}
            page={current}
            onChange={(_, next) => setPage(next)}
          />
        )}
      </Box>
    </>
  );
}
