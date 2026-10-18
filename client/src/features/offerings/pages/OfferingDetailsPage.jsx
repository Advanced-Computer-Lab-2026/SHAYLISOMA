import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import EditRounded from '@mui/icons-material/EditRounded';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import {
  InkNumber,
  InkPanel,
  InkRow,
  Metric,
  MetricRow,
  Panel,
  PanelBar,
  PillTabs,
  Progress,
} from '../../../components/layout/surfaces';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { gradient, liquid, sessionTone } from '../../../theme/tokens';
import OfferingForm from '../components/OfferingForm';
import SlotForm from '../components/SlotForm';

const SLOT_TYPES = [
  ['LECTURE', 'Lecture'],
  ['TUTORIAL', 'Tutorial'],
  ['LAB', 'Lab'],
];
const TYPE_ORDER = SLOT_TYPES.map(([value]) => value);
const typeLabel = (type) => SLOT_TYPES.find(([value]) => value === type)?.[1] ?? type;

export default function OfferingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [courseInfo, setCourseInfo] = useState(null);
  const [termInfo, setTermInfo] = useState(null);

  const { data: offering, error, reload } = useFetch(() => offeringsApi.getById(id), [id]);

  useEffect(() => {
    if (!offering) return undefined;
    // Ignore answers that arrive after moving to another offering
    let active = true;

    async function resolve() {
      try {
        const courseRes = await coursesApi.getById(offering.course);
        if (active) setCourseInfo(courseRes.data);
      } catch {
        if (active) setCourseInfo(null); // the code falls back to "—"
      }

      try {
        const termsRes = await academicTermsApi.list();
        const term = termsRes.data?.find((t) => t._id === offering.term);
        if (active) setTermInfo(term ?? null);
      } catch {
        if (active) setTermInfo(null);
      }
    }

    resolve();
    return () => {
      active = false;
    };
  }, [offering]);

  // Stage 3 UI State
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [slotToEdit, setSlotToEdit] = useState(null);
  const [slotToDelete, setSlotToDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleUpdateOffering = async (payload) => {
    setSaving(true);
    try {
      await offeringsApi.update(id, payload);
      toast.success('Offering updated');
      reload();
    } catch (e) {
      toast.error(e);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    setSaving(true);
    try {
      const newStatus = !offering.isPublished;
      await offeringsApi.update(id, { isPublished: newStatus });
      toast.success(`Offering ${newStatus ? 'published' : 'unpublished'}`);
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  // REQ-26: a second click while a delete is running would send it again
  const handleDeleteOffering = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await offeringsApi.deleteOffering(id);
      setIsDeleting(false);
      toast.success('Offering deleted');
      navigate('/course-offerings');
    } catch (e) {
      // Blocked (e.g. students assigned): close the dialog so the reason isn't hidden behind it
      setIsDeleting(false);
      toast.error(e);
      if (e.status === 404) reload();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSlot = async (slotId, payload) => {
    setSaving(true);
    try {
      await offeringsApi.updateSlot(slotId, payload);
      toast.success('Slot updated');
      reload();
      // a refusal propagates to the slot form, which shows it by the field or at its top
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!slotToDelete || saving) return;
    setSaving(true);
    try {
      await offeringsApi.deleteSlot(slotToDelete._id);
      toast.success('Slot removed');
      // Clear the selection before reload temporarily unmounts the dialog
      setSlotToDelete(null);
      reload();
    } catch (e) {
      setSlotToDelete(null);
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  if (!offering) {
    // A deleted offering or a mistyped link: nothing to retry
    const notFound = error?.status === 404 || error?.status === 400;
    return (
      <PageLayout
        title="Offering details"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Course offerings', to: '/course-offerings' },
          { label: 'Details' },
        ]}
      >
        {notFound ? (
          <Card>
            <EmptyState
              title="Offering not found"
              description="This course offering may have been deleted, or the link is invalid."
              action={
                <Button variant="contained" component={RouterLink} to="/course-offerings">
                  Back to course offerings
                </Button>
              }
            />
          </Card>
        ) : error ? (
          <Card>
            <ErrorState error={error} onRetry={reload} />
          </Card>
        ) : (
          <LoadingState variant="details" rows={6} />
        )}
      </PageLayout>
    );
  }

  // The course is the page's title, so the details below don't repeat it
  const courseLabel = courseInfo ? `${courseInfo.code} · ${courseInfo.name}` : '';

  return (
    <PageLayout
      title={courseLabel || 'Offering details'}
      subtitle={`${termInfo ? `${termInfo.name} offering` : 'Course offering'}: its groups, meeting times and seats.`}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course offerings', to: '/course-offerings' },
        { label: courseInfo?.code ?? 'Details' },
      ]}
      actions={
        // A fragment: the header's wrapping row lays the buttons out
        <>
          <Button
            variant="outlined"
            color="error"
            startIcon={<DeleteRounded />}
            onClick={() => setIsDeleting(true)}
            disabled={saving}
          >
            Delete offering
          </Button>
          <Button
            variant="contained"
            startIcon={<EditRounded />}
            onClick={() => setIsEditing(true)}
          >
            Edit offering
          </Button>
        </>
      }
    >
      <Stack spacing={2}>
        <OfferingSummary
          offering={offering}
          termName={termInfo?.name}
          saving={saving}
          onTogglePublish={handleTogglePublish}
        />

        <SlotsTable
          offering={offering}
          slots={offering.slots ?? []}
          saving={saving}
          onEdit={setSlotToEdit}
          onDelete={setSlotToDelete}
        />
      </Stack>

      {isEditing && (
        <OfferingForm
          open={isEditing}
          onClose={() => setIsEditing(false)}
          onSubmit={handleUpdateOffering}
          initialData={offering}
          loading={saving}
          courses={courseInfo ? [courseInfo] : []}
          terms={termInfo ? [termInfo] : []}
        />
      )}

      {!!slotToEdit && (
        <SlotForm
          open={!!slotToEdit}
          onClose={() => setSlotToEdit(null)}
          onSubmit={(payload) => handleUpdateSlot(slotToEdit._id, payload)}
          initialData={slotToEdit}
          loading={saving}
        />
      )}

      <ConfirmDialog
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
        onConfirm={handleDeleteOffering}
        title="Delete offering"
        message={`Delete the ${courseInfo?.code ?? ''} offering${termInfo ? ` for ${termInfo.name}` : ''}? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={saving}
      />

      <ConfirmDialog
        open={!!slotToDelete}
        onClose={() => setSlotToDelete(null)}
        onConfirm={handleDeleteSlot}
        title="Delete slot"
        message={
          slotToDelete
            ? `Delete ${typeLabel(slotToDelete.type).toLowerCase()} group ${slotToDelete.groupNumber}? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        loading={saving}
      />
    </PageLayout>
  );
}

// The focal black card (seats taken across every group, term, people, publication) and one
// card per session type in its timetable colour
function OfferingSummary({ offering, termName, saving, onTogglePublish }) {
  const slots = offering.slots ?? [];
  const capacity = slots.reduce((sum, slot) => sum + (slot.capacity || 0), 0);
  const assigned = slots.reduce((sum, slot) => sum + (slot.assignedCount || 0), 0);
  return (
    <MetricRow lead count={4}>
      <InkPanel>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <InkNumber label="Seats taken" value={assigned} suffix={`/ ${capacity}`} />
          <Button
            size="small"
            variant="outlined"
            sx={{ color: '#FFFFFF' }}
            onClick={onTogglePublish}
            disabled={saving}
          >
            {offering.isPublished ? 'Unpublish' : 'Publish'}
          </Button>
        </Box>
        <Progress dark value={capacity ? assigned / capacity : 0} sx={{ my: 1.25 }} />
        <InkRow label="Term" value={termName || '—'} />
        <InkRow
          label="Status"
          value={offering.isPublished ? 'Published' : 'Draft'}
          tone={offering.isPublished ? 'green' : 'gold'}
        />
      </InkPanel>
      {SLOT_TYPES.map(([value, label]) => {
        const ofType = slots.filter((slot) => slot.type === value);
        const free = ofType.reduce((sum, slot) => sum + (slot.remainingCapacity || 0), 0);
        const cap = ofType.reduce((sum, slot) => sum + (slot.capacity || 0), 0);
        return (
          <Metric
            key={value}
            label={`${label} groups`}
            value={ofType.length}
            tile={sessionTone(value).bg}
            progress={cap ? (cap - free) / cap : 0}
            sub={ofType.length ? `${free} of ${cap} seats free` : 'None yet'}
          />
        );
      })}
    </MetricRow>
  );
}

// Every group of every session type in one paged table (10 a page), narrowed by a segmented
// control kept in the URL (?type=). Seats filled are a thin bar with the numbers beside it.
function SlotsTable({ offering, slots, saving, onEdit, onDelete }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const typeParam = searchParams.get('type');
  const type = TYPE_ORDER.includes(typeParam) ? typeParam : '';
  const countOf = (value) => slots.filter((slot) => slot.type === value).length;
  const rows = slots
    .filter((slot) => !type || slot.type === type)
    .sort(
      (a, b) =>
        TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.groupNumber - b.groupNumber,
    );

  const changeType = (_event, next) => {
    if (next === null) return;
    const params = new URLSearchParams(searchParams);
    if (next) params.set('type', next);
    else params.delete('type');
    setSearchParams(params, { replace: true });
  };

  const columns = [
    {
      field: 'type',
      headerName: 'Type',
      width: 140,
      render: (slot) => (
        <Box
          component="span"
          sx={{
            display: 'inline-block',
            px: 1.25,
            py: 0.5,
            borderRadius: '10px',
            fontSize: 13,
            fontWeight: 600,
            bgcolor: sessionTone(slot.type).bg,
            color: sessionTone(slot.type).fg,
          }}
        >
          {typeLabel(slot.type)}
        </Box>
      ),
    },
    {
      field: 'groupNumber',
      headerName: 'Group',
      width: 110,
      render: (slot) => (
        <Box component="span" sx={{ fontWeight: 600 }}>
          Group {slot.groupNumber}
        </Box>
      ),
    },
    {
      field: 'meetings',
      headerName: 'Meetings',
      wrap: true,
      minWidth: 220,
      render: (slot) =>
        slot.meetings?.length ? (
          <Stack spacing={0.25}>
            {slot.meetings.map((m, i) => (
              <Typography key={i} variant="mono" sx={{ display: 'block' }}>
                {m.day} {m.startTime}–{m.endTime} · {m.room || 'No room'}
              </Typography>
            ))}
          </Stack>
        ) : (
          '—'
        ),
    },
    {
      field: 'assignedCount',
      headerName: 'Seats filled',
      minWidth: 190,
      render: (slot) => {
        const filled = slot.capacity ? Math.min(1, slot.assignedCount / slot.capacity) : 0;
        return (
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box
              aria-hidden
              sx={{ ...liquid.groove, width: 88, height: 8, borderRadius: 999, flexShrink: 0 }}
            >
              <Box
                sx={{
                  height: '100%',
                  width: `${filled * 100}%`,
                  borderRadius: 999,
                  background: gradient.progress,
                }}
              />
            </Box>
            <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {slot.assignedCount} of {slot.capacity}
            </Box>
          </Stack>
        );
      },
    },
    {
      field: 'remainingCapacity',
      headerName: 'Free',
      align: 'right',
      numeric: true,
      width: 80,
      render: (slot) => (
        <Box component="span" sx={{ fontWeight: 600 }}>
          {slot.remainingCapacity}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: (
        <Box component="span" sx={visuallyHidden}>
          Actions
        </Box>
      ),
      align: 'right',
      width: 104,
      render: (slot) => {
        const name = `${typeLabel(slot.type).toLowerCase()} group ${slot.groupNumber}`;
        return (
          <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
            <Tooltip title="Edit slot">
              <IconButton size="small" onClick={() => onEdit(slot)} aria-label={`Edit ${name}`}>
                <EditRounded fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete slot">
              {/* a span so the tooltip still works while the button is disabled */}
              <span>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => onDelete(slot)}
                  disabled={saving}
                  aria-label={`Delete ${name}`}
                >
                  <DeleteRounded fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        );
      },
    },
  ];

  return (
    <Panel flush aria-label="Course slots">
      <PanelBar
        end={
          <>
            <span>
              Instructors: <b>{offering.instructors?.join(', ') || '—'}</b>
            </span>
            <span>·</span>
            <span>
              Eligible:{' '}
              <b>
                {offering.eligibleGroups?.map((g) => `${g.major} S${g.semester}`).join(', ') || '—'}
              </b>
            </span>
          </>
        }
      >
        <PillTabs
          label="Session type"
          value={type}
          onChange={(next) => changeType(null, next)}
          items={[
            { value: '', label: 'All slots', count: slots.length },
            ...SLOT_TYPES.map(([value, label]) => ({ value, label, count: countOf(value) })),
          ]}
        />
      </PanelBar>
      <DenseTable
        key={type}
        columns={columns}
        rows={rows}
        emptyIcon={EventNoteRounded}
        emptyTitle={type ? `No ${typeLabel(type).toLowerCase()} slots yet` : 'No slots yet'}
        emptyDescription="Add groups with Edit offering."
      />
    </Panel>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};
