import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, Panel, Progress } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { SessionPill } from '../../courses/components/SessionPills';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { monoFamily, palette, tones } from '../../../theme/tokens';
import OfferingForm from '../components/OfferingForm';
import SlotForm from '../components/SlotForm';
import AddGroupRow from '../components/AddGroupRow';
import OfferingWeek from '../components/OfferingWeek';
import { ORDINALS, periodOf } from '../components/weekPeriods';
import { SESSION_TYPES, missingTypes, neededTypes } from '../components/offeringReadiness';

const typeLabel = (type) => SESSION_TYPES.find(([value]) => value === type)?.[1] ?? type;

// REQ-22
// REQ-25
// REQ-26
// REQ-27
// The groups by session type (each with an inline add-group row), a small week of where they sit;
// on the right the black "ready to publish?" checklist and the offering's details.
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
  // The session type whose add-group row is open (null = the first missing type)
  const [adding, setAdding] = useState(null);
  const [draft, setDraft] = useState(null);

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

  // REQ-25: one new group, created through the offering update (slots without an _id are added)
  const handleAddGroup = async (slot) => {
    setSaving(true);
    try {
      await offeringsApi.update(id, { slots: [slot] });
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

  const slots = offering.slots ?? [];
  const needed = neededTypes(courseInfo);
  const missing = missingTypes(courseInfo, slots);
  // Every needed type, plus any other type that already has groups
  const shownTypes = SESSION_TYPES.map(([type]) => type).filter(
    (type) => needed.includes(type) || slots.some((slot) => slot.type === type),
  );
  const openType = adding ?? missing[0] ?? null;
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
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course offerings', to: '/course-offerings' },
        {
          label: [courseInfo?.code, termInfo?.name].filter(Boolean).join(' · ') || 'Details',
        },
      ]}
      actions={
        // A fragment: the header's wrapping row lays the buttons out
        <>
          <StatusChip
            status={offering.isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}
            label={offering.isPublished ? 'Published' : 'Unpublished'}
          />
          <Button variant="outlined" onClick={() => setIsEditing(true)}>
            Edit details
          </Button>
          <Button
            variant="outlined"
            color="error"
            onClick={() => setIsDeleting(true)}
            disabled={saving}
          >
            Delete offering
          </Button>
        </>
      }
    >
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Panel
          aria-label="Groups"
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, gap: 1.5 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
              Groups
            </Typography>
            <Typography sx={{ ml: 'auto', fontSize: 13, color: 'text.secondary' }}>
              {weeklyText}
            </Typography>
          </Box>
          <Box
            sx={{
              flexShrink: 1,
              minHeight: 0,
              maxHeight: { lg: '58%' },
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
            }}
          >
            {shownTypes.length === 0 && (
              <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                {courseInfo ? 'This course has no weekly sessions.' : 'Loading the course…'}
              </Typography>
            )}
            {shownTypes.map((type) => {
              const ofType = slots
                .filter((slot) => slot.type === type)
                .sort((a, b) => a.groupNumber - b.groupNumber);
              const isNeeded = needed.includes(type);
              return (
                <Box key={type} component="section" aria-label={`${typeLabel(type)} groups`}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
                    <SessionPill type={type}>{typeLabel(type)}</SessionPill>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                      {ofType.length} {ofType.length === 1 ? 'group' : 'groups'}
                    </Typography>
                    {isNeeded && (
                      <Tag tone={ofType.length ? 'green' : 'red'}>
                        {ofType.length ? 'Enough' : 'Add at least one'}
                      </Tag>
                    )}
                    {openType !== type && (
                      <Link
                        component="button"
                        type="button"
                        onClick={() => {
                          setAdding(type);
                          setDraft(null);
                        }}
                        sx={{ ml: 'auto', fontSize: 13, fontWeight: 600 }}
                      >
                        + Add {typeLabel(type).toLowerCase()} group
                      </Link>
                    )}
                  </Box>
                  {ofType.length > 0 && (
                    <GroupTable
                      slots={ofType}
                      saving={saving}
                      onEdit={setSlotToEdit}
                      onDelete={setSlotToDelete}
                    />
                  )}
                  {openType === type && (
                    <Box sx={{ mt: 1 }}>
                      <AddGroupRow
                        key={`${type}-${slots.length}`}
                        type={type}
                        label={typeLabel(type)}
                        existing={ofType}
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
          <Box
            sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pt: 0.5, borderTop: rowRule }}
          >
            <Typography sx={{ fontSize: 13, fontWeight: 600, pt: 1 }}>
              Where the groups sit
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', pt: 1 }}>
              Dashed = the group you are adding
            </Typography>
          </Box>
          <OfferingWeek
            slots={slots}
            draft={draft && draft.type === openType ? draft : null}
            sx={{ flex: 1, minHeight: 200 }}
          />
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Deleting a group is blocked while students or schedule groups use it.
          </Typography>
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}>
          <PublishChecklist
            offering={offering}
            slots={slots}
            needed={needed}
            missing={missing}
            courseLoaded={Boolean(courseInfo)}
            saving={saving}
            onTogglePublish={handleTogglePublish}
          />
          <OfferingFacts offering={offering} slots={slots} course={courseInfo} term={termInfo} />
        </Box>
      </Box>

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

// One session type's groups: day, period and time, room, seats, then Edit / Delete
function GroupTable({ slots, saving, onEdit, onDelete }) {
  const th = {
    textAlign: 'left',
    fontSize: 13,
    fontWeight: 600,
    color: 'text.secondary',
    px: 1.25,
    py: 0.75,
    whiteSpace: 'nowrap',
  };
  const td = { px: 1.25, py: 0.875, borderTop: rowRule, fontSize: 14, verticalAlign: 'middle' };
  return (
    <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          {['Group', 'Day', 'Time', 'Room', 'Seats'].map((label) => (
            <Box component="th" key={label} scope="col" sx={th}>
              {label}
            </Box>
          ))}
          <Box component="th" scope="col" sx={th}>
            <Box component="span" sx={visuallyHidden}>
              Actions
            </Box>
          </Box>
        </tr>
      </thead>
      <tbody>
        {slots.map((slot) => {
          const name = `${typeLabel(slot.type).toLowerCase()} group ${slot.groupNumber}`;
          const meetings = slot.meetings ?? [];
          const filled = slot.capacity ? Math.min(1, (slot.assignedCount ?? 0) / slot.capacity) : 0;
          return (
            <tr key={slot._id}>
              <Box component="td" sx={{ ...td, fontWeight: 600 }}>
                G{slot.groupNumber}
              </Box>
              <Box component="td" sx={td}>
                {meetings.map((m, i) => (
                  <Box key={i}>{labelFor(m.day)}</Box>
                ))}
              </Box>
              <Box component="td" sx={{ ...td, fontFamily: monoFamily, fontSize: 13 }}>
                {meetings.map((m, i) => (
                  <Box key={i} sx={{ whiteSpace: 'nowrap' }}>
                    {ORDINALS[periodOf(m.startTime)]} · {m.startTime}–{m.endTime}
                  </Box>
                ))}
              </Box>
              <Box component="td" sx={{ ...td, fontFamily: monoFamily, fontSize: 13 }}>
                {meetings.map((m, i) => (
                  <Box key={i}>{m.room || 'No room'}</Box>
                ))}
              </Box>
              <Box component="td" sx={td}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Progress value={filled} sx={{ width: 64, flexShrink: 0 }} />
                  <Box
                    component="span"
                    sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                  >
                    {slot.assignedCount ?? 0} / {slot.capacity}
                  </Box>
                </Box>
              </Box>
              <Box component="td" sx={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => onEdit(slot)}
                  aria-label={`Edit ${name}`}
                  sx={{ mr: 0.75 }}
                >
                  Edit
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  onClick={() => onDelete(slot)}
                  disabled={saving}
                  aria-label={`Delete ${name}`}
                >
                  Delete
                </Button>
              </Box>
            </tr>
          );
        })}
      </tbody>
    </Box>
  );
}

function Check({ ok, label, value }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        py: 1.125,
        fontSize: 14,
        borderTop: '1px solid rgba(255,255,255,.1)',
        '&:first-of-type': { borderTop: 0 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 20,
          height: 20,
          borderRadius: '50%',
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          bgcolor: ok ? tones.green.solid : palette.ember[500],
          color: palette.ink[900],
        }}
      >
        {ok ? (
          <CheckRounded sx={{ fontSize: 14 }} />
        ) : (
          <PriorityHighRounded sx={{ fontSize: 14 }} />
        )}
      </Box>
      <span>{label}</span>
      <Box component="b" sx={{ ml: 'auto', fontWeight: 600, whiteSpace: 'nowrap' }}>
        {value}
      </Box>
    </Box>
  );
}

// The black card: what publishing needs, and the publish / unpublish action
function PublishChecklist({
  offering,
  slots,
  needed,
  missing,
  courseLoaded,
  saving,
  onTogglePublish,
}) {
  const blocked = !offering.isPublished && (!courseLoaded || missing.length > 0);
  return (
    <InkPanel aria-label="Ready to publish">
      <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mb: 0.5 }}>
        {offering.isPublished ? 'Published to students' : 'Ready to publish?'}
      </Typography>
      <Box>
        {needed.map((type) => {
          const count = slots.filter((slot) => slot.type === type).length;
          return (
            <Check
              key={type}
              ok={count > 0}
              label={`${typeLabel(type)} group`}
              value={count || 'Missing'}
            />
          );
        })}
        <Check
          ok={(offering.instructors ?? []).length > 0}
          label="Instructor set"
          value={(offering.instructors ?? []).length ? '' : 'Not yet'}
        />
        <Check
          ok={(offering.eligibleGroups ?? []).length > 0}
          label="Open to a student group"
          value={(offering.eligibleGroups ?? []).length ? '' : 'Not yet'}
        />
      </Box>
      <Button
        fullWidth
        variant={offering.isPublished ? 'outlined' : 'contained'}
        color={offering.isPublished ? 'inherit' : 'secondary'}
        disabled={saving || blocked}
        onClick={onTogglePublish}
        sx={{
          mt: 1.5,
          ...(offering.isPublished
            ? { color: '#FFFFFF' }
            : {
                bgcolor: palette.ember[500],
                color: palette.ink[900],
                '&:hover': { bgcolor: palette.ember[300] },
                '&.Mui-disabled': {
                  bgcolor: 'rgba(255,255,255,.16)',
                  color: 'rgba(255,255,255,.55)',
                },
              }),
        }}
      >
        {offering.isPublished ? 'Unpublish offering' : 'Publish offering'}
      </Button>
      {blocked && courseLoaded && (
        <Typography
          sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.72)', textAlign: 'center', mt: 0.75 }}
        >
          Add {missing.map((type) => `a ${typeLabel(type).toLowerCase()}`).join(' and ')} group to
          publish
        </Typography>
      )}
    </InkPanel>
  );
}

function OfferingFacts({ offering, slots, course, term }) {
  const capacity = slots.reduce((sum, slot) => sum + (slot.capacity || 0), 0);
  const assigned = slots.reduce((sum, slot) => sum + (slot.assignedCount || 0), 0);
  const lines = [
    [
      'Course',
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
        {course ? `${course.code} · ${course.creditHours} hrs` : '—'}
      </Box>,
    ],
    ['Term', term?.name || '—'],
    ['Instructors', offering.instructors?.join(', ') || '—'],
    [
      'Open to',
      offering.eligibleGroups?.map((g) => `${g.major} · semester ${g.semester}`).join(', ') || '—',
    ],
    ['Seats taken, all groups', `${assigned} / ${capacity}`],
  ];
  return (
    <Panel
      aria-label="Details"
      sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}
    >
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
        Details
      </Typography>
      {lines.map(([label, value]) => (
        <Box
          key={label}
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
          <Box component="span" sx={{ color: 'text.secondary', fontSize: 13 }}>
            {label}
          </Box>
          <Box component="b" sx={{ fontWeight: 600, textAlign: 'right' }}>
            {value}
          </Box>
        </Box>
      ))}
    </Panel>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};
