import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { COURSE_TYPES, FACULTY, MAJORS, SEASONS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { labelAbove } from '../../../theme/fieldProps';
import { InkPanel, InkRow, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { displayFamily, monoFamily, palette, sessionTone, tones } from '../../../theme/tokens';
import { coursesApi } from '../api';
import { SessionPill } from './SessionPills';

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
const prerequisiteCodes = (text) =>
  text.trim() ? text.split(',').map(normalizeCode).filter(Boolean) : [];

// The board's segmented control: the chosen options are solid ink pills
const segmentedSx = {
  width: '100%',
  '& .MuiToggleButton-root': { flex: 1, minHeight: 34 },
  '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': {
    bgcolor: palette.ink[900],
    color: '#FFFFFF',
  },
};

function Label({ children, id, htmlFor }) {
  return (
    <Typography
      component={htmlFor ? 'label' : 'span'}
      id={id}
      htmlFor={htmlFor}
      sx={{ display: 'block', fontSize: 13, color: 'text.secondary', mb: 0.75 }}
    >
      {children}
    </Typography>
  );
}

function FieldError({ children }) {
  if (!children) return null;
  return (
    <Typography role="alert" sx={{ fontSize: 12.5, color: 'error.main', mt: 0.5 }}>
      {children}
    </Typography>
  );
}

// REQ-18
// REQ-20
// The form on the left (the hours as coloured tiles); a live preview in black and the checks
// before saving on the right. The page header's buttons submit it (form id "course-form").
export default function CourseForm({ course, onCreated, onSaved, onSavingChange }) {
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
  const [isSaving, setIsSavingState] = useState(false);
  const setIsSaving = (next) => {
    setIsSavingState(next);
    onSavingChange?.(next);
  };
  // The catalogue, for the live checks (code free, prerequisites exist)
  const { data: catalogue } = useFetch(() => coursesApi.listAll(), []);

  const setField = (field, value) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setMessage('');
  };
  const fieldProps = (field) => ({
    ...labelAbove,
    value: values[field],
    disabled: isSaving,
    error: Boolean(errors[field]),
    helperText: errors[field],
    onChange: (event) => setField(field, event.target.value),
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

  const known = new Set((catalogue ?? []).map((other) => other.code));
  const prerequisites = prerequisiteCodes(values.prerequisites);
  const missing = catalogue
    ? prerequisites.filter((code) => codePattern.test(code) && !known.has(code))
    : [];

  const hourTiles = [
    ['creditHours', 'Credit hours', null],
    ['lectureHours', 'Lecture', sessionTone('LECTURE')],
    ['tutorialHours', 'Tutorial', sessionTone('TUTORIAL')],
    ['labHours', 'Lab', sessionTone('LAB')],
  ];
  const hourError = hourFields.map(([field]) => errors[field]).find(Boolean);
  const sessions = [
    ['LECTURE', 'lecture', values.lectureHours],
    ['TUTORIAL', 'tutorial', values.tutorialHours],
    ['LAB', 'lab', values.labHours],
  ]
    .map(([type, label, hours]) => [type, label, Math.round((Number(hours) || 0) / 2)])
    .filter(([, , count]) => count > 0);

  return (
    <Box
      ref={formRef}
      id="course-form"
      component="form"
      noValidate
      onSubmit={submit}
      className="page-fill"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' },
      }}
    >
      <Panel
        sx={{
          p: { xs: 2, md: '22px 24px' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 2,
          minHeight: 0,
          overflowY: 'auto',
        }}
      >
        {message && <Alert severity="error">{message}</Alert>}
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', sm: '220px minmax(0, 1fr)' },
          }}
        >
          <TextField
            {...fieldProps('code')}
            required
            label="Course code"
            placeholder="CSEN 301"
            // The code is always stored in capitals, so it is shown that way while typing
            onChange={(event) => setField('code', event.target.value.toUpperCase())}
            slotProps={{
              ...labelAbove.slotProps,
              htmlInput: { style: { fontFamily: monoFamily } },
            }}
            helperText={errors.code ?? 'Typed in capitals for you: letters, a space, the number'}
          />
          <TextField {...fieldProps('name')} required label="Course name" />
        </Box>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            alignItems: 'start',
          }}
        >
          <Box>
            <Label id="course-type-label">Type</Label>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={values.type}
              disabled={isSaving}
              onChange={(_event, next) => next && setField('type', next)}
              aria-labelledby="course-type-label"
              aria-invalid={Boolean(errors.type)}
              sx={segmentedSx}
            >
              {optionsFor(COURSE_TYPES).map(({ value, label }) => (
                <ToggleButton key={value} value={value}>
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <FieldError>{errors.type}</FieldError>
          </Box>
          <Box>
            <Label id="course-majors-label">Majors</Label>
            <ToggleButtonGroup
              size="small"
              value={values.majors}
              disabled={isSaving}
              onChange={(_event, next) => setField('majors', next)}
              aria-labelledby="course-majors-label"
              aria-invalid={Boolean(errors.majors)}
              sx={segmentedSx}
            >
              {optionsFor(MAJORS).map(({ value, label }) => (
                <ToggleButton key={value} value={value}>
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <FieldError>{errors.majors}</FieldError>
          </Box>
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
        </Box>
        <Box>
          <Label>Hours a week</Label>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' },
            }}
          >
            {hourTiles.map(([field, label, tone]) => (
              <Box
                key={field}
                component="label"
                sx={{
                  borderRadius: '16px',
                  px: 1.75,
                  py: 1.25,
                  cursor: 'text',
                  bgcolor: tone ? tone.bg : 'rgba(255,255,255,.8)',
                  color: tone ? tone.fg : 'text.primary',
                  border: errors[field]
                    ? `1.5px solid ${palette.accent[700]}`
                    : '1px solid rgba(17,17,17,.07)',
                  '&:focus-within': { outline: `2px solid ${palette.ink[900]}`, outlineOffset: 2 },
                }}
              >
                <Box component="span" sx={{ fontSize: 13, opacity: 0.85 }}>
                  {label}
                </Box>
                <InputBase
                  type="number"
                  required
                  value={values[field]}
                  disabled={isSaving}
                  error={Boolean(errors[field])}
                  onChange={(event) => setField(field, event.target.value)}
                  slotProps={{
                    input: {
                      min: 0,
                      // credit hours are whole numbers; component hours may be fractions
                      step: field === 'creditHours' ? 1 : 'any',
                      'aria-label': hourFields.find(([name]) => name === field)[1],
                      'aria-invalid': Boolean(errors[field]),
                    },
                  }}
                  sx={{
                    display: 'block',
                    color: 'inherit',
                    fontFamily: displayFamily,
                    fontWeight: 600,
                    fontSize: 26,
                    letterSpacing: '-0.03em',
                    '& input': { p: 0, height: 34 },
                    '& input.Mui-disabled': { WebkitTextFillColor: 'currentColor', opacity: 0.6 },
                  }}
                />
              </Box>
            ))}
          </Box>
          {hourError ? (
            <FieldError>{hourError}</FieldError>
          ) : (
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.75 }}>
              2 hours make one weekly session
              {sessions.length
                ? `: ${sessions.map(([, label, count]) => `${count} ${label}${count === 1 ? '' : 's'}`).join(' and ')}.`
                : '.'}
            </Typography>
          )}
        </Box>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
            alignItems: 'start',
          }}
        >
          <Box>
            <Label id="course-seasons-label">Offered in</Label>
            <ToggleButtonGroup
              size="small"
              value={values.offeringSeasons}
              disabled={isSaving}
              onChange={(_event, next) => setField('offeringSeasons', next)}
              aria-labelledby="course-seasons-label"
              aria-invalid={Boolean(errors.offeringSeasons)}
              sx={segmentedSx}
            >
              {optionsFor(SEASONS).map(({ value, label }) => (
                <ToggleButton key={value} value={value}>
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <FieldError>{errors.offeringSeasons}</FieldError>
          </Box>
          <Box>
            <TextField
              {...fieldProps('prerequisites')}
              fullWidth
              label="Courses needed first"
              placeholder="CSEN 102, CSEN 202"
              onChange={(event) => setField('prerequisites', event.target.value.toUpperCase())}
              slotProps={{
                ...labelAbove.slotProps,
                htmlInput: { style: { fontFamily: monoFamily } },
                formHelperText:
                  missing.length && !errors.prerequisites
                    ? { sx: { color: 'error.main' } }
                    : undefined,
              }}
              helperText={
                errors.prerequisites ??
                (missing.length
                  ? `${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not in the catalogue. Remove ${missing.length === 1 ? 'it' : 'them'} or create ${missing.length === 1 ? 'it' : 'them'} first.`
                  : 'Separate codes with commas. Leave blank if there are no prerequisites.')
              }
            />
          </Box>
        </Box>
      </Panel>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}>
        <CoursePreview values={values} editing={Boolean(course)} sessions={sessions} />
        <CourseChecks
          values={values}
          course={course}
          catalogue={catalogue}
          missing={missing}
          prerequisites={prerequisites}
        />
      </Box>
    </Box>
  );
}

const nameList = (values, enumValues) => {
  const options = optionsFor(enumValues);
  return values.map((value) => options.find((option) => option.value === value)?.label ?? value);
};

// The focal card: the course as it will appear in the catalogue, updated as you type
function CoursePreview({ values, editing, sessions }) {
  const code = normalizeCode(values.code) || 'CODE 000';
  return (
    <InkPanel aria-label="Preview">
      <Typography
        sx={{ fontSize: 13, color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))' }}
      >
        {editing ? 'How it will look after saving' : 'How it will look'}
      </Typography>
      <Box
        sx={{
          fontFamily: monoFamily,
          fontSize: 12,
          color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))',
          mt: 1.25,
        }}
      >
        {code} · {labelFor(values.type)} · semester {values.recommendedSemester || '—'}
      </Box>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 26,
          letterSpacing: '-0.03em',
          lineHeight: 1.2,
          my: 0.75,
          overflowWrap: 'anywhere',
        }}
      >
        {values.name.trim() || 'Course name'}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1.5, minHeight: 22 }}>
        {sessions.length ? (
          sessions.map(([type, label, count]) => (
            <SessionPill key={type} type={type}>
              {`${label.charAt(0).toUpperCase()}${label.slice(1)} ×${count}`}
            </SessionPill>
          ))
        ) : (
          <Box
            component="span"
            sx={{ fontSize: 13, color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))' }}
          >
            No weekly sessions yet
          </Box>
        )}
      </Box>
      <InkRow label="Credit hours" value={values.creditHours || '0'} tone="gold" />
      <InkRow label="Majors" value={nameList(values.majors, MAJORS).join(', ') || '—'} />
      <InkRow label="Offered" value={nameList(values.offeringSeasons, SEASONS).join(', ') || '—'} />
      <InkRow label="Faculty" value={FACULTY} />
      <InkRow
        label="Needs first"
        value={prerequisiteCodes(values.prerequisites).join(', ') || 'None'}
      />
    </InkPanel>
  );
}

function Verdict({ ok, children }) {
  const tone = ok === null ? tones.gray : ok ? tones.green : tones.red;
  return (
    <Box
      component="span"
      sx={{
        px: 1.25,
        py: 0.25,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        bgcolor: tone.bg,
        color: tone.fg,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Box>
  );
}

// What the server will check, shown live (the server still decides)
function CourseChecks({ values, course, catalogue, missing, prerequisites }) {
  const code = normalizeCode(values.code);
  const validCode = codePattern.test(code);
  const taken =
    validCode &&
    (catalogue ?? []).some((other) => other.code === code && other._id !== course?._id);
  const weekly = ['lectureHours', 'tutorialHours', 'labHours'].some(
    (field) => Number(values[field]) > 0,
  );
  const selfPrerequisite = validCode && prerequisites.includes(code);
  const checks = [
    {
      label: course ? 'Code is free (or its own)' : 'Code is free',
      ok: !validCode || !catalogue ? null : !taken,
      text: !validCode ? 'Enter a code' : !catalogue ? 'Checking' : taken ? 'Taken' : 'Yes',
    },
    {
      label: 'Has weekly sessions',
      ok: weekly,
      text: weekly ? 'Yes' : 'No hours yet',
    },
    {
      label: 'Prerequisites exist',
      ok: !catalogue ? null : !missing.length && !selfPrerequisite,
      text: !catalogue
        ? 'Checking'
        : selfPrerequisite
          ? 'Its own code'
          : missing.length
            ? `${missing.length} missing`
            : prerequisites.length
              ? 'Yes'
              : 'None needed',
    },
  ];
  return (
    <Panel
      aria-label="Checks"
      sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
        {course ? 'Before you save' : 'Before you create'}
      </Typography>
      {checks.map((check) => (
        <Box
          key={check.label}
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
          <span>{check.label}</span>
          <Verdict ok={check.ok}>{check.text}</Verdict>
        </Box>
      ))}
      <Typography sx={{ fontSize: 13, color: 'text.secondary', pt: 1, borderTop: rowRule }}>
        The course is not offered until you create an offering for a term.
      </Typography>
    </Panel>
  );
}
