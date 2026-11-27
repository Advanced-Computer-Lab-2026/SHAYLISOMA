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
import { liquid, sessionTone } from '../../../theme/tokens';
import { templatesApi } from '../api';

// The number inputs keep what was typed (a string) so an empty or partial value can be
// explained instead of silently becoming 0.
function cohortIssues({ semester, groupNumber, tutorialNumber }) {
  const issues = {};
  // Number('') is 0, so an empty field fails the range check too.
  const semesterValue = Number(semester);
  if (!Number.isInteger(semesterValue) || semesterValue < 1 || semesterValue > 10)
    issues.semester = 'Use a semester from 1 to 10';
  const groupValue = Number(groupNumber);
  if (!Number.isInteger(groupValue) || groupValue < 1)
    issues.groupNumber = 'Use a positive whole number, e.g. 1';
  const tutorialValue = Number(tutorialNumber);
  if (!Number.isInteger(tutorialValue) || tutorialValue < 1)
    issues.tutorialNumber = 'Use a positive whole number, e.g. 1';
  return issues;
}

// REQ-28, REQ-29
export default function TemplateForm({ template, terms, onClose, onSaved }) {
  const [values, setValues] = useState({
    term: template?.term?._id ?? terms.find((t) => t.isCurrent)?._id ?? '',
    major: template?.major ?? MAJORS.CS,
    semester: String(template?.semester ?? 3),
    groupNumber: String(template?.groupNumber ?? 1),
    tutorialNumber: String(template?.tutorialNumber ?? 1),
    slots: template?.slots.map((s) => s._id) ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [scope, shake] = useShake();
  const toast = useToast();
  const liveIssues = cohortIssues(values);
  // Only ask for offerings once the semester is valid; otherwise the field error explains why.
  const { data, loading, error, reload } = useFetch(
    () =>
      liveIssues.semester
        ? Promise.resolve({ data: null })
        : templatesApi.options({
            term: values.term,
            major: values.major,
            semester: Number(values.semester),
          }),
    [values.term, values.major, values.semester],
  );
  const fieldError = (field) => errors[field] ?? (field !== 'term' && liveIssues[field]);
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
    const issues = cohortIssues(values);
    if (!values.term) issues.term = 'Choose an academic term';
    setErrors(issues);
    // Never fail silently: say why nothing was saved.
    const blocker = Object.keys(issues).length
      ? ''
      : loading
        ? 'The offerings are still loading. Try again in a moment.'
        : error
          ? 'The offerings could not be loaded. Use “Try again” below, then save.'
          : '';
    setMessage(blocker);
    if (Object.keys(issues).length || blocker) {
      shake();
      return;
    }
    const input = {
      ...values,
      semester: Number(values.semester),
      groupNumber: Number(values.groupNumber),
      tutorialNumber: Number(values.tutorialNumber),
      // the version this editor opened: a save from an outdated tab is refused instead of
      // silently erasing the other change
      ...(template && template.version !== undefined && { version: template.version }),
    };
    setSaving(true);
    try {
      const result = template
        ? await templatesApi.update(template._id, input)
        : await templatesApi.create(input);
      toast.success(result.message);
      onSaved();
    } catch (failure) {
      setErrors(failure.fieldErrors ?? {});
      setMessage(failure.message); // shown once, in the dialog (no toast on top)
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
            error={Boolean(fieldError('term'))}
            helperText={fieldError('term')}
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
          {['semester', 'groupNumber', 'tutorialNumber'].map((field) => (
            <TextField
              {...labelAbove}
              key={field}
              type="number"
              label={
                { semester: 'Semester', groupNumber: 'Group', tutorialNumber: 'Tutorial' }[field]
              }
              value={values[field]}
              disabled={saving}
              onChange={(e) => change(field, e.target.value)}
              error={Boolean(fieldError(field))}
              helperText={fieldError(field)}
              slotProps={{
                ...labelAbove.slotProps,
                htmlInput: { min: 1, step: 1, ...(field === 'semester' && { max: 10 }) },
              }}
            />
          ))}
        </Box>
        <Typography variant="h6">Lecture, tutorial and lab groups</Typography>
        {liveIssues.semester ? (
          <Typography sx={{ color: 'text.secondary' }}>
            Enter a semester from 1 to 10 to see its published offerings.
          </Typography>
        ) : loading ? (
          <LoadingState rows={4} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <Box sx={{ maxHeight: 360, overflowY: 'auto', display: 'grid', gap: 1, p: 0.5 }}>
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
                // Each group is a glass tile; once picked it turns whiter, edged with its session colour
                sx={{
                  ...liquid.tile,
                  m: 0,
                  pr: 2,
                  py: 0.75,
                  borderRadius: '14px',
                  alignItems: 'flex-start',
                  '& .MuiCheckbox-root': { mt: 0.25 },
                  ...(values.slots.includes(slot._id) && {
                    bgcolor: 'common.white',
                    borderColor: sessionTone(slot.type).bg,
                  }),
                }}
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
                  <Box sx={{ py: 0.75 }}>
                    <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                      {slot.course.name}
                    </Typography>
                    <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                      <Typography component="span" variant="mono" sx={{ fontSize: 'inherit' }}>
                        {slot.course.code}
                      </Typography>{' '}
                      · {labelFor(slot.type)} group {slot.groupNumber}
                    </Typography>
                    <Typography
                      variant="mono"
                      component="p"
                      sx={{ color: 'text.secondary', fontSize: '0.75rem', mt: 0.25 }}
                    >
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
