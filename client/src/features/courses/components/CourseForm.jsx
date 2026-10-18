import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { COURSE_TYPES, FACULTY, MAJORS, SEASONS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { Stagger, StaggerItem } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
import { liquid } from '../../../theme/tokens';
import { coursesApi } from '../api';

const initialValues = {
  code: '',
  name: '',
  creditHours: '',
  type: COURSE_TYPES.CORE,
  faculty: FACULTY,
  majors: [],
  recommendedSemester: '',
  offeringSeasons: [],
  prerequisites: '',
  lectureHours: '0',
  tutorialHours: '0',
  labHours: '0',
};
const hourFields = [
  ['creditHours', 'Credit hours'],
  ['lectureHours', 'Lecture hours'],
  ['tutorialHours', 'Tutorial hours'],
  ['labHours', 'Lab hours'],
];
const normalizeCode = (value) =>
  value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/^([A-Z]+)(\d)/, '$1 $2');
const codePattern = /^[A-Z]{2,5} \d{3,4}$/;

// A group of related fields on a glass tile inside the form card
function FormSection({ index, title, columns = 2, children }) {
  return (
    <StaggerItem
      index={index}
      component="fieldset"
      sx={{ ...liquid.tile, m: 0, minWidth: 0, borderRadius: '16px', p: { xs: 2, md: 2.5 } }}
    >
      <Typography
        component="legend"
        variant="overline"
        sx={{ float: 'left', width: '100%', p: 0, mb: 1.5, color: 'text.primary', fontWeight: 600 }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          clear: 'both',
          display: 'grid',
          gap: 2,
          gridTemplateColumns: {
            xs: '1fr',
            sm: columns > 2 ? '1fr 1fr' : '1fr',
            md: `repeat(${columns}, minmax(0, 1fr))`,
          },
        }}
      >
        {children}
      </Box>
    </StaggerItem>
  );
}

// REQ-18
// REQ-20
export default function CourseForm({ course, onCreated, onSaved }) {
  const toast = useToast();
  const formRef = useRef(null);
  function revealErrors() {
    // Errors above the submit button can be outside the viewport on smaller screens.
    requestAnimationFrame(() => {
      const invalidField = formRef.current?.querySelector('[aria-invalid="true"]');
      if (invalidField) {
        invalidField.scrollIntoView({ block: 'center' });
        invalidField.focus({ preventScroll: true });
      } else {
        formRef.current?.scrollIntoView({ block: 'start' });
      }
    });
  }
  const [values, setValues] = useState(() =>
    course
      ? {
          ...initialValues,
          ...Object.fromEntries(
            Object.keys(initialValues).map((field) => [
              field,
              course[field] ?? initialValues[field],
            ]),
          ),
          ...Object.fromEntries(hourFields.map(([field]) => [field, String(course[field] ?? 0)])),
          recommendedSemester: String(course.recommendedSemester ?? ''),
          prerequisites: (course.prerequisites ?? []).join(', '),
        }
      : initialValues,
  );
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const fieldProps = (field) => ({
    ...labelAbove,
    value: values[field],
    disabled: isSaving,
    error: Boolean(errors[field]),
    helperText: errors[field],
    onChange: (event) => {
      setValues((previous) => ({ ...previous, [field]: event.target.value }));
      setErrors((previous) => ({ ...previous, [field]: undefined }));
      setMessage('');
    },
  });

  async function submit(event) {
    event.preventDefault();
    if (isSaving) return;
    const input = {
      ...values,
      code: normalizeCode(values.code),
      name: values.name.trim(),
      recommendedSemester: Number(values.recommendedSemester),
      prerequisites: values.prerequisites.trim()
        ? values.prerequisites.split(',').map(normalizeCode)
        : [],
    };
    const fieldErrors = {};
    if (!codePattern.test(input.code)) fieldErrors.code = 'Use a course code like CSEN 301';
    if (!input.name) fieldErrors.name = 'Enter a course name';
    for (const [field] of hourFields) {
      input[field] = Number(values[field]);
      if (values[field].trim() === '' || !Number.isFinite(input[field]) || input[field] < 0) {
        fieldErrors[field] = 'Enter a number of hours greater than or equal to zero';
      } else if (field === 'creditHours' && !Number.isInteger(input[field])) {
        fieldErrors[field] = 'Credit hours must be a whole number';
      }
    }
    if (
      !Number.isInteger(input.recommendedSemester) ||
      input.recommendedSemester < 1 ||
      input.recommendedSemester > 10
    ) {
      fieldErrors.recommendedSemester = 'Enter a semester from 1 to 10';
    }
    if (!input.majors.length) fieldErrors.majors = 'Select at least one major';
    if (!input.offeringSeasons.length) fieldErrors.offeringSeasons = 'Select at least one season';
    if (input.prerequisites.some((code) => !codePattern.test(code))) {
      fieldErrors.prerequisites =
        'Separate valid course codes with commas, for example CSEN 102, CSEN 202';
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) {
      toast.error('Please fix the highlighted fields');
      revealErrors();
      return;
    }
    setIsSaving(true);
    setMessage('');
    try {
      if (course) {
        const changes = Object.fromEntries(
          Object.entries(input).filter(
            ([field, value]) => JSON.stringify(value) !== JSON.stringify(course[field]),
          ),
        );
        if (!Object.keys(changes).length) {
          onSaved(course);
          return;
        }
        const { data } = await coursesApi.update(course._id, changes);
        toast.success('Course updated');
        onSaved(data);
      } else {
        const { data } = await coursesApi.create(input);
        toast.success('Course created');
        onCreated(data);
      }
    } catch (error) {
      // Array errors belong under the whole multi-select or prerequisite input.
      setErrors(
        Object.fromEntries(
          Object.entries(error.fieldErrors ?? {}).map(([field, text]) => [
            field.split('.')[0],
            text,
          ]),
        ),
      );
      setMessage(error.message);
      toast.error(error);
      revealErrors();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card ref={formRef} component="form" noValidate onSubmit={submit} sx={{ p: { xs: 2, md: 3 } }}>
      {message && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}
      <Stagger sx={{ display: 'grid', gap: 2 }}>
        <FormSection index={0} title="Course">
          <TextField {...fieldProps('code')} required label="Course code" placeholder="CSEN 301" />
          <TextField {...fieldProps('name')} required label="Course name" />
          <TextField {...fieldProps('type')} select required label="Course type">
            {optionsFor(COURSE_TYPES).map(({ value, label }) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            {...labelAbove}
            label="Faculty"
            value={FACULTY}
            slotProps={{ ...labelAbove.slotProps, input: { readOnly: true } }}
          />
        </FormSection>
        <FormSection index={1} title="Programme" columns={3}>
          {[
            ['majors', 'Majors', MAJORS],
            ['offeringSeasons', 'Offering seasons', SEASONS],
          ].map(([field, label, enumValues]) => {
            // Several can be picked, so each option has a checkbox and the menu stays open
            const options = optionsFor(enumValues);
            const nameOf = (value) =>
              options.find((option) => option.value === value)?.label ?? value;
            return (
              <TextField
                {...fieldProps(field)}
                key={field}
                select
                required
                label={label}
                slotProps={{
                  ...labelAbove.slotProps,
                  select: {
                    multiple: true,
                    renderValue: (selected) => selected.map(nameOf).join(', '),
                  },
                }}
              >
                {options.map(({ value, label: optionLabel }) => (
                  <MenuItem key={value} value={value} sx={{ py: 0.25 }}>
                    <Checkbox
                      size="small"
                      checked={values[field].includes(value)}
                      sx={{ ml: -1 }}
                    />
                    <ListItemText primary={optionLabel} />
                  </MenuItem>
                ))}
              </TextField>
            );
          })}
          <TextField
            {...fieldProps('recommendedSemester')}
            select
            required
            label="Recommended semester"
          >
            {Array.from({ length: 10 }, (_, index) => index + 1).map((semester) => (
              <MenuItem key={semester} value={String(semester)}>
                {semester}
              </MenuItem>
            ))}
          </TextField>
        </FormSection>
        <FormSection index={2} title="Hours" columns={4}>
          {hourFields.map(([field, label]) => (
            <TextField
              {...fieldProps(field)}
              key={field}
              required
              type="number"
              label={label}
              slotProps={{
                ...labelAbove.slotProps,
                // credit hours are whole numbers; component hours may be fractions
                htmlInput: { min: 0, step: field === 'creditHours' ? 1 : 'any' },
              }}
            />
          ))}
        </FormSection>
        <FormSection index={3} title="Prerequisites" columns={1}>
          <TextField
            {...fieldProps('prerequisites')}
            label="Prerequisite course codes"
            placeholder="CSEN 102, CSEN 202"
            helperText={
              errors.prerequisites ??
              'Separate codes with commas. Leave blank if there are no prerequisites.'
            }
          />
        </FormSection>
      </Stagger>
      <Stack direction="row" spacing={1.5} sx={{ mt: 3, justifyContent: 'flex-end' }}>
        <Button
          component={RouterLink}
          to={course ? `/courses/${course._id}` : '/courses'}
          color="inherit"
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={isSaving}
          startIcon={isSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {course ? 'Save changes' : 'Create course'}
        </Button>
      </Stack>
    </Card>
  );
}
