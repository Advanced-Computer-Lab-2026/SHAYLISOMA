// Owner: Person 8 — the courses in the draft and their lecture, tutorial and lab groups.
// Every change is saved on the server straight away, with the seat moving atomically:
// remove a course (REQ-72), choose (REQ-76), change (REQ-77) or remove (REQ-78) a group.
import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { useToast } from '../../../../hooks/useToast';
import { schedulesApi } from '../../api';
import SlotPickerDialog from './SlotPickerDialog';
import { meetingsLabel } from './slotOptions';

const COMPONENTS = [
  ['LECTURE', 'lectureHours'],
  ['TUTORIAL', 'tutorialHours'],
  ['LAB', 'labHours'],
];
const requiredTypes = (course) =>
  COMPONENTS.filter(([, field]) => (course?.[field] ?? 0) > 0).map(([type]) => type);

export default function DraftCoursesCard({
  studentId,
  schedule,
  mandatoryIds,
  readOnly,
  onChanged,
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(null); // { course, type }, kept while the dialog closes
  const [pickerOpen, setPickerOpen] = useState(false);
  const [removing, setRemoving] = useState(null); // course
  const items = (schedule?.items ?? []).filter((item) => item.course);
  const version = schedule?.version;

  async function run(action, success) {
    setBusy(true);
    try {
      const response = await action();
      toast.success(response.message ?? success);
      await onChanged();
      return true;
    } catch (requestError) {
      toast.error(requestError.message);
      // An outdated draft or a seat someone just took: show what the server has now
      await onChanged();
      return false;
    } finally {
      setBusy(false);
    }
  }

  const pick = async (group) => {
    const { course, type } = picker;
    const done = await run(
      () => schedulesApi.assignAdvisingSlot(studentId, course._id, type, group._id, version),
      'Group assigned',
    );
    if (done) setPickerOpen(false);
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6">Courses in the draft</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
          {readOnly
            ? 'The courses and groups in this schedule.'
            : 'Choose the lecture, tutorial and lab group of each course. Each change is saved straight away and the seat moves with it.'}
        </Typography>

        {items.length === 0 ? (
          <EmptyState
            title="No courses yet"
            description="Add the mandatory courses first, then other eligible courses from the list above."
          />
        ) : (
          <Stack spacing={1.5}>
            {items.map((item) => {
              const { course } = item;
              const mandatory = mandatoryIds.has(String(course._id));
              return (
                <Box
                  key={course._id}
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 3, p: 2 }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}
                  >
                    <Typography sx={{ fontWeight: 600 }}>{course.name}</Typography>
                    <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                      {course.code} · {course.creditHours} credit hours
                    </Typography>
                    {mandatory && <StatusChip status="PENDING" label="Mandatory" size="small" />}
                    <Box sx={{ flex: 1 }} />
                    {!readOnly && !mandatory && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={busy}
                        onClick={() => setRemoving(course)}
                      >
                        Remove course
                      </Button>
                    )}
                  </Stack>

                  <Stack spacing={1}>
                    {requiredTypes(course).map((type) => {
                      const assigned = item.slots.find((slot) => slot?.type === type);
                      return (
                        <Stack
                          key={type}
                          direction="row"
                          spacing={1.5}
                          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                          useFlexGap
                        >
                          <Typography sx={{ width: 80, fontWeight: 500 }}>
                            {labelFor(type)}
                          </Typography>
                          {assigned ? (
                            <Typography variant="body2" sx={{ flex: 1, minWidth: 200 }}>
                              Group {assigned.groupNumber} · {meetingsLabel(assigned)}
                            </Typography>
                          ) : (
                            <Typography
                              variant="body2"
                              sx={{ flex: 1, minWidth: 200, color: 'warning.main' }}
                            >
                              No group chosen yet
                            </Typography>
                          )}
                          {!readOnly && (
                            <>
                              <Button
                                size="small"
                                variant={assigned ? 'text' : 'outlined'}
                                disabled={busy}
                                onClick={() => {
                                  setPicker({ course, type });
                                  setPickerOpen(true);
                                }}
                              >
                                {assigned ? 'Change' : 'Choose group'}
                              </Button>
                              {assigned && (
                                <Tooltip title={`Remove the ${labelFor(type).toLowerCase()} group`}>
                                  <span>
                                    <IconButton
                                      size="small"
                                      disabled={busy}
                                      aria-label={`Remove the ${labelFor(type).toLowerCase()} group of ${course.code}`}
                                      onClick={() =>
                                        run(
                                          () =>
                                            schedulesApi.removeAdvisingSlot(
                                              studentId,
                                              course._id,
                                              type,
                                              version,
                                            ),
                                          'Group removed',
                                        )
                                      }
                                    >
                                      <CloseRounded fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              )}
                            </>
                          )}
                        </Stack>
                      );
                    })}
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>

      <SlotPickerDialog
        studentId={studentId}
        open={pickerOpen}
        course={picker?.course}
        type={picker?.type}
        busy={busy}
        onPick={pick}
        onClose={() => setPickerOpen(false)}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title={`Remove ${removing?.code} from the draft?`}
        message="Its lecture, tutorial and lab seats are released for other students."
        confirmLabel="Remove course"
        destructive
        loading={busy}
        onConfirm={async () => {
          await run(
            () => schedulesApi.removeAdvisingCourse(studentId, removing._id, version),
            'Course removed',
          );
          setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      />
    </Card>
  );
}
