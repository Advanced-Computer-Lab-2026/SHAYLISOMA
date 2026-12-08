import AddRounded from '@mui/icons-material/AddRounded';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ASSESSMENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { barTitleSx } from '../../../components/layout/surfaceTokens';

const assessmentOptions = Object.values(ASSESSMENT_TYPES);

const newAssessment = () => ({
  type: ASSESSMENT_TYPES.QUIZ,
  title: '',
  date: '',
  startTime: '',
  endTime: '',
  weight: '',
  isTentative: false,
});

// REQ-27: admins can see and edit the dates that make an offering publishable.
export default function TimelineEditor({ assessments = [], onChange, error }) {
  const entries = assessments
    .map((assessment, index) => ({ assessment, index }))
    .sort((a, b) =>
      (a.assessment.date || '9999-99-99').localeCompare(b.assessment.date || '9999-99-99'),
    );

  const update = (index, field, value) => {
    onChange(assessments.map((entry, i) => (i === index ? { ...entry, [field]: value } : entry)));
  };

  const add = () => onChange([...assessments, newAssessment()]);
  const remove = (index) => onChange(assessments.filter((_, i) => i !== index));

  return (
    <Box>
      <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="subtitle2" sx={barTitleSx('blue')}>
            Course timeline
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Add the midterm and final before publishing this offering.
          </Typography>
        </Box>
        <Button startIcon={<AddRounded />} size="small" onClick={add}>
          Add entry
        </Button>
      </Stack>
      <Stack spacing={2}>
        {entries.map(({ assessment, index }) => {
          const path = `assessments.${index}`;
          // only a midterm or a final needs its sitting times
          const isExam = [ASSESSMENT_TYPES.MIDTERM, ASSESSMENT_TYPES.FINAL].includes(
            assessment.type,
          );
          return (
            // entries are rows of one list, separated by a line: not a card inside the dialog
            <Box
              key={assessment._id ?? `new-${index}`}
              sx={{
                display: 'grid',
                gap: 1.25,
                pt: 2,
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1.4fr 1fr' },
                  gap: 1.25,
                }}
              >
                <TextField
                  select
                  label="Type"
                  value={assessment.type}
                  onChange={(e) => update(index, 'type', e.target.value)}
                  error={!!error(`${path}.type`)}
                  helperText={error(`${path}.type`)}
                >
                  {assessmentOptions.map((type) => (
                    <MenuItem key={type} value={type}>
                      {labelFor(type)}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Title"
                  value={assessment.title}
                  placeholder="Quiz 1"
                  onChange={(e) => update(index, 'title', e.target.value)}
                  error={!!error(`${path}.title`)}
                  helperText={error(`${path}.title`)}
                />
                <TextField
                  label="Date"
                  type="date"
                  value={assessment.date}
                  onChange={(e) => update(index, 'date', e.target.value)}
                  error={!!error(`${path}.date`)}
                  helperText={error(`${path}.date`)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr auto auto' },
                  gap: 1.25,
                  // the checkbox and Remove sit on the inputs' line, under the labels
                  alignItems: 'start',
                  '& > .MuiFormControlLabel-root, & > .MuiIconButton-root': { mt: 3 },
                }}
              >
                <TextField
                  label="Start time"
                  type="time"
                  value={assessment.startTime ?? ''}
                  placeholder="09:00"
                  onChange={(e) => update(index, 'startTime', e.target.value)}
                  error={!!error(`${path}.startTime`)}
                  helperText={
                    error(`${path}.startTime`) || (isExam ? 'Required for an exam' : 'Optional')
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  label="End time"
                  type="time"
                  value={assessment.endTime ?? ''}
                  placeholder="11:00"
                  onChange={(e) => update(index, 'endTime', e.target.value)}
                  error={!!error(`${path}.endTime`)}
                  helperText={
                    error(`${path}.endTime`) || (isExam ? 'Required for an exam' : 'Optional')
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  label="Weight (%)"
                  type="number"
                  value={assessment.weight ?? ''}
                  placeholder="25"
                  onChange={(e) => update(index, 'weight', e.target.value)}
                  error={!!error(`${path}.weight`)}
                  helperText={error(`${path}.weight`)}
                  slotProps={{ htmlInput: { min: 0, max: 100, step: 1 } }}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(assessment.isTentative)}
                      onChange={(e) => update(index, 'isTentative', e.target.checked)}
                    />
                  }
                  label="Tentative"
                />
                <IconButton
                  color="error"
                  aria-label={`Remove timeline entry ${index + 1}`}
                  onClick={() => remove(index)}
                >
                  <DeleteRounded />
                </IconButton>
              </Box>
            </Box>
          );
        })}
        {!assessments.length && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No timeline entries yet.
          </Typography>
        )}
      </Stack>
    </Box>
  );
}
