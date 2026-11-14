import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { formatMoney } from '../../../utils/format';
import { extraHoursApi } from '../api';

// REQ-83: Advisor declaration and requested extra hours per selected course.
export default function ExtraHoursRequestForm({ options }) {
  const [graduating, setGraduating] = useState('');
  const [selected, setSelected] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [scope, shake] = useShake();
  const toast = useToast();
  const lines = options.courses.filter((course) => selected[course._id] !== undefined);
  const requestedHours = lines.reduce((sum, course) => sum + Number(selected[course._id] || 0), 0);
  const total = lines.reduce(
    (sum, course) => sum + Number(selected[course._id] || 0) * course.pricePerHour,
    0,
  );

  async function submit(event) {
    event.preventDefault();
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

  if (submitted)
    return <Alert severity="success">Extra-hours request submitted for Coordinator review.</Alert>;

  return (
    <Card>
      <CardContent>
        <Box component="form" onSubmit={submit} ref={scope} noValidate>
          <Stack spacing={2}>
            <Typography variant="h6">{options.student.fullName}</Typography>
            <Typography variant="mono">{options.student.studentId}</Typography>
            <Typography>
              Standard allowance: {options.standardAllowance ?? 'Unavailable'} hours · Saved draft:{' '}
              {options.scheduledHours} hours
            </Typography>
            <TextField
              select
              label="Graduating within one year?"
              value={graduating}
              disabled={saving}
              onChange={(event) => setGraduating(event.target.value)}
              error={Boolean(errors.isGraduatingWithinOneYear)}
              helperText={
                errors.isGraduatingWithinOneYear ||
                'Advisor declaration; this is not independently verified graduation status.'
              }
            >
              <MenuItem value="YES">Yes</MenuItem>
              <MenuItem value="NO">No</MenuItem>
            </TextField>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Select courses and the extra hours requested for each. Requests cannot exceed the
              standard allowance plus 3 hours unless graduating within one year. The total limit is
              34 hours. Probation students cannot receive extra hours.
            </Typography>
            {!options.courses.length && (
              <Alert severity="info">
                No eligible published courses are available for this student.
              </Alert>
            )}
            {options.courses.map((course) => {
              const index = lines.findIndex((line) => line._id === course._id);
              const fieldError =
                errors[`courses.${index}.requestedHours`] || errors[`courses.${index}.course`];
              return (
                <Stack key={course._id} spacing={1}>
                  <FormControlLabel
                    label={`${course.code} · ${course.name} · ${course.creditHours} credit hours`}
                    control={
                      <Checkbox
                        disabled={saving}
                        checked={selected[course._id] !== undefined}
                        onChange={(event) =>
                          setSelected((current) => {
                            const next = { ...current };
                            if (event.target.checked) next[course._id] = '';
                            else delete next[course._id];
                            return next;
                          })
                        }
                      />
                    }
                  />
                  {selected[course._id] !== undefined && (
                    <>
                      <TextField
                        type="number"
                        label={`Extra hours for ${course.code}`}
                        value={selected[course._id]}
                        disabled={saving}
                        error={Boolean(fieldError)}
                        helperText={fieldError || `Up to ${course.creditHours} hours`}
                        slotProps={{ htmlInput: { min: 0, max: course.creditHours, step: 'any' } }}
                        onChange={(event) =>
                          setSelected({ ...selected, [course._id]: event.target.value })
                        }
                      />
                      <Typography variant="mono">
                        {course.isRepeated ? 'Repeated course' : 'New course'} ·{' '}
                        {formatMoney(course.pricePerHour)} / hour ·{' '}
                        {formatMoney(Number(selected[course._id] || 0) * course.pricePerHour)}
                      </Typography>
                    </>
                  )}
                </Stack>
              );
            })}
            {errors.courses && <Alert severity="error">{errors.courses}</Alert>}
            {errors.form && <Alert severity="error">{errors.form}</Alert>}
            <Typography variant="mono">
              {requestedHours} extra hours · Estimated total {formatMoney(total)}
            </Typography>
            <Button
              type="submit"
              variant="contained"
              loading={saving}
              disabled={!options.courses.length}
            >
              Submit extra-hours request
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
