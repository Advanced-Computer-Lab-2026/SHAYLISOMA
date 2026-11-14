import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
import { InkPanel, InkRow, Panel } from '../../../components/layout/surfaces';
import { TILE, rowRule } from '../../../components/layout/surfaceTokens';
import { displayFamily, monoFamily, palette, sessionTone } from '../../../theme/tokens';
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

// A group of related fields: a coloured-bar legend, the fields in a grid, a hairline between groups
function FormSection({ index, title, columns = 2, color = 'red', children }) {
  return (
    <StaggerItem
      index={index}
      component="fieldset"
      sx={{
        m: 0,
        minWidth: 0,
        border: 0,
        p: 0,
        pt: index ? 2.25 : 0,
        borderTop: index ? rowRule : 0,
      }}
    >
      <Typography
        component="legend"
        sx={{
          float: 'left',
          width: '100%',
          p: 0,
          mb: 1.5,
          fontSize: 15,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          '&::before': {
            content: '""',
            width: 4,
            height: 16,
            borderRadius: 4,
            bgcolor: TILE[color],
          },
        }}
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
    <Box
      ref={formRef}
      component="form"
      noValidate
      onSubmit={submit}
      sx={{
        display: 'grid',
        gap: 2,
        alignItems: 'start',
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 320px' },
      }}
    >
      <Panel sx={{ p: { xs: 2, md: '22px 24px' } }}>
        {message && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}
        <Stagger sx={{ display: 'grid', gap: 2.25 }}>
          <FormSection index={0} title="Course">
            <TextField
              {...fieldProps('code')}
              required
              label="Course code"
              placeholder="CSEN 301"
              // The code is always stored in capitals, so it is shown that way while typing
              onChange={(event) => {
                event.target.value = event.target.value.toUpperCase();
                fieldProps('code').onChange(event);
              }}
              helperText={errors.code ?? 'Capital letters, a space, then the number: CSEN 301'}
            />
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
          <FormSection index={1} title="Programme" columns={3} color="gold">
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
          <FormSection index={2} title="Hours" columns={4} color="ink">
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
          <FormSection index={3} title="Prerequisites" columns={1} color="rose">
            <TextField
              {...fieldProps('prerequisites')}
              label="Prerequisite course codes"
              placeholder="CSEN 102, CSEN 202"
              onChange={(event) => {
                event.target.value = event.target.value.toUpperCase();
                fieldProps('prerequisites').onChange(event);
              }}
              helperText={
                errors.prerequisites ??
                'Separate codes with commas. Leave blank if there are no prerequisites.'
              }
            />
          </FormSection>
        </Stagger>
      </Panel>
      <CoursePreview values={values} editing={Boolean(course)}>
        <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
          <Button
            component={RouterLink}
            to={course ? `/courses/${course._id}` : '/courses'}
            variant="outlined"
            disabled={isSaving}
            sx={{ flex: 1, color: '#FFFFFF' }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="secondary"
            disabled={isSaving}
            sx={{ flex: 1.4 }}
            startIcon={isSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {course ? 'Save changes' : 'Create course'}
          </Button>
        </Stack>
      </CoursePreview>
    </Box>
  );
}

const nameList = (values, enumValues) => {
  const options = optionsFor(enumValues);
  return values.map((value) => options.find((option) => option.value === value)?.label ?? value);
};

// The focal card: the course as it will appear in the catalogue, updated as you type
function CoursePreview({ values, editing, children }) {
  const hours = [
    ['LECTURE', 'Lecture', values.lectureHours],
    ['TUTORIAL', 'Tutorial', values.tutorialHours],
    ['LAB', 'Lab', values.labHours],
  ];
  return (
    <InkPanel sx={{ position: { lg: 'sticky' }, top: { lg: 20 } }}>
      <Typography sx={{ fontSize: 12, color: '#A6A6A6' }}>
        {editing ? 'After saving' : 'Preview'}
      </Typography>
      <Box sx={{ fontFamily: monoFamily, fontSize: 13, color: palette.ember[500], mt: 1 }}>
        {normalizeCode(values.code) || 'CODE 000'}
      </Box>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 21,
          letterSpacing: '-0.03em',
          lineHeight: 1.25,
          overflowWrap: 'anywhere',
        }}
      >
        {values.name.trim() || 'Course name'}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mt: 1.5 }}>
        <Box sx={{ fontFamily: displayFamily, fontWeight: 700, fontSize: 40, lineHeight: 1 }}>
          {values.creditHours || '0'}
        </Box>
        <Box sx={{ color: '#A6A6A6', fontSize: 15 }}>credit hours</Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75, my: 2 }}>
        {hours.map(([type, label, value]) => {
          const tone = sessionTone(type);
          return (
            <Box
              key={type}
              sx={{ bgcolor: tone.bg, color: tone.fg, borderRadius: '10px', px: 1.25, py: 0.75 }}
            >
              <Box sx={{ fontSize: 11.5, opacity: 0.85 }}>{label}</Box>
              <Box sx={{ fontWeight: 700, fontSize: 16 }}>{value || 0} h</Box>
            </Box>
          );
        })}
      </Box>
      <InkRow
        label="Type"
        value={optionsFor(COURSE_TYPES).find((o) => o.value === values.type)?.label}
      />
      <InkRow label="Majors" value={nameList(values.majors, MAJORS).join(', ') || '—'} />
      <InkRow label="Seasons" value={nameList(values.offeringSeasons, SEASONS).join(', ') || '—'} />
      <InkRow label="Semester" value={values.recommendedSemester || '—'} tone="gold" />
      <InkRow label="Prerequisites" value={values.prerequisites.trim() || 'None'} />
      {children}
    </InkPanel>
  );
}
