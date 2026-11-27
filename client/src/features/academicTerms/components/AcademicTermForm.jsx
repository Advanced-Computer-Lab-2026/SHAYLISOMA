import { useState } from 'react';
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import FormDialog from '../../../components/common/FormDialog';
import { SEASONS } from '../../../constants/enums';
import { TIMEZONE } from '../../../constants/app';
import { optionsFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { labelAbove } from '../../../theme/fieldProps';
import { academicTermsApi } from '../api';

dayjs.extend(utc);
dayjs.extend(timezone);

const dateFields = [
  ['startDate', 'Term start'],
  ['endDate', 'Term end'],
  ['teachingStartDate', 'Teaching start'],
  ['teachingEndDate', 'Teaching end'],
  ['advisingDeadline', 'Advising deadline'],
  ['swapDeadline', 'Whole-schedule-swap deadline'],
];

// REQ-16
// REQ-17
export default function AcademicTermForm({ term, onClose, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState({
    season: term?.season ?? SEASONS.WINTER,
    academicYear: term?.academicYear ?? '',
    ...Object.fromEntries(
      dateFields.map(([field]) => [
        field,
        term ? dayjs(term[field]).tz(TIMEZONE).format('YYYY-MM-DDTHH:mm') : '',
      ]),
    ),
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  function updateField(field, value) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setMessage('');
  }

  const change = (field) => (event) => updateField(field, event.target.value);

  function changeAcademicYear(event) {
    const input = event.target;
    const { value, selectionStart } = input;
    const operation = event.nativeEvent.inputType;
    const digits = value.replace(/\D/g, '').slice(0, 8);
    const digitsBeforeCaret = Math.min(value.slice(0, selectionStart).replace(/\D/g, '').length, 8);
    const deletedSlash = !value.includes('/') && values.academicYear.replace('/', '') === value;
    // The slash is a formatting character. Backspacing over a trailing slash removes the digit.
    const year =
      deletedSlash && digits.length === 4 && operation === 'deleteContentBackward'
        ? digits.slice(0, 3)
        : digits.length >= 4
          ? `${digits.slice(0, 4)}/${digits.slice(4)}`
          : digits;
    const caret = Math.min(
      year.length,
      digitsBeforeCaret +
        Number(
          digitsBeforeCaret > 4 ||
            (digitsBeforeCaret === 4 &&
              (operation === 'deleteContentForward' ||
                (!operation?.startsWith('delete') &&
                  (!value.includes('/') || selectionStart > value.indexOf('/'))))),
        ),
    );
    updateField('academicYear', year);
    requestAnimationFrame(() => {
      if (document.activeElement === input && input.value === year) {
        input.setSelectionRange(caret, caret);
      }
    });
  }

  async function submit() {
    const fieldErrors = {};
    const input = { ...values };
    const [firstYear, secondYear] = values.academicYear.trim().split('/').map(Number);
    if (!/^\d{4}\/\d{4}$/.test(values.academicYear.trim())) {
      fieldErrors.academicYear = 'Use an academic year like 2026/2027';
    } else if (secondYear !== firstYear + 1) {
      fieldErrors.academicYear = 'Use two consecutive years, like 2026/2027';
    }
    for (const [field] of dateFields) {
      if (!values[field]) {
        fieldErrors[field] = 'Enter a date and time';
        continue;
      }
      try {
        const date = dayjs.tz(values[field], TIMEZONE);
        // Reject nonexistent Cairo clock times at the daylight-saving transition.
        if (!date.isValid() || date.format('YYYY-MM-DDTHH:mm') !== values[field]) {
          fieldErrors[field] = 'Enter a valid Cairo date and time';
        } else {
          input[field] = date.toISOString();
        }
      } catch {
        fieldErrors[field] = 'Enter a valid Cairo date and time';
      }
    }
    for (const [start, end, label] of [
      ['startDate', 'endDate', 'Term'],
      ['teachingStartDate', 'teachingEndDate', 'Teaching'],
    ]) {
      if (!fieldErrors[start] && !fieldErrors[end] && input[end] <= input[start]) {
        fieldErrors[end] = `${label} end must be after its start`;
      }
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;
    setIsSaving(true);
    setMessage('');
    try {
      if (term) {
        // Send only changed fields, preserving stored seconds and untouched concurrent edits.
        const changes = Object.fromEntries(
          Object.entries(input).filter(([field]) => {
            const original = dateFields.some(([dateField]) => dateField === field)
              ? dayjs(term[field]).tz(TIMEZONE).format('YYYY-MM-DDTHH:mm')
              : term[field];
            return values[field] !== original;
          }),
        );
        if (!Object.keys(changes).length) {
          onClose();
          return;
        }
        await academicTermsApi.update(term._id, changes);
      } else {
        await academicTermsApi.create(input);
      }
      toast.success(term ? 'Academic term updated' : 'Academic term created');
      onSaved();
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      setMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormDialog
      open
      title={term ? 'Edit academic term' : 'Create academic term'}
      submitLabel={term ? 'Save changes' : 'Create term'}
      description="Enter all dates and times in Cairo time (Africa/Cairo)."
      loading={isSaving}
      onClose={onClose}
      onSubmit={submit}
    >
      {message && <Alert severity="error">{message}</Alert>}
      <TextField
        {...labelAbove}
        select
        required
        label="Season"
        value={values.season}
        onChange={change('season')}
        disabled={isSaving}
        error={Boolean(errors.season)}
        helperText={errors.season}
      >
        {optionsFor(SEASONS).map(({ value, label }) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        {...labelAbove}
        required
        label="Academic year"
        placeholder="2026/2027"
        value={values.academicYear}
        onChange={changeAcademicYear}
        slotProps={{ ...labelAbove.slotProps, htmlInput: { inputMode: 'numeric' } }}
        disabled={isSaving}
        error={Boolean(errors.academicYear)}
        helperText={errors.academicYear}
      />
      {dateFields.map(([field, label]) => (
        <TextField
          {...labelAbove}
          key={field}
          required
          type="datetime-local"
          label={label}
          value={values[field]}
          onChange={change(field)}
          disabled={isSaving}
          error={Boolean(errors[field])}
          helperText={errors[field]}
        />
      ))}
    </FormDialog>
  );
}
