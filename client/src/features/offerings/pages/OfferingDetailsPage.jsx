import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import OfferingForm from '../components/OfferingForm';
import SlotForm from '../components/SlotForm';

// REQ-26: confirm offering and slot deletions before sending the request.
export default function OfferingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [courseInfo, setCourseInfo] = useState(null);
  const [termInfo, setTermInfo] = useState(null);

  const { data: offering, loading, error, reload } = useFetch(() => offeringsApi.getById(id), [id]);

  useEffect(() => {
    if (!offering) return;

    async function resolve() {
      try {
        const courseRes = await coursesApi.getById(offering.course);
        setCourseInfo(courseRes.data);
      } catch (e) {
        console.error('Failed to resolve course', e);
      }

      try {
        const termsRes = await academicTermsApi.list();
        const term = termsRes.data?.find((t) => t._id === offering.term);
        setTermInfo(term);
      } catch (e) {
        console.error('Failed to resolve term', e);
      }
    }

    resolve();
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

  const handleDeleteOffering = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await offeringsApi.deleteOffering(id);
      setIsDeleting(false);
      toast.success('Offering deleted');
      navigate('/course-offerings');
    } catch (e) {
      toast.error(e);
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
    } catch (e) {
      toast.error(e);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!slotToDelete || saving) return;
    setSaving(true);
    try {
      await offeringsApi.deleteSlot(slotToDelete._id);
      // Clear the selection before reload temporarily unmounts the dialog.
      setSlotToDelete(null);
      toast.success('Slot removed');
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;
  if (error) return null;
  if (!offering) return null;

  return (
    <PageLayout
      title="Offering details"
      subtitle={`Details for ${courseInfo?.code || 'Course'}`}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course offerings', to: '/course-offerings' },
        { label: 'Details' },
      ]}
      actions={
        <Stack direction="row" spacing={1}>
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
          title="General Information"
          items={[
            { label: 'Course', value: courseInfo?.code || '—' },
            { label: 'Term', value: termInfo?.name || '—' },
            { label: 'Instructors', value: offering.instructors?.join(', ') || '—' },
            {
              label: 'Eligible Groups',
              value:
                offering.eligibleGroups?.map((g) => `${g.major} S${g.semester}`).join(', ') || '—',
            },
            {
              label: 'Publication Status',
              value: (
                <Stack direction="row" spacing={2} alignItems="center">
                  <StatusChip status={offering.isPublished ? 'Published' : 'Draft'} />
                  <Button size="small" onClick={handleTogglePublish} disabled={saving}>
                    {offering.isPublished ? 'Unpublish' : 'Publish'}
                  </Button>
                </Stack>
              ),
            },
          ]}
        />

        <Typography variant="h6" sx={{ mt: 2 }}>
          Course Slots
        </Typography>

        {['LECTURE', 'TUTORIAL', 'LAB'].map((type) => (
          <Card key={type} sx={{ p: 3, mb: 2 }}>
            <Typography variant="overline" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
              {type} Slots
            </Typography>
            <Grid container spacing={2}>
              {offering.slots
                ?.filter((s) => s.type === type)
                .map((slot) => (
                  <Grid item xs={12} sm={6} md={4} key={slot._id}>
                    <Card
                      variant="outlined"
                      sx={{ p: 2, bgcolor: 'background.paper', position: 'relative' }}
                    >
                      <IconButton
                        size="small"
                        onClick={() => setSlotToEdit(slot)}
                        sx={{ position: 'absolute', top: 8, right: 8 }}
                      >
                        <EditRounded fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label={`Delete ${type.toLowerCase()} group ${slot.groupNumber}`}
                        onClick={() => setSlotToDelete(slot)}
                        disabled={saving}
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
                        <Stack direction="row" spacing={2} justifyContent="space-between">
                          <Typography variant="body2" color="text.secondary">
                            Cap: {slot.capacity}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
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
              {offering.slots?.filter((s) => s.type === type).length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No {type.toLowerCase()} slots defined.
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
        message="Are you sure you want to delete this course offering? This action cannot be undone."
        confirmLabel="Delete"
        loading={saving}
      />

      <ConfirmDialog
        open={!!slotToDelete}
        onClose={() => setSlotToDelete(null)}
        onConfirm={handleDeleteSlot}
        title="Delete slot"
        message={
          slotToDelete
            ? `Are you sure you want to delete group ${slotToDelete.groupNumber}?`
            : undefined
        }
        confirmLabel="Delete"
        loading={saving}
      />
    </PageLayout>
  );
}
