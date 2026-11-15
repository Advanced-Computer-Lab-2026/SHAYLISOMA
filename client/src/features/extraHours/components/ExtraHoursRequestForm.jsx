import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import InputBase from '@mui/material/InputBase';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { InkNumber, InkPanel, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import StatusChip from '../../../components/common/StatusChip';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { monoFamily, palette } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';
import { extraHoursApi } from '../api';

const stepTitleSx = { fontSize: 16, fontWeight: 600 };
const noteSx = { fontSize: 13, color: 'text.secondary' };

const NEXT_STEPS = [
  'The Coordinator approves or rejects',
  'The student chooses how to pay',
  'The hours are added to the limit',
  'You add the courses and process',
];

/**
 * REQ-83: the whole request page below the header. Left, three numbered steps: who it is for
 * (`who`, the page's student lookup), which courses and how many extra hours, and the Advisor's
 * graduating-within-one-year declaration. Right, the black cost card with the submit action and
 * what happens next. `options` is null until a student is loaded.
 */
export default function ExtraHoursRequestForm({ options, who }) {
  const [graduating, setGraduating] = useState('');
  const [selected, setSelected] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [scope, shake] = useShake();
  const toast = useToast();
  const courses = options?.courses ?? [];
  const lines = courses.filter((course) => selected[course._id] !== undefined);
  const hoursOf = (course) => Number(selected[course._id] || 0);
  const requestedHours = lines.reduce((sum, course) => sum + hoursOf(course), 0);
  const total = lines.reduce((sum, course) => sum + hoursOf(course) * course.pricePerHour, 0);
  // One cost line per price (new and repeated courses are priced differently)
  const priceLines = [false, true]
    .map((isRepeated) => {
      const group = lines.filter((course) => course.isRepeated === isRepeated);
      if (!group.length) return null;
      const hours = group.reduce((sum, course) => sum + hoursOf(course), 0);
      return {
        key: isRepeated ? 'repeated' : 'new',
        label: `${hours} ${isRepeated ? 'repeated' : 'new'} hour${hours === 1 ? '' : 's'} × ${formatMoney(group[0].pricePerHour)}`,
        amount: group.reduce((sum, course) => sum + hoursOf(course) * course.pricePerHour, 0),
      };
    })
    .filter(Boolean);
  const disabled = !options || saving || submitted;

  async function submit() {
    if (!options) return;
    const nextErrors = {};
    if (graduating === '') nextErrors.isGraduatingWithinOneYear = 'Select Yes or No';
    if (!lines.length) nextErrors.courses = 'Select at least one course';
    lines.forEach((course, index) => {
      const hours = Number(selected[course._id]);
      if (!Number.isFinite(hours) || hours <= 0 || hours > course.creditHours)
        nextErrors[`courses.${index}.requestedHours`] =
          `Enter more than 0 and at most ${course.creditHours} hours`;
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      shake();
      return;
    }
    setSaving(true);
    try {
      await extraHoursApi.create({
        studentId: options.student.studentId,
        isGraduatingWithinOneYear: graduating === 'YES',
        courses: lines.map((course) => ({
          course: course._id,
          requestedHours: Number(selected[course._id]),
        })),
      });
      setSubmitted(true);
      toast.success('Extra-hours request submitted');
    } catch (error) {
      setErrors({ ...error.fieldErrors, form: error.message });
      toast.error(error);
      shake();
    } finally {
      setSaving(false);
    }
  }

  return (
    // Not a <form>: step 1 holds the page's own student-lookup form
    <Box
      ref={scope}
      className="page-fill"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 360px' },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' },
      }}
    >
      <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 1, minHeight: 0, p: 3 }}>
        <Typography component="h2" sx={stepTitleSx}>
          1 · Who is it for
        </Typography>
        {who}

        <Typography component="h2" sx={{ ...stepTitleSx, mt: 1.5 }}>
          2 · Which courses need the extra hours
        </Typography>
        <Typography sx={noteSx}>
          Requests cannot exceed the standard allowance plus 3 hours unless graduating within one
          year. The total limit is 34 hours. Probation students cannot receive extra hours.
        </Typography>
        {!options ? (
          <Typography sx={{ ...noteSx, py: 1 }}>
            Load a student to see the published courses they are eligible for.
          </Typography>
        ) : !courses.length ? (
          <Alert severity="info">
            No eligible published courses are available for this student.
          </Alert>
        ) : (
          <Box
            role="group"
            aria-label="Courses"
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            {courses.map((course) => {
              const picked = selected[course._id] !== undefined;
              const index = lines.findIndex((line) => line._id === course._id);
              const fieldError =
                errors[`courses.${index}.requestedHours`] || errors[`courses.${index}.course`];
              return (
                <Box
                  key={course._id}
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 1.5,
                    rowGap: 0.5,
                    px: 1.5,
                    py: 1,
                    borderRadius: '16px',
                    border: picked ? `1.5px solid ${palette.ink[900]}` : '1.5px solid transparent',
                    bgcolor: picked ? '#FFFFFF' : 'rgba(255,255,255,.6)',
                  }}
                >
                  <Checkbox
                    disabled={disabled}
                    checked={picked}
                    slotProps={{
                      input: { 'aria-label': `${course.code} · ${course.name}` },
                    }}
                    onChange={(event) =>
                      setSelected((current) => {
                        const next = { ...current };
                        if (event.target.checked) next[course._id] = '';
                        else delete next[course._id];
                        return next;
                      })
                    }
                    sx={{ p: 0.5 }}
                  />
                  <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
                    <Box sx={{ fontWeight: 600 }}>{course.name}</Box>
                    <Box sx={{ fontFamily: monoFamily, fontSize: 12.5, color: 'text.secondary' }}>
                      {course.code} · {course.creditHours} credit hours
                    </Box>
                  </Box>
                  <StatusChip
                    status={course.isRepeated ? 'REJECTED' : 'INACTIVE'}
                    label={course.isRepeated ? 'Repeated' : 'New course'}
                    size="small"
                  />
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.75,
                      fontFamily: monoFamily,
                      fontSize: 13,
                      color: picked ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {formatMoney(course.pricePerHour)} ×
                    {picked ? (
                      <InputBase
                        type="number"
                        value={selected[course._id]}
                        disabled={disabled}
                        placeholder="hrs"
                        error={Boolean(fieldError)}
                        onChange={(event) =>
                          setSelected({ ...selected, [course._id]: event.target.value })
                        }
                        inputProps={{
                          min: 0,
                          max: course.creditHours,
                          step: 'any',
                          'aria-label': `Extra hours for ${course.code}`,
                          'aria-invalid': Boolean(fieldError),
                        }}
                        sx={{
                          width: 64,
                          height: 32,
                          px: 1,
                          borderRadius: '10px',
                          fontFamily: monoFamily,
                          fontSize: 13,
                          border: '1px solid',
                          borderColor: fieldError ? 'error.main' : 'rgba(17,17,17,.15)',
                        }}
                      />
                    ) : (
                      <span>{course.creditHours}</span>
                    )}
                  </Box>
                  {picked && (
                    <Typography
                      sx={{
                        flexBasis: '100%',
                        pl: 5,
                        fontSize: 12.5,
                        color: fieldError ? 'error.main' : 'text.secondary',
                      }}
                    >
                      {fieldError || `Up to ${course.creditHours} hours`}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Box>
        )}
        {errors.courses && <Alert severity="error">{errors.courses}</Alert>}

        <Typography component="h2" sx={{ ...stepTitleSx, mt: 1.5 }}>
          3 · Graduating within one year?
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={graduating}
            disabled={disabled}
            onChange={(_event, next) => next !== null && setGraduating(next)}
            aria-label="Graduating within one year?"
          >
            <ToggleButton value="YES">Yes</ToggleButton>
            <ToggleButton value="NO">No</ToggleButton>
          </ToggleButtonGroup>
          <Typography
            sx={{
              ...noteSx,
              color: errors.isGraduatingWithinOneYear ? 'error.main' : 'text.secondary',
            }}
          >
            {errors.isGraduatingWithinOneYear ||
              'Advisor declaration; this is not independently verified graduation status.'}
          </Typography>
        </Box>
        {errors.form && <Alert severity="error">{errors.form}</Alert>}
      </Panel>

      <Box
        component="aside"
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}
      >
        <InkPanel aria-label="Cost">
          <InkNumber
            label={
              options ? `${options.student.fullName.split(' ')[0]} would pay` : 'Estimated cost'
            }
            value={formatMoney(total)}
          />
          <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mb: 1 }}>
            for {requestedHours} extra credit hour{requestedHours === 1 ? '' : 's'}
            {options
              ? ` · ${options.scheduledHours + requestedHours} in total with the saved draft`
              : ''}
          </Typography>
          {priceLines.map((line) => (
            <Box
              key={line.key}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                py: 1,
                fontSize: 14,
                borderTop: '1px solid rgba(255,255,255,.1)',
              }}
            >
              <span>{line.label}</span>
              <Box component="b" sx={{ fontFamily: monoFamily, fontWeight: 500 }}>
                {formatMoney(line.amount)}
              </Box>
            </Box>
          ))}
          {options && (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                py: 1,
                fontSize: 14,
                borderTop: '1px solid rgba(255,255,255,.1)',
              }}
            >
              <Box component="span" sx={{ color: 'rgba(255,255,255,.72)' }}>
                Standard allowance · saved draft
              </Box>
              <Box component="b" sx={{ fontFamily: monoFamily, fontWeight: 500 }}>
                {options.standardAllowance ?? 'Unavailable'} · {options.scheduledHours} hrs
              </Box>
            </Box>
          )}
          {submitted ? (
            <Alert severity="success" sx={{ mt: 1.5 }}>
              Extra-hours request submitted for Coordinator review.
            </Alert>
          ) : (
            <Button
              fullWidth
              onClick={submit}
              variant="contained"
              loading={saving}
              disabled={!options || !courses.length}
              sx={{
                mt: 1.5,
                bgcolor: palette.ember[500],
                color: palette.ink[900],
                '&:hover': { bgcolor: palette.ember[300] },
              }}
            >
              Send to the coordinator
            </Button>
          )}
        </InkPanel>

        <Panel sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.5 }}>
            What happens next
          </Typography>
          <Box
            component="ol"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {NEXT_STEPS.map((step, index) => (
              <Box
                component="li"
                key={step}
                sx={{
                  flex: '1 1 auto',
                  maxHeight: 72,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  py: 1,
                  fontSize: 14,
                  borderTop: rowRule,
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 24,
                    height: 24,
                    flexShrink: 0,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    fontWeight: 600,
                    bgcolor: index === 0 ? palette.ink[900] : 'rgba(17,17,17,.07)',
                    color: index === 0 ? '#FFFFFF' : 'text.primary',
                  }}
                >
                  {index + 1}
                </Box>
                {step}
              </Box>
            ))}
          </Box>
          <Typography sx={{ ...noteSx, mt: 1 }}>
            The schedule can’t be processed while the request waits for the Coordinator.
          </Typography>
        </Panel>
      </Box>
    </Box>
  );
}
