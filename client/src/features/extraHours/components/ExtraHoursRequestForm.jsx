import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import SendRounded from '@mui/icons-material/SendRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../components/common/StatusChip';
import { NameCode, PanelTitle } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useToast } from '../../../hooks/useToast';
import { liquid, monoFamily, radius } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';
import { extraHoursApi } from '../api';
import { adjustRequestedHours, extraHoursLimit, requestSummary } from '../requestForm';

const quantity = new Intl.NumberFormat('en', { maximumFractionDigits: 12 });
const hoursLabel = (hours) => `${quantity.format(hours)} ${hours === 1 ? 'hour' : 'hours'}`;
const processingWarning = 'The student’s schedule can’t be processed while the request is pending.';
const valueSx = { fontFamily: monoFamily, whiteSpace: 'nowrap' };
const sectionSx = { borderTop: rowRule, mt: 1.75, pt: 1.75 };
const tileSx = { ...liquid.tile, borderRadius: `${radius.tile}px`, px: 1.5, py: 1 };
const summaryRowSx = { display: 'flex', justifyContent: 'space-between', gap: 1, py: 0.5 };
const emptyDraft = { items: [] };

// REQ-83
export default function ExtraHoursRequestForm({
  options,
  draft,
  graduation,
  onGraduationChange,
  graduationPlaceholder,
  coursePlaceholder,
  onReset,
  onSavingChange,
}) {
  const [values, setValues] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const inFlight = useRef(false);
  const toast = useToast();
  const graduating = graduation === 'yes';
  const maximum = extraHoursLimit(options?.standardAllowance, graduation ? graduating : true);
  const courses = options?.courses ?? [];
  const summary = requestSummary(
    courses,
    values,
    options?.standardAllowance ?? 0,
    maximum,
    draft ?? emptyDraft,
  );
  const remaining = Math.max(0, maximum - summary.requestedHours);
  const canSubmit =
    Boolean(options && graduation && summary.lines.length && !summary.limitError) &&
    !Object.keys(summary.fieldErrors).length &&
    !saving &&
    !submitted;

  function updateHours(id, value) {
    setValues((current) => ({ ...current, [id]: value }));
    setServerErrors({});
  }

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    onSavingChange(true);
    setServerErrors({});
    try {
      await extraHoursApi.create({
        studentId: options.student.studentId,
        isGraduatingWithinOneYear: graduating,
        courses: summary.lines.map(({ course, hours }) => ({
          course: course._id,
          requestedHours: hours,
        })),
      });
      setSubmitted(true);
      toast.success('Extra-hours request submitted');
    } catch (error) {
      const fields = error.fieldErrors ?? {};
      setServerErrors({
        form: fields.courses || error.message,
        courses: Object.fromEntries(
          summary.lines.map(({ course }, index) => [
            course._id,
            fields[`courses.${index}.requestedHours`] || fields[`courses.${index}.course`],
          ]),
        ),
      });
      toast.error(error);
      inFlight.current = false;
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  if (submitted && options) {
    return (
      <Box
        component="section"
        sx={{ ...sectionSx, display: 'grid', gap: 1.5, justifyItems: 'start' }}
      >
        <PanelTitle color="ink">Request submitted</PanelTitle>
        <Alert severity="success">Extra-hours request submitted for Coordinator review.</Alert>
        <StatusChip status="PENDING" label="Pending Coordinator review" />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {processingWarning}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" onClick={onReset}>
            Create another request
          </Button>
          <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
            View request history
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={sectionSx}>
        {options ? (
          <FormControl component="fieldset" disabled={saving} fullWidth>
            <FormLabel component="legend" sx={{ typography: 'h6', color: 'text.primary' }}>
              Is the student graduating within one year?
            </FormLabel>
            <RadioGroup
              row
              aria-label="Is the student graduating within one year?"
              value={graduation}
              sx={{
                gap: 0.75,
                my: 0.75,
                '& .MuiFormControlLabel-root': {
                  ...liquid.tile,
                  borderRadius: radius.pill,
                  m: 0,
                  pl: 0.5,
                  pr: 1.5,
                  '&:has(.Mui-checked)': { borderColor: 'primary.main' },
                },
              }}
              onChange={(event) => {
                onGraduationChange(event.target.value);
                setServerErrors({});
              }}
            >
              <FormControlLabel value="yes" control={<Radio />} label="Yes" />
              <FormControlLabel value="no" control={<Radio />} label="No" />
            </RadioGroup>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              This is the Advisor’s declaration.
            </Typography>
          </FormControl>
        ) : (
          <>
            <PanelTitle color="ink">Graduation declaration</PanelTitle>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {graduationPlaceholder}
            </Typography>
          </>
        )}
        {options && graduation && (
          <Alert severity={maximum ? 'info' : 'warning'} sx={{ mt: 1 }}>
            {maximum
              ? `This student can request up to ${hoursLabel(maximum)} of extra credit.`
              : 'The standard allowance already reaches the total credit-hour limit.'}
          </Alert>
        )}
      </Box>

      <Box component="section" aria-label="Select extra hours" sx={sectionSx}>
        <PanelTitle
          color="ink"
          action={
            <Typography sx={valueSx}>
              {options && graduation
                ? `${quantity.format(summary.requestedHours)} / ${hoursLabel(maximum)}`
                : hoursLabel(summary.requestedHours)}
            </Typography>
          }
        >
          Select extra hours
        </PanelTitle>
        {options && graduation && (
          <LinearProgress
            variant="determinate"
            value={maximum ? Math.min(100, (summary.requestedHours / maximum) * 100) : 0}
            aria-label="Extra hours selected"
            aria-valuetext={`${hoursLabel(summary.requestedHours)} of ${hoursLabel(maximum)}`}
            color={summary.limitError ? 'error' : 'primary'}
            sx={{ height: 6, borderRadius: radius.pill }}
          />
        )}
        {options && graduation && (
          <Typography role="status" variant="body2" sx={{ my: 1, color: 'text.secondary' }}>
            {hoursLabel(remaining)} remaining
          </Typography>
        )}
        {!options && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {coursePlaceholder}
          </Typography>
        )}
        {options && !graduation && courses.length > 0 && (
          <Typography variant="body2" sx={{ mb: 1, color: 'text.secondary' }}>
            Answer the graduation question to see the applicable hour limit.
          </Typography>
        )}
        {graduation && summary.limitError && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {summary.limitError}
          </Alert>
        )}
        {options && !courses.length && (
          <Alert severity="info">
            No eligible published courses are available for this student.
          </Alert>
        )}
        {courses.map((course) => {
          const id = course._id;
          const value = values[id] ?? '0';
          const error = summary.fieldErrors[id] || serverErrors.courses?.[id];
          const more = adjustRequestedHours(value, 1, course.creditHours, remaining);
          const less = adjustRequestedHours(value, -1, course.creditHours, remaining);
          return (
            <Box
              key={id}
              sx={{
                ...tileSx,
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  sm: 'minmax(0, 2fr) minmax(0, 1fr) auto',
                },
                alignItems: 'start',
                gap: 1,
                mt: 0.75,
              }}
            >
              <NameCode name={course.code} code={course.name} />
              <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
                <Chip
                  label={course.isRepeated ? 'Repeated course' : 'New course'}
                  size="small"
                  variant="outlined"
                />
                <Typography variant="body2" sx={{ color: 'text.secondary', ...valueSx }}>
                  {formatMoney(course.pricePerHour)} / hour
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}>
                <IconButton
                  type="button"
                  aria-label={`Decrease hours for ${course.code}`}
                  disabled={saving || Number(value) === 0 || !Number.isFinite(Number(value))}
                  onClick={() => updateHours(id, String(less))}
                  sx={{ border: rowRule }}
                >
                  <RemoveRounded />
                </IconButton>
                <TextField
                  type="number"
                  size="small"
                  value={value}
                  error={Boolean(error)}
                  helperText={error}
                  disabled={saving || maximum === 0}
                  onChange={(event) => updateHours(id, event.target.value)}
                  slotProps={{
                    htmlInput: {
                      'aria-label': `Extra hours for ${course.code}`,
                      min: 0,
                      max: course.creditHours,
                      step: 'any',
                    },
                  }}
                  sx={{
                    width: error ? { xs: 144, sm: 160 } : 80,
                    '& input': {
                      textAlign: 'center',
                      fontFamily: monoFamily,
                      appearance: 'textfield',
                    },
                    '& input::-webkit-inner-spin-button, & input::-webkit-outer-spin-button': {
                      appearance: 'none',
                    },
                  }}
                />
                <IconButton
                  type="button"
                  aria-label={`Increase hours for ${course.code}`}
                  disabled={saving || remaining <= 0 || more <= Number(value || 0)}
                  onClick={() => updateHours(id, String(more))}
                  sx={{ border: rowRule }}
                >
                  <AddRounded />
                </IconButton>
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box component="section" aria-label="Request summary" sx={sectionSx}>
        <PanelTitle color="ink">Request summary</PanelTitle>
        <Box sx={tileSx}>
          {summary.lines.map(({ course, hours, subtotal }) => (
            <Box key={course._id} sx={{ ...summaryRowSx, borderBottom: rowRule }}>
              <span>
                {course.code} × {hoursLabel(hours)}
              </span>
              <Box component="span" sx={valueSx}>
                {formatMoney(subtotal)}
              </Box>
            </Box>
          ))}
          <Box component="dl" sx={{ my: 0.75, '& dd': { m: 0, ...valueSx } }}>
            <Box sx={summaryRowSx}>
              <dt>Total requested extra hours</dt>
              <dd>{hoursLabel(summary.requestedHours)}</dd>
            </Box>
            <Box sx={summaryRowSx}>
              <dt>Proposed credit-hour allowance</dt>
              <dd>{options && graduation ? hoursLabel(summary.allowanceAfter) : '—'}</dd>
            </Box>
            <Box sx={{ ...summaryRowSx, color: 'text.secondary' }}>
              <dt>Currently scheduled in saved draft</dt>
              <dd>{options ? hoursLabel(options.scheduledHours) : '—'}</dd>
            </Box>
          </Box>
          <Box
            role="status"
            sx={{
              ...summaryRowSx,
              alignItems: 'center',
              pt: 1,
              borderTop: rowRule,
              flexWrap: 'wrap',
            }}
          >
            <Typography variant="h6">Total estimated cost</Typography>
            <Typography variant="h5" sx={{ ...valueSx, fontWeight: 600 }}>
              {formatMoney(summary.total)}
            </Typography>
          </Box>
        </Box>
        <Alert severity="info" sx={{ mt: 1 }}>
          {processingWarning}
        </Alert>
        {serverErrors.form && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {serverErrors.form}
          </Alert>
        )}
        <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="submit"
            onClick={submit}
            variant="contained"
            endIcon={<SendRounded />}
            loading={saving}
            disabled={!canSubmit}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Submit to Coordinator
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
