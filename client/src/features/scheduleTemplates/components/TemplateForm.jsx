import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { MAJORS } from '../../../constants/enums';
import { optionsFor, labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
import { templatesApi } from '../api';

// REQ-28, REQ-29
export default function TemplateForm({ template, terms, onClose, onSaved }) {
  const [values, setValues] = useState({
    term: template?.term?._id ?? terms.find((t) => t.isCurrent)?._id ?? '',
    major: template?.major ?? MAJORS.CS,
    semester: template?.semester ?? 3,
    groupNumber: template?.groupNumber ?? 1,
    slots: template?.slots.map((s) => s._id) ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [scope, shake] = useShake();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(
    () =>
      templatesApi.options({ term: values.term, major: values.major, semester: values.semester }),
    [values.term, values.major, values.semester],
  );
  const change = (field, value) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
      ...(['term', 'major', 'semester'].includes(field) && { slots: [] }),
    }));
    setErrors({});
    setMessage('');
  };
  async function submit() {
    if (loading || error) return;
    const issues = {};
    if (!values.term) issues.term = 'Choose an academic term';
    if (!Number.isInteger(values.semester) || values.semester < 1 || values.semester > 10)
      issues.semester = 'Use a semester from 1 to 10';
    if (!Number.isInteger(values.groupNumber) || values.groupNumber < 1)
      issues.groupNumber = 'Use a positive whole group number';
    setErrors(issues);
    if (Object.keys(issues).length) {
      shake();
      return;
    }
    setSaving(true);
    try {
      const result = template
        ? await templatesApi.update(template._id, values)
        : await templatesApi.create(values);
      toast.success(result.message);
      onSaved();
    } catch (failure) {
      setErrors(failure.fieldErrors ?? {});
      setMessage(failure.message);
      toast.error(failure);
      shake();
    } finally {
      setSaving(false);
    }
  }
  return (
    <FormDialog
      open
      title={template ? 'Edit schedule template' : 'Create schedule template'}
      submitLabel={template ? 'Save changes' : 'Create template'}
      loading={saving}
      onSubmit={submit}
      onClose={onClose}
      maxWidth="md"
    >
      <Box ref={scope} sx={{ display: 'grid', gap: 2 }}>
        {message && <Alert severity="error">{message}</Alert>}
        <Alert severity="info">
          Select one group for every required lecture, tutorial and lab. Existing student schedules
          change only when reassigned.
        </Alert>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <TextField
            {...labelAbove}
            select
            label="Academic term"
            value={values.term}
            disabled={saving}
            onChange={(e) => change('term', e.target.value)}
            error={Boolean(errors.term)}
            helperText={errors.term}
          >
            {terms.map((term) => (
              <MenuItem key={term._id} value={term._id}>
                {term.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            {...labelAbove}
            select
            label="Major"
            value={values.major}
            disabled={saving}
            onChange={(e) => change('major', e.target.value)}
          >
            {optionsFor(MAJORS).map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          {['semester', 'groupNumber'].map((field) => (
            <TextField
              {...labelAbove}
              key={field}
              type="number"
              label={field === 'semester' ? 'Semester' : 'Study group'}
              value={values[field]}
              disabled={saving}
              onChange={(e) => change(field, Number(e.target.value))}
              error={Boolean(errors[field])}
              helperText={errors[field]}
            />
          ))}
        </Box>
        <Typography variant="h6">Lecture, tutorial and lab groups</Typography>
        {loading ? (
          <LoadingState rows={4} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <Box sx={{ maxHeight: 360, overflowY: 'auto', display: 'grid', gap: 1 }}>
            {data?.slots.length === 0 && (
              <Typography sx={{ color: 'text.secondary' }}>
                No published offerings for this cohort. Ask the Administrator to publish the term’s
                offerings.
              </Typography>
            )}
            {data?.slots.map((slot) => (
              <FormControlLabel
                key={slot._id}
                disabled={saving}
                control={
                  <Checkbox
                    checked={values.slots.includes(slot._id)}
                    onChange={(e) =>
                      change(
                        'slots',
                        e.target.checked
                          ? [...values.slots, slot._id]
                          : values.slots.filter((id) => id !== slot._id),
                      )
                    }
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">
                      {slot.course.code} · {slot.course.name} · {labelFor(slot.type)} group{' '}
                      {slot.groupNumber}
                    </Typography>
                    <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                      {slot.meetings
                        .map(
                          (m) =>
                            `${labelFor(m.day)} ${m.startTime}–${m.endTime} · ${m.room || 'Room pending'}`,
                        )
                        .join(' / ')}{' '}
                      · {slot.remainingCapacity} seats
                    </Typography>
                  </Box>
                }
              />
            ))}
          </Box>
        )}
      </Box>
    </FormDialog>
  );
}
