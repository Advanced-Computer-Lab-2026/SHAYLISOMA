import { useEffect, useId, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import EditOutlined from '@mui/icons-material/EditOutlined';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Alert from '@mui/material/Alert';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { alpha } from '@mui/material/styles';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import OfferingForm from '../components/OfferingForm';
import dayjs from 'dayjs';
import SlotForm from '../components/SlotForm';
import AddGroupRow from '../components/AddGroupRow';
import OfferingWeek from '../components/OfferingWeek';
import {
  SESSION_TYPES,
  missingTypes,
  neededTypes,
  missingTimeline,
} from '../components/offeringReadiness';

const typeLabel = (type) => SESSION_TYPES.find(([value]) => value === type)?.[1] ?? type;

// REQ-22
// REQ-25
// REQ-26
// REQ-27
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

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [slotToEdit, setSlotToEdit] = useState(null);
  const [slotToDelete, setSlotToDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  // The session type whose add-group row is open
  const [adding, setAdding] = useState(null);
  const [draft, setDraft] = useState(null);
  const [view, setView] = useState('groups');

  const handleUpdateOffering = async (payload, updatedAt) => {
    setSaving(true);
    try {
      await offeringsApi.update(id, payload, updatedAt);
      setPublishError('');
      toast.success('Offering updated');
      reload();
    } catch (e) {
      toast.error(e);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  // REQ-25: one new group, created through the offering update (slots without an _id are added)
  const handleAddGroup = async (slot) => {
    setSaving(true);
    try {
      await offeringsApi.update(id, { slots: [slot] });
      setPublishError('');
      toast.success(`${typeLabel(slot.type)} group ${slot.groupNumber} added`);
      setDraft(null);
      setAdding(null);
      reload();
    } finally {
      // a refusal (e.g. the room is taken then) propagates to the row, which shows it
      setSaving(false);
    }
  };

  // REQ-27: the server refuses to publish while a needed session type has no group
  const handleTogglePublish = async () => {
    setSaving(true);
    setPublishing(true);
    setPublishError('');
    try {
      const newStatus = !offering.isPublished;
      await offeringsApi.update(id, { isPublished: newStatus });
      toast.success(`Offering ${newStatus ? 'published' : 'unpublished'}`);
      reload();
    } catch (e) {
      setPublishError(e.message);
    } finally {
      setSaving(false);
      setPublishing(false);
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
      setPublishError('');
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
      setPublishError('');
      toast.success('Group deleted');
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

  if (!offering || error) {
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

  const offeringLabel = [
    courseInfo ? courseInfo.code + ' — ' + courseInfo.name : 'Offering ' + offering._id,
    termInfo?.name,
  ]
    .filter(Boolean)
    .join(' · ');
  const slots = offering.slots ?? [];
  const needed = neededTypes(courseInfo);
  const missing = missingTypes(courseInfo, slots);
  const assessments = [...(offering.assessments ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  // Every needed type, plus any other type that already has groups
  const shownTypes = SESSION_TYPES.map(([type]) => type).filter(
    (type) => needed.includes(type) || slots.some((slot) => slot.type === type),
  );
  const openType = adding;
  const weeklyText = needed.length
    ? `The course needs ${needed
        .map((type) => {
          const field = SESSION_TYPES.find(([value]) => value === type)[2];
          const count = Math.max(1, Math.round(Number(courseInfo[field]) / 2));
          return `${count} ${typeLabel(type).toLowerCase()}${count === 1 ? '' : 's'}`;
        })
        .join(' and ')} a week`
    : '';

  return (
    <PageLayout
      title={courseInfo?.name || 'Offering details'}
      subtitle={[courseInfo?.code, termInfo?.name].filter(Boolean).join(' · ')}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course offerings', to: '/course-offerings' },
        { label: courseInfo?.code ?? 'Details' },
      ]}
      showSearch={false}
      actions={
        <Button
          variant="outlined"
          onClick={() => setIsEditing(true)}
          disabled={saving || !courseInfo || !termInfo}
        >
          Edit details
        </Button>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
        <Panel aria-labelledby="offering-info">
          <Box sx={sectionHeader}>
            <Typography id="offering-info" component="h2" variant="h5">
              Offering details
            </Typography>
            <StatusChip
              size="small"
              status={
                offering.isPublished ? 'PUBLISHED' : missing.length ? 'PENDING' : 'UNPUBLISHED'
              }
              label={
                offering.isPublished
                  ? 'Published'
                  : missing.length
                    ? 'Cannot publish'
                    : 'Unpublished'
              }
            />
          </Box>
          <Facts
            sx={{ mt: 1.5 }}
            items={[
              { label: 'Credit hours', value: courseInfo?.creditHours ?? 'Unavailable' },
              { label: 'Instructors', value: offering.instructors?.join(', ') || 'None listed' },
              {
                label: 'Eligible student groups',
                value:
                  offering.eligibleGroups
                    ?.map((group) => group.major + ' · semester ' + group.semester)
                    .join(', ') || 'None listed',
              },
              {
                label: 'Seats taken across groups',
                value:
                  slots.reduce((sum, slot) => sum + (slot.assignedCount ?? 0), 0) +
                  ' / ' +
                  slots.reduce((sum, slot) => sum + slot.capacity, 0),
              },
            ]}
          />
          {(!courseInfo || !termInfo) && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
              Course or term details are loading or unavailable.
            </Typography>
          )}
        </Panel>
        <Panel aria-labelledby="offering-groups">
          <Box sx={sectionHeader}>
            <Box>
              <Typography id="offering-groups" component="h2" variant="h5">
                Groups
              </Typography>
              {weeklyText && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {weeklyText}
                </Typography>
              )}
            </Box>
            <PillTabs
              label="Group views"
              value={view}
              onChange={setView}
              items={[
                { value: 'groups', label: 'Group list' },
                { value: 'week', label: 'Weekly timetable' },
              ]}
              sx={{ maxWidth: '100%', flexWrap: 'wrap' }}
            />
          </Box>
          <Box sx={{ mt: 2 }}>
            {view === 'week' && (
              <OfferingWeek slots={slots} draft={draft?.type === openType ? draft : null} />
            )}
            <Box sx={{ display: view === 'groups' ? 'grid' : 'none', gap: 2 }}>
              {!shownTypes.length && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {courseInfo
                    ? 'This course has no weekly sessions.'
                    : 'Course group requirements are unavailable.'}
                </Typography>
              )}
              {shownTypes.map((type) => {
                const groups = slots
                  .filter((slot) => slot.type === type)
                  .sort((a, b) => a.groupNumber - b.groupNumber);
                return (
                  <Box
                    key={type}
                    component="section"
                    aria-label={typeLabel(type) + ' groups'}
                    sx={{ pt: 1.25, borderTop: rowRule }}
                  >
                    <Box sx={sectionHeader}>
                      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography component="h3" variant="h6">
                          {typeLabel(type)}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          {groups.length} {groups.length === 1 ? 'group' : 'groups'}
                        </Typography>
                      </Box>
                      {openType === type ? (
                        <Button
                          size="small"
                          disabled={saving}
                          onClick={() => {
                            setAdding(null);
                            setDraft(null);
                          }}
                        >
                          Cancel add
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={saving}
                          onClick={() => {
                            setAdding(type);
                            setDraft(null);
                          }}
                        >
                          Add {typeLabel(type).toLowerCase()} group
                        </Button>
                      )}
                    </Box>
                    {groups.length > 0 ? (
                      <GroupRows
                        slots={groups}
                        saving={saving}
                        onEdit={setSlotToEdit}
                        onDelete={setSlotToDelete}
                      />
                    ) : (
                      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
                        No groups yet.
                      </Typography>
                    )}
                    {openType === type && (
                      <Box sx={{ mt: 1 }}>
                        <AddGroupRow
                          key={type + '-' + slots.length}
                          type={type}
                          label={typeLabel(type)}
                          existing={groups}
                          onAdd={handleAddGroup}
                          onDraftChange={setDraft}
                          disabled={saving}
                        />
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Panel>
        <Panel aria-labelledby="offering-timeline">
          <Box sx={sectionHeader}>
            <Typography id="offering-timeline" component="h2" variant="h5">
              Course timeline
            </Typography>
            <Button
              size="small"
              onClick={() => setIsEditing('timeline')}
              disabled={saving || !courseInfo || !termInfo}
            >
              Edit timeline
            </Button>
          </Box>
          {assessments.length ? (
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
              {assessments.map((assessment) => (
                <Box
                  component="li"
                  key={
                    assessment._id ?? `${assessment.type}-${assessment.date}-${assessment.title}`
                  }
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '120px 120px minmax(0, 1fr) 140px auto' },
                    gap: 1,
                    alignItems: 'center',
                    borderTop: rowRule,
                    py: 1,
                  }}
                >
                  <Typography variant="mono">
                    {dayjs(assessment.date).format('D MMM YYYY')}
                  </Typography>
                  <Typography>{labelFor(assessment.type)}</Typography>
                  <Typography sx={{ overflowWrap: 'anywhere' }}>{assessment.title}</Typography>
                  <Typography variant="mono">
                    {assessment.startTime
                      ? `${assessment.startTime}–${assessment.endTime}`
                      : 'No set time'}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Typography>
                      {assessment.weight === null || assessment.weight === undefined
                        ? '—'
                        : `${assessment.weight}%`}
                    </Typography>
                    {assessment.isTentative && (
                      <StatusChip size="small" status="PENDING" label="Tentative" />
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <EmptyState
              title="No timeline entries"
              description="This offering cannot be published until a midterm and a final are added."
            />
          )}
        </Panel>
        <Panel aria-labelledby="offering-publication">
          <Box sx={sectionHeader}>
            <Box>
              <Typography id="offering-publication" component="h2" variant="h5">
                Publication
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                {offering.isPublished
                  ? 'This offering is visible to students.'
                  : !courseInfo
                    ? 'Course details are needed to check publication readiness.'
                    : missing.length || missingTimeline(assessments).length
                      ? 'Add the missing groups and timeline entries before publishing.'
                      : 'The required groups, midterm and final are in place.'}
              </Typography>
            </Box>
            <Button
              variant={offering.isPublished ? 'outlined' : 'contained'}
              disabled={
                saving ||
                (!offering.isPublished &&
                  (!courseInfo || missing.length > 0 || missingTimeline(assessments).length > 0))
              }
              loading={publishing}
              onClick={handleTogglePublish}
            >
              {offering.isPublished ? 'Unpublish offering' : 'Publish offering'}
            </Button>
          </Box>
          <Box
            component="details"
            sx={{ mt: 1.25 }}
            open={!offering.isPublished && missing.length > 0 ? true : undefined}
          >
            <Typography
              component="summary"
              variant="body2"
              sx={{ cursor: 'pointer', fontWeight: 600 }}
            >
              Publication checklist
            </Typography>
            <Box component="ul" sx={{ pl: 2.5, my: 0.75, color: 'text.secondary' }}>
              {needed.map((type) => (
                <Typography key={type} component="li" variant="body2">
                  {typeLabel(type)} groups · {missing.includes(type) ? 'Missing' : 'Added'}
                </Typography>
              ))}
              <Typography component="li" variant="body2">
                Timeline ·{' '}
                {missingTimeline(assessments).length
                  ? 'Needs a midterm and a final in the timeline'
                  : 'Midterm and final added'}
              </Typography>
              <Typography component="li" variant="body2">
                Instructors · {offering.instructors?.length ? 'Listed' : 'None listed'}
              </Typography>
              <Typography component="li" variant="body2">
                Eligible student groups ·{' '}
                {offering.eligibleGroups?.length ? 'Listed' : 'None listed'}
              </Typography>
            </Box>
          </Box>
          {publishError && (
            <Alert severity="error" sx={{ mt: 1.25 }}>
              {publishError}
            </Alert>
          )}
        </Panel>
        <Box
          component="section"
          aria-labelledby="offering-danger-zone"
          sx={{ ...sectionHeader, borderTop: rowRule, pt: 2, px: 0.5 }}
        >
          <Box>
            <Typography id="offering-danger-zone" component="h2" variant="h6">
              Danger zone
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Deletion is restricted while the offering or its groups are in use.
            </Typography>
          </Box>
          <Button
            variant="outlined"
            color="error"
            startIcon={<DeleteOutlineRounded />}
            disabled={saving}
            onClick={() => setIsDeleting(true)}
            sx={deleteButtonSx}
          >
            Delete offering
          </Button>
        </Box>
      </Box>

      {isEditing && (
        <OfferingForm
          open={Boolean(isEditing)}
          focusTimeline={isEditing === 'timeline'}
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

      <OfferingDeleteDialog
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
        onConfirm={handleDeleteOffering}
        title="Delete offering?"
        target={offeringLabel}
        message="This will permanently delete the offering and its groups."
        confirmLabel="Delete offering"
        loading={saving}
      />

      <OfferingDeleteDialog
        open={!!slotToDelete}
        onClose={() => setSlotToDelete(null)}
        onConfirm={handleDeleteSlot}
        title="Delete group?"
        target={
          slotToDelete
            ? `${typeLabel(slotToDelete.type)} group ${slotToDelete.groupNumber} · ${offeringLabel}`
            : ''
        }
        message="This will permanently delete this group and its meetings."
        confirmLabel="Delete group"
        loading={saving}
      />
    </PageLayout>
  );
}

const deleteButtonSx = ({ palette }) => ({
  color: palette.error.main,
  borderColor: alpha(palette.error.main, 0.4),
  background: alpha(palette.error.main, 0.06),
  '&:hover': {
    borderColor: palette.error.main,
    background: alpha(palette.error.main, 0.12),
  },
});

function OfferingDeleteDialog({
  open,
  onClose,
  onConfirm,
  title,
  target,
  message,
  confirmLabel,
  loading,
}) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <Box id={descriptionId} sx={{ overflowWrap: 'anywhere' }}>
          <Typography sx={{ mb: 1, fontWeight: 600 }}>{target}</Typography>
          <DialogContentText variant="body2">{message}</DialogContentText>
          <Typography variant="body2" sx={{ mt: 1, color: 'error.main', fontWeight: 600 }}>
            This action cannot be undone.
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button onClick={onClose} disabled={loading} color="inherit" autoFocus>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          startIcon={<DeleteOutlineRounded />}
          loading={loading}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const sectionHeader = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  flexWrap: 'wrap',
};

const groupColumns = {
  display: 'grid',
  alignItems: 'start',
  columnGap: 1.5,
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr) auto auto',
    md: '84px minmax(0, 1fr) 96px 56px',
  },
};

const meetingColumns = {
  display: 'grid',
  columnGap: 1.5,
  rowGap: 0.25,
  gridTemplateColumns: {
    xs: 'repeat(2, minmax(0, 1fr))',
    md: 'minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.5fr)',
  },
};

const groupHeading = { fontWeight: 600, color: 'text.secondary' };
const mobileMeetingLabel = { display: { xs: 'block', md: 'none' }, color: 'text.secondary' };

function GroupRows({ slots, saving, onEdit, onDelete }) {
  const menuId = useId();
  const [actions, setActions] = useState(null);

  return (
    <>
      <Box
        aria-hidden
        sx={{ ...groupColumns, display: { xs: 'none', md: 'grid' }, py: 0.75, mt: 0.5 }}
      >
        <Typography variant="caption" sx={groupHeading}>
          Group
        </Typography>
        <Box sx={meetingColumns}>
          {['Day', 'Time', 'Room'].map((label) => (
            <Typography key={label} variant="caption" sx={groupHeading}>
              {label}
            </Typography>
          ))}
        </Box>
        <Typography variant="caption" sx={groupHeading}>
          Seats
        </Typography>
        <Typography variant="caption" sx={{ ...groupHeading, textAlign: 'right' }}>
          Actions
        </Typography>
      </Box>
      <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {slots.map((slot) => {
          const triggerId = menuId + '-' + slot._id;
          const isOpen = actions?.slot._id === slot._id;
          return (
            <Box
              component="li"
              key={slot._id}
              sx={{
                ...groupColumns,
                rowGap: 0.5,
                py: 0.75,
                borderTop: rowRule,
                overflowWrap: 'anywhere',
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600, pt: 1 }}>
                Group {slot.groupNumber}
              </Typography>
              <Box
                component="ul"
                sx={{
                  p: 0,
                  pt: { md: 1 },
                  m: 0,
                  listStyle: 'none',
                  gridColumn: { xs: '1 / -1', md: 'auto' },
                  gridRow: { xs: 2, md: 'auto' },
                  minWidth: 0,
                }}
              >
                {(slot.meetings ?? []).map((meeting, index) => (
                  <Box component="li" key={index} sx={{ ...meetingColumns, pb: 0.75 }}>
                    <Typography variant="body2">
                      <Typography component="span" variant="caption" sx={mobileMeetingLabel}>
                        Day
                      </Typography>
                      {labelFor(meeting.day)}
                    </Typography>
                    <Box>
                      <Typography component="span" variant="caption" sx={mobileMeetingLabel}>
                        Time
                      </Typography>
                      <Typography variant="mono">
                        {meeting.startTime}–{meeting.endTime}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.secondary', gridColumn: { xs: '1 / -1', md: 'auto' } }}
                    >
                      <Typography component="span" variant="caption" sx={mobileMeetingLabel}>
                        Room
                      </Typography>
                      {meeting.room || 'No room'}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Typography variant="body2" sx={{ color: 'text.secondary', pt: 1 }}>
                {slot.assignedCount ?? 0} / {slot.capacity} seats
              </Typography>
              <IconButton
                id={triggerId}
                aria-label={'Actions for ' + typeLabel(slot.type) + ' Group ' + slot.groupNumber}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
                disabled={saving}
                onClick={(event) => setActions({ anchor: event.currentTarget, slot })}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setActions({ anchor: event.currentTarget, slot });
                  }
                }}
                sx={{ justifySelf: 'end', width: { xs: 44, md: 36 }, height: { xs: 44, md: 36 } }}
              >
                <MoreHorizRounded fontSize="small" />
              </IconButton>
            </Box>
          );
        })}
      </Box>
      <Menu
        anchorEl={actions?.anchor}
        open={Boolean(actions)}
        onClose={() => {
          const anchor = actions?.anchor;
          setActions(null);
          requestAnimationFrame(() => anchor?.focus());
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { id: menuId, 'aria-labelledby': actions?.anchor.id } }}
      >
        <MenuItem
          onClick={() => {
            setActions(null);
            onEdit(actions.slot);
          }}
        >
          <ListItemIcon>
            <EditOutlined fontSize="small" />
          </ListItemIcon>
          Edit group
        </MenuItem>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            setActions(null);
            onDelete(actions.slot);
          }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <DeleteOutlineRounded fontSize="small" />
          </ListItemIcon>
          Delete group
        </MenuItem>
      </Menu>
    </>
  );
}
