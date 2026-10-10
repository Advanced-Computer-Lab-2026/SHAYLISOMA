import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams, useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import EditRounded from '@mui/icons-material/EditRounded';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import StatusChip from '../../../components/common/StatusChip';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import OfferingForm from '../components/OfferingForm';
import SlotForm from '../components/SlotForm';

const SLOT_TYPES = [
  ['LECTURE', 'Lecture'],
  ['TUTORIAL', 'Tutorial'],
  ['LAB', 'Lab'],
];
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
        const term = termsRes.data?.find(t => t._id === offering.term);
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
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings', to: '/course-offerings' }, { label: 'Details' }]}
      >
        {notFound ? (
          <EmptyState
            title="Offering not found"
            description="This course offering may have been deleted, or the link is invalid."
            action={
              <Button variant="contained" component={RouterLink} to="/course-offerings">
                Back to course offerings
              </Button>
            }
          />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <LoadingState variant="details" rows={6} />
        )}
      </PageLayout>
    );
  }

  const courseLabel = courseInfo ? `${courseInfo.code} — ${courseInfo.name}` : '';

  return (
    <PageLayout
      title="Offering details"
      subtitle={courseLabel ? `${courseLabel}${termInfo ? `, ${termInfo.name}` : ''}` : undefined}
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings', to: '/course-offerings' }, { label: 'Details' }]}
      actions={
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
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
        </Stack>
      }
    >
      <Stack spacing={3}>
        <DetailsCard
          title="General information"
          items={[
            { label: 'Course', value: courseLabel || '—' },
            { label: 'Term', value: termInfo?.name || '—' },
            { label: 'Instructors', value: offering.instructors?.join(', ') || '—' },
            {
              label: 'Eligible groups',
              value: offering.eligibleGroups?.map(g => `${g.major} S${g.semester}`).join(', ') || '—',
            },
            {
              label: 'Publication status',
              value: (
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <StatusChip
                    status={offering.isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}
                    label={offering.isPublished ? 'Published' : 'Draft'}
                  />
                  <Button
                    size="small"
                    onClick={handleTogglePublish}
                    disabled={saving}
                  >
                    {offering.isPublished ? 'Unpublish' : 'Publish'}
                  </Button>
                </Stack>
              ),
            },
          ]}
        />

        <Typography variant="h6" sx={{ mt: 2 }}>Course slots</Typography>

        {SLOT_TYPES.map(([type, label]) => (
          <Card key={type} sx={{ p: 3, mb: 2 }}>
            <Typography component="h3" variant="subtitle2" sx={{ color: 'text.secondary', mb: 2 }}>
              {label} slots
            </Typography>
            <Grid container spacing={2}>
              {offering.slots?.filter(s => s.type === type).map(slot => (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={slot._id}>
                  <Card variant="outlined" sx={{ p: 2, bgcolor: 'background.paper', position: 'relative' }}>
                    <IconButton
                      size="small"
                      onClick={() => setSlotToEdit(slot)}
                      aria-label={`Edit ${label.toLowerCase()} group ${slot.groupNumber}`}
                      sx={{ position: 'absolute', top: 8, right: 8 }}
                    >
                      <EditRounded fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => setSlotToDelete(slot)}
                      disabled={saving}
                      aria-label={`Delete ${label.toLowerCase()} group ${slot.groupNumber}`}
                      color="error"
                      sx={{ position: 'absolute', top: 8, right: 32 }}
                    >
                      <DeleteRounded fontSize="small" />
                    </IconButton>
                    <Stack spacing={0.5} sx={{ pr: 6 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        Group {slot.groupNumber}
                      </Typography>
                      {slot.meetings.map((m, i) => (
                        <Typography key={i} variant="mono" sx={{ fontSize: 12 }}>
                          {m.day} {m.startTime} - {m.endTime} | {m.room || 'No room'}
                        </Typography>
                      ))}
                      <Divider sx={{ my: 1 }} />
                      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          Cap: {slot.capacity}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          Filled: {slot.assignedCount}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          Free: {slot.remainingCapacity}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Card>
                </Grid>
              ))}
              {offering.slots?.filter(s => s.type === type).length === 0 && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  No {label.toLowerCase()} slots defined.
                </Typography>
              )}
            </Grid>
          </Card>
        ))}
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
        message={slotToDelete ? `Delete ${typeLabel(slotToDelete.type).toLowerCase()} group ${slotToDelete.groupNumber}? This cannot be undone.` : ''}
        confirmLabel="Delete"
        destructive
        loading={saving}
      />
    </PageLayout>
  );
}
